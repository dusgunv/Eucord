// @description Send fun word-scramble puzzles for friends in chat (/scramble).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "scramble",
    description: "Scramble a word and post it with a spoilered answer",
    options: [{ name: "word", type: "string", required: true }],
    execute: (_a, ctx) => {
      const w = String(ctx.options?.word || "").trim().slice(0, 40);
      const arr = [...w];
      for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
      return { content: `🧩 Unscramble: **${arr.join("")}** (Answer: ||${w}||)` };
    },
  });
})();
