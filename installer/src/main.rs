#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{
   env,
   fs,
   io,
   path::{Path, PathBuf},
   process::Command,
   thread,
   time::{Duration, Instant},
};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

use serde::{Deserialize, Serialize};
use tao::{
   dpi::{LogicalSize, PhysicalPosition},
   event::{Event, WindowEvent},
   event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy},
   window::{Icon, Theme, WindowBuilder},
};
use wry::{WebContext, WebViewBuilder};

const EUCORD_EXE: &[u8] = include_bytes!("../../dist/eucord.exe");
const EUCORD_DLL: &[u8] = include_bytes!("../../dist/eucord.dll");
const LICENSE_TXT: &[u8] = include_bytes!("../../dist/LICENSE-EUPL-1.2.txt");
const NOTICE_TXT: &[u8] = include_bytes!("../../dist/NOTICE.txt");
const ELECTRON_PATCHER: &[u8] = include_bytes!("../../electron/patcher.js");
const ELECTRON_PRELOAD: &[u8] = include_bytes!("../../electron/preload.js");
const ELECTRON_RENDERER: &[u8] = include_bytes!("../../electron/renderer.js");
const LOGO_PNG: &[u8] = include_bytes!("../assets/logo.png");
const UI_HTML: &str = include_str!("ui.html");

const ELECTRON_INJECT_MARKER: &str = "// EUCORD-ELECTRON-INJECT-V2";
const ELECTRON_INJECT_INDEX: &str = "// EUCORD-ELECTRON-INJECT-V2\n\
try { require(require('path').join(process.env.LOCALAPPDATA || '', 'Eucord', 'electron', 'patcher.js')); } catch (e) { console.error('[Eucord]', e); }\n\
module.exports = require('./core.asar');\n";
const STOCK_CORE_INDEX: &str = "module.exports = require('./core.asar');\n";

include!(concat!(env!("OUT_DIR"), "/bundled_plugins.rs"));

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

