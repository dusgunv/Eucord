// @description Live voice channel activity radar (joins, leaves, streams, camera) plus quick voice shortcuts (Alt+Shift+M/D/L) and /vc controls.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions gateway discord-write
"use strict";
(() => {
  let myId = null;
  let myChannelId = null;
  const states = new Map();

  const cfg = phoenix.settings.define({
    notifyJoins: { type: "toggle", title: "Notify Joins & Leaves", description: "Alert when someone enters or leaves your active voice channel.", default: true },
    notifyMedia: { type: "toggle", title: "Notify Stream & Camera", description: "Alert when someone starts streaming or turns on camera in your voice channel.", default: true },
    shortcuts: { type: "toggle", title: "Enable Voice Hotkeys", description: "Alt+Shift+M (Mute), Alt+Shift+D (Deafen), Alt+Shift+L (Leave) while focused.", default: true },
  });

  void (async () => {
    try { const me = await phoenix.discord?.me?.(); if (me?.id) myId = String(me.id); } catch {}
  })();

  phoenix.gateway?.on?.("VOICE_STATE_UPDATE", (d) => {
    try {
      if (!d || !d.user_id) return;
      const uid = String(d.user_id);
      const prev = states.get(uid) || {};
      const next = {
        channel_id: d.channel_id ? String(d.channel_id) : null,
        stream: Boolean(d.self_stream),
        video: Boolean(d.self_video),
        name: d.member?.nick || d.member?.user?.global_name || d.member?.user?.username || uid,
      };
      states.set(uid, next);
      if (uid === myId) {
        myChannelId = next.channel_id;
        return;
      }
      if (!myChannelId) return;
      if (cfg.notifyJoins) {
        if (prev.channel_id !== myChannelId && next.channel_id === myChannelId) {
          phoenix.ui.toast(`${next.name} joined your voice channel.`);
        } else if (prev.channel_id === myChannelId && next.channel_id !== myChannelId) {
          phoenix.ui.toast(`${next.name} left your voice channel.`);
        }
      }
      if (cfg.notifyMedia && next.channel_id === myChannelId) {
        if (!prev.stream && next.stream) phoenix.ui.toast(`${next.name} started streaming.`);
        if (!prev.video && next.video) phoenix.ui.toast(`${next.name} turned on camera.`);
      }
    } catch {}
  });

  const runVoiceAction = (action) => {
    try {
      const vc = phoenix.discord?.voice;
      if (action === "mute" && typeof vc?.toggleMute === "function") { vc.toggleMute(); phoenix.ui.toast("Toggled mute."); }
      else if (action === "deafen" && typeof vc?.toggleDeafen === "function") { vc.toggleDeafen(); phoenix.ui.toast("Toggled deafen."); }
      else if (action === "leave" && typeof vc?.leave === "function") { vc.leave(); phoenix.ui.toast("Left voice channel."); }
      else { phoenix.ui.toast("Voice controls unavailable while not in a call."); }
    } catch {}
  };

  if (typeof phoenix.ui?.addShortcut === "function") {
    phoenix.ui.addShortcut({ key: "M", alt: true, shift: true, run: () => { if (cfg.shortcuts) runVoiceAction("mute"); } });
    phoenix.ui.addShortcut({ key: "D", alt: true, shift: true, run: () => { if (cfg.shortcuts) runVoiceAction("deafen"); } });
    phoenix.ui.addShortcut({ key: "L", alt: true, shift: true, run: () => { if (cfg.shortcuts) runVoiceAction("leave"); } });
  }

  phoenix.commands?.register?.({
    name: "vc",
    description: "Quick voice controls (mute, deafen, leave)",
    options: [
      {
        name: "action",
        type: "string",
        required: true,
        description: "Voice action",
        choices: [
          { name: "Toggle Mute", value: "mute" },
          { name: "Toggle Deafen", value: "deafen" },
          { name: "Leave Call", value: "leave" },
        ],
      },
    ],
    execute: (_args, ctx) => { runVoiceAction(String(ctx.options?.action ?? "mute")); },
  });

  phoenix.onUnload?.(() => { states.clear(); });
})();
