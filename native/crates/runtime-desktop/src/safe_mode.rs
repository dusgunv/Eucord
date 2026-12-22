//! Starts every plugin off for one start after two sessions in a row ended
//! badly, or when the tray asked for it. A session ends badly when Discord
//! exits within [`STEADY`] of starting or its window stops answering for
//! [`HUNG_POLLS`] polls, which covers crashes and the freezes users kill.

use std::{
   path::{
      Path,
      PathBuf,
   },
   sync::{
      OnceLock,
      atomic::{
         AtomicBool,
         Ordering,
      },
   },
   time::Duration,
};

use crate::os::{
   DesktopOs as _,
   Os,
};

/// Sessions in a row that ended badly before plugins start off.
const LIMIT: u32 = 2;

/// How long a session must run before it counts as healthy.
const STEADY: Duration = Duration::from_secs(60);

/// How often the window is checked for a freeze. Windows reports a window as
/// hung once it stops answering for 5 seconds.
const POLL: Duration = Duration::from_secs(5);

/// Hung polls in a row that count as a freeze.
const HUNG_POLLS: u32 = 2;

/// Sessions in a row that ended badly, as the last one left it.
const STREAK_FILE: &str = "unclean-starts";

/// Left by the tray's restart without plugins.
const ASKED_FILE: &str = "safe-mode-next";

/// Why this start keeps plugins off.
#[derive(Clone, Copy)]
pub enum Reason {
   Asked,
   Unclean,
}

static HOME: OnceLock<PathBuf> = OnceLock::new();
static REASON: OnceLock<Reason> = OnceLock::new();
static STREAK: OnceLock<u32> = OnceLock::new();
static QUARANTINED: OnceLock<Vec<String>> = OnceLock::new();
static WATCHING: AtomicBool = AtomicBool::new(false);

/// Decides safe mode and records this start as unclean before early native
/// libraries load. If the previous session ended badly while any native plugin
/// library was running, those plugins are disabled automatically so they cannot
/// trap Discord in a startup crash loop. Safe to call more than once.
pub fn decide(home: &Path) {
   if HOME.set(home.to_path_buf()).is_err() {
      return;
   }
   let asked = std::fs::remove_file(home.join(ASKED_FILE)).is_ok();
   let streak = std::fs::read_to_string(home.join(STREAK_FILE))
      .ok()
      .and_then(|text| text.trim().parse::<u32>().ok())
      .unwrap_or(0);
   let _ = STREAK.set(streak);
   if streak >= 1 {
      let names = phoenix_runtime::native::clear_running_in(home, None);
      if !names.is_empty() {
         if let Err(err) = phoenix_runtime::disable_plugins_in_file(home, &names) {
            log::warn!("safe mode: could not persist native plugin quarantine: {err}");
         } else {
            log::warn!(
               "safe mode: disabled native plugin(s) after previous unclean exit: {}",
               names.join(", ")
            );
         }
         let _ = QUARANTINED.set(names);
      }
   }
   let reason = if asked {
      Some(Reason::Asked)
   } else if streak >= LIMIT {
      Some(Reason::Unclean)
   } else {
      None
   };
   if let Some(reason) = reason {
      log::warn!("safe mode: plugins stay off this start ({streak} bad sessions in a row)");
      let _ = REASON.set(reason);
      phoenix_runtime::set_safe_mode(true);
   }
   write_streak(streak.saturating_add(1));
}

/// Counts this start as a bad session until it proves healthy, turns safe mode
/// on when it should be, and starts the clean-exit and freeze watcher.
pub fn begin(home: &Path) {
   decide(home);
   if WATCHING.swap(true, Ordering::AcqRel) {
      return;
   }
   let streak = STREAK.get().copied().unwrap_or(0);
   // SAFETY: `clean_exit` takes no locks and only writes a file.
   unsafe { atexit(clean_exit) };
   let _ = std::thread::Builder::new()
      .name("sunbird-safe-mode".to_owned())
      .spawn(move || watch(streak));
}

/// Native plugins automatically disabled on this start after an unclean exit.
pub fn quarantined() -> &'static [String] {
   QUARANTINED.get().map_or(&[], Vec::as_slice)
}

/// Why plugins are off this start, if they are.
pub fn reason() -> Option<Reason> {
   REASON.get().copied()
}

/// Restarts Discord with every plugin off for the next start only.
pub fn restart_without_plugins() {
   let Some(home) = HOME.get() else {
      return;
   };
   if let Err(err) = std::fs::write(home.join(ASKED_FILE), "") {
      phoenix_ui_desktop::toast(&format!("Couldn't restart without plugins: {err}"));
      return;
   }
   if let Err(err) = crate::recovery::restart() {
      let _ = std::fs::remove_file(home.join(ASKED_FILE));
      phoenix_ui_desktop::toast(&format!("Couldn't restart without plugins: {err}"));
   }
}

/// Clears the streak once the session is steady, and counts it as bad again
/// while the window is frozen.
fn watch(streak: u32) {
   std::thread::sleep(STEADY);
   write_streak(0);
   let (mut hung, mut frozen) = (0, false);
   loop {
      std::thread::sleep(POLL);
      hung = if Os::hung() { hung + 1 } else { 0 };
      if hung >= HUNG_POLLS && !frozen {
         log::warn!("safe mode: Discord's window stopped answering");
         write_streak(streak.saturating_add(1));
         frozen = true;
      } else if hung == 0 && frozen {
         log::info!("safe mode: Discord's window answers again");
         write_streak(0);
         frozen = false;
      }
   }
}

fn write_streak(streak: u32) {
   let Some(home) = HOME.get() else {
      return;
   };
   if let Err(err) = std::fs::write(home.join(STREAK_FILE), streak.to_string()) {
      log::warn!("safe mode: {STREAK_FILE}: {err}");
   }
}

/// A process that exits on its own ended well, however early.
extern "C" fn clean_exit() {
   write_streak(0);
}

unsafe extern "C" {
   fn atexit(callback: extern "C" fn()) -> i32;
}
