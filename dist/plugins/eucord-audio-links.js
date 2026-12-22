// @description One-click message action to open or copy direct download URLs for Discord voice messages and audio files.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const AUDIO_RE = /\.(ogg|mp3|wav|flac|m4a|opus|aac)(\?|$)/i;
  const getAudio = (msg) => (Array.isArray(msg?.attachments) ? msg.attachments : []).filter((a) => a?.url && (AUDIO_RE.test(a.filename || a.url) || String(a.content_type || "").startsWith("audio/")));
  phoenix.ui?.addMessageAction?.({
    label: "Eucord: Download / Copy Audio",
    visible: (ctx) => { try { return getAudio(ctx.message).length > 0; } catch { return false; } },
    onPress: async (ctx) => {
      try {
        const list = getAudio(ctx.message);
        if (!list.length) return;
        const pick = await phoenix.ui.choose({ title: list[0].filename || "Voice Audio", options: ["Open Audio in Browser", "Copy Audio URL", "Cancel"] });
        if (pick === 0) phoenix.ui.openUrl?.(list[0].url);
        else if (pick === 1) { phoenix.ui.copy(list[0].url); phoenix.ui.toast("Audio URL copied."); }
      } catch {}
    },
  });
})();
