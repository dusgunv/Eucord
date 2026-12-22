// @description Generate clean call agendas and bullet checklists for group voice/text sessions (/agenda).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "agenda",
    description: "Format a clean meeting/session agenda (separate items with |)",
    options: [
      { name: "title", type: "string", required: true },
      { name: "topics", type: "string", required: true, description: "Topics separated by |" },
    ],
    execute: (_a, ctx) => {
      const title = String(ctx.options?.title || "Session Agenda").trim();
      const items = String(ctx.options?.topics || "").split("|").map((s) => s.trim()).filter(Boolean);
      return { content: [`### 📋 ${title}`, ...items.map((x, i) => `${i + 1}. [ ] ${x}`)].join("\n") };
    },
  });
})();
