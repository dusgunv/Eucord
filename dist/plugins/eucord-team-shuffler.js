// @description Shuffle a list of player names into balanced random teams for custom lobbies (/teams).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "teams",
    description: "Randomly split players into balanced teams (comma-separated names)",
    options: [
      { name: "players", type: "string", required: true, description: "Comma-separated names" },
      { name: "count", type: "integer", required: false, minValue: 2, maxValue: 6, description: "Number of teams (default: 2)" },
    ],
    execute: (_a, ctx) => {
      const list = String(ctx.options?.players || "").split(",").map((s) => s.trim()).filter(Boolean);
      const n = Math.min(6, Math.max(2, Number(ctx.options?.count) || 2));
      if (list.length < n) { phoenix.ui.toast("Add more players than teams."); return; }
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      const buckets = Array.from({ length: n }, () => []);
      list.forEach((p, idx) => buckets[idx % n].push(p));
      return { content: buckets.map((b, i) => `**Team ${i + 1}:** ${b.join(", ")}`).join("\n") };
    },
  });
})();
