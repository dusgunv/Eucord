//! Native custom badge URL unwrapping for Desktop Phoenix.
//!
//! Plugins like `global-badges` inject custom badges into `/users/{id}/profile`
//! (as `icon: "phx_u_<hex>"`, which Desktop Phoenix turns into
//! `{cdn}/badge-icons/phx_u_<hex>.png`) and `/users/{id}/badges` (as
//! `simple_icon_url: "https://cdn.discordapp.com/badge-icons/phx_u_<hex>.png"`).
//!
//! On Desktop Phoenix, image fetches run through `libdiscord_media::fetch`
//! (building its own `reqwest::RequestBuilder`, separate from
//! `ReqwestTransport::send`). Hooking `libdiscord_media::fetch` and unwrapping
//! `/badge-icons/phx_u_<hex>` back to the real `https://` URL makes custom
//! badges render natively in both profile popouts and the Badge Directory.

use std::{
   collections::HashMap,
   ffi::c_void,
   panic::{
      self,
      AssertUnwindSafe,
   },
   slice,
   str,
   sync::{
      Mutex,
      OnceLock,
      PoisonError,
   },
};

use phoenix_hook::image::Image;
use phoenix_sigs::locate;

use crate::gpui;

const MARKER: &str = "/badge-icons/phx_u_";
const SYNTHETIC_ID_MIN: u32 = 1_500_000_000;
const SYNTHETIC_ID_MAX: u32 = 2_000_000_000;
const MAX_STORED_NOTICES: usize = 512;
const MAX_NOTICE_MARKDOWN_BYTES: usize = 420;
const MAX_NOTICE_URL_BYTES: usize = 1024;
const MAX_BADGE_JSON_BYTES: usize = 512 * 1024;

#[derive(Clone, Debug, PartialEq, Eq)]
struct BadgeNotice {
   markdown: String,
   url:      Option<String>,
}

static BADGE_NOTICES: OnceLock<Mutex<HashMap<u32, BadgeNotice>>> = OnceLock::new();

fn notice_map() -> &'static Mutex<HashMap<u32, BadgeNotice>> {
   BADGE_NOTICES.get_or_init(|| Mutex::new(HashMap::new()))
}

#[repr(C)]
#[derive(Clone, Copy)]
struct RawPinnedFuture {
   data:   *mut c_void,
   vtable: *const c_void,
}

/// Rust-ABI signature of `libdiscord_media::fetch`:
/// `fn(this, url_ptr, url_len, max_bytes) -> Pin<Box<dyn Future>>` in
/// `RAX:RDX`. The Linux build takes two more words in `R8`/`R9` (8 and 0 at
/// its one call site) and returns the box in `RAX` alone, and from 2.0.101557
/// a seventh on the stack that the future keeps, so the detour forwards seven
/// words. Where the original takes fewer, the rest are caller stack slots it
/// ignores.
type MediaFetchFn =
   unsafe fn(*const c_void, *const u8, usize, usize, usize, usize, usize) -> RawPinnedFuture;

static ORIG_MEDIA_FETCH: OnceLock<MediaFetchFn> = OnceLock::new();

/// Locates and inline-hooks `libdiscord_media::fetch` during
/// [`crate::prepare`].
pub fn install(image: &Image<'static>, ix: &crate::located::LazyIndex<'_>) {
   let func = match crate::located::get("locate::media_fetch", || {
      locate::media_fetch(ix).map(|func| func.start)
   }) {
      Ok(func) => func,
      Err(err) => {
         log::warn!("desktop badges: {err}, custom badge icons disabled");
         return;
      },
   };
   // SAFETY: runs from `prepare` before Discord threads execute;
   // `media_fetch_detour` matches `libdiscord_media::fetch`'s exact Rust ABI
   // (`this, url.ptr, url.len, max_bytes -> Pin<Box<dyn Future>>`).
   let trampoline =
      match unsafe { image.hook_entry(func, media_fetch_detour as *const () as usize) } {
         Ok(trampoline) => trampoline,
         Err(err) => {
            log::warn!("desktop badges: media_fetch hook failed: {err}");
            return;
         },
      };
   // SAFETY: `trampoline` replays the 15-byte prologue and jumps to `func +
   // 15`.
   let orig = unsafe { std::mem::transmute::<usize, MediaFetchFn>(trampoline) };
   let _ = ORIG_MEDIA_FETCH.set(orig);
   log::info!("desktop badges: hooked libdiscord_media::fetch @ {func:#x}");
   #[cfg(all(windows, target_arch = "x86_64"))]
   notice_hooks::install(image, ix);
}

