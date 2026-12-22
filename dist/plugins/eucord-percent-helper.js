// @description Instant percentage, discount, and ratio math helper (/percent).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "percent",
    description: "Calculate X% of Y quickly",
    options: [
      { name: "pct", type: "number", required: true, description: "Percentage (e.g. 15)" },
      { name: "total", type: "number", required: true, description: "Base number (e.g. 240)" },
    ],
    execute: (_a, ctx) => {
      const p = Number(ctx.options?.pct || 0), t = Number(ctx.options?.total || 0);
      const val = (p / 100) * t;
      phoenix.ui.toast(`${p}% of ${t} = ${val.toFixed(2)} (after discount: ${(t - val).toFixed(2)})`);
    },
  });
})();
