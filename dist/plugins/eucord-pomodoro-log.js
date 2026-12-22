// @description Log completed deep-work sessions and view your total focus minutes (/worklog).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_worklog_v2";
  const load = () => { try { const a = phoenix.storage.get(KEY); return Array.isArray(a) ? a : []; } catch { return []; } };
  phoenix.commands?.register?.({
    name: "worklog",
    description: "Log focused study/work minutes or view total",
    subcommands: [
      { name: "add", options: [{ name: "minutes", type: "integer", required: true, minValue: 1, maxValue: 600 }, { name: "topic", type: "string", required: false }] },
      { name: "stats", description: "View total logged focus time" },
    ],
    execute: async (_a, ctx) => {
      const list = load();
      if (ctx.subcommand?.[0] === "add") {
        const mins = Number(ctx.options?.minutes || 25);
        const topic = String(ctx.options?.topic || "Focus").trim().slice(0, 40);
        phoenix.storage.set(KEY, [{ at: new Date().toISOString().slice(0, 10), mins, topic }, ...list].slice(0, 120));
        phoenix.ui.toast(`Logged ${mins} min on ${topic}.`); return;
      }
      const total = list.reduce((a, b) => a + (Number(b.mins) || 0), 0);
      const text = `Total Focus Time: ${total} min (${(total / 60).toFixed(1)} hrs)\n\n` + list.slice(0, 20).map((x) => `[${x.at}] ${x.mins}m — ${x.topic}`).join("\n");
      await phoenix.ui.showSheet({ title: "Eucord Work Log", text, options: ["Close"] });
    },
  });
})();