fn valid_notice_url(raw: &str) -> Option<String> {
   let trimmed = raw.trim();
   if !trimmed.starts_with("https://")
      || trimmed.len() < 12
      || trimmed.len() > MAX_NOTICE_URL_BYTES
      || trimmed.chars().any(|ch| ch.is_whitespace() || ch.is_control())
   {
      return None;
   }
   let rest = &trimmed["https://".len()..];
   let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
   if authority.is_empty() || authority.contains('@') {
      return None;
   }
   Some(trimmed.to_owned())
}

fn valid_notice_markdown(raw: &str) -> Option<String> {
   let trimmed = raw.trim();
   if trimmed.is_empty()
      || trimmed.len() > MAX_NOTICE_MARKDOWN_BYTES
      || trimmed.chars().any(char::is_control)
      || trimmed.contains("](http")
      || trimmed.contains("]({")
   {
      return None;
   }
   Some(trimmed.to_owned())
}

fn record_badge_value(map: &mut HashMap<u32, BadgeNotice>, item: &serde_json::Value) {
   let Some(id_u64) = item.get("badge_id").and_then(serde_json::Value::as_u64) else {
      return;
   };
   let Ok(badge_id) = u32::try_from(id_u64) else {
      return;
   };
   if !(SYNTHETIC_ID_MIN..SYNTHETIC_ID_MAX).contains(&badge_id) {
      return;
   }
   let Some(notice) = item.get("eucord_notice").and_then(serde_json::Value::as_object) else {
      map.remove(&badge_id);
      return;
   };
   let Some(markdown) = notice
      .get("markdown")
      .and_then(serde_json::Value::as_str)
      .and_then(valid_notice_markdown)
   else {
      map.remove(&badge_id);
      return;
   };
   let url = notice
      .get("url")
      .and_then(serde_json::Value::as_str)
      .and_then(valid_notice_url);
   if !map.contains_key(&badge_id) && map.len() >= MAX_STORED_NOTICES {
      if let Some(&evict) = map.keys().next() {
         map.remove(&evict);
      }
   }
   map.insert(badge_id, BadgeNotice { markdown, url });
}

/// Captures optional `eucord_notice` metadata from `/users/.../badges` JSON
/// payloads so Discord's native Badge Directory info banner can display custom
/// text and open an `https://` link on click.
pub fn capture_from_json(body: &[u8]) {
   if body.is_empty()
      || body.len() > MAX_BADGE_JSON_BYTES
      || !body.windows(10).any(|window| window == b"\"badge_id\"")
   {
      return;
   }
   let Ok(value) = serde_json::from_slice::<serde_json::Value>(body) else {
      return;
   };
   let mut map = notice_map().lock().unwrap_or_else(PoisonError::into_inner);
   if let Some(list) = value.get("badges").and_then(serde_json::Value::as_array) {
      for item in list {
         record_badge_value(&mut map, item);
      }
   } else {
      record_badge_value(&mut map, &value);
   }
}

#[cfg(all(windows, target_arch = "x86_64"))]
mod notice_hooks {
   use std::{
      cell::Cell,
      ffi::c_void,
      panic::{
         self,
         AssertUnwindSafe,
      },
      sync::{
         OnceLock,
         PoisonError,
         atomic::{
            AtomicBool,
            Ordering,
         },
      },
   };

   use phoenix_hook::image::Image;
   use phoenix_sigs::locate::badge_notice;

