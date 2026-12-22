// @description Unlocks copying and saving avatars opened in Discord's native media viewer cleanly.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
  let undo = null;
  try {
    if (typeof phoenix.ui?.unlockAvatarViewer === "function") {
      undo = phoenix.ui.unlockAvatarViewer();
    }
  } catch {}
  phoenix.onUnload?.(() => { try { undo?.(); } catch {} undo = null; });
})();
