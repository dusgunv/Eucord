//! Eucord Studio local HTTP backend for Desktop Phoenix.
//!
//! Serves the self-contained Theme & Wallpaper Auto-Adjust Editor and Badge
//! Upload Studio over the authenticated loopback shell (`GET /studio`),
//! live-previews and saves `.theme.css` themes + native GPUI ambient wallpaper
//! overlays directly into Discord Phoenix, and stores/serves locally uploaded
//! badge images (`badge-assets/`).

use std::{
   fs,
   path::PathBuf,
   sync::{
      LazyLock,
      Mutex,
      PoisonError,
   },
};

use phoenix_runtime::remote;
use phoenix_themes::import;
use serde::{
   Deserialize,
   Serialize,
};

use crate::{
   gpui::{
      self,
      RawDiv,
   },
   gpui_theme,
   looks::{
      self,
      Owner,
   },
   mana_theme,
};

const MAX_BADGE_ASSET_BYTES: usize = 512 * 1024;
const MAX_WALLPAPER_BYTES: usize = 3 * 1024 * 1024;
const MAX_STUDIO_BADGES: usize = 64;

#[derive(Default)]
struct WallpaperState {
   enabled: bool,
   ext:     Option<String>,
   alpha:   f32,
   rev:     u64,
}

static WALLPAPER: LazyLock<Mutex<WallpaperState>> = LazyLock::new(Mutex::default);

fn eucord_data_dir() -> PathBuf {
   looks::themes_dir()
      .parent()
      .map_or_else(|| PathBuf::from("eucord"), PathBuf::from)
}

fn badge_assets_dir() -> PathBuf {
   eucord_data_dir().join("badge-assets")
}

fn studio_badges_path() -> PathBuf {
   eucord_data_dir().join("studio-badges.json")
}

fn wallpaper_meta_path() -> PathBuf {
   eucord_data_dir().join("wallpaper-studio.json")
}

fn find_saved_wallpaper() -> Option<(PathBuf, &'static str, &'static str)> {
   let dir = eucord_data_dir();
   for (ext, mime) in [
      ("jpg", "image/jpeg"),
      ("png", "image/png"),
      ("webp", "image/webp"),
      ("gif", "image/gif"),
   ] {
      let path = dir.join(format!("wallpaper.{ext}"));
      if path.is_file() {
         return Some((path, ext, mime));
      }
   }
   None
}

fn remove_saved_wallpapers() {
   let dir = eucord_data_dir();
   for ext in ["jpg", "png", "webp", "gif"] {
      let _ = fs::remove_file(dir.join(format!("wallpaper.{ext}")));
   }
}

fn compute_wallpaper_alpha(meta: Option<&serde_json::Value>) -> f32 {
   let opacity_pct = meta
      .and_then(|v| v.get("opacity"))
      .and_then(serde_json::Value::as_f64)
      .unwrap_or(84.0)
      .clamp(20.0, 100.0);
   #[expect(clippy::cast_possible_truncation, reason = "bounded to 0.08..=0.28")]
   let alpha = (((100.0 - opacity_pct) / 100.0) * 0.34).clamp(0.08, 0.28) as f32;
   alpha
}

fn save_wallpaper_data_url(data_url: &str, alpha: f32) -> Result<(), &'static str> {
   let Some((_header, b64)) = data_url.split_once(";base64,") else {
      return Err("expected data:image/...;base64,...");
   };
   let Some(bytes) = decode_base64(b64) else {
      return Err("invalid base64 wallpaper image");
   };
   if bytes.is_empty() || bytes.len() > MAX_WALLPAPER_BYTES {
      return Err("wallpaper image must be under 3 MB");
   }
   let Some((ext, _mime)) = detect_image_format(&bytes) else {
      return Err("only PNG, JPG, WebP, and GIF wallpapers are supported");
   };
   let dir = eucord_data_dir();
   if fs::create_dir_all(&dir).is_err() {
      return Err("could not create data folder");
   }
   remove_saved_wallpapers();
   if fs::write(dir.join(format!("wallpaper.{ext}")), &bytes).is_err() {
      return Err("could not write wallpaper file");
   }
   let mut wp = WALLPAPER.lock().unwrap_or_else(PoisonError::into_inner);
   wp.enabled = true;
   wp.ext = Some(ext.to_owned());
   wp.alpha = alpha;
   wp.rev = wp.rev.wrapping_add(1);
   Ok(())
}

