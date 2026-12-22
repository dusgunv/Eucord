//! English display names, clean search folding, and passthrough label helpers
//! for Eucord's UI. All bundled plugins are 100% original Eucord creations.

use std::borrow::Cow;

/// Returns a clean English display title for a plugin slug.
pub(crate) fn plugin_title(name: &str) -> String {
   let exact = match name {
      "eucord-badges" => "Eucord Badges & Studio",
      "eucord-theme-sync" => "Eucord Theme Switcher",
      "eucord-security-guard" => "Eucord Security Guard",
      "eucord-link-xray" => "Eucord Link X-Ray",
      "eucord-profile-studio" => "Eucord Profile Presets",
      "eucord-dossier" => "Eucord User Dossier",
      "eucord-voice-radar" => "Eucord Voice Radar",
      "eucord-friend-pulse" => "Eucord Friend Pulse",
      "eucord-guild-lens" => "Eucord Server Lens",
      "eucord-chat-polish" => "Eucord Smart Composer",
      "eucord-message-vault" => "Eucord Message Vault",
      "eucord-media-toolbox" => "Eucord Media Toolbox",
      "eucord-reaction-radar" => "Eucord Reaction Radar",
      "eucord-world-clock" => "Eucord World Clock",
      "eucord-quick-snippets" => "Eucord Quick Snippets",
      "eucord-focus-zen" => "Eucord Focus Mode",
      "eucord-message-peek" => "Eucord Message Peek",
      "eucord-status-journal" => "Eucord Activity Journal",
      "fakenitro" => "FakeNitro (Disabled)",
      _ => return title_case(name),
   };
   exact.to_owned()
}

fn title_case(slug: &str) -> String {
   if !slug.contains(['-', '_']) {
      return slug.to_owned();
   }
   let mut out = String::with_capacity(slug.len());
   for (idx, part) in slug.split(['-', '_']).filter(|s| !s.is_empty()).enumerate() {
      if idx > 0 {
         out.push(' ');
      }
      let word = match part {
         "url" => Some("URL"),
         "urls" => Some("URLs"),
         "gif" => Some("GIF"),
         "gifs" => Some("GIFs"),
         "nsfw" => Some("NSFW"),
         "dm" => Some("DM"),
         "dms" => Some("DMs"),
         "id" => Some("ID"),
         "ids" => Some("IDs"),
         "ui" => Some("UI"),
         "hd" => Some("HD"),
         "afk" => Some("AFK"),
         "rpc" => Some("RPC"),
         "css" => Some("CSS"),
         "api" => Some("API"),
         _ => None,
      };
      if let Some(upper) = word {
         out.push_str(upper);
      } else {
         let mut chars = part.chars();
         if let Some(first) = chars.next() {
            out.extend(first.to_uppercase());
            out.push_str(chars.as_str());
         }
      }
   }
   out
}

/// Returns a concise English description for a plugin, keeping the plugin's own
/// description unless an override exists.
pub(crate) fn plugin_description(name: &str, original: Option<&str>) -> String {
   if let Some(desc) = lookup(name) {
      return desc.to_owned();
   }
   original.unwrap_or_default().to_owned()
}

pub(crate) const fn text(input: &str) -> Cow<'_, str> {
   Cow::Borrowed(input)
}

pub(crate) fn opt_text(input: Option<&str>) -> Option<String> {
   input.map(str::to_owned)
}

pub(crate) const fn permission(label: &str) -> &str {
   label
}

pub(crate) fn patch_name(name: &str) -> &str {
   match name {
      "members" => "member list",
      "user_settings" => "user settings",
      "voice" => "voice controls",
      "builtin_commands" => "built-in commands",
      "context_menu" => "context menu",
      other => other,
   }
}

/// Folds text to lowercase while normalizing Turkish diacritics and separators
/// so searches match reliably across keyboard layouts.
pub(super) fn fold(text: &str) -> String {
   let mut out = String::with_capacity(text.len());
   for ch in text.chars() {
      match ch {
         'İ' | 'I' | 'ı' => out.push('i'),
         'Ş' | 'ş' => out.push('s'),
         'Ğ' | 'ğ' => out.push('g'),
         'Ü' | 'ü' => out.push('u'),
         'Ö' | 'ö' => out.push('o'),
         'Ç' | 'ç' => out.push('c'),
         '-' | '_' => out.push(' '),
         other => out.extend(other.to_lowercase()),
      }
   }
   out
}

pub(super) fn lookup(name: &str) -> Option<&'static str> {
   let desc = match name {
      "fakenitro" => "Paid Nitro bypass hooks are intentionally disabled in Eucord.",
      "eucord-badges" => "Displays shared Eucord badges and custom uploaded badges from Eucord Badge Studio natively on profiles.",
      "eucord-theme-sync" => "Switch handcrafted Eucord color presets instantly with /eucord-theme or settings.",
      "eucord-security-guard" => "Protects against RAT lures, dangerous executables, Self-XSS/ClickFix scams, and accidental token leaks.",
      "eucord-link-xray" => "Inspects shortened links, disguised URLs, IP loggers, and redirects cleanly from the message menu.",
      "eucord-profile-studio" => "Snapshot and switch between saved Discord profile presets in one click.",
      "eucord-dossier" => "Custom colored tags, private user notes, account age, and HD avatar/banner inspector.",
      "eucord-voice-radar" => "Voice channel join/leave/stream/camera radar plus quick hotkeys (Alt+Shift+M/D/L) and /vc.",
      "eucord-friend-pulse" => "Watchlist notifications when chosen friends come online or launch a new game.",
      "eucord-guild-lens" => "Server overview sheet with creation date, boosts, member counts, HD icons, and effective permissions.",
      "eucord-chat-polish" => "Auto-dedents fenced code blocks and unwraps mismatched masked links before sending.",
      "eucord-message-vault" => "Save important messages to a searchable local vault (/vault) and inspect exact millisecond timestamps.",
      "eucord-media-toolbox" => "Grab direct CDN links for attachments, emojis, stickers, voice notes, and copy text/code files.",
      "eucord-reaction-radar" => "View everyone who reacted with each emoji on any message in a clean sheet.",
      "eucord-world-clock" => "Assign UTC offsets to contacts to see their live local time on profiles and via /clock.",
      "eucord-quick-snippets" => "Create and send reusable text macros and templates with /snippet.",
      "eucord-focus-zen" => "Built-in Pomodoro focus timer (/focus) and optional message keyword highlighting.",
      "eucord-message-peek" => "Preview linked Discord messages and unresolved replies in a sheet without leaving your channel.",
      "eucord-status-journal" => "Local activity log for friend removals and server changes viewable via /journal.",
      _ => return None,
   };
   Some(desc)
}

#[cfg(test)]
mod tests {
   use super::*;

   #[test]
   fn formats_titles_and_preserves_english_strings() {
      assert_eq!(plugin_title("message-logger"), "Message Logger");
      assert_eq!(plugin_title("clear-urls"), "Clear URLs");
      assert_eq!(plugin_title("eucord-badges"), "Eucord Badges & Studio");
      assert_eq!(plugin_title("CustomName"), "CustomName");
      assert_eq!(text("In call"), "In call");
      assert_eq!(permission("Web requests"), "Web requests");
      assert_eq!(patch_name("members"), "member list");
      assert_eq!(fold("İSTANBUL_Şeker-Ğüöç"), "istanbul seker guoc");
   }
}