enum UserEvent {
   Ipc(String),
   State(String),
   Log { level: &'static str, text: String },
   Done { ok: bool, message: String },
}

const fn default_true() -> bool {
   true
}

#[derive(Deserialize)]
#[serde(tag = "cmd", rename_all = "snake_case")]
enum Request {
   Scan,
   Install {
      target: String,
      launch: bool,
      #[serde(default)]
      install_plugins: bool,
      #[serde(default)]
      fix_stream: bool,
      #[serde(default = "default_true")]
      auto_update: bool,
   },
   Repair { target: String },
   Launch { target: String },
   Uninstall { target: Option<String> },
   OpenPlugins { target: String },
   OpenHome,
   OpenUrl { url: String },
}

#[derive(Serialize)]
struct AppState {
   version: &'static str,
   installed: bool,
   eucord_home: String,
   saved_target: Option<String>,
   dll_size_mb: String,
   plugin_bundle_count: usize,
   installs: Vec<DiscordInstall>,
}

#[derive(Serialize, Clone)]
struct DiscordInstall {
   id: String,
   label: String,
   flavor: &'static str,
   channel: &'static str,
   target_dir: String,
   app_dir: String,
   exe_name: String,
   version: String,
   installed_here: bool,
   is_channel_root: bool,
   fell_back_to_electron: bool,
   has_handoff: bool,
   locator_cached: bool,
   plugin_count: usize,
   running: bool,
   recommended: bool,
}

fn main() {
   let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
   let proxy = event_loop.create_proxy();

   let width = 810.0;
   let height = 520.0;
   let window = WindowBuilder::new()
      .with_title("Eucord Installer")
      .with_theme(Some(Theme::Dark))
      .with_inner_size(LogicalSize::new(width, height))
      .with_min_inner_size(LogicalSize::new(720.0, 460.0))
      .with_resizable(true)
      .with_window_icon(Some(build_icon()))
      .build(&event_loop)
      .expect("failed to create installer window");

   if let Some(monitor) = window.current_monitor().or_else(|| window.primary_monitor()) {
      let mon_size = monitor.size();
      let mon_pos = monitor.position();
      let win_size = window.outer_size();
      let x = mon_pos.x + (mon_size.width as i32 - win_size.width as i32).max(0) / 2;
      let y = mon_pos.y + (mon_size.height as i32 - win_size.height as i32).max(0) / 2;
      window.set_outer_position(PhysicalPosition::new(x, y));
   }

   let web_data = env::temp_dir().join("EucordInstaller-WebView2");
   let _ = fs::create_dir_all(&web_data);
   let mut web_context = WebContext::new(Some(web_data));

   let ipc_proxy = proxy.clone();
   let html = UI_HTML.replace("__LOGO_DATA_URI__", include_str!("../assets/logo.b64").trim());
   let webview = WebViewBuilder::with_web_context(&mut web_context)
      .with_html(html)
      .with_background_color((27, 26, 25, 255))
      .with_devtools(cfg!(debug_assertions))
      .with_ipc_handler(move |req| {
         let _ = ipc_proxy.send_event(UserEvent::Ipc(req.body().clone()));
      })
      .build(&window)
      .expect("failed to initialize WebView2");

   event_loop.run(move |event, _, control_flow| {
      *control_flow = ControlFlow::Wait;
      match event {
         Event::WindowEvent {
            event: WindowEvent::CloseRequested,
            ..
         } => *control_flow = ControlFlow::Exit,
         Event::UserEvent(UserEvent::Ipc(raw)) => {
            handle_ipc(&raw, proxy.clone());
         }
         Event::UserEvent(UserEvent::State(json)) => {
            let _ = webview.evaluate_script(&format!("window.__eucordState({json});"));
         }
         Event::UserEvent(UserEvent::Log { level, text }) => {
            if let Ok(encoded) = serde_json::to_string(&text) {
               let _ = webview.evaluate_script(&format!(
                  "window.__eucordLog({level:?}, {encoded});"
               ));
            }
         }
         Event::UserEvent(UserEvent::Done { ok, message }) => {
            if let Ok(encoded) = serde_json::to_string(&message) {
               let _ = webview.evaluate_script(&format!(
                  "window.__eucordDone({ok}, {encoded});"
               ));
            }
         }
         _ => {}
      }
   });
}

fn handle_ipc(raw: &str, proxy: EventLoopProxy<UserEvent>) {
   let Ok(req) = serde_json::from_str::<Request>(raw) else {
      send_log(&proxy, "err", "Received invalid UI command.");
      send_done(&proxy, false, "Could not start action.");
      return;
   };
   thread::spawn(move || match req {
      Request::Scan => {
         push_state(&proxy);
      }
      Request::Install {
         target,
         launch,
         install_plugins,
         fix_stream,
         auto_update,
      } => {
         let target_path = Path::new(&target);
         let res = if is_electron_target(target_path) {
            do_install_electron(&proxy, target_path, launch)
         } else {
            do_install_phoenix(
               &proxy,
               target_path,
               launch,
               false,
               install_plugins,
               fix_stream,
               auto_update,
            )
         };
         match res {
            Ok(msg) => {
               push_state(&proxy);
               send_done(&proxy, true, msg);
            }
            Err(err) => {
               send_log(&proxy, "err", format!("Install error: {err}"));
               push_state(&proxy);
               send_done(&proxy, false, err);
            }
         }
      }
      Request::Repair { target } => {
         let target_path = Path::new(&target);
         let res = if is_electron_target(target_path) {
            do_install_electron(&proxy, target_path, true)
         } else {
            do_install_phoenix(&proxy, target_path, true, true, true, false, true)
         };
         match res {
            Ok(msg) => {
               push_state(&proxy);
               send_done(&proxy, true, msg);
            }
            Err(err) => {
               send_log(&proxy, "err", format!("Repair error: {err}"));
               push_state(&proxy);
               send_done(&proxy, false, err);
            }
         }
      }
      Request::Launch { target } => {
         let target_path = Path::new(&target);
         let res = if is_electron_target(target_path) {
            do_launch_electron(&proxy, target_path)
         } else {
            do_launch_phoenix(&proxy, target_path)
         };
         match res {
            Ok(msg) => {
               push_state(&proxy);
               send_done(&proxy, true, msg);
            }
            Err(err) => {
               send_log(&proxy, "err", format!("Launch error: {err}"));
               send_done(&proxy, false, err);
            }
         }
      }
      Request::Uninstall { target } => {
         let res = match target.as_deref().map(Path::new) {
            Some(t) if is_electron_target(t) => do_uninstall_electron(&proxy, t),
            other => do_uninstall_phoenix(&proxy, other),
         };
         match res {
            Ok(msg) => {
               push_state(&proxy);
               send_done(&proxy, true, msg);
            }
            Err(err) => {
               send_log(&proxy, "err", format!("Uninstall error: {err}"));
               push_state(&proxy);
               send_done(&proxy, false, err);
            }
         }
      }
      Request::OpenPlugins { target } => {
         let target_path = Path::new(&target);
         if is_electron_target(target_path) {
            if let Ok(home) = eucord_home() {
               let dir = home.join("electron-data");
               let _ = fs::create_dir_all(&dir);
               open_in_explorer(&dir);
               send_log(&proxy, "info", format!("Opened Standard Discord data folder: {}", dir.display()));
            }
         } else if let Some(dir) = plugins_dir(target_path) {
            let _ = fs::create_dir_all(&dir);
            open_in_explorer(&dir);
            send_log(&proxy, "info", format!("Opened plugins folder: {}", dir.display()));
         }
      }
      Request::OpenHome => {
         if let Ok(home) = eucord_home() {
            let _ = fs::create_dir_all(&home);
            open_in_explorer(&home);
            send_log(&proxy, "info", format!("Opened install folder: {}", home.display()));
         }
      }
      Request::OpenUrl { url } => {
         let allowed = url == "https://github.com/dusgunv/Eucord"
            || url.starts_with("https://github.com/dusgunv/Eucord/");
         if allowed && !url.chars().any(|c| c.is_whitespace() || c.is_control()) {
            let _ = Command::new("rundll32")
               .args(["url.dll,FileProtocolHandler", &url])
               .spawn();
         }
      }
   });
}

fn send_log(proxy: &EventLoopProxy<UserEvent>, level: &'static str, text: impl Into<String>) {
   let _ = proxy.send_event(UserEvent::Log {
      level,
      text: text.into(),
   });
}

fn send_done(proxy: &EventLoopProxy<UserEvent>, ok: bool, message: impl Into<String>) {
   let _ = proxy.send_event(UserEvent::Done {
      ok,
      message: message.into(),
   });
}

fn push_state(proxy: &EventLoopProxy<UserEvent>) {
   if let Ok(json) = serde_json::to_string(&scan_state()) {
      let _ = proxy.send_event(UserEvent::State(json));
   }
}

fn local_appdata() -> Result<PathBuf, String> {
   env::var_os("LOCALAPPDATA")
      .filter(|v| !v.is_empty())
      .map(PathBuf::from)
      .ok_or_else(|| "LOCALAPPDATA environment variable not found.".to_owned())
}

fn roaming_appdata() -> Option<PathBuf> {
   env::var_os("APPDATA")
      .filter(|v| !v.is_empty())
      .map(PathBuf::from)
}

fn eucord_home() -> Result<PathBuf, String> {
   Ok(local_appdata()?.join("Eucord"))
}

fn is_electron_target(path: &Path) -> bool {
   path
      .file_name()
      .is_some_and(|n| n.to_string_lossy().starts_with("app-"))
      && path.join("resources").join("app.asar").is_file()
}

fn find_electron_core_indexes(app_dir: &Path) -> Vec<PathBuf> {
   let mut out = Vec::new();
   let mut scan_modules = |modules_dir: &Path| {
      let Ok(entries) = fs::read_dir(modules_dir) else {
         return;
      };
      for entry in entries.flatten() {
         let name = entry.file_name().to_string_lossy().into_owned();
         if name.starts_with("discord_desktop_core") {
            let idx = entry.path().join("discord_desktop_core").join("index.js");
            if idx.is_file() {
               out.push(idx);
            }
         }
      }
   };
   scan_modules(&app_dir.join("modules"));

   if let Some(roaming) = roaming_appdata() {
      let ver = app_dir
         .file_name()
         .and_then(|n| n.to_str())
         .and_then(|s| s.strip_prefix("app-"))
         .unwrap_or("");
      let lower = app_dir.to_string_lossy().to_ascii_lowercase();
      let roaming_folder = if lower.contains("discordcanary") {
         "discordcanary"
      } else if lower.contains("discordptb") {
         "discordptb"
      } else {
         "discord"
      };
      if !ver.is_empty() {
         scan_modules(&roaming.join(roaming_folder).join(ver).join("modules"));
      }
   }
   out
}

fn is_electron_patched(app_dir: &Path) -> bool {
   find_electron_core_indexes(app_dir).iter().any(|p| {
      fs::read_to_string(p)
         .map(|s| s.contains(ELECTRON_INJECT_MARKER))
         .unwrap_or(false)
   })
}

fn newest_electron_build(root: &Path) -> Option<(String, PathBuf)> {
   let mut found: Vec<(Vec<u64>, String, PathBuf)> = Vec::new();
   let entries = fs::read_dir(root).ok()?;
   for entry in entries.flatten() {
      let path = entry.path();
      if !path.is_dir() {
         continue;
      }
      let name = entry.file_name().to_string_lossy().into_owned();
      let Some(ver) = name.strip_prefix("app-") else {
         continue;
      };
      if path.join("resources").join("app.asar").is_file() {
         let key = ver.split('.').map(|p| p.parse::<u64>().unwrap_or(0)).collect();
         found.push((key, ver.to_owned(), path));
      }
   }
   found.sort_by(|a, b| a.0.cmp(&b.0));
   found.pop().map(|(_, ver, path)| (ver, path))
}

fn scan_state() -> AppState {
   let local = local_appdata().unwrap_or_default();
   let home = local.join("Eucord");
   let phoenix_installed = home.join("eucord.exe").is_file() && home.join("eucord.dll").is_file();
   let electron_installed = home.join("electron").join("patcher.js").is_file();
   let saved_target = fs::read_to_string(home.join("discord.txt"))
      .ok()
      .map(|s| s.trim().to_owned())
      .filter(|s| !s.is_empty());

   let running_exes = list_running_exes();
   let backup_locators = home.join("locators.json").is_file();
   let mut installs = Vec::new();

   // 1) Standalone DiscordPhoenix\app
   let standalone = local.join("DiscordPhoenix").join("app");
   if let Some(exe) = find_phoenix_exe(&standalone) {
      let exe_name = exe.file_name().unwrap_or_default().to_string_lossy().into_owned();
      let data = local.join("DiscordPhoenix").join("eucord");
      let installed_here = phoenix_installed
         && saved_target
            .as_deref()
            .is_some_and(|s| s.eq_ignore_ascii_case(&standalone.to_string_lossy()));
      installs.push(DiscordInstall {
         id: "phoenix-standalone".to_owned(),
         label: "Discord Phoenix (Standalone)".to_owned(),
         flavor: "phoenix",
         channel: "standalone",
         target_dir: standalone.to_string_lossy().into_owned(),
         app_dir: standalone.to_string_lossy().into_owned(),
         exe_name: exe_name.clone(),
         version: "Phoenix Standalone".to_owned(),
         installed_here,
         is_channel_root: false,
         fell_back_to_electron: false,
         has_handoff: false,
         locator_cached: backup_locators
            || home.join("locators-DiscordPhoenix.json").is_file()
            || data.join("locators.json").is_file(),
         plugin_count: count_plugins(&data.join("plugins")),
         running: running_exes.contains(&exe_name.to_ascii_lowercase()),
         recommended: true,
      });
   }

   let channels = [
      ("Discord", "Discord", "stable", "Discord.exe"),
      ("DiscordPTB", "Discord PTB", "ptb", "DiscordPTB.exe"),
      ("DiscordCanary", "Discord Canary", "canary", "DiscordCanary.exe"),
   ];

   // 2) Discord Phoenix channel installs
   for (folder, base_label, channel, default_exe) in channels {
      let root = local.join(folder);
      if !root.is_dir() {
         continue;
      }
      if let Some((ver, app_dir)) = newest_phoenix_build(&root) {
         let exe_name = find_phoenix_exe(&app_dir)
            .and_then(|p| p.file_name().map(|n| n.to_string_lossy().into_owned()))
            .unwrap_or_else(|| default_exe.to_owned());
         let settings = fs::read_to_string(root.join("launcher_settings.toml")).unwrap_or_default();
         let fell_back = settings.contains("distribution = \"app\"")
            || settings.contains("distribution=\"app\"");
         let has_handoff = root.join("install-state").join("handoff.toml").is_file();
         let data = channel_data_dir(&root).join("eucord");
         let installed_here = phoenix_installed
            && saved_target
               .as_deref()
               .is_some_and(|s| s.eq_ignore_ascii_case(&root.to_string_lossy()));
         installs.push(DiscordInstall {
            id: format!("phoenix-{channel}"),
            label: format!("{base_label} (Phoenix)"),
            flavor: "phoenix",
            channel,
            target_dir: root.to_string_lossy().into_owned(),
            app_dir: app_dir.to_string_lossy().into_owned(),
            exe_name: exe_name.clone(),
            version: ver,
            installed_here,
            is_channel_root: true,
            fell_back_to_electron: fell_back,
            has_handoff,
            locator_cached: backup_locators
               || home.join(format!("locators-{folder}.json")).is_file()
               || data.join("locators.json").is_file(),
            plugin_count: count_plugins(&data.join("plugins")),
            running: running_exes.contains(&exe_name.to_ascii_lowercase()),
            recommended: channel == "stable" && installs.is_empty(),
         });
      }

      // 3) Standard Electron Discord channel installs
      if let Some((ver, app_dir)) = newest_electron_build(&root) {
         let patched = electron_installed && is_electron_patched(&app_dir);
         installs.push(DiscordInstall {
            id: format!("electron-{channel}"),
            label: format!("{base_label} (Standard)"),
            flavor: "electron",
            channel,
            target_dir: app_dir.to_string_lossy().into_owned(),
            app_dir: app_dir.to_string_lossy().into_owned(),
            exe_name: default_exe.to_owned(),
            version: ver,
            installed_here: patched,
            is_channel_root: false,
            fell_back_to_electron: false,
            has_handoff: false,
            locator_cached: true,
            plugin_count: BUNDLED_PLUGINS.len(),
            running: running_exes.contains(&default_exe.to_ascii_lowercase()),
            recommended: false,
         });
      }
   }

   if !installs.iter().any(|i| i.recommended) {
      if let Some(first) = installs.first_mut() {
         first.recommended = true;
      }
   }

   let any_installed = phoenix_installed || installs.iter().any(|i| i.installed_here);
   let dll_size_mb = format!("{:.1} MB", EUCORD_DLL.len() as f64 / (1024.0 * 1024.0));
   AppState {
      version: env!("CARGO_PKG_VERSION"),
      installed: any_installed,
      eucord_home: home.to_string_lossy().into_owned(),
      saved_target,
      dll_size_mb,
      plugin_bundle_count: BUNDLED_PLUGINS.len(),
      installs,
   }
}

fn do_install_electron(
   proxy: &EventLoopProxy<UserEvent>,
   app_dir: &Path,
   launch: bool,
) -> Result<String, String> {
   if !app_dir.is_dir() {
      return Err(format!("Discord app folder not found: {}", app_dir.display()));
   }
   let indexes = find_electron_core_indexes(app_dir);
   if indexes.is_empty() {
      return Err(format!(
         "Could not find discord_desktop_core/index.js for {}. Launch Discord once first so it downloads its core module.",
         app_dir.display()
      ));
   }

   let exe_name = exe_name_for_target(app_dir);
   if list_running_exes().iter().any(|e| e.eq_ignore_ascii_case(exe_name)) {
      send_log(proxy, "info", format!("Stopping running {exe_name}..."));
      stop_and_wait(exe_name, Duration::from_secs(6));
   }

   let home = eucord_home()?;
   let electron_dir = home.join("electron");
   fs::create_dir_all(&electron_dir)
      .map_err(|e| format!("Failed to create {}: {e}", electron_dir.display()))?;

   send_log(proxy, "info", format!("Writing Eucord Standard Discord core to {}...", electron_dir.display()));
   fs::write(electron_dir.join("patcher.js"), ELECTRON_PATCHER)
      .map_err(|e| format!("Failed to write patcher.js: {e}"))?;
   fs::write(electron_dir.join("preload.js"), ELECTRON_PRELOAD)
      .map_err(|e| format!("Failed to write preload.js: {e}"))?;
   fs::write(electron_dir.join("renderer.js"), ELECTRON_RENDERER)
      .map_err(|e| format!("Failed to write renderer.js: {e}"))?;
   fs::write(electron_dir.join("logo.png"), LOGO_PNG)
      .map_err(|e| format!("Failed to write logo.png: {e}"))?;
   let _ = fs::write(home.join("LICENSE-EUPL-1.2.txt"), LICENSE_TXT);
   let _ = fs::write(home.join("NOTICE.txt"), NOTICE_TXT);

   for idx in &indexes {
      fs::write(idx, ELECTRON_INJECT_INDEX)
         .map_err(|e| format!("Failed to patch {}: {e}", idx.display()))?;
      send_log(proxy, "ok", format!("Patched {}", idx.display()));
   }

   if launch {
      let _ = do_launch_electron(proxy, app_dir)?;
      return Ok("Eucord installed for Standard Discord and launched! Press Ctrl+Shift+E or click the Eucord cat button.".to_owned());
   }
   Ok("Eucord installed for Standard Discord!".to_owned())
}

fn do_launch_electron(proxy: &EventLoopProxy<UserEvent>, app_dir: &Path) -> Result<String, String> {
   let exe_name = exe_name_for_target(app_dir);
   send_log(proxy, "info", format!("Launching Standard {exe_name}..."));
   let root = app_dir.parent().unwrap_or(app_dir);
   let update_exe = root.join("Update.exe");
   let direct_exe = app_dir.join(exe_name);
   if update_exe.is_file() {
      let mut cmd = Command::new(&update_exe);
      cmd.args(["--processStart", exe_name]);
      #[cfg(windows)]
      cmd.creation_flags(CREATE_NO_WINDOW);
      cmd.spawn().map_err(|e| format!("Failed to launch via Update.exe: {e}"))?;
   } else if direct_exe.is_file() {
      Command::new(&direct_exe)
         .spawn()
         .map_err(|e| format!("Failed to launch {exe_name}: {e}"))?;
   } else {
      return Err(format!("Could not find {exe_name} in {}", app_dir.display()));
   }
   send_log(proxy, "ok", format!("Launched {exe_name}."));
   Ok("Launching Standard Discord with Eucord.".to_owned())
}

fn do_uninstall_electron(proxy: &EventLoopProxy<UserEvent>, app_dir: &Path) -> Result<String, String> {
   let exe_name = exe_name_for_target(app_dir);
   if list_running_exes().iter().any(|e| e.eq_ignore_ascii_case(exe_name)) {
      send_log(proxy, "info", format!("Stopping running {exe_name}..."));
      stop_and_wait(exe_name, Duration::from_secs(5));
   }
   for idx in find_electron_core_indexes(app_dir) {
      let _ = fs::write(&idx, STOCK_CORE_INDEX);
      send_log(proxy, "ok", format!("Restored {}", idx.display()));
   }
   if let Ok(home) = eucord_home() {
      let _ = fs::remove_dir_all(home.join("electron"));
   }
   send_log(proxy, "ok", "Removed Eucord from Standard Discord. Your saved themes and badges were kept.");
   Ok("Eucord uninstalled from Standard Discord.".to_owned())
}

fn newest_phoenix_build(root: &Path) -> Option<(String, PathBuf)> {
   let mut found: Vec<(Vec<u64>, String, PathBuf)> = Vec::new();
   let entries = fs::read_dir(root).ok()?;
   for entry in entries.flatten() {
      let path = entry.path();
      if !path.is_dir() {
         continue;
      }
      let name = entry.file_name().to_string_lossy().into_owned();
      let Some(ver) = name.strip_prefix("phoenix-") else {
         continue;
      };
      if find_phoenix_exe(&path).is_some() {
         let key = ver.split('.').map(|p| p.parse::<u64>().unwrap_or(0)).collect();
         found.push((key, ver.to_owned(), path));
      }
   }
   found.sort_by(|a, b| a.0.cmp(&b.0));
   found.pop().map(|(_, ver, path)| (ver, path))
}

fn find_phoenix_exe(dir: &Path) -> Option<PathBuf> {
   let has_marker =
      dir.join("discord_media.exe").is_file() || dir.join("discord-packaging.json").is_file();
   if !has_marker {
      return None;
   }
   for name in ["Discord.exe", "DiscordPhoenix.exe", "DiscordCanary.exe", "DiscordPTB.exe"] {
      let candidate = dir.join(name);
      if candidate.is_file() {
         return Some(candidate);
      }
   }
   None
}

fn phoenix_data_dir(root: &Path) -> Option<PathBuf> {
   let name = root.file_name()?;
   let mut sibling = name.to_os_string();
   sibling.push("-PhoenixData");
   Some(root.with_file_name(sibling))
}

fn channel_data_dir(root: &Path) -> PathBuf {
   if let Some(sibling) = phoenix_data_dir(root) {
      if sibling.is_dir() || !root.join("phoenix").is_dir() {
         return sibling;
      }
   }
   root.join("phoenix")
}

fn data_dir_for(target: &Path) -> Option<PathBuf> {
   if target.join("Update.exe").is_file() || newest_phoenix_build(target).is_some() {
      return Some(channel_data_dir(target).join("eucord"));
   }
   if let Some(parent) = target.parent() {
      if target.file_name().is_some_and(|n| n.to_string_lossy().starts_with("phoenix-")) {
         return Some(channel_data_dir(parent).join("eucord"));
      }
      return Some(parent.join("eucord"));
   }
   None
}

fn plugins_dir(target: &Path) -> Option<PathBuf> {
   Some(data_dir_for(target)?.join("plugins"))
}

fn count_plugins(dir: &Path) -> usize {
   let Ok(entries) = fs::read_dir(dir) else {
      return 0;
   };
   entries
      .flatten()
      .filter(|e| {
         let p = e.path();
         p.is_dir()
            || p.extension()
               .and_then(|x| x.to_str())
               .is_some_and(|x| matches!(x.to_ascii_lowercase().as_str(), "wasm" | "js" | "mjs" | "zip"))
      })
      .count()
}

fn exe_name_for_target(target: &Path) -> &'static str {
   let lower = target.to_string_lossy().to_ascii_lowercase();
   if lower.contains("discordcanary") {
      "DiscordCanary.exe"
   } else if lower.contains("discordptb") {
      "DiscordPTB.exe"
   } else {
      "Discord.exe"
   }
}