/// Turns the saved wallpaper layer on or off (called when themes are toggled).
pub fn set_wallpaper_active(active: bool) {
   let mut wp = WALLPAPER.lock().unwrap_or_else(PoisonError::into_inner);
   if active {
      if wp.ext.is_none()
         && let Some((_path, ext, _mime)) = find_saved_wallpaper()
      {
         let meta = fs::read_to_string(wallpaper_meta_path())
            .ok()
            .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok());
         wp.ext = Some(ext.to_owned());
         wp.alpha = compute_wallpaper_alpha(meta.as_ref());
      }
      wp.enabled = wp.ext.is_some();
   } else {
      wp.enabled = false;
   }
   drop(wp);
   crate::settings::refresh();
}

/// Builds a 100% click-through translucent GPUI wallpaper overlay covering the
/// window when a wallpaper theme is active.
pub fn build_wallpaper_layer() -> Option<RawDiv> {
   let (enabled, alpha, rev) = {
      let wp = WALLPAPER.lock().unwrap_or_else(PoisonError::into_inner);
      if !wp.enabled || wp.ext.is_none() || wp.alpha <= 0.01 {
         return None;
      }
      (wp.enabled, wp.alpha, wp.rev)
   };
   if !enabled {
      return None;
   }
   let port = current_port();
   let url = format!("http://127.0.0.1:{port}/studio/wallpaper?v={rev}");
   let mut img = gpui::image_full_any(&url, alpha)?;
   let mut layer = gpui::raw_div()?;
   const POSITION_ABSOLUTE: u8 = 1;
   let full = gpui::fraction(1.0);
   gpui::style_div(&mut layer, |s| {
      s.set(s.at.position, POSITION_ABSOLUTE);
      s.lengths(&s.at.inset, gpui::gpui_px(0.0));
      s.length(s.at.size[0], full);
      s.length(s.at.size[1], full);
   });
   if !gpui::push_any(&mut layer, &mut img) {
      return None;
   }
   Some(layer)
}

/// Starts the loopback server if needed and opens Eucord Studio at `#tab`.
pub fn open(tab: &str) {
   let base = crate::start_shell();
   let studio_url = if let Some((left, right)) = base.split_once("/ui") {
      format!("{left}/studio{right}#{tab}")
   } else {
      format!("{base}#{tab}")
   };
   if let Err(err) = phoenix_ui_desktop::open_url(&studio_url) {
      log::warn!("eucord studio: could not open {studio_url}: {err}");
      phoenix_ui_desktop::toast(&format!("Could not open Eucord Studio: {err}"));
   }
}

/// Ensures the loopback server is listening on startup and restores any saved
/// wallpaper overlay when local badge assets or wallpapers exist.
pub fn start_if_local_assets_exist() {
   let dir = badge_assets_dir();
   let has_assets = fs::read_dir(&dir)
      .ok()
      .is_some_and(|mut entries| entries.any(|entry| entry.is_ok()));
   let has_badges = studio_badges_path().is_file();
   let has_wallpaper = find_saved_wallpaper().is_some();
   if has_wallpaper {
      let meta = fs::read_to_string(wallpaper_meta_path())
         .ok()
         .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok());
      let has_active_theme = looks::active_file().is_some();
      let mut wp = WALLPAPER.lock().unwrap_or_else(PoisonError::into_inner);
      if let Some((_path, ext, _mime)) = find_saved_wallpaper() {
         wp.ext = Some(ext.to_owned());
         wp.alpha = compute_wallpaper_alpha(meta.as_ref());
         wp.enabled = has_active_theme;
         wp.rev = wp.rev.wrapping_add(1);
      }
   }
   if has_assets || has_badges || has_wallpaper {
      let _ = crate::start_shell();
   }
}

fn current_port() -> u16 {
   let url = remote::dashboard_url();
   url.strip_prefix("http://127.0.0.1:")
      .and_then(|rest| rest.split('/').next())
      .and_then(|port| port.parse::<u16>().ok())
      .unwrap_or(4242)
}

#[derive(Serialize)]
struct ThemeEntry {
   file:        String,
   name:        String,
   description: Option<String>,
   author:      Option<String>,
   css:         String,
}

#[derive(Serialize)]
struct StudioState {
   version:       &'static str,
   platform:      &'static str,
   supported:     bool,
   port:          u16,
   active_theme:  Option<String>,
   quick_css:     String,
   themes:        Vec<ThemeEntry>,
   wallpaper:     serde_json::Value,
   studio_badges: serde_json::Value,
}

#[derive(Deserialize)]
struct PreviewBody {
   css:                String,
   #[serde(default)]
   wallpaper:          Option<serde_json::Value>,
   #[serde(default)]
   wallpaper_data_url: Option<String>,
}

