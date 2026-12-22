// @description Create clean numbered emoji reaction polls ready for chat with /quickpoll.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const NUMS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣"];
  phoenix.commands?.register?.({
    name: "quickpoll",
    description: "Build a formatted quick poll (separate options with |)",
    options: [
      { name: "question", type: "string", required: true, description: "Poll question" },
      { name: "options", type: "string", required: true, description: "Options separated by | (e.g. Yes | No | Maybe)" },
    ],
    execute: (_a, ctx) => {
      const q = String(ctx.options?.question || "").trim();
      const opts = String(ctx.options?.options || "").split("|").map((s) => s.trim()).filter(Boolean).slice(0, 6);
      if (!q || opts.length < 2) { phoenix.ui.toast("Provide a question and at least 2 options separated by |."); return; }
      const lines = [`### 📊 ${q}`, "", ...opts.map((o, i) => `${NUMS[i]} ${o}`)];
      return { content: lines.join("\n") };
    },
  });
})();
