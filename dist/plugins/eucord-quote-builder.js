// @description Copy any message formatted as a clean Discord Markdown quote with author attribution.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.ui?.addMessageAction?.({
    label: "Eucord: Copy Formatted Quote",
    visible: (ctx) => Boolean(String(ctx.message?.content ?? "").trim()),
    onPress: (ctx) => {
      try {
        const m = ctx.message;
        const author = m.author?.global_name || m.author?.username || "Unknown";
        const body = String(m.content || "").split("\n").map((l) => `> ${l}`).join("\n");
        phoenix.ui.copy(`${body}\n-# — ${author}`);
        phoenix.ui.toast("Formatted quote copied.");
      } catch {}
    },
  });
})();
