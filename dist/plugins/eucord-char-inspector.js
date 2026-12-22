// @description Inspect Unicode codepoints (U+XXXX) for every character in a string (/unicode).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "unicode",
    description: "Inspect Unicode codepoints of characters",
    options: [{ name: "text", type: "string", required: true }],
    execute: async (_a, ctx) => {
      const chars = [...String(ctx.options?.text || "").slice(0, 40)];
      const text = chars.map((ch) => `'${ch}' -> U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`).join("\n");
      await phoenix.ui.showSheet({ title: "Unicode Inspector", text, monospace: true, options: ["Close"] });
    },
  });
})();
