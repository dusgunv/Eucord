// @description Inspect character count, word count, line count, and reading time on any message or with /wordcount.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const stats = (text) => {
    const s = String(text || "");
    const words = s.trim() ? s.trim().split(/\s+/).length : 0;
    const lines = s ? s.split("\n").length : 0;
    const secs = Math.max(1, Math.round((words / 200) * 60));
    return `Characters: ${s.length}\nWords: ${words}\nLines: ${lines}\nEst. read time: ${secs}s`;
  };
  phoenix.ui?.addMessageAction?.({
    label: "Eucord: Word & Char Stats",
    visible: (ctx) => Boolean(String(ctx.message?.content ?? "").trim()),
    onPress: async (ctx) => {
      try { await phoenix.ui.showSheet({ title: "Message Statistics", text: stats(ctx.message?.content), options: ["Close"] }); } catch {}
    },
  });
  phoenix.commands?.register?.({
    name: "wordcount",
    description: "Count words, characters, and lines in text",
    options: [{ name: "text", type: "string", required: true }],
    execute: async (_a, ctx) => { await phoenix.ui.showSheet({ title: "Word Counter", text: stats(ctx.options?.text), options: ["Close"] }); },
  });
})();
