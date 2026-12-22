// @description Applies a WCAG AAA high-contrast dark theme for crystal-clear legibility (/contrast-ui).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const CSS = ":root { --brand-500: #6bf0a6; --background-base-lowest: #080a0e; --background-base-low: #0d1017; --background-base-lower: #141923; --background-surface-high: #1d2433; --text-default: #ffffff; --text-muted: #c6d0e0; --border-subtle: #46536b; }";
  phoenix.commands?.register?.({ name: "contrast-ui", description: "Apply WCAG AAA High-Contrast theme", execute: () => { try { phoenix.themes?.setCss?.(CSS); phoenix.ui.toast("Applied High-Contrast theme."); } catch {} } });
})();
