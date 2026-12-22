// @description Suppresses outgoing typing indicators for privacy while composing, with an instant /stealth toggle command.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord
"use strict";
(() => {
  const cfg = phoenix.settings.define({
    silentTyping: {
      type: "switch",
      title: "Hide Typing Indicator",
      description: "Blocks outgoing POST /typing requests so others do not see 'is typing...'.",
      default: false,
    },
  });

  let runtimeOverride = null;
  const isSilent = () => (runtimeOverride !== null ? runtimeOverride : Boolean(cfg.silentTyping));

  if (typeof phoenix.discord?.onRequest === "function") {
    phoenix.discord.onRequest({ method: "POST", pathPrefix: "/channels/", pathSuffix: "/typing" }, () => {
      try {
        if (isSilent()) return { response: { status: 204 } };
      } catch {}
    });
  }

  phoenix.commands?.register?.({
    name: "stealth",
    description: "Toggle Eucord silent typing mode on or off",
    execute: () => {
      runtimeOverride = !isSilent();
      phoenix.ui.toast(runtimeOverride ? "Silent Typing: ON (hidden)" : "Silent Typing: OFF (normal)");
    },
  });
})();
