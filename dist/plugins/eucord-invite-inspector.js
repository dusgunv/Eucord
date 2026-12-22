// @description Inspect any discord.gg invite code before joining to see member counts, online count, and server info (/invite-info).
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "invite-info",
    description: "Preview a Discord invite code before joining",
    options: [{ name: "code", type: "string", required: true, description: "Invite code or discord.gg/code" }],
    execute: async (_a, ctx) => {
      try {
        const code = String(ctx.options?.code || "").trim().replace(/^https?:\/\/(?:www\.)?(?:discord\.gg|discord\.com\/invite)\//i, "").replace(/[^a-zA-Z0-9-]/g, "");
        if (!code) { phoenix.ui.toast("Invalid invite code."); return; }
        const res = await phoenix.discord.get(`/invites/${encodeURIComponent(code)}?with_counts=true&with_expiration=true`);
        if (!res.ok) { phoenix.ui.toast(`Invite invalid or expired (HTTP ${res.status}).`); return; }
        const d = res.json();
        const text = [
          `Server: ${d.guild?.name || "Group DM / Unknown"}`,
          `Channel: #${d.channel?.name || "-"}`,
          `Members: ${d.approximate_member_count ?? "-"} (Online: ${d.approximate_presence_count ?? "-"})`,
          `Inviter: ${d.inviter?.username || "Server Vanity"}`,
          d.guild?.description ? `\nDescription: ${d.guild.description}` : "",
        ].filter(Boolean).join("\n");
        await phoenix.ui.showSheet({ title: `Invite: ${code}`, text, options: ["Close"] });
      } catch {}
    },
  });
})();
