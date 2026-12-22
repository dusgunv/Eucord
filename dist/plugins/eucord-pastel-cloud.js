// @description Applies a soft pastel lavender & slate cozy theme preset (/pastel-ui).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const CSS = ":root { --brand-500: #c79bff; --background-base-lowest: #16141e; --background-base-low: #1d1a27; --background-base-lower: #252233; --background-surface-high: #2f2b40; --text-default: #f3effc; --text-muted: #aba3c2; }";
  phoenix.commands?.register?.({ name: "pastel-ui", description: "Apply Pastel Cloud theme", execute: () => { try { phoenix.themes?.setCss?.(CSS); phoenix.ui.toast("Applied Pastel Cloud theme."); } catch {} } });
})();