#[derive(Deserialize)]
struct SaveThemeBody {
   file_name:          String,
   css:                String,
   #[serde(default = "default_true")]
   apply:              bool,
   #[serde(default)]
   wallpaper:          Option<serde_json::Value>,
   #[serde(default)]
   wallpaper_data_url: Option<String>,
}

const fn default_true() -> bool {
   true
}

#[derive(Deserialize)]
struct UploadBadgeBody {
   #[serde(default)]
   filename: String,
   data_url: String,
}

#[derive(Serialize)]
struct UploadBadgeReply {
   ok:    bool,
   file:  String,
   url:   String,
   mime:  &'static str,
   bytes: usize,
}

#[derive(Serialize)]
struct OkReply {
   ok:      bool,
   message: String,
   #[serde(skip_serializing_if = "Option::is_none")]
   file:    Option<String>,
}

pub fn route(request: &remote::Request) -> Option<remote::Reply> {
   let method = request.method.as_str();
   let path = request.path.as_str();
   match (method, path) {
      ("GET", "/studio") | ("GET", "/studio/") => Some((
         "200 OK",
         "text/html; charset=utf-8",
         phoenix_ui_desktop::STUDIO_HTML.as_bytes().to_vec(),
      )),
      ("GET", "/studio/logo.png") => Some((
         "200 OK",
         "image/png",
         phoenix_ui_desktop::LOGO_PNG.to_vec(),
      )),
      ("GET", "/studio/wallpaper") => Some(handle_serve_wallpaper()),
      ("POST", "/studio/wallpaper/clear") => {
         remove_saved_wallpapers();
         let mut wp = WALLPAPER.lock().unwrap_or_else(PoisonError::into_inner);
         wp.enabled = false;
         wp.ext = None;
         wp.rev = wp.rev.wrapping_add(1);
         drop(wp);
         crate::settings::refresh();
         Some(remote::ok_json(&OkReply {
            ok:      true,
            message: "Cleared wallpaper image.".to_owned(),
            file:    None,
         }))
      },
      ("GET", "/studio/state") => Some(handle_state()),
      ("POST", "/studio/theme/preview") => Some(handle_preview(&request.body)),
      ("POST", "/studio/theme/save") => Some(handle_save_theme(&request.body)),
      ("POST", "/studio/theme/clear") => {
         looks::clear_theme();
         crate::settings::refresh();
         Some(remote::ok_json(&OkReply {
            ok:      true,
            message: "Restored default Discord theme.".to_owned(),
            file:    None,
         }))
      },
      ("POST", "/studio/badges/upload") => Some(handle_upload_badge(&request.body)),
      ("GET", "/studio/badges") => Some(handle_get_badges()),
      ("POST", "/studio/badges") => Some(handle_save_badges(&request.body)),
      ("GET", p) if p.starts_with("/studio/badge-asset/") => {
         Some(handle_serve_badge_asset(&p["/studio/badge-asset/".len()..]))
      },
      _ => None,
   }
}

fn handle_serve_wallpaper() -> remote::Reply {
   let Some((path, _ext, mime)) = find_saved_wallpaper() else {
      return remote::err("404 Not Found", "no wallpaper image saved");
   };
   let Ok(bytes) = fs::read(&path) else {
      return remote::err("404 Not Found", "wallpaper unreadable");
   };
   ("200 OK", mime, bytes)
}

fn handle_state() -> remote::Reply {
   let dir = looks::themes_dir();
   let themes = gpui_theme::list(&dir)
      .into_iter()
      .map(|entry| {
         let css = fs::read_to_string(dir.join(&entry.file)).unwrap_or_default();
         ThemeEntry {
            file: entry.file,
            name: entry.name,
            description: entry.description,
            author: entry.author,
            css,
         }
      })
      .collect();
   let wallpaper = fs::read_to_string(wallpaper_meta_path())
      .ok()
      .and_then(|s| serde_json::from_str(&s).ok())
      .unwrap_or(serde_json::Value::Null);
   let studio_badges = fs::read_to_string(studio_badges_path())
      .ok()
      .and_then(|s| serde_json::from_str(&s).ok())
      .unwrap_or_else(|| serde_json::json!([]));
   remote::ok_json(&StudioState {
      version: "2.0.0",
      platform: "phoenix",
      supported: mana_theme::is_supported(),
      port: current_port(),
      active_theme: looks::active_file(),
      quick_css: mana_theme::quick_css(),
      themes,
      wallpaper,
      studio_badges,
   })
}

