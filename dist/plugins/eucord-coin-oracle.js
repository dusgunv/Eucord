// @description Fair coin flip and multi-option decision maker (/choose).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "choose",
    description: "Pick randomly from options separated by | (leave blank for coin flip)",
    options: [{ name: "options", type: "string", required: false, description: "e.g. Pizza | Sushi | Burger" }],
    execute: (_a, ctx) => {
      const opts = String(ctx.options?.options || "").split("|").map((s) => s.trim()).filter(Boolean);
      const pool = opts.length >= 2 ? opts : ["Heads", "Tails"];
      const winner = pool[Math.floor(Math.random() * pool.length)];
      return { content: `🎯 Choice: **${winner}**` };
    },
  });
})();
