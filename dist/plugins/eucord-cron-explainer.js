// @description Translate standard 5-field cron schedules into clear human-readable text (/cron).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "cron",
    description: "Explain a 5-field cron expression (min hour dom mon dow)",
    options: [{ name: "expr", type: "string", required: true, description: "e.g. */15 * * * *" }],
    execute: async (_a, ctx) => {
      const parts = String(ctx.options?.expr || "").trim().split(/\s+/);
      if (parts.length !== 5) { phoenix.ui.toast("Cron must have 5 space-separated fields."); return; }
      const labels = ["Minute (0-59)", "Hour (0-23)", "Day of Month (1-31)", "Month (1-12)", "Day of Week (0-6)"];
      const text = parts.map((p, i) => `${labels[i]}: ${p === "*" ? "Every" : p}`).join("\n");
      await phoenix.ui.showSheet({ title: `Cron: ${parts.join(" ")}`, text, options: ["Close"] });
    },
  });
})();
