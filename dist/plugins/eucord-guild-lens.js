// @description Deep server overview sheet (creation date, boosts, members, roles, HD icon/banner) plus effective server permissions inspector.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
  const DISCORD_EPOCH = 1420070400000n;
  const PERM_FLAGS = [
    ["Administrator", 1n << 3n],
    ["Manage Server", 1n << 5n],
    ["Manage Roles", 1n << 28n],
    ["Manage Channels", 1n << 4n],
    ["Kick Members", 1n << 1n],
    ["Ban Members", 1n << 2n],
    ["Manage Messages", 1n << 13n],
    ["Moderate Members", 1n << 40n],
    ["Mention Everyone", 1n << 17n],
    ["Attach Files", 1n << 15n],
    ["Embed Links", 1n << 14n],
  ];

  const createdUtc = (id) => {
    try {
      const ms = Number((BigInt(id) >> 22n) + DISCORD_EPOCH);
      return new Date(ms).toISOString().replace("T", " ").slice(0, 19) + " UTC";
    } catch { return "-"; }
  };

  const inspectGuild = async (guildId) => {
    if (!guildId) { phoenix.ui.toast("Open a server first."); return; }
    try {
      const res = await phoenix.discord.get(`/guilds/${encodeURIComponent(String(guildId))}?with_counts=true`);
      if (!res.ok) { phoenix.ui.toast(`Could not load server (HTTP ${res.status}).`); return; }
      const g = res.json();
      const iconUrl = g.icon ? `https://cdn.discordapp.com/icons/${guildId}/${g.icon}.${g.icon.startsWith("a_") ? "gif" : "png"}?size=4096` : null;
      const bannerUrl = g.banner ? `https://cdn.discordapp.com/banners/${guildId}/${g.banner}.${g.banner.startsWith("a_") ? "gif" : "png"}?size=4096` : null;
      let permLine = "";
      try {
        const me = await phoenix.discord.me();
        if (me?.id && Array.isArray(g.roles)) {
          const mRes = await phoenix.discord.get(`/guilds/${encodeURIComponent(String(guildId))}/members/${me.id}`);
          if (mRes.ok) {
            const member = mRes.json();
            let bits = 0n;
            const roleSet = new Set([String(guildId), ...(Array.isArray(member.roles) ? member.roles.map(String) : [])]);
            for (const r of g.roles) {
              if (roleSet.has(String(r.id))) bits |= BigInt(r.permissions || "0");
            }
            if (String(g.owner_id) === String(me.id)) bits |= (1n << 3n);
            const granted = PERM_FLAGS.filter(([, f]) => (bits & (1n << 3n)) !== 0n || (bits & f) !== 0n).map(([n]) => n);
            permLine = `Your Key Permissions: ${granted.length ? granted.join(", ") : "Standard Member"}`;
          }
        }
      } catch {}

      const text = [
        `Server: ${g.name}`,
        `ID: ${g.id}`,
        `Created: ${createdUtc(g.id)}`,
        `Members: ${g.approximate_member_count ?? "-"} (Online: ${g.approximate_presence_count ?? "-"})`,
        `Boosts: Tier ${g.premium_tier ?? 0} (${g.premium_subscription_count ?? 0} boosts)`,
        `Roles: ${Array.isArray(g.roles) ? g.roles.length : "-"} · Emojis: ${Array.isArray(g.emojis) ? g.emojis.length : "-"}`,
        g.vanity_url_code ? `Vanity: discord.gg/${g.vanity_url_code}` : "",
        permLine,
        g.description ? `\nDescription:\n${g.description}` : "",
      ].filter(Boolean).join("\n");

      const opts = ["Copy Summary"];
      if (iconUrl) opts.push("Open HD Icon");
      if (bannerUrl) opts.push("Open HD Banner");
      opts.push("Close");
      const pick = await phoenix.ui.showSheet({ title: `Eucord Server Lens — ${g.name}`, text, options: opts });
      if (pick === 0) { phoenix.ui.copy(text); phoenix.ui.toast("Server summary copied."); }
      else if (iconUrl && opts[pick] === "Open HD Icon") phoenix.ui.openUrl?.(iconUrl);
      else if (bannerUrl && opts[pick] === "Open HD Banner") phoenix.ui.openUrl?.(bannerUrl);
    } catch (e) {
      phoenix.ui.toast(`Server Lens error: ${e}`);
    }
  };

  phoenix.ui?.addMenuAction?.({
    target: "guild",
    label: "Eucord: Server Lens",
    onPress: (ctx) => { void inspectGuild(ctx.id); },
  });

  phoenix.commands?.register?.({
    name: "guild-lens",
    description: "Inspect the current server details and your effective permissions",
    execute: () => {
      const here = phoenix.here?.();
      void inspectGuild(here?.guildId);
    },
  });
})();
