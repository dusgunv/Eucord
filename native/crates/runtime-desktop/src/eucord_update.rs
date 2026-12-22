//! Background release-manifest check for Eucord (`runtime-desktop`).
//!
//! Reads `MANIFEST_URL` (Cloudflare Worker KV pointing at allowlisted HTTPS /
//! GitHub Release assets), compares SHA-256 against the currently loaded
//! `eucord.dll`, optional `eucord.exe`, and listed plugins, and exposes cached
//! status for the in-app Updater tab plus a notification banner offering to
//! restart into `eucord.exe` so the launcher downloads, verifies, and applies
//! the update cleanly while Discord is closed.

use std::{
   collections::BTreeMap,
   fs,
   io::Read as _,
   path::{
      Path,
      PathBuf,
   },
   sync::{
      Mutex,
      PoisonError,
      atomic::{
         AtomicBool,
         Ordering,
      },
   },
   time::Duration,
};

use phoenix_runtime::fetch::Request;
#[cfg(any(windows, target_os = "linux"))]
use sha2::{
   Digest as _,
   Sha256,
};

use crate::{
   fetch,
   managed,
   notices::{
      self,
      Notice,
      NoticeAction,
   },
};

const MANIFEST_URL: &str = "https://eucord-badges.camexilekod.workers.dev/release/version.json";
const MAX_MANIFEST_BYTES: usize = 64 * 1024;
const EMERALD: u32 = 0xFF52_C987;

#[derive(Clone, Debug, Default)]
pub enum Status {
   #[default]
   Idle,
   Checking,
   UpToDate,
   Available {
      version: String,
      notes:   Option<String>,
   },
   Error(String),
}

static STATUS: Mutex<Status> = Mutex::new(Status::Idle);
static CHECKING: AtomicBool = AtomicBool::new(false);
static NOTIFIED_VERSION: Mutex<Option<String>> = Mutex::new(None);
const POLL_INTERVAL: Duration = Duration::from_secs(15 * 60);
const RELEASES_URL: &str = "https://github.com/dusgunv/Eucord/releases/latest";

#[derive(serde::Deserialize)]
struct JustUpdated {
   version: String,
   #[serde(default)]
   notes:   Option<String>,
}

pub fn status() -> Status {
   STATUS
      .lock()
      .unwrap_or_else(PoisonError::into_inner)
      .clone()
}

pub fn available() -> Option<String> {
   match &*STATUS.lock().unwrap_or_else(PoisonError::into_inner) {
      Status::Available { version, .. } => Some(version.clone()),
      _ => None,
   }
}

fn set_status(next: Status) {
   *STATUS.lock().unwrap_or_else(PoisonError::into_inner) = next;
   crate::settings::refresh();
}

#[derive(serde::Deserialize)]
struct Asset {
   url:    String,
   sha256: String,
}

#[derive(serde::Deserialize)]
struct Manifest {
   version: String,
   #[serde(default)]
   notes:   Option<String>,
   dll:     Asset,
   #[serde(default)]
   exe:     Option<Asset>,
   #[serde(default)]
   plugins: BTreeMap<String, Asset>,
}

fn is_older_release(candidate: &str, current: &str) -> bool {
   let parse = |raw: &str| -> Option<Vec<u32>> {
      let core = raw.trim().trim_start_matches(['v', 'V']).split(['-', '+']).next()?;
      let parts: Option<Vec<u32>> = core.split('.').map(|s| s.parse::<u32>().ok()).collect();
      parts.filter(|v| !v.is_empty())
   };
   let (Some(mut a), Some(mut b)) = (parse(candidate), parse(current)) else {
      return false;
   };
   let len = a.len().max(b.len());
   a.resize(len, 0);
   b.resize(len, 0);
   a < b
}

const ALLOWED_HOSTS: &[&str] = &[
   "github.com",
   "objects.githubusercontent.com",
   "release-assets.githubusercontent.com",
   "raw.githubusercontent.com",
   "eucord-badges.camexilekod.workers.dev",
];