   use super::{
      SYNTHETIC_ID_MAX,
      SYNTHETIC_ID_MIN,
      notice_map,
   };
   use crate::gpui;

   const CUSTOM_KEY: &[u8] = b"EUCORD_BADGE_NOTICE_V1";
   const CUSTOM_KEY_HASH: u64 = 0xE0C0_0001_5EED_CAFE;

   #[repr(C)]
   struct Untranslated {
      ptr:  *const u8,
      len:  usize,
      one:  usize,
      zero: usize,
   }

   type RenderNoticeFn =
      unsafe extern "C" fn(*mut c_void, *const c_void, *const u8, *const c_void) -> *mut c_void;
   type I18nFormatFn = unsafe extern "C" fn(
      *mut c_void,
      *const u8,
      usize,
      u64,
      *mut Untranslated,
      usize,
      usize,
   ) -> usize;
   type ShouldShowFn = unsafe extern "C" fn(*const u8, usize, usize) -> u8;
   type LinkClickFn =
      unsafe extern "C" fn(*const u8, usize, usize, usize, usize, usize);

   static BADGE_ID_OFFSET: OnceLock<usize> = OnceLock::new();
   static ORIG_RENDER: OnceLock<RenderNoticeFn> = OnceLock::new();
   static ORIG_I18N: OnceLock<I18nFormatFn> = OnceLock::new();
   static ORIG_SHOULD_SHOW: OnceLock<ShouldShowFn> = OnceLock::new();
   static ORIG_LINK_CLICK: OnceLock<LinkClickFn> = OnceLock::new();
   static ENABLED: AtomicBool = AtomicBool::new(false);

   thread_local! {
      static ACTIVE_MARKDOWN: Cell<Option<&'static str>> = const { Cell::new(None) };
   }