fn list_running_exes() -> Vec<String> {
   let mut cmd = Command::new("tasklist");
   cmd.args(["/FO", "CSV", "/NH"]);
   #[cfg(windows)]
   cmd.creation_flags(CREATE_NO_WINDOW);
   let Ok(out) = cmd.output() else {
      return Vec::new();
   };
   String::from_utf8_lossy(&out.stdout)
      .lines()
      .filter_map(|line| {
         let stripped = line.strip_prefix('"')?;
         let end = stripped.find('"')?;
         Some(stripped[..end].to_ascii_lowercase())
      })
      .collect()
}

fn stop_process(image: &str) {
   let mut cmd = Command::new("taskkill");
   cmd.args(["/IM", image, "/F", "/T"]);
   #[cfg(windows)]
   cmd.creation_flags(CREATE_NO_WINDOW);
   let _ = cmd.output();
}

fn stop_and_wait(image: &str, timeout: Duration) -> bool {
   let needle = image.to_ascii_lowercase();
   stop_process(image);
   let start = Instant::now();
   let half = timeout / 2;
   let mut retried = false;
   loop {
      if !list_running_exes().contains(&needle) {
         return true;
      }
      let elapsed = start.elapsed();
      if elapsed >= timeout {
         return false;
      }
      if !retried && elapsed >= half {
         stop_process(image);
         retried = true;
      }
      thread::sleep(Duration::from_millis(150).min(timeout.saturating_sub(elapsed)));
   }
}

