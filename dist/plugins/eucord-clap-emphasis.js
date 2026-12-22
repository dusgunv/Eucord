// @description Format punchy announcement text with custom emoji or symbol separators (/shout).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "shout",
    description: "Add emphasis separators between words",
    options: [
      { name: "text", type: "string", required: true },
      { name: "sep", type: "string", required: false, description: "Separator (default: ✨)" },
    ],
    execute: (_a, ctx) => {
      const sep = String(ctx.options?.sep || "✨").trim().slice(0, 8);
      const words = String(ctx.options?.text || "").trim().split(/\s+/).filter(Boolean);
      return { content: words.join(` ${sep} `) };
    },
  });
})();
