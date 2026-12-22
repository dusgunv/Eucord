// @description Schedule quick in-app countdown reminders with desktop alert notifications (/remind).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const timers = new Set();
  phoenix.commands?.register?.({
    name: "remind",
    description: "Set a countdown reminder in minutes",
    options: [
      { name: "minutes", type: "integer", required: true, minValue: 1, maxValue: 720, description: "Minutes from now" },
      { name: "text", type: "string", required: true, description: "What to remind you about" },
    ],
    execute: (_a, ctx) => {
      const mins = Math.min(720, Math.max(1, Number(ctx.options?.minutes) || 5));
      const msg = String(ctx.options?.text || "Reminder").trim().slice(0, 180);
      const id = setTimeout(() => {
        timers.delete(id);
        phoenix.ui.notify?.({ title: "Eucord Reminder", body: msg, accent: 0xff52c987 });
      }, mins * 60_000);
      timers.add(id);
      phoenix.ui.toast(`Reminder set for ${mins} min: ${msg}`);
    },
  });
  phoenix.onUnload?.(() => { for (const id of timers) clearTimeout(id); timers.clear(); });
})();
