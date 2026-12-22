// @description Snapshot everyone currently observed in your voice channel along with mute/deafen/stream flags via /vc-list.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions gateway
"use strict";
(() => {
const roster = new Map();
  let myId = null;
  void (async () => { try { const me = await phoenix.discord?.me?.(); if (me?.id) myId = String(me.id); } catch {} })();
  phoenix.gateway?.on?.("VOICE_STATE_UPDATE", (d) => {
    try {
      if (!d?.user_id) return;
      const uid = String(d.user_id);
      if (!d.channel_id) { roster.delete(uid); return; }
      roster.set(uid, {
        channel: String(d.channel_id),
        name: d.member?.nick || d.member?.user?.global_name || d.member?.user?.username || uid,
        muted: Boolean(d.self_mute || d.mute),
        deaf: Boolean(d.self_deaf || d.deaf),
        stream: Boolean(d.self_stream),
      });
    } catch {}
  });
  phoenix.commands?.register?.({
    name: "vc-list",
    description: "List users observed in your current voice channel",
    execute: async () => {
      const mine = myId ? roster.get(myId)?.channel : null;
      const list = [...roster.values()].filter((u) => !mine || u.channel === mine);
      const text = list.length ? list.map((u) => `- ${u.name}${u.stream ? " [LIVE]" : ""}${u.deaf ? " [Deaf]" : u.muted ? " [Muted]" : ""}`).join("\n") : "No voice participants cached yet.";
      await phoenix.ui.showSheet({ title: `Voice Roster (${list.length})`, text, options: ["Close"] });
    },
  });
  phoenix.onUnload?.(() => roster.clear());
})();
