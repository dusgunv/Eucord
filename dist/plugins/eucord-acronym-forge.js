// @description Generate memorable acronyms from any phrase (/acronym).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "acronym",
    description: "Create an acronym from a phrase",
    options: [{ name: "phrase", type: "string", required: true }],
    execute: (_a, ctx) => {
      const a = String(ctx.options?.phrase || "").trim().split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase()).join("");
      phoenix.ui.copy(a); phoenix.ui.toast(`Acronym: ${a}`);
    },
  });
})();
