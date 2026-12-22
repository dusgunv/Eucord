// @description Copy the plain readable text of any message with mention/emoji syntax tidied up.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.ui?.addMessageAction?.({
    label: "Eucord: Copy Clean Plaintext",
    visible: (ctx) => Boolean(String(ctx.message?.content ?? "").trim()),
    onPress: (ctx) => {
      try {
        const clean = String(ctx.message?.content || "")
          .replace(/<a?:([a-zA-Z0-9_]+):\d+>/g, ":$1:")
          .replace(/<@!?\d+>/g, "@user")
          .replace(/<#\d+>/g, "#channel")
          .replace(/[*_~`>|]/g, "");
        phoenix.ui.copy(clean.trim());
        phoenix.ui.toast("Clean plaintext copied.");
      } catch {}
    },
  });
})();
