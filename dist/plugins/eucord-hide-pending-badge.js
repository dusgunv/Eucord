// @description Suppresses noisy pending friend request and message request red badge counters while keeping requests accessible.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const offs = [];
  try {
    if (typeof phoenix.ui?.hideCount === "function") {
      offs.push(phoenix.ui.hideCount("friendRequests"));
      offs.push(phoenix.ui.hideCount("messageRequests"));
    }
  } catch {}
  phoenix.onUnload?.(() => { while (offs.length) { try { offs.pop()(); } catch {} } });
})();
