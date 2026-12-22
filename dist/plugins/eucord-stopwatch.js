// @description Precision stopwatch with start, lap, and stop controllable right inside Discord (/stopwatch).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
let startMs = 0;
  const laps = [];
  const fmt = (ms) => `${(ms / 1000).toFixed(2)}s`;
  phoenix.commands?.register?.({
    name: "stopwatch",
    description: "Start, lap, or stop the Eucord stopwatch",
    subcommands: [
      { name: "start", description: "Start or restart stopwatch" },
      { name: "lap", description: "Record a lap split" },
      { name: "stop", description: "Stop and view summary" },
    ],
    execute: async (_a, ctx) => {
      const sub = ctx.subcommand?.[0] || "start";
      if (sub === "start") { startMs = Date.now(); laps.length = 0; phoenix.ui.toast("Stopwatch started."); return; }
      if (!startMs) { phoenix.ui.toast("Stopwatch is not running."); return; }
      const elapsed = Date.now() - startMs;
      if (sub === "lap") { laps.push(elapsed); phoenix.ui.toast(`Lap ${laps.length}: ${fmt(elapsed)}`); return; }
      startMs = 0;
      const text = `Total: ${fmt(elapsed)}\n${laps.map((l, i) => `Lap ${i + 1}: ${fmt(l)}`).join("\n")}`;
      await phoenix.ui.showSheet({ title: "Eucord Stopwatch", text, options: ["Close"] });
    },
  });
})();
