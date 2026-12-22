// @description Add custom colored tags and private notes to users, plus account creation age and HD avatar/banner inspector on profiles.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
  const STORE_KEY = "eucord_dossier_v2";
  const DISCORD_EPOCH = 1420070400000n;
  const COLORS = [
    { label: "Emerald", hex: 0x52c987 },
    { label: "Gold", hex: 0xe4c26b },
    { label: "Sky", hex: 0x74a9ff },
    { label: "Rose", hex: 0xf28cb1 },
    { label: "Violet", hex: 0xb78eff },
  ];

  const loadAll = () => {
    try { const d = phoenix.storage.get(STORE_KEY); return d && typeof d === "object" ? d : {}; } catch { return {}; }
  };
  const saveAll = (d) => { try { phoenix.storage.set(STORE_KEY, d); } catch {} };

  const snowflakeAge = (id) => {
    try {
      const ms = Number((BigInt(id) >> 22n) + DISCORD_EPOCH);
      const d = new Date(ms);
      const days = Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
      const years = (days / 365.25).toFixed(1);
      return `${d.toISOString().slice(0, 10)} (${years}y / ${days}d)`;
    } catch { return "-"; }
  };

  let headerDec = null;
  if (typeof phoenix.ui?.addMessageHeaderDecoration === "function") {
    headerDec = phoenix.ui.addMessageHeaderDecoration({
      priority: 40,
      render: ({ userId }) => {
        try {
          const entry = loadAll()[String(userId)];
          if (!entry?.tag) return null;
          return { text: `[${entry.tag}]`, color: entry.color || 0x52c987 };
        } catch { return null; }
      },
    });
  }

  phoenix.ui?.addProfileSection?.({
    title: "Eucord Dossier",
    priority: 30,
    render: ({ userId }) => {
      try {
        const uid = String(userId);
        const entry = loadAll()[uid];
        const parts = [`Created: ${snowflakeAge(uid)}`];
        if (entry?.tag) parts.push(`Tag: ${entry.tag}`);
        if (entry?.note) parts.push(`Note: ${entry.note}`);
        return { text: parts.join(" · ") };
      } catch { return null; }
    },
  });

  phoenix.ui?.addMenuAction?.({
    target: "user",
    label: "Eucord: Dossier & HD Media",
    onPress: async (ctx) => {
      try {
        const uid = String(ctx.id);
        const res = await phoenix.discord.get(`/users/${encodeURIComponent(uid)}`);
        const u = res.ok ? res.json() : {};
        const avatar = u.avatar
          ? `https://cdn.discordapp.com/avatars/${uid}/${u.avatar}.${u.avatar.startsWith("a_") ? "gif" : "png"}?size=4096`
          : null;
        const banner = u.banner
          ? `https://cdn.discordapp.com/banners/${uid}/${u.banner}.${u.banner.startsWith("a_") ? "gif" : "png"}?size=4096`
          : null;
        const dossier = loadAll()[uid] || {};
        const text = [
          `User: ${u.global_name || u.username || uid}`,
          `ID: ${uid}`,
          `Created: ${snowflakeAge(uid)}`,
          `Tag: ${dossier.tag || "None"}`,
          `Private Note: ${dossier.note || "None"}`,
          avatar ? `HD Avatar: ${avatar}` : "",
          banner ? `HD Banner: ${banner}` : "",
        ].filter(Boolean).join("\n");
        const opts = ["Copy User ID", avatar ? "Open HD Avatar" : "Copy Summary", "Clear Tag/Note", "Close"];
        const pick = await phoenix.ui.showSheet({ title: "Eucord User Dossier", text, options: opts });
        if (pick === 0) { phoenix.ui.copy(uid); phoenix.ui.toast("User ID copied."); }
        else if (pick === 1) {
          if (avatar) phoenix.ui.openUrl?.(avatar);
          else { phoenix.ui.copy(text); phoenix.ui.toast("Copied."); }
        } else if (pick === 2) {
          const all = loadAll();
          delete all[uid];
          saveAll(all);
          headerDec?.update?.(uid);
          phoenix.ui.toast("Cleared user tag and note.");
        }
      } catch {}
    },
  });

  phoenix.commands?.register?.({
    name: "eucord-tag",
    description: "Set a colored tag and private note for any user",
    options: [
      { name: "user", type: "user", required: true, description: "Target user" },
      { name: "tag", type: "string", required: true, description: "Short tag label" },
      { name: "note", type: "string", required: false, description: "Optional private note" },
      {
        name: "color",
        type: "string",
        required: false,
        description: "Tag color",
        choices: COLORS.map((c, i) => ({ name: c.label, value: String(i) })),
      },
    ],
    execute: (_args, ctx) => {
      const uid = String(ctx.options?.user ?? "");
      if (!uid) return;
      const all = loadAll();
      const ci = Math.min(COLORS.length - 1, Math.max(0, Number(ctx.options?.color ?? 0) || 0));
      all[uid] = {
        tag: String(ctx.options?.tag ?? "").trim().slice(0, 24),
        note: String(ctx.options?.note ?? "").trim().slice(0, 240),
        color: COLORS[ci].hex,
      };
      saveAll(all);
      headerDec?.update?.(uid);
      phoenix.ui.toast(`Saved tag [${all[uid].tag}] for user.`);
    },
  });
})();