fn set_conf_key(conf: &Path, key: &str, value: &str, overwrite: bool) -> io::Result<bool> {
   let current = fs::read_to_string(conf).unwrap_or_default();
   let prefix = format!("{key}=");
   let mut found = false;
   let mut changed = false;
   let mut lines = Vec::new();
   for line in current.lines() {
      if let Some(existing) = line.trim_start().strip_prefix(&prefix) {
         found = true;
         if overwrite && existing.trim() != value {
            lines.push(format!("{key}={value}"));
            changed = true;
         } else {
            lines.push(line.to_owned());
         }
      } else {
         lines.push(line.to_owned());
      }
   }
   if !found {
      lines.push(format!("{key}={value}"));
      changed = true;
   }
   if changed {
      fs::write(conf, format!("{}\n", lines.join("\n")))?;
   }
   Ok(changed)
}

fn write_atomic_replace(dest: &Path, bytes: &[u8]) -> io::Result<()> {
   let name = dest
      .file_name()
      .map(|n| n.to_string_lossy().into_owned())
      .unwrap_or_else(|| "file".to_owned());
   let tmp = dest.with_file_name(format!("{name}.new.{}", std::process::id()));
   fs::write(&tmp, bytes)?;
   if let Err(err) = fs::rename(&tmp, dest) {
      if dest.exists() {
         let old = dest.with_file_name(format!("{name}.old"));
         let _ = fs::remove_file(&old);
         if fs::rename(dest, &old).is_ok() {
            if let Err(err2) = fs::rename(&tmp, dest) {
               let _ = fs::rename(&old, dest);
               let _ = fs::remove_file(&tmp);
               return Err(err2);
            }
            let _ = fs::remove_file(&old);
            return Ok(());
         }
      }
      let _ = fs::remove_file(&tmp);
      return Err(err);
   }
   Ok(())
}