   struct ActiveGuard(Option<&'static str>);

   impl Drop for ActiveGuard {
      fn drop(&mut self) {
         ACTIVE_MARKDOWN.with(|slot| slot.set(self.0));
      }
   }

   pub fn install(image: &Image<'static>, ix: &crate::located::LazyIndex<'_>) {
      let hooks = match crate::located::get("locate::badge_notice", || badge_notice::locate(ix)) {
         Ok(hooks) => hooks,
         Err(err) => {
            log::warn!("desktop badges: badge notice locator missed ({err}), custom notice boxes disabled");
            return;
         },
      };
      let _ = BADGE_ID_OFFSET.set(hooks.badge_id_offset);

      // SAFETY: runs from `prepare` before Discord threads execute; call site
      // signature matches `render_legacy_notice`'s 7-word Win64 i18n call.
      let Ok(i18n_orig) = (unsafe {
         image.hook_call(
            hooks.i18n_call_site,
            &[],
            i18n_call_detour as *const () as usize,
         )
      })
      .inspect_err(|err| log::warn!("desktop badges: i18n call hook failed: {err}")) else {
         return;
      };
      // SAFETY: `hook_call` returned the original call target.
      let _ = ORIG_I18N.set(unsafe { std::mem::transmute::<usize, I18nFormatFn>(i18n_orig) });

      // SAFETY: runs from `prepare`; call site invokes `should_show_legacy_notice`.
      let Ok(show_orig) = (unsafe {
         image.hook_call(
            hooks.should_show_call_site,
            &[],
            should_show_call_detour as *const () as usize,
         )
      })
      .inspect_err(|err| log::warn!("desktop badges: should_show hook failed: {err}")) else {
         return;
      };
      // SAFETY: `hook_call` returned the original call target.
      let _ = ORIG_SHOULD_SHOW
         .set(unsafe { std::mem::transmute::<usize, ShouldShowFn>(show_orig) });

      // SAFETY: runs from `prepare`; `render_legacy_notice` takes 4 Win64 register args.
      let Ok(render_orig) = (unsafe {
         image.hook_entry(
            hooks.render_legacy_notice,
            render_legacy_notice_detour as *const () as usize,
         )
      })
      .inspect_err(|err| log::warn!("desktop badges: render_legacy_notice hook failed: {err}"))
      else {
         return;
      };
      // SAFETY: `hook_entry` returned a valid trampoline for `render_legacy_notice`.
      let _ = ORIG_RENDER
         .set(unsafe { std::mem::transmute::<usize, RenderNoticeFn>(render_orig) });

      // SAFETY: runs from `prepare`; `legacy_link_click` takes borrowed closure + args.
      let Ok(click_orig) = (unsafe {
         image.hook_entry(
            hooks.legacy_link_click,
            legacy_link_click_detour as *const () as usize,
         )
      })
      .inspect_err(|err| log::warn!("desktop badges: legacy_link_click hook failed: {err}")) else {
         return;
      };
      // SAFETY: `hook_entry` returned a valid trampoline for `legacy_link_click`.
      let _ = ORIG_LINK_CLICK
         .set(unsafe { std::mem::transmute::<usize, LinkClickFn>(click_orig) });

      ENABLED.store(true, Ordering::Release);
      log::info!(
         "desktop badges: hooked custom badge notice (render={:#x}, show={:#x}, click={:#x}, id_off={:#x})",
         hooks.render_legacy_notice,
         hooks.should_show_call_site,
         hooks.legacy_link_click,
         hooks.badge_id_offset
      );
   }

   unsafe fn read_badge_id(base: *const u8) -> Option<u32> {
      let offset = *BADGE_ID_OFFSET.get()?;
      if base.is_null() {
         return None;
      }
      // SAFETY: caller guarantees `base` points to a live `UserBadge` and
      // `offset` was extracted from `should_show_legacy_notice`.
      let id = unsafe { base.byte_add(offset).cast::<u32>().read_unaligned() };
      (SYNTHETIC_ID_MIN..SYNTHETIC_ID_MAX).contains(&id).then_some(id)
   }

   unsafe extern "C" fn should_show_call_detour(badge: *const u8, a1: usize, a2: usize) -> u8 {
      let orig = *ORIG_SHOULD_SHOW
         .get()
         .expect("should_show_call_detour only runs after install");
      if ENABLED.load(Ordering::Acquire) {
         let has = panic::catch_unwind(AssertUnwindSafe(|| {
            // SAFETY: `badge` is `&UserBadge` passed by `detail`.
            let id = unsafe { read_badge_id(badge) }?;
            let map = notice_map().lock().unwrap_or_else(PoisonError::into_inner);
            Some(map.contains_key(&id))
         }))
         .ok()
         .flatten()
         .unwrap_or(false);
         if has {
            return 1;
         }
      }
      // SAFETY: forward untouched arguments to `should_show_legacy_notice`.
      unsafe { orig(badge, a1, a2) }
   }

   unsafe extern "C" fn render_legacy_notice_detour(
      out: *mut c_void,
      this: *const c_void,
      badge: *const u8,
      cx: *const c_void,
   ) -> *mut c_void {
      let orig = *ORIG_RENDER
         .get()
         .expect("render_legacy_notice_detour only runs after install");
      let custom = if ENABLED.load(Ordering::Acquire) {
         panic::catch_unwind(AssertUnwindSafe(|| {
            // SAFETY: `badge` is `&UserBadge` passed to `render_legacy_notice`.
            let id = unsafe { read_badge_id(badge) }?;
            let map = notice_map().lock().unwrap_or_else(PoisonError::into_inner);
            let notice = map.get(&id)?;
            Some(gpui::intern_str(&notice.markdown))
         }))
         .ok()
         .flatten()
      } else {
         None
      };
      let prev = ACTIVE_MARKDOWN.with(|slot| slot.replace(custom));
      let _guard = ActiveGuard(prev);
      // SAFETY: forward untouched arguments to `render_legacy_notice`.
      unsafe { orig(out, this, badge, cx) }
   }

   unsafe extern "C" fn i18n_call_detour(
      out: *mut c_void,
      key_ptr: *const u8,
      key_len: usize,
      hash: u64,
      fallback: *mut Untranslated,
      a5: usize,
      a6: usize,
   ) -> usize {
      let orig = *ORIG_I18N
         .get()
         .expect("i18n_call_detour only runs after install");
      if ENABLED.load(Ordering::Acquire)
         && let Some(markdown) = ACTIVE_MARKDOWN.with(Cell::get)
      {
         let mut custom = Untranslated {
            ptr:  markdown.as_ptr(),
            len:  markdown.len(),
            one:  1,
            zero: 0,
         };
         // SAFETY: `CUSTOM_KEY` and `markdown` are `'static`, `custom` stays
         // alive for the full call, and an unknown i18n key reads `fallback`
         // without dropping or mutating it.
         return unsafe {
            orig(
               out,
               CUSTOM_KEY.as_ptr(),
               CUSTOM_KEY.len(),
               CUSTOM_KEY_HASH,
               &raw mut custom,
               a5,
               a6,
            )
         };
      }
      // SAFETY: forward untouched arguments to Discord's i18n formatter.
      unsafe { orig(out, key_ptr, key_len, hash, fallback, a5, a6) }
   }

   unsafe extern "C" fn legacy_link_click_detour(
      closure: *const u8,
      a1: usize,
      a2: usize,
      a3: usize,
      a4: usize,
      a5: usize,
   ) {
      let orig = *ORIG_LINK_CLICK
         .get()
         .expect("legacy_link_click_detour only runs after install");
      if ENABLED.load(Ordering::Acquire) {
         let target = panic::catch_unwind(AssertUnwindSafe(|| {
            // SAFETY: the link click closure captures `UserBadge` at offset 0.
            let id = unsafe { read_badge_id(closure) }?;
            let map = notice_map().lock().unwrap_or_else(PoisonError::into_inner);
            map.get(&id).and_then(|notice| notice.url.clone())
         }))
         .ok()
         .flatten();
         if let Some(url) = target {
            if let Err(err) = phoenix_ui_desktop::open_url(&url) {
               log::warn!("desktop badges: open_url failed: {err}");
            }
            return;
         }
      }
      // SAFETY: forward untouched borrowed arguments to `legacy_link_click`.
      unsafe { orig(closure, a1, a2, a3, a4, a5) }
   }
}

fn is_local_badge_asset_url(url: &str) -> bool {
   let Some(rest) = url.strip_prefix("http://127.0.0.1:") else {
      return false;
   };
   let Some((port, path)) = rest.split_once('/') else {
      return false;
   };
   !port.is_empty()
      && port.bytes().all(|b| b.is_ascii_digit())
      && path.starts_with("studio/badge-asset/")
      && !path.contains("..")
      && !path.contains('?')
      && !path.contains('#')
}

fn decode_hex_url(hex: &str) -> Option<String> {
   if hex.is_empty() || !hex.len().is_multiple_of(2) {
      return None;
   }
   let mut bytes = Vec::with_capacity(hex.len() / 2);
   for pair in hex.as_bytes().as_chunks::<2>().0 {
      let hi = (pair[0] as char).to_digit(16)?;
      let lo = (pair[1] as char).to_digit(16)?;
      bytes.push(u8::try_from((hi << 4) | lo).ok()?);
   }
   let url = String::from_utf8(bytes).ok()?;
   (url.starts_with("https://") || is_local_badge_asset_url(&url)).then_some(url)
}

fn unwrap_badge_url(url: &str) -> Option<String> {
   let pos = url.find(MARKER)?;
   let rest = &url[pos + MARKER.len()..];
   let hex = rest.split(['.', '?', '#']).next().unwrap_or(rest);
   decode_hex_url(hex)
}

unsafe fn media_fetch_detour(
   this: *const c_void,
   url_ptr: *const u8,
   url_len: usize,
   max_bytes: usize,
   extra0: usize,
   extra1: usize,
   extra2: usize,
) -> RawPinnedFuture {
   let orig = ORIG_MEDIA_FETCH
      .get()
      .copied()
      .expect("media_fetch_detour only runs after install");

   let rewritten = if !url_ptr.is_null() && url_len > MARKER.len() && url_len <= 8192 {
      panic::catch_unwind(AssertUnwindSafe(|| {
         // SAFETY: `url_ptr..url_ptr + url_len` is a valid `&str` passed by
         // `libdiscord_media`.
         let bytes = unsafe { slice::from_raw_parts(url_ptr, url_len) };
         let url = str::from_utf8(bytes).ok()?;
         let decoded = unwrap_badge_url(url)?;
         // The returned future borrows `&str` across `.await` points, so intern
         // it to `'static` lifetime (bounded by distinct badge URLs seen).
         Some(gpui::intern_str(&decoded))
      }))
      .ok()
      .flatten()
   } else {
      None
   };

   if let Some(real_url) = rewritten {
      // SAFETY: `real_url` is a `'static` UTF-8 string slice.
      return unsafe {
         orig(
            this,
            real_url.as_ptr(),
            real_url.len(),
            max_bytes,
            extra0,
            extra1,
            extra2,
         )
      };
   }
   // SAFETY: forward untouched arguments to original `libdiscord_media::fetch`.
   unsafe { orig(this, url_ptr, url_len, max_bytes, extra0, extra1, extra2) }
}

#[cfg(test)]
mod tests {
   use std::fmt::Write;

