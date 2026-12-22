// @description One-command true pitch-black OLED theme optimized for dark rooms and OLED displays (/oled).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const CSS = ":root { --brand-500: #52c987; --background-base-lowest: #000000; --background-base-low: #050507; --background-base-lower: #0a0a0e; --background-surface-high: #121218; --background-floating: #060608; --text-default: #f3f5f8; --text-muted: #8a909e; }";
  phoenix.commands?.register?.({ name: "oled", description: "Apply Eucord Pitch-Black OLED theme", execute: () => { try { phoenix.themes?.setCss?.(CSS); phoenix.ui.toast("Applied OLED Pitch-Black theme."); } catch {} } });
})();
