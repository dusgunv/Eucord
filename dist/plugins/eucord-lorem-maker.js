// @description Generate clean placeholder Lorem Ipsum paragraphs for UI testing (/lorem).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const WORDS = "eucord design velvet aurora pixel prism canvas layout module theme studio shader harmony clarity velvet ember spark".split(" ");
  phoenix.commands?.register?.({
    name: "lorem",
    description: "Generate placeholder text sentences",
    options: [{ name: "sentences", type: "integer", required: false, minValue: 1, maxValue: 8 }],
    execute: (_a, ctx) => {
      const n = Math.min(8, Math.max(1, Number(ctx.options?.sentences) || 2));
      const out = Array.from({ length: n }, () => {
        const s = Array.from({ length: 10 }, () => WORDS[Math.floor(Math.random() * WORDS.length)]).join(" ");
        return s[0].toUpperCase() + s.slice(1) + ".";
      }).join(" ");
      phoenix.ui.copy(out); phoenix.ui.toast("Placeholder text copied.");
    },
  });
})();
