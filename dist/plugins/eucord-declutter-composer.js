// @description Hides the Nitro Gift button inside the message composer for a sleeker typing bar.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
let undo = null;
  try { if (typeof phoenix.ui?.hide === "function") undo = phoenix.ui.hide("composer.gift"); } catch {}
  phoenix.onUnload?.(() => { try { undo?.(); } catch {} undo = null; });
})();
