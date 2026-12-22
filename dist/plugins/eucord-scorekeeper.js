// @description Track live game night scores across players right inside Discord (/score).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_scores_v2";
  const load = () => { try { const m = phoenix.storage.get(KEY); return m && typeof m === "object" ? m : {}; } catch { return {}; } };
  phoenix.commands?.register?.({
    name: "score",
    description: "Update or view game-night scoreboard",
    subcommands: [
      { name: "add", options: [{ name: "player", type: "string", required: true }, { name: "points", type: "integer", required: true }] },
      { name: "board", description: "Show current standings" },
      { name: "reset", description: "Reset scoreboard" },
    ],
    execute: async (_a, ctx) => {
      const sub = ctx.subcommand?.[0] || "board";
      const m = load();
      if (sub === "reset") { phoenix.storage.set(KEY, {}); phoenix.ui.toast("Scoreboard reset."); return; }
      if (sub === "add") {
        const p = String(ctx.options?.player || "").trim().slice(0, 32);
        m[p] = (Number(m[p]) || 0) + Number(ctx.options?.points || 0);
        phoenix.storage.set(KEY, m); phoenix.ui.toast(`${p}: ${m[p]} pts`); return;
      }
      const rows = Object.entries(m).sort((a, b) => b[1] - a[1]);
      const text = rows.length ? rows.map(([p, s], i) => `#${i + 1} ${p}: ${s} pts`).join("\n") : "No scores yet.";
      await phoenix.ui.showSheet({ title: "Eucord Scoreboard", text, options: ["Close"] });
    },
  });
})();
