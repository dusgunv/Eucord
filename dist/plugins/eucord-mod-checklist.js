// @description Quick local moderation reference notes and canned warning templates (/modnote).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_modnotes_v2";
  const load = () => { try { const a = phoenix.storage.get(KEY); return Array.isArray(a) ? a : []; } catch { return []; } };
  phoenix.commands?.register?.({
    name: "modnote",
    description: "Save or review personal moderation log notes",
    subcommands: [
      { name: "add", description: "Log a note", options: [{ name: "entry", type: "string", required: true }] },
      { name: "list", description: "View saved notes" },
      { name: "clear", description: "Clear all mod notes" },
    ],
    execute: async (_a, ctx) => {
      const sub = ctx.subcommand?.[0] || "list";
      if (sub === "add") {
        const entry = `[${new Date().toISOString().slice(0, 16).replace("T", " ")}] ${String(ctx.options?.entry || "").trim().slice(0, 300)}`;
        phoenix.storage.set(KEY, [entry, ...load()].slice(0, 80));
        phoenix.ui.toast("Mod note saved."); return;
      }
      if (sub === "clear") { phoenix.storage.set(KEY, []); phoenix.ui.toast("Cleared mod notes."); return; }
      await phoenix.ui.showSheet({ title: "Eucord Mod Notes", text: load().join("\n") || "No mod notes yet.", options: ["Close"] });
    },
  });
})();
