//! The first-launch modal: how the launcher starts Sunbird, saved to
//! `launcher.conf` however it is closed. A modal hook that installed but never
//! draws is a silent failure only this notices, so a modal that stays undrawn
//! hands over to [`crate::recovery`].

use std::{
   sync::{
      Arc,
      atomic::{
         AtomicBool,
         AtomicU64,
         Ordering,
      },
   },
   thread,
   time::{
      Duration,
      Instant,
   },
};

use phoenix_runtime::discord;

use crate::{
   config::{
      self,
      LauncherConfig,
   },
   modal::{
      self,
      ModalSection,
      PageModalSpec,
   },
};

/// How long Discord's window may take to draw its first frame after sign-in.
const WINDOW_WAIT: Duration = Duration::from_secs(12);
/// How long an opened modal may take to reach a frame.
const RENDER_WAIT: Duration = Duration::from_secs(5);

static PAGE: AtomicU64 = AtomicU64::new(0);
static ANSWERED: AtomicBool = AtomicBool::new(false);

/// Shows the modal once Discord draws, on a thread of its own.
pub fn start() {
   let _ = thread::Builder::new()
      .name("sunbird-onboarding".to_owned())
      .spawn(run);
}

fn run() {
   // Without the overlay hook the macOS panel fallback draws it, and nothing
   // would ever mark the window seen. The sign-in screen draws no workspace,
   // so the window wait starts once Discord has a session.
   if modal::hooked() {
      while !discord::signed_in() {
         thread::sleep(Duration::from_millis(250));
      }
      let deadline = Instant::now() + Duration::from_secs(60);
      while !modal::window_seen() && Instant::now() < deadline {
         thread::sleep(Duration::from_millis(150));
      }
      if !modal::window_seen() {
         log::warn!("onboarding: overlay hook did not fire within 60s; skipping welcome modal (Settings -> Eucord remains active)");
         let _ = config::update(|c| c.onboarded = true);
         return;
      }
   }
   open();
   thread::sleep(RENDER_WAIT);
   if modal::rendered() || ANSWERED.load(Ordering::Acquire) {
      return;
   }
   modal::close_page(PAGE.load(Ordering::Acquire));
   log::warn!("onboarding: welcome modal did not render; continuing without recovery popup");
   let _ = config::update(|c| c.onboarded = true);
}

fn open() {
   let id = modal::open_page_closing(spec(), Some(Arc::new(finish)));
   PAGE.store(id, Ordering::Release);
}

fn spec() -> PageModalSpec {
   let config = config::load();
   let switch =
      |id: &str, label: &str, description: &str, checked, set: fn(&mut LauncherConfig, bool)| {
         ModalSection::Switch {
            id: id.to_owned(),
            label: label.to_owned(),
            description: Some(description.to_owned()),
            checked,
            on_toggle: Arc::new(move |on| toggle(|config| set(config, on))),
         }
      };
   PageModalSpec {
      title:    "Welcome to Eucord".to_owned(),
      sections: vec![
         ModalSection::Text {
            title: None,
            text:  "Eucord is running inside Discord. You can manage plugins, themes, and \
                    settings any time in User Settings -> Eucord."
               .to_owned(),
         },
         switch(
            "sunbird-onboard-auto-start",
            "Start Eucord on login",
            "Open Discord with Eucord when you sign in to your computer.",
            config.auto_start,
            |config, on| config.auto_start = on,
         ),
      ],
      frames:   Vec::new(),
   }
}

fn toggle(change: impl FnOnce(&mut LauncherConfig)) {
   config::update(change);
   config::save_or_report();
   if !modal::replace_page(PAGE.load(Ordering::Acquire), spec()) {
      // An `AppKit` panel can't be rebuilt in place, so it is reopened with
      // the new state; closing the old one saves it, which is harmless.
      modal::close_page(PAGE.load(Ordering::Acquire));
      open();
   }
}

/// Saves the toggles with `onboarded` set, so the modal never returns.
fn finish() {
   ANSWERED.store(true, Ordering::Release);
   config::update(|config| config.onboarded = true);
   config::save_or_report();
}
