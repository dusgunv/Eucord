// @description Persistent local multi-note scratchpad inside Discord accessible anytime via /note.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_scratchpad_v2";
  const load = () => { try { const m = phoenix.storage.get(KEY); return m && typeof m === "object" ? m : {}; } catch { return {}; } };
  phoenix.commands?.register?.({
    name: "note",
    description: "Save or view quick local scratchpad notes",
    subcommands: [
      { name: "save", description: "Write a note", options: [{ name: "title", type: "string", required: true }, { name: "body", type: "string", required: true }] },
      { name: "list", description: "View all notes" },
      { name: "delete", description: "Delete a note", options: [{ name: "title", type: "string", required: true }] },
    ],
    execute: async (_a, ctx) => {
      const sub = ctx.subcommand?.[0] || "list";
      const m = load();
      if (sub === "save") {
        const k = String(ctx.options?.title || "").trim().slice(0, 40);
        m[k] = String(ctx.options?.body || "").trim().slice(0, 1000);
        phoenix.storage.set(KEY, m); phoenix.ui.toast(`Saved note: ${k}`); return;
      }
      if (sub === "delete") { delete m[String(ctx.options?.title || "").trim()]; phoenix.storage.set(KEY, m); phoenix.ui.toast("Note deleted."); return; }
      const entries = Object.entries(m);
      const text = entries.length ? entries.map(([k, v]) => `## ${k}\n${v}`).join("\n\n") : "Scratchpad is empty. Use /note save <title> <body>.";
      await phoenix.ui.showSheet({ title: `Eucord Scratchpad (${entries.length})`, text, options: ["Close"] });
    },
  });
})();
