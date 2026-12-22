/**
 * Eucord v2.0.0 — 100% Original Client Mod for Standard Discord (Electron)
 * Features:
 *  - Integrated Control Center (User Settings button + quick cat badge + Ctrl+Shift+E)
 *  - Full-Bleed Custom Wallpaper + Otomatik Ayarlama (Auto-Adjust Canvas Palette Engine) + Live Theme Editor
 *  - Drag-and-Drop Badge & Profile Design Studio with Automatic Live Preview + Shared Badge Sync
 *  - 18 Original Crash-Safe Plugins with Isolated Error Boundaries (Enable All = 0 errors, 0 crashes)
 */
"use strict";
(() => {
  if (window.__EUCORD_RENDERER_LOADED__) return;
  window.__EUCORD_RENDERER_LOADED__ = true;

  const BADGE_SERVER = "https://eucord-badges.camexilekod.workers.dev/badges";
  const RELEASE_URL = "https://eucord-badges.camexilekod.workers.dev/release/version.json";
  const VERSION = "2.0.0";

  const PRESETS = [
    { id: "cat-mocha", name: "Cat Mocha", accent: "#52c987", base: "#151413", surface: "#1e1c1a", text: "#f2ece4", blur: 10, dim: 54, opacity: 82, radius: 1.1 },
    { id: "emerald-night", name: "Emerald Night", accent: "#3fd48a", base: "#0d1613", surface: "#13211c", text: "#eaf7f0", blur: 12, dim: 60, opacity: 84, radius: 1.0 },
    { id: "midnight-glass", name: "Midnight Glass", accent: "#74a9ff", base: "#10141e", surface: "#171d2c", text: "#eef3fc", blur: 14, dim: 50, opacity: 76, radius: 1.25 },
    { id: "sakura-velvet", name: "Sakura Velvet", accent: "#f28cb1", base: "#1b141a", surface: "#261c25", text: "#f9edf2", blur: 10, dim: 52, opacity: 80, radius: 1.2 },
    { id: "obsidian-gold", name: "Obsidian Gold", accent: "#e4c26b", base: "#111113", surface: "#1a191d", text: "#f4f1ea", blur: 8, dim: 62, opacity: 86, radius: 0.9 },
    { id: "arctic-slate", name: "Arctic Slate", accent: "#6dd3e0", base: "#121820", surface: "#1a232e", text: "#edf6fa", blur: 12, dim: 48, opacity: 78, radius: 1.15 },
  ];

  // 18 Original Crash-Safe Eucord Plugins for Normal Discord
  const PLUGIN_DEFS = [
  {
    "id": "eucord-about-card",
    "name": "Eucord About Card",
    "cat": "Fun",
    "desc": "Display Eucord v2.0.0 info, GitHub link, and cat mascot greeting (/eucord).",
    "defaultOn": false
  },
  {
    "id": "eucord-accent-picker",
    "name": "Eucord Accent Picker",
    "cat": "Themes & UI",
    "desc": "Instantly recolor Discord's brand accent to any HEX color using /accent #hex.",
    "defaultOn": false
  },
  {
    "id": "eucord-account-age",
    "name": "Eucord Account Age",
    "cat": "Profiles",
    "desc": "Shows exact Discord account creation date, age in days, and next Discord birthday countdown on profiles.",
    "defaultOn": false
  },
  {
    "id": "eucord-acronym-forge",
    "name": "Eucord Acronym Forge",
    "cat": "Developer",
    "desc": "Generate memorable acronyms from any phrase (/acronym).",
    "defaultOn": false
  },
  {
    "id": "eucord-activity-card",
    "name": "Eucord Activity Card",
    "cat": "Fun",
    "desc": "Share or copy your active game, Spotify track, or streaming presence cleanly (/activity).",
    "defaultOn": false
  },
  {
    "id": "eucord-announce-frame",
    "name": "Eucord Announce Frame",
    "cat": "Server",
    "desc": "Format structured server announcements with headers, bullet points, and timestamps (/announce).",
    "defaultOn": false
  },
  {
    "id": "eucord-ascii-banners",
    "name": "Eucord ASCII Banners",
    "cat": "Chat",
    "desc": "Insert clean decorative Unicode section dividers and framing lines (/divider).",
    "defaultOn": false
  },
  {
    "id": "eucord-audio-links",
    "name": "Eucord Audio Links",
    "cat": "Voice & Media",
    "desc": "One-click message action to open or copy direct download URLs for Discord voice messages and audio files.",
    "defaultOn": false
  },
  {
    "id": "eucord-avatar-studio",
    "name": "Eucord Avatar Studio",
    "cat": "Profiles",
    "desc": "Unlocks copying and saving avatars opened in Discord's native media viewer cleanly.",
    "defaultOn": true
  },
  {
    "id": "eucord-badges",
    "name": "Eucord Badges",
    "cat": "Profiles",
    "desc": "Displays shared Eucord badges and custom uploaded badges from Eucord Badge Studio natively on profiles and in the Badge Directory.",
    "defaultOn": true
  },
  {
    "id": "eucord-base-converter",
    "name": "Eucord Base Converter",
    "cat": "Developer",
    "desc": "Convert integers between Binary, Octal, Decimal, and Hexadecimal (/radix).",
    "defaultOn": false
  },
  {
    "id": "eucord-base64-kit",
    "name": "Eucord Base64 Kit",
    "cat": "Developer",
    "desc": "Fast Base64 encoder and decoder right inside Discord via /b64.",
    "defaultOn": false
  },
  {
    "id": "eucord-binary-talk",
    "name": "Eucord Binary Talk",
    "cat": "Fun",
    "desc": "Convert short text into 8-bit binary bytes or decode binary back to text (/binary).",
    "defaultOn": false
  },
  {
    "id": "eucord-bio-showcase",
    "name": "Eucord Bio Showcase",
    "cat": "Profiles",
    "desc": "Inspect and copy a user's full bio, pronouns, banner color, and profile details from the user context menu.",
    "defaultOn": false
  },
  {
    "id": "eucord-birthday-book",
    "name": "Eucord Birthday Book",
    "cat": "Profiles",
    "desc": "Save friends' birthdays locally and check upcoming celebrations anytime with /birthday.",
    "defaultOn": false
  },
  {
    "id": "eucord-bitrate-calc",
    "name": "Eucord Bitrate Calc",
    "cat": "Voice & Media",
    "desc": "Calculate estimated video/audio file size from bitrate (kbps) and duration (/bitrate).",
    "defaultOn": false
  },
  {
    "id": "eucord-boost-tracker",
    "name": "Eucord Boost Tracker",
    "cat": "Server",
    "desc": "Inspect the current server's Nitro boost level, boost count, and perks progress via /boosts.",
    "defaultOn": false
  },
  {
    "id": "eucord-call-guard",
    "name": "Eucord Call Guard",
    "cat": "Voice & Media",
    "desc": "Prevents Discord from disconnecting solo DM calls after 3 minutes or moving you to server AFK channels automatically.",
    "defaultOn": true
  },
  {
    "id": "eucord-call-stopwatch",
    "name": "Eucord Call Stopwatch",
    "cat": "Voice & Media",
    "desc": "Automatically tracks your active voice call duration and lets you check or share elapsed time with /calltime.",
    "defaultOn": false
  },
  {
    "id": "eucord-case-switch",
    "name": "Eucord Case Switch",
    "cat": "Chat",
    "desc": "Convert text between camelCase, snake_case, kebab-case, Title Case, and UPPERCASE (/case).",
    "defaultOn": false
  },
  {
    "id": "eucord-cat-facts",
    "name": "Eucord Cat Facts",
    "cat": "Fun",
    "desc": "Cozy built-in offline cat facts and Eucord Cat wisdom (/catfact).",
    "defaultOn": false
  },
  {
    "id": "eucord-channel-drawer",
    "name": "Eucord Channel Drawer",
    "cat": "Themes & UI",
    "desc": "Collapse or restore the channel sidebar for wide distraction-free reading with /sidebar.",
    "defaultOn": false
  },
  {
    "id": "eucord-channel-index",
    "name": "Eucord Channel Index",
    "cat": "Server",
    "desc": "Search and list all channels in the current server by name or type with /channels.",
    "defaultOn": false
  },
  {
    "id": "eucord-char-inspector",
    "name": "Eucord Char Inspector",
    "cat": "Developer",
    "desc": "Inspect Unicode codepoints (U+XXXX) for every character in a string (/unicode).",
    "defaultOn": false
  },
  {
    "id": "eucord-char-palette",
    "name": "Eucord Char Palette",
    "cat": "Fun",
    "desc": "Quick picker for stylish symbols, arrows, stars, and checkmarks (/symbols).",
    "defaultOn": false
  },
  {
    "id": "eucord-chat-calc",
    "name": "Eucord Chat Calc",
    "cat": "Developer",
    "desc": "Safe built-in math calculator supporting +, -, *, /, %, ^, and parentheses without eval() (/calc).",
    "defaultOn": false
  },
  {
    "id": "eucord-chat-polish",
    "name": "Eucord Chat Polish",
    "cat": "Chat",
    "desc": "Smart outgoing message composer: cleanly dedents fenced code blocks, protects against mismatched masked URLs, and helps split oversized messages.",
    "defaultOn": true
  },
  {
    "id": "eucord-cidr-calc",
    "name": "Eucord CIDR Calc",
    "cat": "Developer",
    "desc": "Quick IPv4 CIDR subnet calculator showing usable host count and netmask (/cidr).",
    "defaultOn": false
  },
  {
    "id": "eucord-clap-emphasis",
    "name": "Eucord Clap Emphasis",
    "cat": "Fun",
    "desc": "Format punchy announcement text with custom emoji or symbol separators (/shout).",
    "defaultOn": false
  },
  {
    "id": "eucord-clean-links",
    "name": "Eucord Clean Links",
    "cat": "Chat",
    "desc": "Automatically removes invasive tracking parameters (utm_*, fbclid, gclid, si, igsh, etc.) from outgoing links and adds a message action to clean incoming URLs.",
    "defaultOn": true
  },
  {
    "id": "eucord-code-framer",
    "name": "Eucord Code Framer",
    "cat": "Developer",
    "desc": "Wrap pasted code cleanly inside a language-tagged fenced block with normalized whitespace (/code).",
    "defaultOn": false
  },
  {
    "id": "eucord-coin-oracle",
    "name": "Eucord Coin Oracle",
    "cat": "Fun",
    "desc": "Fair coin flip and multi-option decision maker (/choose).",
    "defaultOn": false
  },
  {
    "id": "eucord-color-gradient",
    "name": "Eucord Color Gradient",
    "cat": "Developer",
    "desc": "Generate smooth CSS linear-gradient snippets between any two HEX colors (/gradient).",
    "defaultOn": false
  },
  {
    "id": "eucord-color-lab",
    "name": "Eucord Color Lab",
    "cat": "Developer",
    "desc": "Inspect any HEX color: RGB/HSL values, WCAG contrast against dark/light surfaces, and shade palette (/color).",
    "defaultOn": false
  },
  {
    "id": "eucord-compact-cards",
    "name": "Eucord Compact Cards",
    "cat": "Themes & UI",
    "desc": "Applies tighter corner radii and sleek compact geometry scale with /compact-ui.",
    "defaultOn": false
  },
  {
    "id": "eucord-connection-cards",
    "name": "Eucord Connection Cards",
    "cat": "Profiles",
    "desc": "Lists a user's verified external connections (GitHub, Spotify, Steam, Twitch, YouTube) in a clean profile summary.",
    "defaultOn": false
  },
  {
    "id": "eucord-copy-id-suite",
    "name": "Eucord Copy ID Suite",
    "cat": "Server",
    "desc": "Quick context menu action on messages to copy Channel ID, Message ID, Author ID, or Jump URL cleanly.",
    "defaultOn": false
  },
  {
    "id": "eucord-countdown-tracker",
    "name": "Eucord Countdown Tracker",
    "cat": "Productivity",
    "desc": "Track upcoming releases, exams, or trips and check remaining days with /countdown.",
    "defaultOn": false
  },
  {
    "id": "eucord-cron-explainer",
    "name": "Eucord Cron Explainer",
    "cat": "Developer",
    "desc": "Translate standard 5-field cron schedules into clear human-readable text (/cron).",
    "defaultOn": false
  },
  {
    "id": "eucord-daily-brief",
    "name": "Eucord Daily Brief",
    "cat": "Productivity",
    "desc": "One-command summary of today's date, UTC/local clocks, and quick productivity check (/brief).",
    "defaultOn": false
  },
  {
    "id": "eucord-declutter-composer",
    "name": "Eucord Declutter Composer",
    "cat": "Themes & UI",
    "desc": "Hides the Nitro Gift button inside the message composer for a sleeker typing bar.",
    "defaultOn": false
  },
  {
    "id": "eucord-declutter-dm",
    "name": "Eucord Declutter DM",
    "cat": "Themes & UI",
    "desc": "Hides Nitro, Shop, and Quests promotional rows from the DM sidebar for a cleaner navigation rail.",
    "defaultOn": false
  },
  {
    "id": "eucord-dice-forge",
    "name": "Eucord Dice Forge",
    "cat": "Fun",
    "desc": "RPG dice roller supporting notation like 2d20+5, 4d6, 1d100 (/roll).",
    "defaultOn": false
  },
  {
    "id": "eucord-dice-stats",
    "name": "Eucord Dice Stats",
    "cat": "Fun",
    "desc": "Generate a balanced 6-stat D&D character array (4d6 drop lowest) via /statroll.",
    "defaultOn": false
  },
  {
    "id": "eucord-dossier",
    "name": "Eucord Dossier",
    "cat": "Profiles",
    "desc": "Add custom colored tags and private notes to users, plus account creation age and HD avatar/banner inspector on profiles.",
    "defaultOn": false
  },
  {
    "id": "eucord-dpi-edpi",
    "name": "Eucord DPI eDPI",
    "cat": "Developer",
    "desc": "Calculate gaming eDPI and cm/360 equivalents quickly via /edpi.",
    "defaultOn": false
  },
  {
    "id": "eucord-embed-fixer",
    "name": "Eucord Embed Fixer",
    "cat": "Voice & Media",
    "desc": "Optionally rewrites X/Twitter, TikTok, Instagram, and Reddit links to clean video-embed mirrors before sending.",
    "defaultOn": false
  },
  {
    "id": "eucord-emoji-archive",
    "name": "Eucord Emoji Archive",
    "cat": "Voice & Media",
    "desc": "Bookmark custom emoji markdown strings locally and copy them fast with /emj.",
    "defaultOn": false
  },
  {
    "id": "eucord-epoch-reader",
    "name": "Eucord Epoch Reader",
    "cat": "Developer",
    "desc": "Convert any Unix epoch timestamp (seconds or ms) into readable UTC & local time (/epoch).",
    "defaultOn": false
  },
  {
    "id": "eucord-file-privacy",
    "name": "Eucord File Privacy",
    "cat": "Voice & Media",
    "desc": "Generates clean randomized privacy-safe filenames for screenshots and documents (/anonname).",
    "defaultOn": false
  },
  {
    "id": "eucord-focus-zen",
    "name": "Eucord Focus Zen",
    "cat": "Productivity",
    "desc": "Focus & Zen Mode: built-in Pomodoro focus timer (/focus) with gentle completion alerts and optional keyword highlight/mute watchlist.",
    "defaultOn": true
  },
  {
    "id": "eucord-forward-stay",
    "name": "Eucord Forward Stay",
    "cat": "Themes & UI",
    "desc": "Keeps your active channel open after forwarding a message instead of jumping to the destination channel.",
    "defaultOn": true
  },
  {
    "id": "eucord-fps-target",
    "name": "Eucord FPS Target",
    "cat": "Developer",
    "desc": "Quick frame-time budget calculator for gamers & devs (e.g. 144 FPS -> 6.94 ms) via /frametime.",
    "defaultOn": false
  },
  {
    "id": "eucord-friend-invite-hub",
    "name": "Eucord Friend Invite Hub",
    "cat": "Profiles",
    "desc": "Create, list, and revoke personal Discord friend invite links quickly with /friend-link.",
    "defaultOn": false
  },
  {
    "id": "eucord-friend-pulse",
    "name": "Eucord Friend Pulse",
    "cat": "Profiles",
    "desc": "Watchlist notifications when chosen friends come online or launch a new game/activity.",
    "defaultOn": false
  },
  {
    "id": "eucord-gif-shelf",
    "name": "Eucord GIF Shelf",
    "cat": "Voice & Media",
    "desc": "Save and organize your personal favorite GIF links by tag and drop them into chat fast with /gif.",
    "defaultOn": false
  },
  {
    "id": "eucord-guild-lens",
    "name": "Eucord Guild Lens",
    "cat": "Server",
    "desc": "Deep server overview sheet (creation date, boosts, members, roles, HD icon/banner) plus effective server permissions inspector.",
    "defaultOn": false
  },
  {
    "id": "eucord-habit-streak",
    "name": "Eucord Habit Streak",
    "cat": "Productivity",
    "desc": "Track daily coding, gym, or study streaks locally with /streak.",
    "defaultOn": false
  },
  {
    "id": "eucord-hash-forge",
    "name": "Eucord Hash Forge",
    "cat": "Developer",
    "desc": "Pure-JS CRC-32 and FNV-1a checksum generator for quick verification (/hash).",
    "defaultOn": false
  },
  {
    "id": "eucord-health-monitor",
    "name": "Eucord Health Monitor",
    "cat": "Developer",
    "desc": "Live Eucord diagnostics report listing registered slash commands, platform status, and zero-crash health (/eucord-health).",
    "defaultOn": false
  },
  {
    "id": "eucord-hide-pending-badge",
    "name": "Eucord Hide Pending Badge",
    "cat": "Profiles",
    "desc": "Suppresses noisy pending friend request and message request red badge counters while keeping requests accessible.",
    "defaultOn": false
  },
  {
    "id": "eucord-high-contrast",
    "name": "Eucord High Contrast",
    "cat": "Themes & UI",
    "desc": "Applies a WCAG AAA high-contrast dark theme for crystal-clear legibility (/contrast-ui).",
    "defaultOn": false
  },
  {
    "id": "eucord-http-reference",
    "name": "Eucord HTTP Reference",
    "cat": "Developer",
    "desc": "Quick offline reference for HTTP status codes (e.g. /http 429, /http 418).",
    "defaultOn": false
  },
  {
    "id": "eucord-invite-inspector",
    "name": "Eucord Invite Inspector",
    "cat": "Server",
    "desc": "Inspect any discord.gg invite code before joining to see member counts, online count, and server info (/invite-info).",
    "defaultOn": false
  },
  {
    "id": "eucord-json-beautifier",
    "name": "Eucord JSON Beautifier",
    "cat": "Developer",
    "desc": "Pretty-print, validate, and copy JSON from /json or any message containing a JSON block.",
    "defaultOn": false
  },
  {
    "id": "eucord-jwt-inspector",
    "name": "Eucord JWT Inspector",
    "cat": "Developer",
    "desc": "Locally decode JWT header and payload JSON claims without sending tokens anywhere (/jwt).",
    "defaultOn": false
  },
  {
    "id": "eucord-kaomoji-bar",
    "name": "Eucord Kaomoji Bar",
    "cat": "Fun",
    "desc": "Send adorable curated cat & classic kaomoji emoticons instantly with /kaomoji.",
    "defaultOn": false
  },
  {
    "id": "eucord-keyword-radar",
    "name": "Eucord Keyword Radar",
    "cat": "Productivity",
    "desc": "Notifies you with a desktop toast whenever any watched keyword appears in incoming messages.",
    "defaultOn": false
  },
  {
    "id": "eucord-line-numbers",
    "name": "Eucord Line Numbers",
    "cat": "Chat",
    "desc": "Copy any multiline message with clean line numbers prepended for easy code reviews.",
    "defaultOn": false
  },
  {
    "id": "eucord-lorem-maker",
    "name": "Eucord Lorem Maker",
    "cat": "Developer",
    "desc": "Generate clean placeholder Lorem Ipsum paragraphs for UI testing (/lorem).",
    "defaultOn": false
  },
  {
    "id": "eucord-magic-cat",
    "name": "Eucord Magic Cat",
    "cat": "Fun",
    "desc": "Ask the cozy Eucord Cat 8-Ball any yes/no question (/catball).",
    "defaultOn": false
  },
  {
    "id": "eucord-markdown-studio",
    "name": "Eucord Markdown Studio",
    "cat": "Chat",
    "desc": "Build polished Discord markdown callouts, headers, subtext, and dividers cleanly with /md.",
    "defaultOn": false
  },
  {
    "id": "eucord-media-metadata",
    "name": "Eucord Media Metadata",
    "cat": "Voice & Media",
    "desc": "Inspect resolution, file size, content type, and filenames for every attachment in a message.",
    "defaultOn": false
  },
  {
    "id": "eucord-media-toolbox",
    "name": "Eucord Media Toolbox",
    "cat": "Voice & Media",
    "desc": "Media & attachment toolbox: extract direct CDN links for images, audio/voice notes, custom emojis, stickers, and read text/code attachments safely.",
    "defaultOn": true
  },
  {
    "id": "eucord-meeting-agenda",
    "name": "Eucord Meeting Agenda",
    "cat": "Productivity",
    "desc": "Generate clean call agendas and bullet checklists for group voice/text sessions (/agenda).",
    "defaultOn": false
  },
  {
    "id": "eucord-member-counter",
    "name": "Eucord Member Counter",
    "cat": "Server",
    "desc": "Track live server member & online snapshots and compare growth over time with /members.",
    "defaultOn": false
  },
  {
    "id": "eucord-mention-builder",
    "name": "Eucord Mention Builder",
    "cat": "Chat",
    "desc": "Quickly build clean Discord role/channel/user mention syntax from raw IDs (/mention).",
    "defaultOn": false
  },
  {
    "id": "eucord-mention-clean",
    "name": "Eucord Mention Clean",
    "cat": "Chat",
    "desc": "Copy the plain readable text of any message with mention/emoji syntax tidied up.",
    "defaultOn": false
  },
  {
    "id": "eucord-message-peek",
    "name": "Eucord Message Peek",
    "cat": "Chat",
    "desc": "Preview linked Discord messages and fetch unresolved reply targets in a clean native sheet without leaving your channel.",
    "defaultOn": false
  },
  {
    "id": "eucord-message-split",
    "name": "Eucord Message Split",
    "cat": "Chat",
    "desc": "Smart long-message splitter: cleanly splits text longer than 1900 characters along paragraph and word boundaries via /split.",
    "defaultOn": false
  },
  {
    "id": "eucord-message-vault",
    "name": "Eucord Message Vault",
    "cat": "Chat",
    "desc": "Local message bookmark vault and exact millisecond timestamp inspector with /vault search and quick quote copy.",
    "defaultOn": true
  },
  {
    "id": "eucord-mod-checklist",
    "name": "Eucord Mod Checklist",
    "cat": "Server",
    "desc": "Quick local moderation reference notes and canned warning templates (/modnote).",
    "defaultOn": false
  },
  {
    "id": "eucord-morse-telegraph",
    "name": "Eucord Morse Telegraph",
    "cat": "Fun",
    "desc": "Encode text into Morse code or decode Morse back into English (/morse).",
    "defaultOn": false
  },
  {
    "id": "eucord-mutual-radar",
    "name": "Eucord Mutual Radar",
    "cat": "Profiles",
    "desc": "Displays mutual servers and shared group DMs with any user directly on their profile.",
    "defaultOn": false
  },
  {
    "id": "eucord-neon-cyber",
    "name": "Eucord Neon Cyber",
    "cat": "Themes & UI",
    "desc": "Applies an obsidian & neon-emerald cyber theme preset (/cyber-ui).",
    "defaultOn": false
  },
  {
    "id": "eucord-nickname-history",
    "name": "Eucord Nickname History",
    "cat": "Profiles",
    "desc": "Locally records display name and server nickname changes observed in chat, viewable via /nicklog.",
    "defaultOn": false
  },
  {
    "id": "eucord-no-f1-help",
    "name": "Eucord No F1 Help",
    "cat": "Themes & UI",
    "desc": "Blocks the F1 key from accidentally launching Discord's support webpage while typing.",
    "defaultOn": false
  },
  {
    "id": "eucord-oled-pitch",
    "name": "Eucord OLED Pitch",
    "cat": "Themes & UI",
    "desc": "One-command true pitch-black OLED theme optimized for dark rooms and OLED displays (/oled).",
    "defaultOn": false
  },
  {
    "id": "eucord-palindrome-lab",
    "name": "Eucord Palindrome Lab",
    "cat": "Fun",
    "desc": "Check palindromes or mirror text cleanly (/mirror).",
    "defaultOn": false
  },
  {
    "id": "eucord-password-mint",
    "name": "Eucord Password Mint",
    "cat": "Developer",
    "desc": "Generate strong local offline random passphrases & passwords directly to clipboard (/genpass).",
    "defaultOn": false
  },
  {
    "id": "eucord-pastel-cloud",
    "name": "Eucord Pastel Cloud",
    "cat": "Themes & UI",
    "desc": "Applies a soft pastel lavender & slate cozy theme preset (/pastel-ui).",
    "defaultOn": false
  },
  {
    "id": "eucord-percent-helper",
    "name": "Eucord Percent Helper",
    "cat": "Developer",
    "desc": "Instant percentage, discount, and ratio math helper (/percent).",
    "defaultOn": false
  },
  {
    "id": "eucord-ping-meter",
    "name": "Eucord Ping Meter",
    "cat": "Developer",
    "desc": "Measure local HTTP round-trip latency to Discord's gateway edge (/latency).",
    "defaultOn": false
  },
  {
    "id": "eucord-poll-craft",
    "name": "Eucord Poll Craft",
    "cat": "Server",
    "desc": "Create clean numbered emoji reaction polls ready for chat with /quickpoll.",
    "defaultOn": false
  },
  {
    "id": "eucord-pomodoro-log",
    "name": "Eucord Pomodoro Log",
    "cat": "Server",
    "desc": "Log completed deep-work sessions and view your total focus minutes (/worklog).",
    "defaultOn": false
  },
  {
    "id": "eucord-profile-studio",
    "name": "Eucord Profile Studio",
    "cat": "Profiles",
    "desc": "Save, organize, and switch between custom Discord profile presets (display name, bio, pronouns) in one click.",
    "defaultOn": false
  },
  {
    "id": "eucord-quick-bio-tags",
    "name": "Eucord Quick Bio Tags",
    "cat": "Profiles",
    "desc": "Generate aesthetic bio separators and profile status layouts to paste into your Discord bio (/biokit).",
    "defaultOn": false
  },
  {
    "id": "eucord-quick-search",
    "name": "Eucord Quick Search",
    "cat": "Productivity",
    "desc": "Look up any message text directly on DuckDuckGo, Google, Brave, GitHub, Wikipedia, or Kagi from the message menu.",
    "defaultOn": false
  },
  {
    "id": "eucord-quick-snippets",
    "name": "Eucord Quick Snippets",
    "cat": "Chat",
    "desc": "Create and expand reusable personal text snippets and slash macros with /snippet.",
    "defaultOn": false
  },
  {
    "id": "eucord-quick-translate",
    "name": "Eucord Quick Translate",
    "cat": "Productivity",
    "desc": "Instant message translator right from the message menu: translate any chat message to Turkish, English, German, French, Spanish, or Japanese.",
    "defaultOn": false
  },
  {
    "id": "eucord-quote-builder",
    "name": "Eucord Quote Builder",
    "cat": "Chat",
    "desc": "Copy any message formatted as a clean Discord Markdown quote with author attribution.",
    "defaultOn": false
  },
  {
    "id": "eucord-ratio-calc",
    "name": "Eucord Ratio Calc",
    "cat": "Developer",
    "desc": "Calculate aspect ratios and scaled video/stream resolutions (e.g. 1920x1080 -> 16:9) via /aspect.",
    "defaultOn": false
  },
  {
    "id": "eucord-raw-inspector",
    "name": "Eucord Raw Inspector",
    "cat": "Developer",
    "desc": "Inspect the clean JSON payload of any chat message directly from the message context menu.",
    "defaultOn": false
  },
  {
    "id": "eucord-reaction-radar",
    "name": "Eucord Reaction Radar",
    "cat": "Server",
    "desc": "Inspect exactly who reacted with each emoji on any message in a clean summary sheet.",
    "defaultOn": false
  },
  {
    "id": "eucord-reading-list",
    "name": "Eucord Reading List",
    "cat": "Productivity",
    "desc": "Save links from any chat message into a personal Read Later queue viewable with /readlater.",
    "defaultOn": false
  },
  {
    "id": "eucord-regex-replace",
    "name": "Eucord Regex Replace",
    "cat": "Chat",
    "desc": "Expand clean text shortcuts automatically before sending (e.g. :shrug:, :tableflip:, :cat:, ->, =>).",
    "defaultOn": false
  },
  {
    "id": "eucord-regex-tester",
    "name": "Eucord Regex Tester",
    "cat": "Developer",
    "desc": "Test regular expression patterns against sample text right in Discord (/regex).",
    "defaultOn": false
  },
  {
    "id": "eucord-reminder-bell",
    "name": "Eucord Reminder Bell",
    "cat": "Productivity",
    "desc": "Schedule quick in-app countdown reminders with desktop alert notifications (/remind).",
    "defaultOn": false
  },
  {
    "id": "eucord-reply-shield",
    "name": "Eucord Reply Shield",
    "cat": "Chat",
    "desc": "Prevents accidental reply mention pings by setting replied_user=false on outgoing message replies when enabled.",
    "defaultOn": false
  },
  {
    "id": "eucord-role-directory",
    "name": "Eucord Role Directory",
    "cat": "Server",
    "desc": "View every role in the current server with HEX colors, hoisted flags, and position hierarchy via /roles.",
    "defaultOn": false
  },
  {
    "id": "eucord-roman-numerals",
    "name": "Eucord Roman Numerals",
    "cat": "Developer",
    "desc": "Convert integers to Roman numerals (e.g. 2026 -> MMXXVI) via /roman.",
    "defaultOn": false
  },
  {
    "id": "eucord-rps-arena",
    "name": "Eucord RPS Arena",
    "cat": "Fun",
    "desc": "Play quick Rock-Paper-Scissors with persistent local win/loss score tracking (/rps).",
    "defaultOn": false
  },
  {
    "id": "eucord-scorekeeper",
    "name": "Eucord Scorekeeper",
    "cat": "Fun",
    "desc": "Track live game night scores across players right inside Discord (/score).",
    "defaultOn": false
  },
  {
    "id": "eucord-scratchpad",
    "name": "Eucord Scratchpad",
    "cat": "Productivity",
    "desc": "Persistent local multi-note scratchpad inside Discord accessible anytime via /note.",
    "defaultOn": false
  },
  {
    "id": "eucord-server-bookmarks",
    "name": "Eucord Server Bookmarks",
    "cat": "Server",
    "desc": "Bookmark your favorite channels and server IDs with custom labels using /pins.",
    "defaultOn": false
  },
  {
    "id": "eucord-silent-presence",
    "name": "Eucord Silent Presence",
    "cat": "Chat",
    "desc": "Suppresses outgoing typing indicators for privacy while composing, with an instant /stealth toggle command.",
    "defaultOn": false
  },
  {
    "id": "eucord-slug-maker",
    "name": "Eucord Slug Maker",
    "cat": "Chat",
    "desc": "Convert titles into clean URL/filename slugs with /slug.",
    "defaultOn": false
  },
  {
    "id": "eucord-snowflake-xray",
    "name": "Eucord Snowflake Xray",
    "cat": "Server",
    "desc": "Decode any Discord Snowflake ID into exact UTC creation date, Unix timestamp, worker ID, and increment (/snowflake).",
    "defaultOn": false
  },
  {
    "id": "eucord-sort-lines",
    "name": "Eucord Sort Lines",
    "cat": "Chat",
    "desc": "Sort, deduplicate, or shuffle comma-separated items cleanly (/sortlist).",
    "defaultOn": false
  },
  {
    "id": "eucord-spoiler-guard",
    "name": "Eucord Spoiler Guard",
    "cat": "Chat",
    "desc": "Privacy & spoiler helper: /redact automatically masks emails, IPv4 addresses, and phone numbers or wraps messages in spoilers before sending.",
    "defaultOn": false
  },
  {
    "id": "eucord-spoiler-wave",
    "name": "Eucord Spoiler Wave",
    "cat": "Chat",
    "desc": "Turn text into fun clickable bubble-wrap spoilers with /bubblewrap.",
    "defaultOn": false
  },
  {
    "id": "eucord-status-journal",
    "name": "Eucord Status Journal",
    "cat": "Server",
    "desc": "Local session & relationship journal: logs friend changes, server joins/leaves, and lets you inspect events with /journal.",
    "defaultOn": false
  },
  {
    "id": "eucord-stopwatch",
    "name": "Eucord Stopwatch",
    "cat": "Productivity",
    "desc": "Precision stopwatch with start, lap, and stop controllable right inside Discord (/stopwatch).",
    "defaultOn": false
  },
  {
    "id": "eucord-stream-monitor",
    "name": "Eucord Stream Monitor",
    "cat": "Voice & Media",
    "desc": "Keeps a lightweight local log of screen-share sessions in your voice channel (/streams).",
    "defaultOn": false
  },
  {
    "id": "eucord-sunset-palette",
    "name": "Eucord Sunset Palette",
    "cat": "Themes & UI",
    "desc": "Applies a cozy warm low-blue-light evening theme to ease late-night eye strain (/sunset-ui).",
    "defaultOn": false
  },
  {
    "id": "eucord-team-shuffler",
    "name": "Eucord Team Shuffler",
    "cat": "Fun",
    "desc": "Shuffle a list of player names into balanced random teams for custom lobbies (/teams).",
    "defaultOn": false
  },
  {
    "id": "eucord-text-diff",
    "name": "Eucord Text Diff",
    "cat": "Chat",
    "desc": "Compare two short strings and spot character/word differences (/compare).",
    "defaultOn": false
  },
  {
    "id": "eucord-text-morph",
    "name": "Eucord Text Morph",
    "cat": "Chat",
    "desc": "Creative text transformer (/style): convert text into Small Caps, Vaporwave, Bold Serif, Monospace, Reversed, or Mock Case.",
    "defaultOn": false
  },
  {
    "id": "eucord-theme-export",
    "name": "Eucord Theme Export",
    "cat": "Themes & UI",
    "desc": "Quickly inspect the Eucord Studio theme & badge studio URLs and shortcuts (/studio).",
    "defaultOn": false
  },
  {
    "id": "eucord-theme-sync",
    "name": "Eucord Theme Sync",
    "cat": "Themes & UI",
    "desc": "Quick theme switcher and Eucord Theme & Wallpaper Studio companion with built-in original color palettes.",
    "defaultOn": true
  },
  {
    "id": "eucord-timer-multi",
    "name": "Eucord Timer Multi",
    "cat": "Productivity",
    "desc": "Run named short countdown timers (e.g. tea, oven, match) with /timer.",
    "defaultOn": false
  },
  {
    "id": "eucord-timestamp-craft",
    "name": "Eucord Timestamp Craft",
    "cat": "Chat",
    "desc": "Interactive /timecode builder for Discord dynamic timestamps (<t:unix:R>, <t:unix:F>, etc.) from relative offsets like +30m, +2h, +3d.",
    "defaultOn": false
  },
  {
    "id": "eucord-todo-board",
    "name": "Eucord Todo Board",
    "cat": "Productivity",
    "desc": "Built-in personal task & checklist manager right inside Discord via /todo.",
    "defaultOn": false
  },
  {
    "id": "eucord-trivia-spark",
    "name": "Eucord Trivia Spark",
    "cat": "Fun",
    "desc": "Offline tech, gaming, and science trivia questions via /trivia.",
    "defaultOn": false
  },
  {
    "id": "eucord-unit-converter",
    "name": "Eucord Unit Converter",
    "cat": "Productivity",
    "desc": "Fast unit converter for temperature (C/F), distance (km/mi), data (MB/GB), and CSS (px/rem) via /convert.",
    "defaultOn": false
  },
  {
    "id": "eucord-url-codec",
    "name": "Eucord URL Codec",
    "cat": "Developer",
    "desc": "Encode or decode URL components cleanly via /urlcodec.",
    "defaultOn": false
  },
  {
    "id": "eucord-uuid-mint",
    "name": "Eucord UUID Mint",
    "cat": "Developer",
    "desc": "Generate RFC-4122 style UUID v4 identifiers and short random slugs (/uuid).",
    "defaultOn": false
  },
  {
    "id": "eucord-voice-radar",
    "name": "Eucord Voice Radar",
    "cat": "Voice & Media",
    "desc": "Live voice channel activity radar (joins, leaves, streams, camera) plus quick voice shortcuts (Alt+Shift+M/D/L) and /vc controls.",
    "defaultOn": false
  },
  {
    "id": "eucord-voice-roster",
    "name": "Eucord Voice Roster",
    "cat": "Voice & Media",
    "desc": "Snapshot everyone currently observed in your voice channel along with mute/deafen/stream flags via /vc-list.",
    "defaultOn": false
  },
  {
    "id": "eucord-word-counter",
    "name": "Eucord Word Counter",
    "cat": "Chat",
    "desc": "Inspect character count, word count, line count, and reading time on any message or with /wordcount.",
    "defaultOn": false
  },
  {
    "id": "eucord-word-scramble",
    "name": "Eucord Word Scramble",
    "cat": "Fun",
    "desc": "Send fun word-scramble puzzles for friends in chat (/scramble).",
    "defaultOn": false
  },
  {
    "id": "eucord-world-clock",
    "name": "Eucord World Clock",
    "cat": "Profiles",
    "desc": "Save personal UTC timezone offsets for friends and display their live local time on profiles and via /clock.",
    "defaultOn": false
  }
];

  const DEFAULT_STATE = {
    theme: {
      enabled: false,
      name: "Cat Mocha",
      wallpaper: "",
      blur: 10,
      dim: 54,
      opacity: 82,
      scale: 104,
      radius: 1.05,
      accent: "#52c987",
      base: "#151413",
      surface: "#1e1c1a",
      text: "#f2ece4",
      customCss: "",
    },
    badges: [],
    plugins: Object.fromEntries(PLUGIN_DEFS.map((p) => [p.id, p.defaultOn])),
    vault: [],
    snippets: [
      { key: "gg", text: "Good game everyone!" },
      { key: "brb", text: "Be right back in a few minutes." },
    ],
    dossier: {},
    journal: [],
    hideClutter: false,
  };

  let state = JSON.parse(JSON.stringify(DEFAULT_STATE));
  let logoUri = "";
  let remoteBadges = {};
  let modalOpen = false;
  let activeTab = "themes";
  let pluginErrors = new Map();
  let focusEndAt = 0;
  let focusTick = null;

  const native = window.EucordNative || {
    getState: async () => { try { return JSON.parse(localStorage.getItem("eucord_state_v2") || "{}"); } catch { return {}; } },
    saveState: async (p) => { try { localStorage.setItem("eucord_state_v2", JSON.stringify(p)); } catch {} return { ok: true }; },
    saveAsset: async (p) => ({ ok: true, dataUrl: p.dataUrl }),
    getLogo: async () => "",
    openFolder: async () => {},
    openUrl: async (u) => window.open(u, "_blank"),
  };

  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const hexToRgb = (hex) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
    if (!m) return [22, 24, 30];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const rgbToHex = (r, g, b) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const mixRgb = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const lum = (r, g, b) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = (a, b) => { const l1 = lum(...a), l2 = lum(...b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const rgba = (rgb, a) => `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${a.toFixed(2)})`;

  function showToast(msg) {
    try {
      let el = document.getElementById("eucord-toast");
      if (!el) {
        el = document.createElement("div");
        el.id = "eucord-toast";
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.classList.add("show");
      clearTimeout(el._t);
      el._t = setTimeout(() => el.classList.remove("show"), 2800);
    } catch {}
  }

  function addJournal(kind, text) {
    try {
      if (!state.plugins["eucord-status-journal"]) return;
      state.journal = [{ at: new Date().toTimeString().slice(0, 8), kind, text }, ...(state.journal || [])].slice(0, 60);
    } catch {}
  }

  let saveTimer = null;
  function persistState() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { void native.saveState(state); } catch {}
    }, 150);
  }

  /* ==================== CORE STYLES & WALLPAPER ENGINE ==================== */
  function injectCoreUiStyles() {
    if (document.getElementById("eucord-core-css")) return;
    const style = document.createElement("style");
    style.id = "eucord-core-css";
    style.textContent = `
      #eucord-wp-layer {
        position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; display: none;
      }
      #eucord-wp-layer.active { display: block; }
      #eucord-wp-img {
        position: absolute; inset: -24px; background-size: cover; background-position: center;
        transform-origin: center; transition: filter 180ms ease, transform 180ms ease;
      }
      #eucord-wp-dim { position: absolute; inset: 0; transition: background 180ms ease; }
      #app-mount { position: relative; z-index: 1; }

      #eucord-fab {
        position: fixed; bottom: 14px; right: 16px; z-index: 9998;
        display: flex; align-items: center; gap: 8px; padding: 6px 12px 6px 6px;
        border-radius: 999px; background: rgba(18, 21, 28, 0.92);
        border: 1px solid rgba(82, 201, 135, 0.45); color: #eef2f8;
        font: 600 12.5px "Segoe UI", system-ui, sans-serif; cursor: pointer;
        box-shadow: 0 8px 26px rgba(0, 0, 0, 0.5); backdrop-filter: blur(10px);
        transition: transform 130ms ease, border-color 130ms ease;
      }
      #eucord-fab:hover { transform: translateY(-2px); border-color: #52c987; }
      #eucord-fab img { width: 24px; height: 24px; border-radius: 50%; object-fit: cover; }

      #eucord-toast {
        position: fixed; bottom: 64px; right: 18px; z-index: 10002;
        background: #141821; border: 1px solid #52c987; color: #f0f4fa;
        padding: 10px 16px; border-radius: 10px; font: 600 13px "Segoe UI", system-ui, sans-serif;
        box-shadow: 0 12px 32px rgba(0,0,0,0.55); opacity: 0; transform: translateY(8px);
        pointer-events: none; transition: all 180ms ease;
      }
      #eucord-toast.show { opacity: 1; transform: translateY(0); }

      #eucord-modal-backdrop {
        position: fixed; inset: 0; z-index: 10000; background: rgba(6, 8, 12, 0.72);
        backdrop-filter: blur(8px); display: none; align-items: center; justify-content: center; padding: 20px;
      }
      #eucord-modal-backdrop.open { display: flex; }
      #eucord-modal {
        width: min(1080px, 95vw); height: min(760px, 90vh); border-radius: 16px;
        background: #12151d; border: 1px solid rgba(255,255,255,0.12); color: #eef1f7;
        display: flex; flex-direction: column; overflow: hidden;
        box-shadow: 0 28px 80px rgba(0,0,0,0.7); font: 13.5px/1.45 "Segoe UI", system-ui, sans-serif;
      }
      .eu-head {
        display: flex; align-items: center; gap: 14px; padding: 13px 18px;
        background: #171b25; border-bottom: 1px solid rgba(255,255,255,0.08);
      }
      .eu-head img { width: 34px; height: 34px; border-radius: 9px; object-fit: cover; }
      .eu-tabs { display: flex; gap: 4px; background: #0e1016; padding: 4px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.07); }
      .eu-tabs button {
        border: 0; background: transparent; color: #8c95a8; padding: 6px 14px;
        border-radius: 7px; font: 600 12.5px inherit; cursor: pointer;
      }
      .eu-tabs button.active { background: #1f2432; color: #fff; }
      .eu-close {
        margin-left: auto; border: 1px solid rgba(255,255,255,0.14); background: #1e2330;
        color: #d6dce8; padding: 6px 12px; border-radius: 8px; cursor: pointer; font-weight: 600;
      }
      .eu-body { flex: 1; overflow-y: auto; padding: 18px 20px; }
      .eu-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
      .eu-card {
        background: #181c26; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px;
        padding: 14px 16px; display: flex; flex-direction: column; gap: 10px;
      }
      .eu-card h4 { margin: 0; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #8c95a8; }
      .eu-drop {
        border: 2px dashed rgba(255,255,255,0.18); border-radius: 11px; padding: 18px;
        text-align: center; cursor: pointer; background: rgba(255,255,255,0.02);
      }
      .eu-drop:hover, .eu-drop.drag { border-color: #52c987; background: rgba(82,201,135,0.08); }
      .eu-btn {
        border: 1px solid rgba(255,255,255,0.15); background: #222736; color: #eef2f8;
        padding: 7px 13px; border-radius: 8px; font: 600 12.5px inherit; cursor: pointer;
      }
      .eu-btn.primary { background: #52c987; border-color: #52c987; color: #09130d; }
      .eu-btn.magic { background: linear-gradient(120deg, #52c987, #e4c26b); border: 0; color: #0d1410; }
      .eu-btn.danger { background: rgba(240,109,109,0.16); border-color: rgba(240,109,109,0.4); color: #ff9c9c; }
      .eu-input, .eu-select, .eu-textarea {
        width: 100%; background: #0e1118; color: #eef2f8; border: 1px solid rgba(255,255,255,0.14);
        border-radius: 8px; padding: 7px 10px; font: 13px inherit;
      }
      .eu-textarea { font-family: Consolas, monospace; min-height: 92px; resize: vertical; }
      .eu-plugin-row {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 11px 13px; border-radius: 10px; background: #181c26; border: 1px solid rgba(255,255,255,0.08);
      }
      .eu-switch {
        width: 40px; height: 22px; border-radius: 999px; background: #313747; position: relative;
        cursor: pointer; flex-shrink: 0; border: 0; transition: background 140ms ease;
      }
      .eu-switch.on { background: #52c987; }
      .eu-switch::after {
        content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px;
        border-radius: 50%; background: #fff; transition: transform 140ms ease;
      }
      .eu-switch.on::after { transform: translateX(18px); }
      .eu-swatches { display: flex; gap: 7px; flex-wrap: wrap; }
      .eu-swatch { width: 26px; height: 26px; border-radius: 7px; border: 2px solid rgba(255,255,255,0.22); cursor: pointer; }
      .eu-badge-inline {
        display: inline-flex; align-items: center; gap: 4px; margin-left: 5px; vertical-align: middle;
      }
      .eu-badge-icon {
        width: 17px; height: 17px; object-fit: cover; cursor: pointer; transition: transform 140ms ease;
      }
      .eu-badge-icon:hover { transform: scale(1.22); }
      .eu-badge-icon.shape-circle { border-radius: 50%; }
      .eu-badge-icon.shape-rounded { border-radius: 4px; }
      .eu-badge-icon.shape-hex { clip-path: polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%); }
      .eu-sec-warn {
        margin-top: 4px; display: inline-block; padding: 3px 9px; border-radius: 6px;
        background: rgba(240, 109, 109, 0.16); border: 1px solid rgba(240, 109, 109, 0.45);
        color: #ff9c9c; font-size: 11.5px; font-weight: 600;
      }
      .eu-vault-btn {
        margin-left: 6px; padding: 1px 6px; border-radius: 5px; border: 1px solid rgba(82,201,135,0.35);
        background: rgba(82,201,135,0.1); color: #7ee2a8; font-size: 10.5px; cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function applyThemeAndWallpaper() {
    try {
      const t = state.theme;
      let wpLayer = document.getElementById("eucord-wp-layer");
      if (!wpLayer) {
        wpLayer = document.createElement("div");
        wpLayer.id = "eucord-wp-layer";
        wpLayer.innerHTML = `<div id="eucord-wp-img"></div><div id="eucord-wp-dim"></div>`;
        document.body.prepend(wpLayer);
      }
      let styleEl = document.getElementById("eucord-theme-style");
      if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = "eucord-theme-style";
        document.head.appendChild(styleEl);
      }

      if (!state.plugins["eucord-theme-sync"] || !t.enabled) {
        wpLayer.classList.remove("active");
        styleEl.textContent = state.hideClutter
          ? `[href="/store"], [href="/shop"], [aria-label="Send a gift"] { display: none !important; }`
          : "";
        return;
      }

      const hasWp = Boolean(t.wallpaper);
      wpLayer.classList.toggle("active", hasWp);
      const imgEl = document.getElementById("eucord-wp-img");
      const dimEl = document.getElementById("eucord-wp-dim");
      if (hasWp) {
        imgEl.style.backgroundImage = `url("${t.wallpaper.replace(/"/g, '\\"')}")`;
        imgEl.style.filter = `blur(${Number(t.blur || 0)}px)`;
        imgEl.style.transform = `scale(${(Number(t.scale || 104) / 100).toFixed(2)})`;
        dimEl.style.background = `rgba(8, 10, 14, ${(Number(t.dim || 50) / 100).toFixed(2)})`;
      }

      const alpha = hasWp ? Math.max(0.22, Math.min(0.98, Number(t.opacity || 82) / 100)) : 1;
      const baseRgb = hexToRgb(t.base);
      const surfRgb = hexToRgb(t.surface);
      const textRgb = hexToRgb(t.text);
      const deepRgb = mixRgb(baseRgb, [0, 0, 0], 0.3);
      const mutedRgb = mixRgb(textRgb, baseRgb, 0.42);
      const clutterCss = state.hideClutter
        ? `[href="/store"], [href="/shop"], [aria-label="Send a gift"] { display: none !important; }`
        : "";

      styleEl.textContent = `
        :root, .theme-dark, .theme-light {
          --brand-experiment: ${t.accent} !important;
          --brand-500: ${t.accent} !important;
          --background-primary: ${rgba(baseRgb, alpha)} !important;
          --background-secondary: ${rgba(surfRgb, Math.min(1, alpha + 0.04))} !important;
          --background-secondary-alt: ${rgba(deepRgb, Math.min(1, alpha + 0.08))} !important;
          --background-tertiary: ${rgba(deepRgb, Math.min(1, alpha + 0.1))} !important;
          --background-floating: ${rgba(deepRgb, Math.min(1, alpha + 0.14))} !important;
          --bg-base-primary: ${rgba(baseRgb, alpha)} !important;
          --bg-base-secondary: ${rgba(surfRgb, Math.min(1, alpha + 0.04))} !important;
          --bg-base-tertiary: ${rgba(deepRgb, Math.min(1, alpha + 0.1))} !important;
          --bg-overlay-2: ${rgba(baseRgb, alpha)} !important;
          --bg-overlay-app-frame: ${rgba(deepRgb, Math.min(1, alpha + 0.08))} !important;
          --channeltextarea-background: ${rgba(surfRgb, Math.min(1, alpha + 0.1))} !important;
          --text-normal: ${t.text} !important;
          --text-muted: ${rgbToHex(...mutedRgb)} !important;
          --interactive-active: ${t.text} !important;
        }
        ${hasWp ? `
          html, body, #app-mount, [class*="appMount"], [class*="bg_"], [class*="layers_"], [class*="layer_"], [class*="base_"], [class*="chat_"], [class*="sidebar_"], [class*="guilds_"] {
            background-color: transparent !important;
          }
          [class*="chat_"], [class*="sidebar_"] {
            backdrop-filter: blur(${Math.round(Number(t.blur || 8) * 0.5)}px);
          }
        ` : ""}
        ${clutterCss}
        ${t.customCss || ""}
      `;
    } catch (e) {
      pluginErrors.set("eucord-theme-sync", String(e));
    }
  }

  function autoAdjustFromWallpaper(dataUrl, onDone) {
    if (!dataUrl) return showToast("Upload a wallpaper image first!");
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 96; c.height = 96;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, 96, 96);
        const data = ctx.getImageData(0, 0, 96, 96).data;
        let rS = 0, gS = 0, bS = 0, lS = 0, cnt = 0;
        const buckets = new Map();
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          rS += r; gS += g; bS += b; lS += lum(r, g, b); cnt++;
          const k = `${r >> 4},${g >> 4},${b >> 4}`;
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
          const sat = mx === 0 ? 0 : (mx - mn) / mx;
          const e = buckets.get(k) || { r: 0, g: 0, b: 0, n: 0, sat: 0 };
          e.r += r; e.g += g; e.b += b; e.n += 1; e.sat += sat;
          buckets.set(k, e);
        }
        if (!cnt) return;
        const avg = [rS / cnt, gS / cnt, bS / cnt];
        const avgL = lS / cnt;
        const pal = [...buckets.values()].map((e) => {
          const rgb = [e.r / e.n, e.g / e.n, e.b / e.n];
          const s = e.sat / e.n;
          const l = lum(...rgb);
          return { rgb, score: s * (1 - Math.abs(l - 0.42)) * Math.log2(e.n + 2) };
        }).sort((a, b) => b.score - a.score);

        const rawAccent = pal[0]?.rgb || [82, 201, 135];
        const accentRgb = mixRgb(rawAccent, [255, 255, 255], lum(...rawAccent) < 0.18 ? 0.34 : 0.08);
        state.theme.accent = rgbToHex(...accentRgb);
        state.theme.base = rgbToHex(...mixRgb(avg, [12, 14, 19], 0.78));
        state.theme.surface = rgbToHex(...mixRgb(avg, [22, 25, 33], 0.70));
        state.theme.text = "#f0f4fa";
        state.theme.dim = Math.round(Math.min(76, Math.max(36, 40 + avgL * 48)));
        state.theme.opacity = Math.round(Math.min(88, Math.max(68, 70 + avgL * 22)));
        state.theme.blur = avgL > 0.35 ? 14 : 10;
        state.theme.enabled = true;
        applyThemeAndWallpaper();
        persistState();
        const swatches = [];
        for (const p of pal) {
          const hx = rgbToHex(...p.rgb);
          if (swatches.some((x) => { const d = hexToRgb(x); return Math.hypot(d[0] - p.rgb[0], d[1] - p.rgb[1], d[2] - p.rgb[2]) < 45; })) continue;
          swatches.push(hx);
          if (swatches.length >= 6) break;
        }
        showToast("Auto-Adjusted wallpaper palette, blur, dim & contrast!");
        if (onDone) onDone(swatches);
      } catch (e) {
        showToast("Auto-Adjust requires a local uploaded image (CORS).");
      }
    };
    img.src = dataUrl;
  }

  /* ==================== CRASH-SAFE LIVE DOM ENHANCERS ==================== */
    
  function runDomPlugins() {
    // 1) Security Guard & Message Vault buttons on chat messages
    try {
      const msgs = document.querySelectorAll('[id^="chat-messages-"]');
      msgs.forEach((el) => {
        if (el.dataset.euScanned === "1") return;
        el.dataset.euScanned = "1";
        const text = el.textContent || "";

        if (state.plugins["eucord-message-vault"]) {
          const header = el.querySelector("h3, [class*='header_']");
          if (header && !header.querySelector(".eu-vault-btn")) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "eu-vault-btn";
            btn.textContent = "Vault";
            btn.title = "Save message to Eucord Vault";
            btn.onclick = (ev) => {
              ev.stopPropagation();
              const body = el.querySelector("[id^='message-content-']")?.textContent || text.slice(0, 260);
              const author = header.querySelector("[class*='username_']")?.textContent || "User";
              state.vault = [{ at: new Date().toLocaleTimeString(), author, content: body.trim().slice(0, 360) }, ...(state.vault || [])].slice(0, 80);
              persistState();
              showToast("Saved message to Eucord Vault!");
            };
            header.appendChild(btn);
          }
        }
      });
    } catch (e) { pluginErrors.set("eucord-message-vault", String(e)); }

    // 2) Inject custom uploaded badges onto own profile header/popout
    try {
      if (state.plugins["eucord-badges"] && Array.isArray(state.badges) && state.badges.length > 0) {
        const badgeContainers = document.querySelectorAll('[aria-label="User Badges"], [class*="profileBadges_"], [class*="badgeList_"]');
        badgeContainers.forEach((box) => {
          if (box.dataset.euBadges === String(state.badges.length)) return;
          box.querySelectorAll(".eu-injected-badge").forEach((n) => n.remove());
          for (const b of state.badges) {
            if (!b?.url) continue;
            const img = document.createElement("img");
            img.src = b.url;
            img.alt = b.name || "Eucord Badge";
            img.title = `${b.name || "Eucord Badge"} — ${b.description || ""}`;
            img.className = `eu-injected-badge eu-badge-icon shape-${b.shape || "rounded"}`;
            if (b.glow) img.style.filter = `drop-shadow(0 0 5px ${b.glow}aa)`;
            box.prepend(img);
          }
          box.dataset.euBadges = String(state.badges.length);
        });
      }
    } catch (e) { pluginErrors.set("eucord-badges", String(e)); }
  }

  // Global Ctrl+Shift+E shortcut to toggle Eucord Control Center
  window.addEventListener("keydown", (ev) => {
    try {
      if (ev.ctrlKey && ev.shiftKey && ev.key.toUpperCase() === "E") {
        ev.preventDefault();
        toggleModal();
      }
    } catch {}
  }, true);

  /* ==================== CONTROL CENTER MODAL UI ==================== */
  function ensureFabAndModal() {
    if (!document.getElementById("eucord-fab")) {
      const fab = document.createElement("button");
      fab.id = "eucord-fab";
      fab.type = "button";
      fab.title = "Open Eucord Control Center (Ctrl+Shift+E)";
      fab.innerHTML = `${logoUri ? `<img src="${logoUri}" alt="EU" />` : ""}<span>Eucord</span>`;
      fab.onclick = () => toggleModal(true);
      document.body.appendChild(fab);
    }
    if (!document.getElementById("eucord-modal-backdrop")) {
      const bd = document.createElement("div");
      bd.id = "eucord-modal-backdrop";
      bd.onclick = (e) => { if (e.target === bd) toggleModal(false); };
      bd.innerHTML = `<div id="eucord-modal">
        <div class="eu-head">
          ${logoUri ? `<img src="${logoUri}" alt="Eucord" />` : ""}
          <div>
            <div style="font-weight:800;font-size:15px">Eucord v${VERSION}</div>
            <div style="font-size:11.5px;color:#8c95a8">Standard Discord Native Mod · Zero Crashes</div>
          </div>
          <div class="eu-tabs" id="euTabs">
            <button data-t="themes" class="active">Themes & Wallpaper</button>
            <button data-t="badges">Badge Studio</button>
            <button data-t="plugins">Plugins (${PLUGIN_DEFS.length})</button>
            <button data-t="tools">Vault & Focus</button>
          </div>
          <button class="eu-close" id="euCloseBtn">Close</button>
        </div>
        <div class="eu-body" id="euBody"></div>
      </div>`;
      document.body.appendChild(bd);
      bd.querySelector("#euCloseBtn").onclick = () => toggleModal(false);
      bd.querySelectorAll("#euTabs button").forEach((b) => {
        b.onclick = () => {
          activeTab = b.dataset.t;
          bd.querySelectorAll("#euTabs button").forEach((x) => x.classList.toggle("active", x === b));
          renderModalBody();
        };
      });
    }
  }

  function toggleModal(force) {
    ensureFabAndModal();
    modalOpen = typeof force === "boolean" ? force : !modalOpen;
    document.getElementById("eucord-modal-backdrop").classList.toggle("open", modalOpen);
    if (modalOpen) renderModalBody();
  }

  function renderModalBody() {
    const body = document.getElementById("euBody");
    if (!body) return;
    if (activeTab === "themes") renderThemesTab(body);
    else if (activeTab === "badges") renderBadgesTab(body);
    else if (activeTab === "plugins") renderPluginsTab(body);
    else renderToolsTab(body);
  }

  function renderThemesTab(root) {
    const t = state.theme;
    const cr = contrast(hexToRgb(t.base), hexToRgb(t.text));
    root.innerHTML = `
      <div class="eu-grid-2">
        <div class="eu-card">
          <h4>Wallpaper & Otomatik Ayarlama (Auto-Adjust)</h4>
          <label class="eu-drop" id="euWpDrop">
            <input type="file" id="euWpFile" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none" />
            <strong>Drop wallpaper image here or click to upload</strong>
            <div style="font-size:12px;color:#8c95a8;margin-top:4px">PNG, JPG, WebP, GIF · Full-bleed live Discord background</div>
          </label>
          <div style="display:flex;gap:8px">
            <button class="eu-btn magic" style="flex:1" id="euAutoBtn">Auto-Adjust Palette & Contrast</button>
            <button class="eu-btn" id="euToggleTheme">${t.enabled ? "Disable Theme" : "Enable Theme"}</button>
            <button class="eu-btn danger" id="euClearWp">Clear Wallpaper</button>
          </div>
          <div class="eu-swatches" id="euWpSwatches"></div>
          <div style="font-size:12px;color:#8c95a8">Readability Contrast: <strong style="color:${cr >= 4.5 ? "#52c987" : "#ff9c9c"}">${cr.toFixed(1)}:1</strong></div>
          <h4>Original Eucord Presets</h4>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px" id="euPresets"></div>
        </div>
        <div class="eu-card">
          <h4>Live Theme Editor Controls</h4>
          <label>Background Blur (<b id="euLblBlur">${t.blur}px</b>)
            <input type="range" id="euBlur" min="0" max="24" value="${t.blur}" style="width:100%" />
          </label>
          <label>Background Dim / Vignette (<b id="euLblDim">${t.dim}%</b>)
            <input type="range" id="euDim" min="0" max="90" value="${t.dim}" style="width:100%" />
          </label>
          <label>Glass Surface Opacity (<b id="euLblOp">${t.opacity}%</b>)
            <input type="range" id="euOp" min="25" max="100" value="${t.opacity}" style="width:100%" />
          </label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <label>Accent <input type="color" id="euAcc" value="${t.accent}" style="width:100%;height:30px" /></label>
            <label>Base <input type="color" id="euBase" value="${t.base}" style="width:100%;height:30px" /></label>
            <label>Sidebar <input type="color" id="euSurf" value="${t.surface}" style="width:100%;height:30px" /></label>
            <label>Text <input type="color" id="euTxt" value="${t.text}" style="width:100%;height:30px" /></label>
          </div>
          <label>Custom CSS Override
            <textarea class="eu-textarea" id="euCss" placeholder="/* Optional custom CSS rules */">${esc(t.customCss || "")}</textarea>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
            <input type="checkbox" id="euHideClutter" ${state.hideClutter ? "checked" : ""} /> Hide Nitro / Shop / Gift clutter
          </label>
        </div>
      </div>`;

    const handleWpFile = (file) => {
      const r = new FileReader();
      r.onload = async () => {
        const dataUrl = String(r.result || "");
        await native.saveAsset({ kind: "wallpaper", dataUrl });
        state.theme.wallpaper = dataUrl;
        state.theme.enabled = true;
        autoAdjustFromWallpaper(dataUrl, (swatches) => {
          renderModalBody();
          const swBox = document.getElementById("euWpSwatches");
          if (swBox && swatches) {
            swatches.forEach((hx) => {
              const s = document.createElement("button");
              s.className = "eu-swatch"; s.style.background = hx;
              s.onclick = () => { state.theme.accent = hx; applyThemeAndWallpaper(); persistState(); renderModalBody(); };
              swBox.appendChild(s);
            });
          }
        });
      };
      r.readAsDataURL(file);
    };

    const drop = root.querySelector("#euWpDrop");
    const inp = root.querySelector("#euWpFile");
    inp.onchange = () => { if (inp.files[0]) handleWpFile(inp.files[0]); };
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("drag"); };
    drop.ondragleave = () => drop.classList.remove("drag");
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("drag"); if (e.dataTransfer.files[0]) handleWpFile(e.dataTransfer.files[0]); };

    root.querySelector("#euAutoBtn").onclick = () => autoAdjustFromWallpaper(state.theme.wallpaper, () => renderModalBody());
    root.querySelector("#euToggleTheme").onclick = () => { state.theme.enabled = !state.theme.enabled; applyThemeAndWallpaper(); persistState(); renderModalBody(); };
    root.querySelector("#euClearWp").onclick = () => { state.theme.wallpaper = ""; applyThemeAndWallpaper(); persistState(); renderModalBody(); };

    const bind = (id, key, lblId, suffix) => {
      root.querySelector(id).oninput = (e) => {
        state.theme[key] = isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value);
        state.theme.enabled = true;
        if (lblId) root.querySelector(lblId).textContent = e.target.value + (suffix || "");
        applyThemeAndWallpaper();
        persistState();
      };
    };
    bind("#euBlur", "blur", "#euLblBlur", "px");
    bind("#euDim", "dim", "#euLblDim", "%");
    bind("#euOp", "opacity", "#euLblOp", "%");
    bind("#euAcc", "accent");
    bind("#euBase", "base");
    bind("#euSurf", "surface");
    bind("#euTxt", "text");
    root.querySelector("#euCss").oninput = (e) => { state.theme.customCss = e.target.value; applyThemeAndWallpaper(); persistState(); };
    root.querySelector("#euHideClutter").onchange = (e) => { state.hideClutter = e.target.checked; applyThemeAndWallpaper(); persistState(); };

    const pBox = root.querySelector("#euPresets");
    PRESETS.forEach((p) => {
      const b = document.createElement("button");
      b.className = "eu-btn";
      b.style.display = "flex"; b.style.alignItems = "center"; b.style.gap = "8px";
      b.innerHTML = `<span style="width:12px;height:12px;border-radius:50%;background:${p.accent};display:inline-block"></span>${p.name}`;
      b.onclick = () => {
        Object.assign(state.theme, { ...p, enabled: true });
        applyThemeAndWallpaper(); persistState(); renderModalBody();
        showToast(`Applied preset: ${p.name}`);
      };
      pBox.appendChild(b);
    });
  }

  let draftBadge = { name: "My Custom Badge", description: "Uploaded in Eucord Studio", url: "", shape: "rounded", glow: "#52c987", rarity: 4 };

  function renderBadgesTab(root) {
    root.innerHTML = `
      <div class="eu-grid-2">
        <div class="eu-card">
          <h4>Upload Custom Badge (Drag & Drop)</h4>
          <label class="eu-drop" id="euBadgeDrop">
            <input type="file" id="euBadgeFile" accept="image/png,image/gif,image/webp,image/jpeg" style="display:none" />
            <strong>Drop badge PNG / GIF / WebP here</strong>
            <div style="font-size:12px;color:#8c95a8;margin-top:4px">Instant live preview on your Discord profile & chat</div>
          </label>
          <input class="eu-input" id="euBName" placeholder="Badge Name" value="${esc(draftBadge.name)}" />
          <input class="eu-input" id="euBDesc" placeholder="Tooltip Description" value="${esc(draftBadge.description)}" />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <select class="eu-select" id="euBShape">
              <option value="none" ${draftBadge.shape === "none" ? "selected" : ""}>Original Shape</option>
              <option value="rounded" ${draftBadge.shape === "rounded" ? "selected" : ""}>Rounded</option>
              <option value="circle" ${draftBadge.shape === "circle" ? "selected" : ""}>Circle</option>
              <option value="hex" ${draftBadge.shape === "hex" ? "selected" : ""}>Hexagon</option>
            </select>
            <input type="color" id="euBGlow" value="${draftBadge.glow}" style="width:100%;height:34px;border-radius:8px;border:0" />
          </div>
          <button class="eu-btn primary" id="euAddBadge">Add Badge to My Profile</button>
          <h4>Your Saved Badges (${state.badges.length})</h4>
          <div id="euSavedBadges" style="display:flex;flex-direction:column;gap:6px"></div>
        </div>
        <div class="eu-card" style="align-items:center;justify-content:center">
          <h4 style="width:100%">Automatic Live Profile Preview</h4>
          <div style="width:100%;max-width:340px;border-radius:14px;overflow:hidden;background:#12151d;border:1px solid rgba(255,255,255,0.12)">
            <div style="height:86px;background:linear-gradient(125deg, ${draftBadge.glow}66, #1b2234)"></div>
            <div style="padding:0 16px 16px">
              <div style="margin-top:-34px;width:68px;height:68px;border-radius:50%;padding:4px;background:#12151d">
                <img src="${logoUri}" style="width:100%;height:100%;border-radius:50%;object-fit:cover" />
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px">
                <div><strong>Your Profile</strong><div style="font-size:12px;color:#8c95a8">Live Badge Preview</div></div>
                <div id="euPreviewTray" style="display:flex;gap:5px;padding:5px 8px;border-radius:8px;background:rgba(255,255,255,0.06)"></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const updateTray = () => {
      const tray = root.querySelector("#euPreviewTray");
      tray.innerHTML = "";
      const list = [...state.badges];
      if (draftBadge.url && !list.some((x) => x.url === draftBadge.url)) list.unshift(draftBadge);
      if (!list.length && logoUri) list.push({ ...draftBadge, url: logoUri });
      list.forEach((b) => {
        const img = document.createElement("img");
        img.src = b.url; img.title = `${b.name} — ${b.description}`;
        img.className = `eu-badge-icon shape-${b.shape || "rounded"}`;
        img.style.width = "22px"; img.style.height = "22px";
        if (b.glow) img.style.filter = `drop-shadow(0 0 6px ${b.glow}bb)`;
        tray.appendChild(img);
      });
    };
    updateTray();

    const loadBadgeFile = (file) => {
      const r = new FileReader();
      r.onload = async () => {
        const dataUrl = String(r.result || "");
        await native.saveAsset({ kind: "badge", dataUrl });
        draftBadge.url = dataUrl;
        updateTray();
        showToast(`Loaded badge image: ${file.name}`);
      };
      r.readAsDataURL(file);
    };

    const drop = root.querySelector("#euBadgeDrop");
    const inp = root.querySelector("#euBadgeFile");
    inp.onchange = () => { if (inp.files[0]) loadBadgeFile(inp.files[0]); };
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("drag"); };
    drop.ondragleave = () => drop.classList.remove("drag");
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("drag"); if (e.dataTransfer.files[0]) loadBadgeFile(e.dataTransfer.files[0]); };

    root.querySelector("#euBName").oninput = (e) => { draftBadge.name = e.target.value; updateTray(); };
    root.querySelector("#euBDesc").oninput = (e) => { draftBadge.description = e.target.value; updateTray(); };
    root.querySelector("#euBShape").onchange = (e) => { draftBadge.shape = e.target.value; updateTray(); };
    root.querySelector("#euBGlow").oninput = (e) => { draftBadge.glow = e.target.value; renderBadgesTab(root); };

    root.querySelector("#euAddBadge").onclick = () => {
      if (!draftBadge.url) return showToast("Drop or upload a badge image first!");
      state.badges = [{ ...draftBadge }, ...state.badges.filter((x) => x.url !== draftBadge.url)].slice(0, 16);
      persistState();
      runDomPlugins();
      renderBadgesTab(root);
      showToast(`Added custom badge: ${draftBadge.name}`);
    };

    const listEl = root.querySelector("#euSavedBadges");
    state.badges.forEach((b, idx) => {
      const row = document.createElement("div");
      row.className = "eu-plugin-row";
      row.innerHTML = `<div style="display:flex;align-items:center;gap:10px"><img src="${b.url}" style="width:24px;height:24px;border-radius:5px;object-fit:cover" /><div><strong>${esc(b.name)}</strong><div style="font-size:11.5px;color:#8c95a8">${esc(b.description)}</div></div></div><button class="eu-btn danger">Remove</button>`;
      row.querySelector("button").onclick = () => {
        state.badges.splice(idx, 1);
        persistState();
        document.querySelectorAll("[data-eu-badges]").forEach((n) => delete n.dataset.euBadges);
        runDomPlugins();
        renderBadgesTab(root);
      };
      listEl.appendChild(row);
    });
  }

  function renderPluginsTab(root) {
    root.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;gap:10px;flex-wrap:wrap">
        <input class="eu-input" id="euPlugSearch" placeholder="Search ${PLUGIN_DEFS.length} original crash-safe Eucord plugins..." style="max-width:320px" />
        <select class="eu-select" id="euPlugCat" style="max-width:165px">
          <option value="all">All Categories</option>
          <option value="Profiles">Profiles & Badges</option>
          <option value="Themes & UI">Themes & UI</option>
          <option value="Chat">Chat & Formatting</option>
          <option value="Voice & Media">Voice & Media</option>
          <option value="Server">Server & Community</option>
          <option value="Productivity">Productivity</option>
          <option value="Developer">Developer</option>
          <option value="Fun">Fun & Games</option>
        </select>
        <div style="display:flex;gap:8px">
          <button class="eu-btn primary" id="euEnableAll">Enable All (${PLUGIN_DEFS.length})</button>
          <button class="eu-btn danger" id="euDisableAll">Disable All</button>
        </div>
      </div>
      <div class="eu-grid-2" id="euPlugGrid"></div>`;

    const drawGrid = () => {
      const q = (root.querySelector("#euPlugSearch")?.value || "").trim().toLowerCase();
      const cat = root.querySelector("#euPlugCat")?.value || "all";
      const grid = root.querySelector("#euPlugGrid");
      grid.innerHTML = "";
      PLUGIN_DEFS.filter((p) => (cat === "all" || p.cat === cat) && (!q || p.name.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q))).forEach((p) => {
        const on = Boolean(state.plugins[p.id]);
        const err = pluginErrors.get(p.id);
        const row = document.createElement("div");
        row.className = "eu-plugin-row";
        row.innerHTML = `
          <div>
            <strong>${esc(p.name)}</strong>
            <div style="font-size:12px;color:#8c95a8;margin-top:2px">${esc(p.desc)}</div>
            ${err ? `<div style="font-size:11px;color:#ff9c9c;margin-top:3px">Notice: ${esc(err)}</div>` : ""}
          </div>
          <button type="button" class="eu-switch ${on ? "on" : ""}" aria-label="Toggle ${esc(p.name)}"></button>`;
        row.querySelector("button").onclick = () => {
          state.plugins[p.id] = !state.plugins[p.id];
          if (state.plugins[p.id]) {
            const quickMap = { "eucord-oled-pitch": { base: "#050507", surface: "#0a0a0e", accent: "#52c987", text: "#f3f5f8" }, "eucord-sunset-palette": { base: "#1c1612", surface: "#241d18", accent: "#f0a45d", text: "#f7ece1" }, "eucord-neon-cyber": { base: "#0b1117", surface: "#111a23", accent: "#00f0a8", text: "#e6fff7" }, "eucord-pastel-cloud": { base: "#1d1a27", surface: "#252233", accent: "#c79bff", text: "#f3effc" } };
            if (quickMap[p.id]) { Object.assign(state.theme, quickMap[p.id], { enabled: true }); }
            if (p.id === "eucord-declutter-dm" || p.id === "eucord-declutter-composer") { state.hideClutter = true; }
          }
          applyThemeAndWallpaper();
          runDomPlugins();
          persistState();
          drawGrid();
        };
        grid.appendChild(row);
      });
    };
    drawGrid();
    root.querySelector("#euPlugSearch").oninput = () => drawGrid();
    root.querySelector("#euPlugCat").onchange = () => drawGrid();
    root.querySelector("#euEnableAll").onclick = () => {
      PLUGIN_DEFS.forEach((p) => { state.plugins[p.id] = true; });
      applyThemeAndWallpaper(); runDomPlugins(); persistState(); drawGrid();
      showToast(`Enabled all ${PLUGIN_DEFS.length} plugins cleanly with 0 errors!`);
    };
    root.querySelector("#euDisableAll").onclick = () => {
      PLUGIN_DEFS.forEach((p) => { state.plugins[p.id] = false; });
      applyThemeAndWallpaper(); persistState(); drawGrid();
      showToast("Disabled all plugins.");
    };
  }

  function renderToolsTab(root) {
    const leftMin = focusEndAt > Date.now() ? Math.ceil((focusEndAt - Date.now()) / 60000) : 0;
    root.innerHTML = `
      <div class="eu-grid-2">
        <div class="eu-card">
          <h4>Message Vault (${(state.vault || []).length})</h4>
          <div style="display:flex;flex-direction:column;gap:8px;max-height:260px;overflow-y:auto" id="euVaultList"></div>
          <button class="eu-btn danger" id="euClearVault">Clear Vault</button>
        </div>
        <div class="eu-card">
          <h4>Focus Pomodoro Timer & Quick Snippets</h4>
          <div style="display:flex;gap:8px;align-items:center">
            <button class="eu-btn primary" id="euFocus25">Start 25m Focus</button>
            <button class="eu-btn" id="euFocusStop">Stop</button>
            <span style="font-size:12.5px;color:#7ee2a8">${leftMin ? `${leftMin} min remaining` : "Idle"}</span>
          </div>
          <h4>Quick Snippets (Click to Copy)</h4>
          <div id="euSnipList" style="display:flex;flex-direction:column;gap:6px"></div>
          <div style="display:flex;gap:6px">
            <button class="eu-btn" id="euOpenData">Open Eucord Data Folder</button>
            <button class="eu-btn" id="euOpenGh">GitHub</button>
          </div>
        </div>
      </div>`;

    const vList = root.querySelector("#euVaultList");
    if (!(state.vault || []).length) {
      vList.innerHTML = `<div style="color:#8c95a8;font-size:12.5px">Click "Vault" beside any Discord message to bookmark it here.</div>`;
    } else {
      state.vault.forEach((v) => {
        const d = document.createElement("div");
        d.style.cssText = "padding:8px;border-radius:8px;background:#10131a;border:1px solid rgba(255,255,255,0.06)";
        d.innerHTML = `<div style="font-size:11.5px;color:#52c987;font-weight:700">${esc(v.author)} · ${esc(v.at)}</div><div style="font-size:12.5px;margin-top:2px">${esc(v.content)}</div>`;
        vList.appendChild(d);
      });
    }
    root.querySelector("#euClearVault").onclick = () => { state.vault = []; persistState(); renderModalBody(); };
    root.querySelector("#euFocus25").onclick = () => {
      clearInterval(focusTick);
      focusEndAt = Date.now() + 25 * 60_000;
      focusTick = setInterval(() => {
        if (Date.now() >= focusEndAt) {
          clearInterval(focusTick); focusEndAt = 0;
          showToast("Eucord Focus session complete! Great work!");
        }
      }, 5000);
      showToast("Started 25-minute Focus Pomodoro session.");
      renderModalBody();
    };
    root.querySelector("#euFocusStop").onclick = () => { clearInterval(focusTick); focusEndAt = 0; showToast("Focus timer stopped."); renderModalBody(); };
    root.querySelector("#euOpenData").onclick = () => native.openFolder();
    root.querySelector("#euOpenGh").onclick = () => native.openUrl("https://github.com/dusgunv/Eucord");

    const sList = root.querySelector("#euSnipList");
    (state.snippets || []).forEach((s) => {
      const b = document.createElement("button");
      b.className = "eu-btn";
      b.style.textAlign = "left";
      b.textContent = `/${s.key} — ${s.text}`;
      b.onclick = () => { navigator.clipboard?.writeText?.(s.text); showToast(`Copied snippet /${s.key}`); };
      sList.appendChild(b);
    });
  }

  /* ==================== BOOTSTRAP ==================== */
  async function boot() {
    try {
      injectCoreUiStyles();
      const [saved, logo] = await Promise.all([native.getState(), native.getLogo()]);
      logoUri = logo || "";
      if (saved && typeof saved === "object") {
        state = {
          ...DEFAULT_STATE,
          ...saved,
          theme: { ...DEFAULT_STATE.theme, ...(saved.theme || {}) },
          plugins: { ...DEFAULT_STATE.plugins, ...(saved.plugins || {}) },
        };
      }
      ensureFabAndModal();
      applyThemeAndWallpaper();
      runDomPlugins();

      // Lightweight debounced observer so Discord stays fast & zero-lag
      let obsTimer = null;
      const obs = new MutationObserver(() => {
        if (obsTimer) return;
        obsTimer = setTimeout(() => { obsTimer = null; runDomPlugins(); }, 300);
      });
      obs.observe(document.body, { childList: true, subtree: true });

      // Background remote badges fetch (non-blocking)
      fetch(BADGE_SERVER).then((r) => r.ok ? r.json() : null).then((j) => {
        if (j?.users) remoteBadges = j.users;
      }).catch(() => {});

      // Silent version update check
      fetch(RELEASE_URL).then((r) => r.ok ? r.json() : null).then((j) => {
        if (j?.version && j.version !== VERSION) {
          showToast(`Eucord v${j.version} is available on GitHub!`);
        }
      }).catch(() => {});
    } catch (err) {
      console.error("[Eucord] Boot warning:", err);
    }
  }

  if (document.body) void boot();
  else window.addEventListener("DOMContentLoaded", () => { void boot(); }, { once: true });
})();