fn handle_preview(body: &[u8]) -> remote::Reply {
   let Ok(parsed) = serde_json::from_slice::<PreviewBody>(body) else {
      return remote::err("400 Bad Request", "invalid JSON payload");
   };
   let alpha = compute_wallpaper_alpha(parsed.wallpaper.as_ref());
   if let Some(data_url) = parsed.wallpaper_data_url.as_deref()
      && !data_url.is_empty()
   {
      let _ = save_wallpaper_data_url(data_url, alpha);
   } else if parsed.wallpaper.is_some() {
      let has_img = parsed
         .wallpaper
         .as_ref()
         .and_then(|v| v.get("hasImage"))
         .and_then(serde_json::Value::as_bool)
         .unwrap_or(false);
      let mut wp = WALLPAPER.lock().unwrap_or_else(PoisonError::into_inner);
      wp.alpha = alpha;
      wp.enabled = has_img && wp.ext.is_some();
   }
   let active = if mana_theme::is_supported() {
      looks::set_css(Owner::Settings, &parsed.css)
   } else {
      false
   };
   crate::settings::refresh();
   remote::ok_json(&OkReply {
      ok:      true,
      message: if active {
         "Live preview applied to Discord Phoenix.".to_owned()
      } else {
         "Preview updated.".to_owned()
      },
      file:    None,
   })
}

fn sanitize_theme_filename(raw: &str) -> String {
   let stem = raw
      .trim()
      .trim_end_matches(".theme.css")
      .trim_end_matches(".css");
   let mut slug: String = stem
      .chars()
      .map(|c| {
         if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
            c.to_ascii_lowercase()
         } else {
            '-'
         }
      })
      .collect();
   while slug.contains("--") {
      slug = slug.replace("--", "-");
   }
   let slug = slug.trim_matches(['-', '_']);
   let clean = if slug.is_empty() { "eucord-custom" } else { slug };
   let clipped: String = clean.chars().take(48).collect();
   format!("{clipped}.theme.css")
}

fn handle_save_theme(body: &[u8]) -> remote::Reply {
   let Ok(parsed) = serde_json::from_slice::<SaveThemeBody>(body) else {
      return remote::err("400 Bad Request", "invalid JSON payload");
   };
   let file_name = sanitize_theme_filename(&parsed.file_name);
   let prepared = match import::prepare(&file_name, parsed.css.as_bytes()) {
      Ok(theme) => theme,
      Err(err) => return remote::err("400 Bad Request", &format!("invalid theme: {err}")),
   };
   let dir = looks::themes_dir();
   if let Err(err) = import::save(&dir, &prepared) {
      return remote::err("500 Internal Server Error", &format!("failed to save theme: {err}"));
   }
   let alpha = compute_wallpaper_alpha(parsed.wallpaper.as_ref());
   if let Some(wallpaper) = &parsed.wallpaper
      && let Ok(text) = serde_json::to_string_pretty(wallpaper)
   {
      let _ = fs::create_dir_all(eucord_data_dir());
      let _ = fs::write(wallpaper_meta_path(), text);
   }
   if let Some(data_url) = parsed.wallpaper_data_url.as_deref()
      && !data_url.is_empty()
      && let Err(err) = save_wallpaper_data_url(data_url, alpha)
   {
      log::warn!("eucord studio: wallpaper save skipped: {err}");
   } else if parsed.wallpaper.is_some() {
      let has_img = parsed
         .wallpaper
         .as_ref()
         .and_then(|v| v.get("hasImage"))
         .and_then(serde_json::Value::as_bool)
         .unwrap_or(false);
      let mut wp = WALLPAPER.lock().unwrap_or_else(PoisonError::into_inner);
      wp.alpha = alpha;
      wp.enabled = has_img && wp.ext.is_some();
   }
   if parsed.apply && mana_theme::is_supported() {
      if let Err(err) = looks::apply_file(Owner::Settings, &prepared.file) {
         return remote::err("500 Internal Server Error", &format!("saved but apply failed: {err}"));
      }
   }
   crate::settings::refresh();
   remote::ok_json(&OkReply {
      ok:      true,
      message: format!("Saved and applied {}", prepared.file),
      file:    Some(prepared.file),
   })
}

