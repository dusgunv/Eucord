// @description Inspect exactly who reacted with each emoji on any message in a clean summary sheet.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
  phoenix.ui?.addMessageAction?.({
    label: "Eucord: Reaction Radar",
    visible: (ctx) => {
      try { return Array.isArray(ctx.message?.reactions) && ctx.message.reactions.length > 0; } catch { return false; }
    },
    onPress: async (ctx) => {
      try {
        const msg = ctx.message;
        const chId = msg?.channel_id || ctx.channelId;
        const reactions = Array.isArray(msg?.reactions) ? msg.reactions : [];
        if (!chId || !msg?.id || !reactions.length) {
          phoenix.ui.toast("No reactions on this message.");
          return;
        }
        const sections = [];
        for (const r of reactions.slice(0, 8)) {
          const em = r.emoji || {};
          const slug = em.id ? `${em.name}:${em.id}` : em.name;
          if (!slug) continue;
          const res = await phoenix.discord.get(`/channels/${encodeURIComponent(String(chId))}/messages/${encodeURIComponent(String(msg.id))}/reactions/${encodeURIComponent(slug)}?limit=25`);
          const users = res.ok ? res.json() : [];
          const names = Array.isArray(users)
            ? users.map((u) => u.global_name || u.username || u.id).join(", ")
            : "Unable to fetch";
          sections.push(`${em.name || "emoji"} (${r.count ?? users.length}):\n  ${names || "None"}`);
        }
        const text = sections.join("\n\n") || "Could not load reaction users.";
        const pick = await phoenix.ui.showSheet({ title: "Eucord Reaction Radar", text, options: ["Copy List", "Close"] });
        if (pick === 0) { phoenix.ui.copy(text); phoenix.ui.toast("Reactions copied."); }
      } catch (e) {
        phoenix.ui.toast(`Reaction Radar error: ${e}`);
      }
    },
  });
})();
