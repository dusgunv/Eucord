// @description Lists a user's verified external connections (GitHub, Spotify, Steam, Twitch, YouTube) in a clean profile summary.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
phoenix.ui?.addProfileSection?.({
    title: "Linked Accounts",
    priority: 38,
    render: async ({ userId }) => {
      try {
        const res = await phoenix.discord.get(`/users/${encodeURIComponent(String(userId))}/profile`);
        if (!res.ok) return null;
        const list = Array.isArray(res.json()?.connected_accounts) ? res.json().connected_accounts : [];
        if (!list.length) return null;
        return { text: list.slice(0, 6).map((c) => `${c.type}: ${c.name}`).join(" · ") };
      } catch { return null; }
    },
  });
})();
