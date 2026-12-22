// @description Inspect and copy a user's full bio, pronouns, banner color, and profile details from the user context menu.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
phoenix.ui?.addMenuAction?.({
    target: "user",
    label: "Eucord: Inspect Bio & Colors",
    onPress: async (ctx) => {
      try {
        const res = await phoenix.discord.get(`/users/${encodeURIComponent(String(ctx.id))}/profile`);
        if (!res.ok) { phoenix.ui.toast("Could not fetch profile."); return; }
        const p = res.json();
        const u = p?.user || {};
        const up = p?.user_profile || {};
        const hex = u.accent_color ? "#" + Number(u.accent_color).toString(16).padStart(6, "0") : "Default";
        const text = [
          `Name: ${u.global_name || u.username || ctx.id}`,
          `Handle: @${u.username || "-"}`,
          `Pronouns: ${up.pronouns || "None"}`,
          `Accent Color: ${hex}`,
          `Bio:\n${up.bio || "(Empty)"}`,
        ].join("\n");
        const pick = await phoenix.ui.showSheet({ title: "Eucord Bio Showcase", text, options: ["Copy Bio", "Close"] });
        if (pick === 0) { phoenix.ui.copy(up.bio || text); phoenix.ui.toast("Bio copied."); }
      } catch {}
    },
  });
})();
