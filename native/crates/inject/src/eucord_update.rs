//! Self-hosted / GitHub Releases manifest updater for `eucord.exe`.
//!
//! Fetches `MANIFEST_URL` (our Cloudflare Worker KV manifest, which may point
//! at GitHub Release assets), validates every download URL against a strict
//! `https://` host allowlist, verifies the SHA-256 of every downloaded file,
//! and replaces `eucord.dll`, updated `plugins/*.js`, and optionally
//! `eucord.exe` itself before Discord launches. Never touches `sunbird.tools`.

#[cfg(windows)]
use std::{
   fs,
   io::Read as _,
   path::Path,
};

#[cfg(windows)]
use sha2::{
   Digest as _,
   Sha256,
};

/// Public release manifest managed by `publish-release.ps1` via `PUT /release`.
#[cfg(windows)]
pub const MANIFEST_URL: &str = "https://eucord-badges.camexilekod.workers.dev/release/version.json";

const ALLOWED_HOSTS: &[&str] = &[
   "github.com",
   "objects.githubusercontent.com",
   "release-assets.githubusercontent.com",
   "raw.githubusercontent.com",
   "eucord-badges.camexilekod.workers.dev",
];

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Asset {
   pub url:    String,
   pub sha256: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Manifest {
   pub version: String,
   pub notes:   Option<String>,
   pub dll:     Asset,
   pub exe:     Option<Asset>,
   pub plugins: Vec<(String, Asset)>,
}

/// Whether `url` uses `https://`, has no userinfo or whitespace, uses port 443
/// (or default), and targets one of [`ALLOWED_HOSTS`].
pub fn allowed_url(url: &str) -> bool {
   let trimmed = url.trim();
   let Some(rest) = trimmed.strip_prefix("https://") else {
      return false;
   };
   if trimmed.len() > 1024 || trimmed.chars().any(|ch| ch.is_whitespace() || ch.is_control()) {
      return false;
   }
   let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
   if authority.is_empty() || authority.contains('@') {
      return false;
   }
   let host = match authority.rsplit_once(':') {
      Some((host, "443")) => host,
      Some(_) => return false,
      None => authority,
   };
   ALLOWED_HOSTS
      .iter()
      .any(|allowed| host.eq_ignore_ascii_case(allowed))
}

fn valid_sha256(raw: &str) -> bool {
   raw.len() == 64 && raw.bytes().all(|byte| byte.is_ascii_hexdigit())
}

fn valid_plugin_name(name: &str) -> bool {
   !name.is_empty()
      && name.len() <= 68
      && name.ends_with(".js")
      && !name.contains("..")
      && name
         .bytes()
         .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'_' | b'-'))
}

fn unescape_json(raw: &str) -> String {
   let mut out = String::with_capacity(raw.len());
   let mut chars = raw.chars();
   while let Some(ch) = chars.next() {
      if ch != '\\' {
         out.push(ch);
         continue;
      }
      match chars.next() {
         Some('"') => out.push('"'),
         Some('\\') => out.push('\\'),
         Some('/') => out.push('/'),
         Some('n') => out.push('\n'),
         Some('r') => {},
         Some('t') => out.push(' '),
         Some('u') => {
            let hex: String = chars.by_ref().take(4).collect();
            if let Ok(code) = u32::from_str_radix(&hex, 16)
               && let Some(decoded) = char::from_u32(code)
            {
               out.push(decoded);
            }
         },
         Some(other) => out.push(other),
         None => break,
      }
   }
   out
}

/// Scans `body` starting right after an opening `"` and returns `(raw_inside,
/// byte_index_after_closing_quote)`.
fn read_quoted(body: &str, start_after_quote: usize) -> Option<(&str, usize)> {
   let bytes = body.as_bytes();
   let mut escaped = false;
   let mut at = start_after_quote;
   while at < bytes.len() {
      match bytes[at] {
         _ if escaped => escaped = false,
         b'\\' => escaped = true,
         b'"' => return Some((body.get(start_after_quote..at)?, at + 1)),
         _ => {},
      }
      at += 1;
   }
   None
}

/// Scans `body` starting right after an opening `{` and returns `(inside,
/// byte_index_after_closing_brace)`.
fn read_object(body: &str, start_after_brace: usize) -> Option<(&str, usize)> {
   let bytes = body.as_bytes();
   let mut depth = 0u32;
   let mut quoted = false;
   let mut escaped = false;
   let mut at = start_after_brace;
   while at < bytes.len() {
      match bytes[at] {
         _ if escaped => escaped = false,
         b'\\' if quoted => escaped = true,
         b'"' => quoted = !quoted,
         b'{' if !quoted => depth += 1,
         b'}' if !quoted => {
            if depth == 0 {
               return Some((body.get(start_after_brace..at)?, at + 1));
            }
            depth -= 1;
         },
         _ => {},
      }
      at += 1;
   }
   None
}

