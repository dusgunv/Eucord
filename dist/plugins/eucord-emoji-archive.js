// @description Bookmark custom emoji markdown strings locally and copy them fast with /emj.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_emoji_archive_v2";
  const load = () => { try { const v = phoenix.storage.get(KEY); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
  const save = (m) => { try { phoenix.storage.set(KEY, m); } catch {} };
  phoenix.commands?.register?.({
    name: "emj",
    description: "Save or copy bookmarked custom emojis",
    subcommands: [
      { name: "save", description: "Bookmark an emoji", options: [{ name: "name", type: "string", required: true }, { name: "emoji", type: "string", required: true }] },
      { name: "list", description: "Show bookmarked emojis" },
    ],
    execute: async (_a, ctx) => {
      const m = load();
      if (ctx.subcommand?.[0] === "save") {
        const k = String(ctx.options?.name || "").trim().toLowerCase().slice(0, 24);
        const e = String(ctx.options?.emoji || "").trim().slice(0, 128);
        if (!k || !e) return;
        m[k] = e; save(m); phoenix.ui.toast(`Saved emoji :${k}:`); return;
      }
      const list = Object.entries(m);
      const text = list.length ? list.map(([k, v]) => `${k}: ${v}`).join("\n") : "No emojis bookmarked yet. Use /emj save <name> <emoji>.";
      await phoenix.ui.showSheet({ title: `Emoji Archive (${list.length})`, text, options: ["Close"] });
    },
  });
})();
