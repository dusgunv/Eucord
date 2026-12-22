// @description Calculate gaming eDPI and cm/360 equivalents quickly via /edpi.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "edpi",
    description: "Calculate mouse eDPI (DPI x In-Game Sensitivity)",
    options: [
      { name: "dpi", type: "number", required: true, minValue: 100, maxValue: 32000 },
      { name: "sens", type: "number", required: true, minValue: 0.01, maxValue: 100 },
    ],
    execute: (_a, ctx) => {
      const d = Number(ctx.options?.dpi), s = Number(ctx.options?.sens);
      phoenix.ui.toast(`${d} DPI x ${s} sens = ${(d * s).toFixed(1)} eDPI`);
    },
  });
})();
