// @description Test regular expression patterns against sample text right in Discord (/regex).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "regex",
    description: "Test a regex pattern against sample text",
    options: [
      { name: "pattern", type: "string", required: true },
      { name: "sample", type: "string", required: true },
      { name: "flags", type: "string", required: false, description: "e.g. gi" },
    ],
    execute: async (_a, ctx) => {
      try {
        const re = new RegExp(String(ctx.options?.pattern || ""), String(ctx.options?.flags || "g").replace(/[^gimsuy]/g, ""));
        const matches = [...String(ctx.options?.sample || "").matchAll(re.global ? re : new RegExp(re.source, re.flags + "g"))].slice(0, 30);
        const text = matches.length ? matches.map((m, i) => `#${i + 1} @${m.index}: ${JSON.stringify(m[0])}`).join("\n") : "No matches found.";
        await phoenix.ui.showSheet({ title: `Regex Matches (${matches.length})`, text, monospace: true, options: ["Close"] });
      } catch (e) { phoenix.ui.toast(`Invalid regex: ${e.message}`); }
    },
  });
})();
