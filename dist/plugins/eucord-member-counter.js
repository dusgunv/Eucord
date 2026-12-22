// @description Track live server member & online snapshots and compare growth over time with /members.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
const KEY = "eucord_member_snaps_v2";
  phoenix.commands?.register?.({
    name: "members",
    description: "Check live member & online counts plus delta since last check",
    execute: async () => {
      try {
        const gid = phoenix.here?.()?.guildId;
        if (!gid) { phoenix.ui.toast("Run /members inside a server."); return; }
        const res = await phoenix.discord.get(`/guilds/${encodeURIComponent(String(gid))}?with_counts=true`);
        if (!res.ok) return;
        const g = res.json();
        const total = Number(g.approximate_member_count || 0);
        const online = Number(g.approximate_presence_count || 0);
        const map = (phoenix.storage.get(KEY) && typeof phoenix.storage.get(KEY) === "object") ? phoenix.storage.get(KEY) : {};
        const prev = map[gid];
        const delta = prev ? total - prev.total : 0;
        map[gid] = { total, online, at: Date.now() };
        phoenix.storage.set(KEY, map);
        const sign = delta > 0 ? "+" : "";
        phoenix.ui.toast(`${g.name}: ${total} members (${sign}${delta}), ${online} online.`);
      } catch {}
    },
  });
})();