/// Iterates top-level `"key": <rest>` entries inside a JSON object body.
fn top_level_entries(body: &str) -> Vec<(&str, &str)> {
   let bytes = body.as_bytes();
   let mut out = Vec::new();
   let mut at = 0;
   let mut depth = 0u32;
   let mut in_array = 0u32;
   while at < bytes.len() {
      match bytes[at] {
         b'"' if depth == 0 && in_array == 0 => {
            let Some((key, after_key)) = read_quoted(body, at + 1) else {
               break;
            };
            let rest = body[after_key..].trim_start();
            if let Some(val) = rest.strip_prefix(':') {
               out.push((key, val.trim_start()));
            }
            at = after_key;
         },
         b'"' => {
            let Some((_, after)) = read_quoted(body, at + 1) else {
               break;
            };
            at = after;
         },
         b'{' => {
            depth += 1;
            at += 1;
         },
         b'}' => {
            depth = depth.saturating_sub(1);
            at += 1;
         },
         b'[' => {
            in_array += 1;
            at += 1;
         },
         b']' => {
            in_array = in_array.saturating_sub(1);
            at += 1;
         },
         _ => at += 1,
      }
   }
   out
}

fn parse_string_value(val: &str) -> Option<String> {
   let rest = val.strip_prefix('"')?;
   let (raw, _) = read_quoted(rest, 0)?;
   Some(unescape_json(raw))
}

fn parse_asset(body: &str) -> Option<Asset> {
   let mut url = None;
   let mut sha256 = None;
   for (key, val) in top_level_entries(body) {
      match key {
         "url" => url = parse_string_value(val),
         "sha256" => sha256 = parse_string_value(val),
         _ => {},
      }
   }
   let url = url?;
   let sha256 = sha256?;
   (allowed_url(&url) && valid_sha256(&sha256)).then(|| {
      Asset {
         url,
         sha256: sha256.to_ascii_lowercase(),
      }
   })
}

/// Parses and validates `GET /release/version.json`.
pub fn parse_manifest(text: &str) -> Option<Manifest> {
   let trimmed = text.trim();
   let inner = trimmed.strip_prefix('{')?;
   let (root, _) = read_object(inner, 0)?;
   let mut version = None;
   let mut notes = None;
   let mut dll = None;
   let mut exe = None;
   let mut plugins = Vec::new();
   for (key, val) in top_level_entries(root) {
      match key {
         "version" => version = parse_string_value(val),
         "notes" => notes = parse_string_value(val).filter(|s| !s.trim().is_empty()),
         "dll" => {
            if let Some(rest) = val.strip_prefix('{')
               && let Some((obj, _)) = read_object(rest, 0)
            {
               dll = parse_asset(obj);
            }
         },
         "exe" => {
            if let Some(rest) = val.strip_prefix('{')
               && let Some((obj, _)) = read_object(rest, 0)
            {
               exe = parse_asset(obj);
            }
         },
         "plugins" => {
            if let Some(rest) = val.strip_prefix('{')
               && let Some((obj, _)) = read_object(rest, 0)
            {
               for (name, pval) in top_level_entries(obj) {
                  if valid_plugin_name(name)
                     && let Some(prest) = pval.strip_prefix('{')
                     && let Some((pobj, _)) = read_object(prest, 0)
                     && let Some(asset) = parse_asset(pobj)
                  {
                     plugins.push((name.to_owned(), asset));
                  }
               }
            }
         },
         _ => {},
      }
   }
   let version = version?;
   if version.is_empty()
      || version.len() > 64
      || !version
         .bytes()
         .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'_' | b'-'))
   {
      return None;
   }
   Some(Manifest {
      version,
      notes,
      dll: dll?,
      exe,
      plugins,
   })
}

/// Computes the lowercase hex SHA-256 of `path`, or `None` if unreadable.
#[cfg(windows)]
pub fn file_sha256(path: &Path) -> Option<String> {
   let mut file = fs::File::open(path).ok()?;
   let mut hasher = Sha256::new();
   let mut buf = [0u8; 64 * 1024];
   loop {
      let n = file.read(&mut buf).ok()?;
      if n == 0 {
         break;
      }
      hasher.update(&buf[..n]);
   }
   Some(crate::distro::hex(&hasher.finalize()))
}

#[cfg(test)]
mod tests {
   use super::*;

   #[test]
   fn parses_valid_manifest_and_rejects_bad_hosts() {
      let h1 = "a".repeat(64);
      let h2 = "b".repeat(64);
      let h3 = "c".repeat(64);
      let raw = format!(
         r#"{{"version":"1.4.0","notes":"Yeni rozet kutusu","dll":{{"url":"https://github.com/u/r/releases/download/v1.4.0/eucord.dll","sha256":"{h1}"}},"exe":{{"url":"https://evil.example/eucord.exe","sha256":"{h2}"}},"plugins":{{"ozel-rozetler.js":{{"url":"https://release-assets.githubusercontent.com/x/ozel-rozetler.js","sha256":"{h3}"}},"../bad.js":{{"url":"https://github.com/u/r/a.js","sha256":"{h3}"}}}}}}"#
      );
      let parsed = parse_manifest(&raw).expect("manifest parses");
      assert_eq!(parsed.version, "1.4.0");
      assert_eq!(parsed.notes.as_deref(), Some("Yeni rozet kutusu"));
      assert_eq!(parsed.dll.sha256, h1);
      assert_eq!(parsed.exe, None);
      assert_eq!(parsed.plugins.len(), 1);
      assert_eq!(parsed.plugins[0].0, "ozel-rozetler.js");

      assert!(!allowed_url("http://github.com/u/r/a.dll"));
      assert!(!allowed_url("https://github.com.evil.com/a.dll"));
      assert!(!allowed_url("https://user@github.com/a.dll"));
      assert!(allowed_url("https://eucord-badges.camexilekod.workers.dev/a.dll"));
   }
}
