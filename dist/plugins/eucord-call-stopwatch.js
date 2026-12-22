// @description Automatically tracks your active voice call duration and lets you check or share elapsed time with /calltime.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions gateway
"use strict";
(() => {
let myId = null;
  let joinedAt = 0;
  let lastDuration = 0;
  void (async () => { try { const me = await phoenix.discord?.me?.(); if (me?.id) myId = String(me.id); } catch {} })();
  const fmt = (ms) => {
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return [h, m, sec].map((v) => String(v).padStart(2, "0")).join(":");
  };
  phoenix.gateway?.on?.("VOICE_STATE_UPDATE", (d) => {
    try {
      if (!myId || String(d?.user_id) !== myId) return;
      if (d.channel_id && !joinedAt) joinedAt = Date.now();
      else if (!d.channel_id && joinedAt) { lastDuration = Date.now() - joinedAt; joinedAt = 0; }
    } catch {}
  });
  phoenix.commands?.register?.({
    name: "calltime",
    description: "Check your current or last voice call duration",
    execute: () => {
      if (joinedAt) phoenix.ui.toast(`Current call duration: ${fmt(Date.now() - joinedAt)}`);
      else if (lastDuration) phoenix.ui.toast(`Last call duration: ${fmt(lastDuration)}`);
      else phoenix.ui.toast("No voice call recorded in this session yet.");
    },
  });
})();
