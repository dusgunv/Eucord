// @description Applies a cozy warm low-blue-light evening theme to ease late-night eye strain (/sunset-ui).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const CSS = ":root { --brand-500: #f0a45d; --background-base-lowest: #14100d; --background-base-low: #1c1612; --background-base-lower: #241d18; --background-surface-high: #2e251f; --text-default: #f7ece1; --text-muted: #b59e8b; }";
  phoenix.commands?.register?.({ name: "sunset-ui", description: "Apply Cozy Sunset warm theme", execute: () => { try { phoenix.themes?.setCss?.(CSS); phoenix.ui.toast("Applied Cozy Sunset theme."); } catch {} } });
})();
