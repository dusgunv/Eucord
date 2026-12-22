// @description Compare two short strings and spot character/word differences (/compare).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "compare",
    description: "Compare two strings for equality and length delta",
    options: [{ name: "a", type: "string", required: true }, { name: "b", type: "string", required: true }],
    execute: (_a, ctx) => {
      const a = String(ctx.options?.a || ""), b = String(ctx.options?.b || "");
      if (a === b) { phoenix.ui.toast("Exact match (identical)!"); return; }
      let idx = 0;
      while (idx < a.length && idx < b.length && a[idx] === b[idx]) idx++;
      phoenix.ui.toast(`Differs at index ${idx} (len ${a.length} vs ${b.length})`);
    },
  });
})();
