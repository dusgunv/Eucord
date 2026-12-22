// @description Notifies you with a desktop toast whenever any watched keyword appears in incoming messages.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions gateway
"use strict";
(() => {
const cfg = phoenix.settings.define({
    words: { type: "text", title: "Watched Keywords (comma-separated)", description: "Toast alert when any word appears in live chat.", default: "" },
  });
  let lastToast = 0;
  phoenix.gateway?.on?.("MESSAGE_CREATE", (m) => {
    try {
      const list = String(cfg.words || "").split(",").map((s) => s.trim().toLowerCase()).filter((s) => s.length >= 2);
      if (!list.length || Date.now() - lastToast < 4000) return;
      const body = String(m?.content || "").toLowerCase();
      const hit = list.find((w) => body.includes(w));
      if (hit) {
        lastToast = Date.now();
        phoenix.ui.toast(`Keyword "${hit}" from ${m.author?.username || "someone"}`);
      }
    } catch {}
  });
})();
