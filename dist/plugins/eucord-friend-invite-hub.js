// @description Create, list, and revoke personal Discord friend invite links quickly with /friend-link.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "friend-link",
    description: "Create, list, or revoke Discord friend invite links",
    subcommands: [
      { name: "create", description: "Generate a new friend invite link" },
      { name: "list", description: "List your active friend invite links" },
      { name: "revoke", description: "Revoke all active friend invite links" },
    ],
    execute: async (_args, ctx) => {
      try {
        const sub = ctx.subcommand?.[0] || "list";
        if (sub === "create") {
          const res = await phoenix.discord.post("/users/@me/invites", {});
          if (!res.ok) { phoenix.ui.toast(`Failed (HTTP ${res.status})`); return; }
          const link = `https://discord.gg/${res.json()?.code || ""}`;
          phoenix.ui.copy(link);
          phoenix.ui.toast(`Created & copied: ${link}`);
          return;
        }
        if (sub === "revoke") {
          const res = await phoenix.discord.delete("/users/@me/invites");
          phoenix.ui.toast(res.ok ? "Revoked all friend invite links." : `Failed (HTTP ${res.status})`);
          return;
        }
        const res = await phoenix.discord.get("/users/@me/invites");
        const arr = res.ok && Array.isArray(res.json()) ? res.json() : [];
        const text = arr.length ? arr.map((x) => `https://discord.gg/${x.code} (uses: ${x.uses ?? 0}/${x.max_uses ?? 5})`).join("\n") : "No active friend invite links.";
        await phoenix.ui.showSheet({ title: `Friend Invites (${arr.length})`, text, options: ["Close"] });
      } catch {}
    },
  });
})();
