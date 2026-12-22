// @description Run named short countdown timers (e.g. tea, oven, match) with /timer.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const active = new Map();
  phoenix.commands?.register?.({
    name: "timer",
    description: "Start a short seconds countdown timer",
    options: [
      { name: "seconds", type: "integer", required: true, minValue: 5, maxValue: 3600 },
      { name: "label", type: "string", required: false },
    ],
    execute: (_a, ctx) => {
      const sec = Math.min(3600, Math.max(5, Number(ctx.options?.seconds) || 60));
      const lbl = String(ctx.options?.label || "Timer").trim().slice(0, 32);
      if (active.has(lbl)) clearTimeout(active.get(lbl));
      const t = setTimeout(() => { active.delete(lbl); phoenix.ui.notify?.({ title: "Eucord Timer Done", body: `${lbl} (${sec}s) finished!`, accent: 0xffe4c26b }); }, sec * 1000);
      active.set(lbl, t);
      phoenix.ui.toast(`Timer "${lbl}" started for ${sec}s.`);
    },
  });
  phoenix.onUnload?.(() => { for (const t of active.values()) clearTimeout(t); active.clear(); });
})();
