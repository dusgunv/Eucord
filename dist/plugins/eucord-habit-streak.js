// @description Track daily coding, gym, or study streaks locally with /streak.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_streaks_v2";
  const load = () => { try { const m = phoenix.storage.get(KEY); return m && typeof m === "object" ? m : {}; } catch { return {}; } };
  phoenix.commands?.register?.({
    name: "streak",
    description: "Check in or view daily habit streaks",
    subcommands: [
      { name: "checkin", description: "Mark a habit done today", options: [{ name: "habit", type: "string", required: true }] },
      { name: "list", description: "View all streaks" },
    ],
    execute: async (_a, ctx) => {
      const m = load();
      const today = new Date().toISOString().slice(0, 10);
      if (ctx.subcommand?.[0] === "checkin") {
        const h = String(ctx.options?.habit || "").trim().slice(0, 32);
        const cur = m[h] || { count: 0, last: "" };
        if (cur.last === today) { phoenix.ui.toast(`Already checked in "${h}" today (${cur.count}d)!`); return; }
        cur.count += 1; cur.last = today; m[h] = cur;
        phoenix.storage.set(KEY, m); phoenix.ui.toast(`${h}: ${cur.count} day streak!`); return;
      }
      const list = Object.entries(m);
      const text = list.length ? list.map(([h, v]) => `🔥 ${h}: ${v.count} day(s) (last: ${v.last})`).join("\n") : "No streaks yet. Use /streak checkin <habit>.";
      await phoenix.ui.showSheet({ title: "Eucord Habit Streaks", text, options: ["Close"] });
    },
  });
})();
