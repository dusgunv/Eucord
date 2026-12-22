// @description Preview linked Discord messages and fetch unresolved reply targets in a clean native sheet without leaving your channel.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord-read
"use strict";
(() => {
  const MSG_LINK_RE = /https?:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/channels\/(\d+|@me)\/(\d{15,22})\/(\d{15,22})/i;

  const fetchSingleMessage = async (channelId, messageId) => {
    const res = await phoenix.discord.get(`/channels/${encodeURIComponent(String(channelId))}/messages?around=${encodeURIComponent(String(messageId))}&limit=1`);
    if (!res.ok) return null;
    const arr = res.json();
    return Array.isArray(arr) ? arr.find((m) => String(m?.id) === String(messageId)) || arr[0] || null : null;
  };

  phoenix.ui?.addMessageAction?.({
    label: "Eucord: Peek Linked / Replied Message",
    visible: (ctx) => {
      try {
        const m = ctx.message;
        return Boolean(m?.message_reference?.message_id) || MSG_LINK_RE.test(String(m?.content ?? ""));
      } catch { return false; }
    },
    onPress: async (ctx) => {
      try {
        const m = ctx.message;
        let chId = null;
        let msgId = null;
        const match = MSG_LINK_RE.exec(String(m?.content ?? ""));
        if (match) { chId = match[2]; msgId = match[3]; }
        else if (m?.message_reference?.message_id) {
          chId = m.message_reference.channel_id || m.channel_id || ctx.channelId;
          msgId = m.message_reference.message_id;
        }
        if (!chId || !msgId) { phoenix.ui.toast("No message link or reply target found."); return; }
        const target = await fetchSingleMessage(chId, msgId);
        if (!target) { phoenix.ui.toast("Message could not be fetched (deleted or no access)."); return; }
        const author = target.author?.global_name || target.author?.username || "Unknown";
        const text = [
          `Author: ${author}`,
          `Timestamp: ${target.timestamp || "-"}`,
          `Channel ID: ${chId} · Message ID: ${msgId}`,
          "",
          target.content || "(No text content)",
          Array.isArray(target.attachments) && target.attachments.length
            ? `\nAttachments:\n${target.attachments.map((a) => `- ${a.filename}: ${a.url}`).join("\n")}`
            : "",
        ].filter((line) => line !== undefined).join("\n");
        const pick = await phoenix.ui.showSheet({ title: `Message Peek — ${author}`, text, options: ["Copy Text", "Close"] });
        if (pick === 0) { phoenix.ui.copy(target.content || text); phoenix.ui.toast("Message text copied."); }
      } catch (e) {
        phoenix.ui.toast(`Peek failed: ${e}`);
      }
    },
  });
})();
