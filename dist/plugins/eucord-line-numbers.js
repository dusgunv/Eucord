// @description Copy any multiline message with clean line numbers prepended for easy code reviews.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.ui?.addMessageAction?.({
    label: "Eucord: Copy With Line Numbers",
    visible: (ctx) => String(ctx.message?.content ?? "").includes("\n"),
    onPress: (ctx) => {
      try {
        const lines = String(ctx.message?.content || "").split("\n");
        const w = String(lines.length).length;
        const numbered = lines.map((l, i) => `${String(i + 1).padStart(w, " ")} | ${l}`).join("\n");
        phoenix.ui.copy(numbered);
        phoenix.ui.toast("Copied with line numbers.");
      } catch {}
    },
  });
})();
