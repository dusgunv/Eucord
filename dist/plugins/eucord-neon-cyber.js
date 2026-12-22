// @description Applies an obsidian & neon-emerald cyber theme preset (/cyber-ui).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const CSS = ":root { --brand-500: #00f0a8; --background-base-lowest: #070b0f; --background-base-low: #0b1117; --background-base-lower: #111a23; --background-surface-high: #172430; --text-default: #e6fff7; --text-muted: #7ab3a3; }";
  phoenix.commands?.register?.({ name: "cyber-ui", description: "Apply Cyber Emerald theme", execute: () => { try { phoenix.themes?.setCss?.(CSS); phoenix.ui.toast("Applied Cyber Emerald theme."); } catch {} } });
})();
