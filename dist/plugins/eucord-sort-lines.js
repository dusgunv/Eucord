// @description Sort, deduplicate, or shuffle comma-separated items cleanly (/sortlist).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "sortlist",
    description: "Sort and deduplicate comma-separated items",
    options: [{ name: "items", type: "string", required: true }],
    execute: (_a, ctx) => {
      const uniq = [...new Set(String(ctx.options?.items || "").split(",").map((s) => s.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      const out = uniq.join(", ");
      phoenix.ui.copy(out); phoenix.ui.toast(`Sorted ${uniq.length} unique item(s) and copied.`);
    },
  });
})();
