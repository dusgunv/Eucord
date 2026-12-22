// @description Bookmark your favorite channels and server IDs with custom labels using /pins.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_channel_pins_v2";
  const load = () => { try { const a = phoenix.storage.get(KEY); return Array.isArray(a) ? a : []; } catch { return []; } };
  phoenix.commands?.register?.({
    name: "pins",
    description: "Pin the current channel or view your pinned channel directory",
    subcommands: [
      { name: "add", description: "Bookmark current channel", options: [{ name: "label", type: "string", required: true }] },
      { name: "list", description: "List bookmarked channels" },
    ],
    execute: async (_a, ctx) => {
      const list = load();
      if (ctx.subcommand?.[0] === "add") {
        const here = phoenix.here?.() || {};
        const label = String(ctx.options?.label || "Channel").trim().slice(0, 40);
        const url = `https://discord.com/channels/${here.guildId || "@me"}/${here.channelId || ""}`;
        phoenix.storage.set(KEY, [{ label, url }, ...list.filter((x) => x.label !== label)].slice(0, 40));
        phoenix.ui.toast(`Pinned: ${label}`); return;
      }
      const text = list.length ? list.map((x, i) => `${i + 1}. ${x.label} — ${x.url}`).join("\n") : "No pinned channels yet. Use /pins add <label>.";
      await phoenix.ui.showSheet({ title: `Pinned Channels (${list.length})`, text, options: ["Close"] });
    },
  });
})();
