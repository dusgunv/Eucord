// @description Save and organize your personal favorite GIF links by tag and drop them into chat fast with /gif.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_gif_shelf_v2";
  const load = () => { try { const v = phoenix.storage.get(KEY); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
  const save = (m) => { try { phoenix.storage.set(KEY, m); } catch {} };
  phoenix.commands?.register?.({
    name: "gif",
    description: "Send, save, or list your personal Eucord GIF shelf",
    subcommands: [
      { name: "send", description: "Send a saved GIF", options: [{ name: "name", type: "string", required: true }] },
      { name: "save", description: "Save a GIF URL", options: [{ name: "name", type: "string", required: true }, { name: "url", type: "string", required: true }] },
      { name: "list", description: "List saved GIFs" },
    ],
    execute: async (_a, ctx) => {
      try {
        const sub = ctx.subcommand?.[0] || "list";
        const m = load();
        if (sub === "save") {
          const k = String(ctx.options?.name || "").trim().toLowerCase().slice(0, 32);
          const u = String(ctx.options?.url || "").trim();
          if (!k || !u.startsWith("https://")) { phoenix.ui.toast("Provide a name and https:// GIF URL."); return; }
          m[k] = u; save(m); phoenix.ui.toast(`Saved GIF: ${k}`); return;
        }
        if (sub === "send") {
          const k = String(ctx.options?.name || "").trim().toLowerCase();
          if (!m[k]) { phoenix.ui.toast(`GIF not found: ${k}`); return; }
          return { content: m[k] };
        }
        const entries = Object.entries(m);
        const text = entries.length ? entries.map(([k, u]) => `${k} -> ${u}`).join("\n") : "No saved GIFs yet. Use /gif save <name> <url>.";
        await phoenix.ui.showSheet({ title: `Eucord GIF Shelf (${entries.length})`, text, options: ["Close"] });
      } catch {}
    },
  });
})();