fn reset_phoenix_markers(proxy: &EventLoopProxy<UserEvent>, target: &Path, clear_notice: bool) {
   let root = if target.file_name().is_some_and(|n| n.to_string_lossy().starts_with("phoenix-")) {
      target.parent().unwrap_or(target)
   } else {
      target
   };
   if root.join("Update.exe").is_file() || newest_phoenix_build(root).is_some() {
      let settings = root.join("launcher_settings.toml");
      let current = fs::read_to_string(&settings).unwrap_or_default();
      let mut replaced = false;
      let mut lines = Vec::new();
      for line in current.lines() {
         let trimmed = line.trim();
         if trimmed.starts_with("distribution") && trimmed["distribution".len()..].trim_start().starts_with('=') {
            lines.push(r#"distribution = "phoenix""#.to_owned());
            replaced = true;
         } else {
            lines.push(line.to_owned());
         }
      }
      if !replaced {
         lines.push(r#"distribution = "phoenix""#.to_owned());
      }
      let next = format!("{}\n", lines.join("\n"));
      if next != current && fs::write(&settings, next).is_ok() {
         send_log(proxy, "ok", r#"Set launcher_settings.toml -> distribution = "phoenix"."#);
      }
      let handoff = root.join("install-state").join("handoff.toml");
      if handoff.is_file() && fs::remove_file(&handoff).is_ok() {
         send_log(proxy, "ok", "Removed stale fallback marker (handoff.toml).");
      }
      let boot_state = root.join("phoenix").join("boot-state");
      if boot_state.is_file() && fs::remove_file(&boot_state).is_ok() {
         send_log(proxy, "ok", "Reset Phoenix boot-state counter.");
      }
      if let Some(phoenix_data) = phoenix_data_dir(root) {
         let new_boot = phoenix_data.join("boot-state");
         if new_boot.is_file() && fs::remove_file(&new_boot).is_ok() {
            send_log(proxy, "ok", "Reset Discord-PhoenixData boot-state counter.");
         }
      }
   }
   if clear_notice {
      if let Some(data) = data_dir_for(target) {
         let _ = fs::remove_file(data.join("unclean-starts"));
         let _ = fs::remove_file(data.join("ready-notice.shown"));
         send_log(proxy, "info", "Reset safe-mode counter (unclean-starts).");
      }
   }
}

fn do_install_phoenix(
   proxy: &EventLoopProxy<UserEvent>,
   target: &Path,
   launch: bool,
   repair: bool,
   install_plugins: bool,
   fix_stream: bool,
   auto_update: bool,
) -> Result<String, String> {
   if !target.exists() {
      return Err(format!("Target folder not found: {}", target.display()));
   }
   let home = eucord_home()?;
   fs::create_dir_all(&home).map_err(|e| format!("Failed to create {}: {e}", home.display()))?;

   if list_running_exes().iter().any(|e| e == "eucord.exe") {
      send_log(proxy, "info", "Stopping running eucord.exe...");
      stop_and_wait("eucord.exe", Duration::from_secs(3));
   }

   let exe_name = exe_name_for_target(target);
   if list_running_exes().iter().any(|e| e.eq_ignore_ascii_case(exe_name)) {
      send_log(proxy, "info", format!("Stopping running {exe_name}..."));
      stop_and_wait(exe_name, Duration::from_secs(6));
   }

   let _ = fs::remove_file(home.join("eucord.dll.old"));
   let _ = fs::remove_file(home.join("eucord.exe.old"));

   send_log(proxy, "info", format!("Copying files to {}...", home.display()));
   let exe_path = home.join("eucord.exe");
   let dll_path = home.join("eucord.dll");

   write_atomic_replace(&exe_path, EUCORD_EXE)
      .map_err(|e| format!("Failed to write eucord.exe: {e}"))?;

   if let Err(first_err) = write_atomic_replace(&dll_path, EUCORD_DLL) {
      send_log(proxy, "warn", format!("eucord.dll is in use; stopping {exe_name} and retrying..."));
      stop_and_wait(exe_name, Duration::from_secs(4));
      write_atomic_replace(&dll_path, EUCORD_DLL)
         .map_err(|e| format!("Failed to write eucord.dll ({first_err} / {e})"))?;
   }
   let _ = fs::write(home.join("LICENSE-EUPL-1.2.txt"), LICENSE_TXT);
   let _ = fs::write(home.join("NOTICE.txt"), NOTICE_TXT);
   send_log(proxy, "ok", "Installed eucord.exe and eucord.dll.");

   reset_phoenix_markers(proxy, target, true);

   if install_plugins {
      if let Some(pdir) = plugins_dir(target) {
         if fs::create_dir_all(&pdir).is_ok() {
            // Clean out legacy pre-v2.0 Sunbird/Vencord/RAT plugins (.wasm and old .js)
            // so only the clean v2.0 original Eucord plugin suite runs without clutter or errors.
            let mut removed = 0usize;
            if let Ok(entries) = fs::read_dir(&pdir) {
               for entry in entries.flatten() {
                  let path = entry.path();
                  if !path.is_file() {
                     continue;
                  }
                  let name = entry.file_name().to_string_lossy().to_string();
                  let is_legacy = name.ends_with(".wasm")
                     || name == "GetAllBadges.plugin.js"
                     || name == "account-security-shield.js"
                     || name == "link-inspector.js"
                     || (name.ends_with(".js") && !name.starts_with("eucord-"));
                  if is_legacy && fs::remove_file(&path).is_ok() {
                     removed += 1;
                  }
               }
            }
            if removed > 0 {
               send_log(proxy, "info", format!("Cleaned {removed} legacy/outdated plugin file(s)."));
            }
            let mut written = 0usize;
            for (name, bytes) in BUNDLED_PLUGINS {
               if fs::write(pdir.join(name), bytes).is_ok() {
                  written += 1;
               }
            }
            send_log(proxy, "ok", format!("Installed {written} original Eucord plugins."));
         }
      }
   }

   if let Some(data) = data_dir_for(target) {
      let _ = fs::create_dir_all(&data);
      let conf = data.join("launcher.conf");
      if fix_stream && set_conf_key(&conf, "disable_hevc_av1", "true", true).is_ok() {
         send_log(proxy, "ok", "Stream fix enabled (H.265/AV1 disabled).");
      }
      if !repair {
         let val = if auto_update { "true" } else { "false" };
         if set_conf_key(&conf, "auto_update", val, true).is_ok() {
            send_log(proxy, "info", format!("Automatic updates set to {val}."));
         }
      } else if auto_update && matches!(set_conf_key(&conf, "auto_update", "true", false), Ok(true)) {
         send_log(proxy, "info", "Automatic updates enabled in launcher.conf.");
      }
   }

   send_log(proxy, "info", "Updating shortcuts and target configuration...");
   let mut cmd = Command::new(&exe_path);
   cmd.arg("--discord").arg(target).arg("--install-only").arg("--no-prompt");
   #[cfg(windows)]
   cmd.creation_flags(CREATE_NO_WINDOW);
   let output = cmd.output().map_err(|e| format!("Failed to run eucord.exe: {e}"))?;
   if !output.status.success() {
      let stderr = String::from_utf8_lossy(&output.stderr).trim().to_owned();
      return Err(if stderr.is_empty() {
         format!("eucord.exe exited with {}", output.status)
      } else {
         stderr
      });
   }
   send_log(proxy, "ok", "Desktop and Start Menu shortcuts updated for Eucord.");

   if launch {
      send_log(proxy, "info", "Launching Discord Phoenix with Eucord...");
      let mut run = Command::new(&exe_path);
      run.arg("--discord").arg(target).arg("--no-prompt").arg("--force-restart").arg("--no-update");
      #[cfg(windows)]
      run.creation_flags(CREATE_NO_WINDOW);
      let mut child = run.spawn().map_err(|e| format!("Failed to launch Discord: {e}"))?;
      thread::sleep(Duration::from_millis(400));
      if let Ok(Some(status)) = child.try_wait() {
         if !status.success() {
            return Err(format!("eucord.exe exited unexpectedly ({status})."));
         }
      }
      return Ok("Eucord installed for Discord Phoenix and launched.".to_owned());
   }

   if repair {
      Ok("Repair complete. You can now launch Discord Phoenix with Eucord.".to_owned())
   } else {
      Ok("Eucord installed for Discord Phoenix.".to_owned())
   }
}

fn do_launch_phoenix(proxy: &EventLoopProxy<UserEvent>, target: &Path) -> Result<String, String> {
   let home = eucord_home()?;
   let exe_path = home.join("eucord.exe");
   if !exe_path.is_file() || !home.join("eucord.dll").is_file() {
      return Err("Eucord for Phoenix is not installed yet. Click 'Install' first.".to_owned());
   }
   reset_phoenix_markers(proxy, target, false);
   send_log(proxy, "info", "Launching Discord Phoenix with Eucord...");
   let mut run = Command::new(&exe_path);
   run.arg("--discord").arg(target).arg("--no-prompt").arg("--force-restart");
   #[cfg(windows)]
   run.creation_flags(CREATE_NO_WINDOW);
   run.spawn().map_err(|e| format!("Failed to launch eucord.exe: {e}"))?;
   send_log(proxy, "ok", "Launch command sent.");
   Ok("Launching Discord Phoenix.".to_owned())
}

fn do_uninstall_phoenix(proxy: &EventLoopProxy<UserEvent>, target: Option<&Path>) -> Result<String, String> {
   let home = eucord_home()?;
   if list_running_exes().iter().any(|e| e == "eucord.exe") {
      stop_and_wait("eucord.exe", Duration::from_secs(3));
   }
   if let Some(t) = target {
      let exe_name = exe_name_for_target(t);
      if list_running_exes().iter().any(|e| e.eq_ignore_ascii_case(exe_name)) {
         send_log(proxy, "info", format!("Stopping running {exe_name}..."));
         stop_and_wait(exe_name, Duration::from_secs(5));
      }
   }

   let helper = env::temp_dir().join(format!("eucord-uninstall-{}.exe", std::process::id()));
   fs::write(&helper, EUCORD_EXE).map_err(|e| format!("Failed to write temporary uninstaller: {e}"))?;

   send_log(proxy, "info", "Restoring shortcuts and removing Eucord Phoenix files...");
   let mut cmd = Command::new(&helper);
   if let Some(t) = target {
      cmd.arg("--discord").arg(t);
   }
   cmd.arg("--uninstall").arg("--no-prompt");
   #[cfg(windows)]
   cmd.creation_flags(CREATE_NO_WINDOW);
   let _ = cmd.output();
   let _ = fs::remove_file(&helper);

   let _ = fs::remove_file(home.join("eucord.exe"));
   let _ = fs::remove_file(home.join("eucord.dll"));
   let _ = fs::remove_file(home.join("discord.txt"));
   send_log(proxy, "ok", "Eucord uninstalled from Discord Phoenix.");
   Ok("Eucord uninstalled from Discord Phoenix.".to_owned())
}

fn open_in_explorer(path: &Path) {
   let _ = Command::new("explorer.exe").arg(path).spawn();
}

fn build_icon() -> Icon {
   const RGBA: &[u8] = include_bytes!("../assets/icon64.rgba");
   Icon::from_rgba(RGBA.to_vec(), 64, 64).expect("valid icon RGBA")
}
