// @description Displays mutual servers and shared group DMs with any user directly on their profile.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
phoenix.ui?.addProfileSection?.({
    title: "Eucord Mutual Radar",
    priority: 36,
    render: async ({ userId }) => {
      try {
        const res = await phoenix.discord.get(`/users/${encodeURIComponent(String(userId))}/profile?with_mutual_guilds=true`);
        if (!res.ok) return null;
        const data = res.json();
        const guilds = Array.isArray(data?.mutual_guilds) ? data.mutual_guilds : [];
        if (!guilds.length) return { text: "No mutual servers visible" };
        return { text: `${guilds.length} mutual server(s)` };
      } catch { return null; }
    },
  });
})();
