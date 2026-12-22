// @description Keeps your active channel open after forwarding a message instead of jumping to the destination channel.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
let undo = null;
  try { if (typeof phoenix.ui?.stayAfterForward === "function") undo = phoenix.ui.stayAfterForward(); } catch {}
  phoenix.onUnload?.(() => { try { undo?.(); } catch {} undo = null; });
})();
