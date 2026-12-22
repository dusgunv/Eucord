// @description Check palindromes or mirror text cleanly (/mirror).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "mirror",
    description: "Check if text is a palindrome and show its mirror",
    options: [{ name: "text", type: "string", required: true }],
    execute: (_a, ctx) => {
      const raw = String(ctx.options?.text || "").trim();
      const norm = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
      const rev = [...norm].reverse().join("");
      phoenix.ui.toast(norm && norm === rev ? `"${raw}" IS a palindrome!` : `Mirror: ${[...raw].reverse().join("")}`);
    },
  });
})();
