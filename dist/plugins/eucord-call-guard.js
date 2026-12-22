// @description Prevents Discord from disconnecting solo DM calls after 3 minutes or moving you to server AFK channels automatically.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
  let offDm = null;
  let offAfk = null;

  const cfg = phoenix.settings.define({
    keepDmCall: { type: "switch", title: "Disable Solo DM Call Timeout", description: "Stops automatic disconnect when alone in a DM call.", default: true },
    keepGuildVoice: { type: "switch", title: "Disable Server AFK Timeout", description: "Prevents automatic movement to server AFK voice channels.", default: true },
  });

  const apply = () => {
    try {
      if (offDm) { offDm(); offDm = null; }
      if (offAfk) { offAfk(); offAfk = null; }
      if (typeof phoenix.ui?.disableCallIdle === "function") {
        if (cfg.keepDmCall) offDm = phoenix.ui.disableCallIdle("dmCall");
        if (cfg.keepGuildVoice) offAfk = phoenix.ui.disableCallIdle("guildAfk");
      }
    } catch {}
  };
  apply();
  phoenix.onUnload?.(() => {
    try { offDm?.(); offAfk?.(); } catch {}
    offDm = null; offAfk = null;
  });
})();
