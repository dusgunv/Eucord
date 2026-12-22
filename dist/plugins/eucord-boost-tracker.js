// @description Inspect the current server's Nitro boost level, boost count, and perks progress via /boosts.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "boosts",
    description: "Check boost level and boost progress for the current server",
    execute: async () => {
      try {
        const gid = phoenix.here?.()?.guildId;
        if (!gid) { phoenix.ui.toast("Run /boosts inside a server."); return; }
        const res = await phoenix.discord.get(`/guilds/${encodeURIComponent(String(gid))}`);
        if (!res.ok) return;
        const g = res.json();
        const tier = Number(g.premium_tier || 0);
        const count = Number(g.premium_subscription_count || 0);
        const nextReq = tier === 0 ? 2 : tier === 1 ? 7 : tier === 2 ? 14 : 14;
        const text = `Server: ${g.name}\nCurrent Tier: Level ${tier}\nActive Boosts: ${count}\nNext Milestone: ${tier >= 3 ? "Max Tier Reached!" : `${Math.max(0, nextReq - count)} more boost(s) needed`}\nVanity URL: ${g.vanity_url_code ? "discord.gg/" + g.vanity_url_code : "None"}`;
        await phoenix.ui.showSheet({ title: "Eucord Boost Tracker", text, options: ["Close"] });
      } catch {}
    },
  });
})();
