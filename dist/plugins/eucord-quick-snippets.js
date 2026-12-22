// @description Create and expand reusable personal text snippets and slash macros with /snippet.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
  const STORE_KEY = "eucord_quick_snippets_v2";
  const loadSnippets = () => {
    try { const s = phoenix.storage.get(STORE_KEY); return s && typeof s === "object" ? s : {}; } catch { return {}; }
  };
  const saveSnippets = (s) => { try { phoenix.storage.set(STORE_KEY, s); } catch {} };

  phoenix.commands?.register?.({
    name: "snippet",
    description: "Save, send, or list custom text snippets",
    subcommands: [
      {
        name: "send",
        description: "Send a saved snippet into the current channel",
        options: [{ name: "key", type: "string", required: true, description: "Snippet key" }],
      },
      {
        name: "save",
        description: "Save or update a snippet",
        options: [
          { name: "key", type: "string", required: true, description: "Short snippet key" },
          { name: "text", type: "string", required: true, description: "Snippet content" },
        ],
      },
      {
        name: "delete",
        description: "Delete a saved snippet",
        options: [{ name: "key", type: "string", required: true, description: "Snippet key" }],
      },
      { name: "list", description: "Show all saved snippets" },
    ],
    execute: async (_args, ctx) => {
      try {
        const sub = ctx.subcommand?.[0] || "list";
        const map = loadSnippets();
        if (sub === "save") {
          const key = String(ctx.options?.key ?? "").trim().toLowerCase().slice(0, 32);
          const val = String(ctx.options?.text ?? "").trim().slice(0, 1800);
          if (!key || !val) { phoenix.ui.toast("Provide a snippet key and text."); return; }
          map[key] = val;
          saveSnippets(map);
          phoenix.ui.toast(`Saved snippet: ${key}`);
          return;
        }
        if (sub === "delete") {
          const key = String(ctx.options?.key ?? "").trim().toLowerCase();
          if (key in map) { delete map[key]; saveSnippets(map); phoenix.ui.toast(`Deleted snippet: ${key}`); }
          else { phoenix.ui.toast(`Snippet not found: ${key}`); }
          return;
        }
        if (sub === "send") {
          const key = String(ctx.options?.key ?? "").trim().toLowerCase();
          if (!map[key]) { phoenix.ui.toast(`Snippet not found: ${key}`); return; }
          return { content: map[key] };
        }
        const entries = Object.entries(map);
        const text = entries.length
          ? entries.map(([k, v]) => `/${k} -> ${v.slice(0, 120)}${v.length > 120 ? "..." : ""}`).join("\n\n")
          : "No snippets yet. Run /snippet save <key> <text> to add one.";
        await phoenix.ui.showSheet({ title: `Eucord Quick Snippets (${entries.length})`, text, options: ["Close"] });
      } catch {}
    },
  });
})();