fn decode_base64(input: &str) -> Option<Vec<u8>> {
   let mut out = Vec::with_capacity((input.len() * 3) / 4);
   let mut buf = 0u32;
   let mut bits = 0u8;
   for b in input.bytes() {
      if b.is_ascii_whitespace() {
         continue;
      }
      if b == b'=' {
         break;
      }
      let val = match b {
         b'A'..=b'Z' => b - b'A',
         b'a'..=b'z' => b - b'a' + 26,
         b'0'..=b'9' => b - b'0' + 52,
         b'+' => 62,
         b'/' => 63,
         _ => return None,
      };
      buf = (buf << 6) | u32::from(val);
      bits += 6;
      if bits >= 8 {
         bits -= 8;
         #[expect(clippy::cast_possible_truncation, reason = "masked to u8")]
         out.push(((buf >> bits) & 0xFF) as u8);
      }
   }
   Some(out)
}

fn detect_image_format(bytes: &[u8]) -> Option<(&'static str, &'static str)> {
   if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
      Some(("png", "image/png"))
   } else if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") {
      Some(("gif", "image/gif"))
   } else if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
      Some(("webp", "image/webp"))
   } else if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
      Some(("jpg", "image/jpeg"))
   } else {
      None
   }
}

fn handle_upload_badge(body: &[u8]) -> remote::Reply {
   let Ok(parsed) = serde_json::from_slice::<UploadBadgeBody>(body) else {
      return remote::err("400 Bad Request", "invalid JSON payload");
   };
   let Some((_header, b64)) = parsed.data_url.split_once(";base64,") else {
      return remote::err("400 Bad Request", "expected data:image/...;base64,...");
   };
   let Some(bytes) = decode_base64(b64) else {
      return remote::err("400 Bad Request", "invalid base64 image data");
   };
   if bytes.is_empty() || bytes.len() > MAX_BADGE_ASSET_BYTES {
      return remote::err("413 Payload Too Large", "badge image must be under 512 KB");
   }
   let Some((ext, mime)) = detect_image_format(&bytes) else {
      return remote::err("400 Bad Request", "only PNG, GIF, WebP, and JPEG images are supported");
   };
   let hash = crc32fast::hash(&bytes);
   let _ = &parsed.filename;
   let file = format!("badge_{hash:08x}_{}.{ext}", bytes.len());
   let dir = badge_assets_dir();
   if let Err(err) = fs::create_dir_all(&dir).and_then(|()| fs::write(dir.join(&file), &bytes)) {
      return remote::err("500 Internal Server Error", &format!("failed to write badge asset: {err}"));
   }
   let port = current_port();
   let url = format!("http://127.0.0.1:{port}/studio/badge-asset/{file}");
   remote::ok_json(&UploadBadgeReply {
      ok: true,
      file,
      url,
      mime,
      bytes: bytes.len(),
   })
}

fn handle_serve_badge_asset(raw_name: &str) -> remote::Reply {
   let clean = raw_name.trim();
   let valid = !clean.is_empty()
      && clean.len() <= 80
      && clean
         .bytes()
         .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'_' | b'-' | b'.'))
      && !clean.contains("..");
   if !valid {
      return remote::err("400 Bad Request", "invalid asset filename");
   }
   let path = badge_assets_dir().join(clean);
   let Ok(bytes) = fs::read(&path) else {
      return remote::err("404 Not Found", "badge asset not found");
   };
   let mime = detect_image_format(&bytes).map_or("application/octet-stream", |(_, m)| m);
   ("200 OK", mime, bytes)
}

fn handle_get_badges() -> remote::Reply {
   let value = fs::read_to_string(studio_badges_path())
      .ok()
      .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
      .unwrap_or_else(|| serde_json::json!([]));
   remote::ok_json(&serde_json::json!({ "ok": true, "badges": value }))
}

fn handle_save_badges(body: &[u8]) -> remote::Reply {
   let Ok(parsed) = serde_json::from_slice::<serde_json::Value>(body) else {
      return remote::err("400 Bad Request", "invalid JSON payload");
   };
   let list = parsed
      .get("badges")
      .and_then(serde_json::Value::as_array)
      .cloned()
      .unwrap_or_default();
   let bounded: Vec<serde_json::Value> = list.into_iter().take(MAX_STUDIO_BADGES).collect();
   let _ = fs::create_dir_all(eucord_data_dir());
   match serde_json::to_string_pretty(&bounded)
      .map_err(|e| e.to_string())
      .and_then(|text| fs::write(studio_badges_path(), text).map_err(|e| e.to_string()))
   {
      Ok(()) => remote::ok_json(&OkReply {
         ok:      true,
         message: format!("Saved {} custom badge(s).", bounded.len()),
         file:    None,
      }),
      Err(err) => remote::err("500 Internal Server Error", &err),
   }
}
