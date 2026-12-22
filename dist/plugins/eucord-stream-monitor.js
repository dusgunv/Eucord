// @description Keeps a lightweight local log of screen-share sessions in your voice channel (/streams).
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions gateway
"use strict";
(() => {
const events = [];
  const active = new Set();
  phoenix.gateway?.on?.("VOICE_STATE_UPDATE", (d) => {
    try {
      const uid = d?.user_id ? String(d.user_id) : null;
      if (!uid) return;
      const name = d.member?.nick || d.member?.user?.global_name || d.member?.user?.username || uid;
      if (d.self_stream && !active.has(uid)) {
        active.add(uid);
        events.unshift(`[${new Date().toTimeString().slice(0, 8)}] ${name} started streaming`);
      } else if (!d.self_stream && active.has(uid)) {
        active.delete(uid);
        events.unshift(`[${new Date().toTimeString().slice(0, 8)}] ${name} stopped streaming`);
      }
      if (events.length > 50) events.length = 50;
    } catch {}
  });
  phoenix.commands?.register?.({
    name: "streams",
    description: "Show recent voice screen-share events",
    execute: async () => {
      await phoenix.ui.showSheet({ title: "Eucord Stream Log", text: events.join("\n") || "No screen shares recorded yet.", options: ["Close"] });
    },
  });
  phoenix.onUnload?.(() => { active.clear(); events.length = 0; });
})();
