// @description Share or copy your active game, Spotify track, or streaming presence cleanly (/activity).
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions gateway
"use strict";
(() => {
let myId = null;
  let lastActivities = [];
  void (async () => { try { const me = await phoenix.discord?.me?.(); if (me?.id) myId = String(me.id); } catch {} })();
  phoenix.gateway?.on?.("PRESENCE_UPDATE", (d) => {
    try {
      if (myId && String(d?.user?.id) === myId && Array.isArray(d.activities)) lastActivities = d.activities;
    } catch {}
  });
  phoenix.commands?.register?.({
    name: "activity",
    description: "Share or view your currently active game/music presence",
    execute: async () => {
      const act = lastActivities.find((a) => a && a.name && a.type !== 4);
      if (!act) { phoenix.ui.toast("No active game or music detected right now."); return; }
      const line = [act.name, act.details, act.state].filter(Boolean).join(" — ");
      const pick = await phoenix.ui.choose({ title: "Current Activity", message: line, options: ["Copy Activity", "Cancel"] });
      if (pick === 0) { phoenix.ui.copy(line); phoenix.ui.toast("Activity copied."); }
    },
  });
})();
