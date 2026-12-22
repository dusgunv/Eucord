// @description Save friends' birthdays locally and check upcoming celebrations anytime with /birthday.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_birthdays_v2";
  const load = () => { try { const v = phoenix.storage.get(KEY); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
  const save = (m) => { try { phoenix.storage.set(KEY, m); } catch {} };
  phoenix.commands?.register?.({
    name: "birthday",
    description: "Save or view friends' birthdays (MM-DD)",
    subcommands: [
      { name: "set", description: "Save a birthday", options: [{ name: "name", type: "string", required: true }, { name: "date", type: "string", required: true, description: "MM-DD" }] },
      { name: "list", description: "View all saved birthdays" },
      { name: "remove", description: "Remove a birthday", options: [{ name: "name", type: "string", required: true }] },
    ],
    execute: async (_a, ctx) => {
      try {
        const sub = ctx.subcommand?.[0] || "list";
        const m = load();
        if (sub === "set") {
          const n = String(ctx.options?.name || "").trim().slice(0, 40);
          const d = String(ctx.options?.date || "").trim();
          if (!n || !/^\d{2}-\d{2}$/.test(d)) { phoenix.ui.toast("Use MM-DD format, e.g. 08-24."); return; }
          m[n] = d; save(m); phoenix.ui.toast(`Saved birthday: ${n} (${d})`); return;
        }
        if (sub === "remove") {
          const n = String(ctx.options?.name || "").trim();
          delete m[n]; save(m); phoenix.ui.toast(`Removed ${n}.`); return;
        }
        const entries = Object.entries(m).sort((a, b) => a[1].localeCompare(b[1]));
        const text = entries.length ? entries.map(([n, d]) => `${d} — ${n}`).join("\n") : "No birthdays saved yet. Use /birthday set <name> <MM-DD>.";
        await phoenix.ui.showSheet({ title: `Eucord Birthday Book (${entries.length})`, text, options: ["Close"] });
      } catch {}
    },
  });
})();
