// @description Search and list all channels in the current server by name or type with /channels.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "channels",
    description: "Search channels in the current server",
    options: [{ name: "filter", type: "string", required: false, description: "Optional name filter" }],
    execute: async (_a, ctx) => {
      try {
        const gid = phoenix.here?.()?.guildId;
        if (!gid) { phoenix.ui.toast("Run /channels inside a server."); return; }
        const res = await phoenix.discord.get(`/guilds/${encodeURIComponent(String(gid))}/channels`);
        if (!res.ok) return;
        const q = String(ctx.options?.filter || "").trim().toLowerCase();
        const chs = (Array.isArray(res.json()) ? res.json() : []).filter((c) => !q || String(c.name || "").toLowerCase().includes(q));
        const text = chs.slice(0, 80).map((c) => `[${c.type === 2 ? "VC" : c.type === 4 ? "CAT" : "#"}] ${c.name} (${c.id})`).join("\n") || "No matching channels.";
        await phoenix.ui.showSheet({ title: `Channels (${chs.length})`, text, options: ["Close"] });
      } catch {}
    },
  });
})();