fn allowed_url(url: &str) -> bool {
   let trimmed = url.trim();
   let Some(rest) = trimmed.strip_prefix("https://") else {
      return false;
   };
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

fn valid_asset(asset: &Asset) -> bool {
   allowed_url(&asset.url) && valid_sha256(&asset.sha256)
}

#[cfg(any(windows, target_os = "linux"))]
fn file_sha256(path: &Path) -> Option<String> {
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

#[cfg(not(any(windows, target_os = "linux")))]
fn file_sha256(_path: &Path) -> Option<String> {
   None
}

fn eucord_home_path() -> Option<PathBuf> {
   #[cfg(windows)]
   {
      let local = std::env::var_os("LOCALAPPDATA").filter(|dir| !dir.is_empty())?;
      Some(PathBuf::from(local).join("Eucord"))
   }
   #[cfg(not(windows))]
   {
      None
   }
}

fn installed_launcher_path() -> Option<PathBuf> {
   let path = eucord_home_path()?.join("eucord.exe");
   path.is_file().then_some(path)
}

/// If `eucord.exe` just updated files before starting Discord, shows a one-time
/// in-app "Eucord updated" notification with the release notes.
pub fn announce_if_updated() {
   let Some(marker) = eucord_home_path().map(|home| home.join("just-updated.json")) else {
      return;
   };
   let Ok(raw) = fs::read(&marker) else {
      return;
   };
   let _ = fs::remove_file(&marker);
   if raw.len() > MAX_MANIFEST_BYTES {
      return;
   }
   let Ok(info) = serde_json::from_slice::<JustUpdated>(&raw) else {
      return;
   };
   let version = info.version.trim().trim_start_matches('v');
   if version.is_empty() {
      return;
   }
   let body = info
      .notes
      .as_deref()
      .map(str::trim)
      .filter(|s| !s.is_empty())
      .map_or_else(
         || "Eucord has been updated and verified with SHA-256.".to_owned(),
         |text| {
            let clipped: String = text.chars().take(480).collect();
            if text.chars().count() > 480 {
               format!("{clipped}...")
            } else {
               clipped
            }
         },
      );
   let title = format!("Eucord updated to v{version}");
   let notice = Notice {
      source:    "Eucord".to_owned(),
      title:     title.clone(),
      body:      Some(body.clone()),
      accent:    Some(EMERALD),
      duration:  None,
      pressable: false,
      picture:   None,
      actions:   vec![NoticeAction::new("View Changelog", false, || {
         let _ = phoenix_ui_desktop::open_url(RELEASES_URL);
      })],
   };
   if notices::show_when_ready(notice, Duration::from_secs(60)).is_none() {
      phoenix_ui_desktop::notify(&title, Some(&body));
   }
}

/// Checks once on startup and then polls every 15 minutes while Discord stays
/// open (notifying at most once per version).
pub fn start_background_loop() {
   std::thread::spawn(|| {
      announce_if_updated();
      if crate::config::load().auto_update {
         run_check(false);
      }
      loop {
         std::thread::sleep(POLL_INTERVAL);
         if crate::config::load().auto_update {
            run_check(false);
         }
      }
   });
}

/// Triggered manually from the Updater tab or tray menu; updates cached status
/// and shows a toast even when already up to date.
pub fn check_now() {
   std::thread::spawn(|| run_check(true));
}

fn run_check(manual: bool) {
   if CHECKING.swap(true, Ordering::AcqRel) {
      return;
   }
   set_status(Status::Checking);
   let outcome = fetch_and_compare(manual);
   CHECKING.store(false, Ordering::Release);
   if let Some(next) = outcome {
      set_status(next);
   }
}

fn fetch_and_compare(manual: bool) -> Option<Status> {
   let request = Request {
      url:              MANIFEST_URL.to_owned(),
      method:           "GET".to_owned(),
      headers:          Vec::new(),
      body:             None,
      follow_redirects: false,
   };
   let response = match fetch::send(&request) {
      Ok(response) => response,
      Err(err) => {
         log::info!("eucord update check skipped: {err}");
         if manual {
            phoenix_ui_desktop::toast("Could not reach the Eucord update server.");
         }
         return Some(Status::Error("update server unreachable".to_owned()));
      },
   };
   if response.status == 404 {
      if manual {
         phoenix_ui_desktop::toast("Eucord is up to date.");
      }
      return Some(Status::UpToDate);
   }
   if !(200..300).contains(&response.status) || response.body.len() > MAX_MANIFEST_BYTES {
      log::warn!("eucord update check: HTTP {}", response.status);
      if manual {
         phoenix_ui_desktop::toast("Failed to check for Eucord updates.");
      }
      return Some(Status::Error(format!("HTTP {}", response.status)));
   }
   let Ok(manifest) = serde_json::from_slice::<Manifest>(&response.body) else {
      log::warn!("eucord update check: invalid manifest JSON");
      if manual {
         phoenix_ui_desktop::toast("Invalid update manifest.");
      }
      return Some(Status::Error("invalid manifest".to_owned()));
   };
   let version = manifest.version.trim().trim_start_matches('v').to_owned();
   if version.is_empty() || !valid_asset(&manifest.dll) {
      return Some(Status::Error("invalid release metadata".to_owned()));
   }
   if is_older_release(&version, "2.0.0") {
      if manual {
         phoenix_ui_desktop::toast("Eucord is up to date.");
      }
      return Some(Status::UpToDate);
   }

   let dll_outdated = managed::loaded_path().ok().is_some_and(|path| {
      file_sha256(&path).is_some_and(|have| !have.eq_ignore_ascii_case(&manifest.dll.sha256))
   });
   let exe_outdated = manifest
      .exe
      .as_ref()
      .filter(|asset| valid_asset(asset))
      .is_some_and(|asset| {
         installed_launcher_path().is_some_and(|path| {
            file_sha256(&path).is_some_and(|have| !have.eq_ignore_ascii_case(&asset.sha256))
         })
      });
   let plugins_outdated = phoenix_runtime::state().is_some_and(|state| {
      let dir = state.plugins_dir();
      manifest.plugins.iter().any(|(name, asset)| {
         let Some(stem) = name.strip_suffix(".js") else {
            return false;
         };
         !name.contains(['/', '\\'])
            && !name.contains("..")
            && !dir.join(format!("{stem}.wasm")).is_file()
            && valid_asset(asset)
            && file_sha256(&dir.join(name))
               .is_none_or(|have| !have.eq_ignore_ascii_case(&asset.sha256))
      })
   });

   if !dll_outdated && !exe_outdated && !plugins_outdated {
      if manual {
         phoenix_ui_desktop::toast("Eucord is up to date.");
      }
      return Some(Status::UpToDate);
   }

   let notes = manifest
      .notes
      .as_deref()
      .map(str::trim)
      .filter(|s| !s.is_empty())
      .map(str::to_owned);

   let should_notify = {
      let mut last = NOTIFIED_VERSION
         .lock()
         .unwrap_or_else(PoisonError::into_inner);
      if manual || last.as_deref() != Some(version.as_str()) {
         *last = Some(version.clone());
         true
      } else {
         false
      }
   };
   if should_notify {
      let mut body = notes
         .as_deref()
         .map_or_else(String::new, |text| format!("{text}\n"));
      body.push_str("Restart Discord to download and install the update (SHA-256 verified).");

      let title = format!("Eucord v{version} available");
      let notice = Notice {
         source:    "Eucord".to_owned(),
         title:     title.clone(),
         body:      Some(body.clone()),
         accent:    Some(EMERALD),
         duration:  None,
         pressable: false,
         picture:   None,
         actions:   vec![NoticeAction::new(
            "Update & Restart",
            true,
            crate::restart_after_update,
         )],
      };
      if notices::show_when_ready(notice, Duration::from_secs(60)).is_none() {
         phoenix_ui_desktop::notify(&title, Some(&body));
      }
   }
   Some(Status::Available { version, notes })
}