   use super::*;

   #[test]
   fn unwraps_valid_https_badge_urls() {
      let real = "https://badges.equicord.org/icon.png";
      let hex = real.bytes().fold(String::new(), |mut hex, b| {
         let _ = write!(hex, "{b:02x}");
         hex
      });
      let wrapped = format!("https://cdn.discordapp.com/badge-icons/phx_u_{hex}.png?size=64");
      assert_eq!(unwrap_badge_url(&wrapped).as_deref(), Some(real));
   }

   #[test]
   fn rejects_non_https_or_malformed_badge_urls() {
      let http = "http://example.com/a.png";
      let hex = http.bytes().fold(String::new(), |mut hex, b| {
         let _ = write!(hex, "{b:02x}");
         hex
      });
      let wrapped = format!("https://cdn.discordapp.com/badge-icons/phx_u_{hex}.png");
      assert_eq!(unwrap_badge_url(&wrapped), None);
      assert_eq!(
         unwrap_badge_url("https://cdn.discordapp.com/badge-icons/phx_u_zz.png"),
         None
      );
      assert_eq!(
         unwrap_badge_url("https://cdn.discordapp.com/badge-icons/normal.png"),
         None
      );
   }

   #[test]
   fn captures_and_validates_badge_notices() {
      let id = 1_500_000_123u32;
      let list = format!(
         r#"{{"badges":[{{"badge_id":{id},"eucord_notice":{{"markdown":"Not [Detay](onViewBadges)","url":"https://eucord.example/info"}}}},{{"badge_id":22,"eucord_notice":{{"markdown":"Official","url":"https://example.com"}}}},{{"badge_id":1500000124,"eucord_notice":{{"markdown":"Bad url","url":"javascript:alert(1)"}}}},{{"badge_id":1500000125,"eucord_notice":{{"markdown":"Bad [x](https://a)","url":"https://a.example"}}}}]}}"#
      );
      capture_from_json(list.as_bytes());
      {
         let map = notice_map().lock().unwrap_or_else(PoisonError::into_inner);
         assert_eq!(
            map.get(&id),
            Some(&BadgeNotice {
               markdown: "Not [Detay](onViewBadges)".to_owned(),
               url:      Some("https://eucord.example/info".to_owned()),
            })
         );
         assert!(!map.contains_key(&22));
         assert_eq!(
            map.get(&1_500_000_124),
            Some(&BadgeNotice {
               markdown: "Bad url".to_owned(),
               url:      None,
            })
         );
         assert!(!map.contains_key(&1_500_000_125));
      }
      // Single badge response without `eucord_notice` clears stale notice.
      let cleared = format!(r#"{{"badge_id":{id}}}"#);
      capture_from_json(cleared.as_bytes());
      let map = notice_map().lock().unwrap_or_else(PoisonError::into_inner);
      assert!(!map.contains_key(&id));
   }
}
