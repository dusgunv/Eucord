// @description View every role in the current server with HEX colors, hoisted flags, and position hierarchy via /roles.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "roles",
    description: "List roles in the current server sorted by hierarchy",
    execute: async () => {
      try {
        const gid = phoenix.here?.()?.guildId;
        if (!gid) { phoenix.ui.toast("Run /roles inside a server."); return; }
        const res = await phoenix.discord.get(`/guilds/${encodeURIComponent(String(gid))}/roles`);
        if (!res.ok) { phoenix.ui.toast(`HTTP ${res.status}`); return; }
        const roles = (Array.isArray(res.json()) ? res.json() : []).sort((a, b) => (b.position || 0) - (a.position || 0));
        const text = roles.map((r, i) => {
          const c = r.color ? "#" + Number(r.color).toString(16).padStart(6, "0") : "#default";
          return `${i + 1}. ${r.name} (${c})${r.hoist ? " [Hoisted]" : ""}`;
        }).join("\n");
        await phoenix.ui.showSheet({ title: `Server Roles (${roles.length})`, text, options: ["Close"] });
      } catch {}
    },
  });
})();
