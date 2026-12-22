// @description Quick context menu action on messages to copy Channel ID, Message ID, Author ID, or Jump URL cleanly.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.ui?.addMessageAction?.({
    label: "Eucord: Copy IDs & Link",
    onPress: async (ctx) => {
      try {
        const m = ctx.message || {};
        const ch = String(m.channel_id || ctx.channelId || "");
        const gid = phoenix.here?.()?.guildId || "@me";
        const jump = `https://discord.com/channels/${gid}/${ch}/${m.id || ""}`;
        const opts = ["Copy Message Link", "Copy Message ID", "Copy Author ID", "Copy Channel ID", "Cancel"];
        const pick = await phoenix.ui.choose({ title: "Copy Identifiers", options: opts });
        if (pick === 0) phoenix.ui.copy(jump);
        else if (pick === 1) phoenix.ui.copy(String(m.id || ""));
        else if (pick === 2) phoenix.ui.copy(String(m.author?.id || ""));
        else if (pick === 3) phoenix.ui.copy(ch);
        if (pick >= 0 && pick <= 3) phoenix.ui.toast("Copied to clipboard.");
      } catch {}
    },
  });
})();
