// @description Track upcoming releases, exams, or trips and check remaining days with /countdown.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_countdowns_v2";
  const load = () => { try { const a = phoenix.storage.get(KEY); return Array.isArray(a) ? a : []; } catch { return []; } };
  phoenix.commands?.register?.({
    name: "countdown",
    description: "Add or view date countdowns (YYYY-MM-DD)",
    subcommands: [
      { name: "add", description: "Add target date", options: [{ name: "name", type: "string", required: true }, { name: "date", type: "string", required: true, description: "YYYY-MM-DD" }] },
      { name: "list", description: "View active countdowns" },
    ],
    execute: async (_a, ctx) => {
      const list = load();
      if (ctx.subcommand?.[0] === "add") {
        const name = String(ctx.options?.name || "").trim().slice(0, 40);
        const ts = Date.parse(String(ctx.options?.date || "").trim());
        if (!name || !Number.isFinite(ts)) { phoenix.ui.toast("Use YYYY-MM-DD format."); return; }
        phoenix.storage.set(KEY, [{ name, ts }, ...list.filter((x) => x.name !== name)].slice(0, 30));
        phoenix.ui.toast(`Added countdown: ${name}`); return;
      }
      const now = Date.now();
      const text = list.length ? list.map((x) => {
        const d = Math.ceil((x.ts - now) / 86_400_000);
        return `${x.name}: ${d >= 0 ? `${d} day(s) left` : `${Math.abs(d)} day(s) ago`}`;
      }).join("\n") : "No countdowns yet. Use /countdown add <name> <YYYY-MM-DD>.";
      await phoenix.ui.showSheet({ title: "Eucord Countdowns", text, options: ["Close"] });
    },
  });
})();
