// @description Media & attachment toolbox: extract direct CDN links for images, audio/voice notes, custom emojis, stickers, and read text/code attachments safely.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions http
"use strict";
(() => {
  const TEXT_EXT_RE = /\.(txt|md|json|js|ts|tsx|jsx|rs|py|c|cpp|h|css|html|xml|yaml|yml|toml|ini|log|sh|ps1|sql|csv)$/i;
  const EMOJI_RE = /<(a?):([a-zA-Z0-9_]+):(\d{15,22})>/g;

  const collectMedia = (msg) => {
    const items = [];
    const atts = Array.isArray(msg?.attachments) ? msg.attachments : [];
    for (const a of atts) {
      if (!a?.url) continue;
      const kb = a.size ? `${(a.size / 1024).toFixed(1)} KB` : "";
      items.push({
        kind: TEXT_EXT_RE.test(String(a.filename || "")) ? "text" : "attachment",
        label: `${a.filename || "Attachment"} ${kb}`.trim(),
        url: a.url,
        size: Number(a.size || 0),
      });
    }
    const content = String(msg?.content || "");
    let m;
    EMOJI_RE.lastIndex = 0;
    while ((m = EMOJI_RE.exec(content)) !== null) {
      const ext = m[1] ? "gif" : "png";
      items.push({ kind: "emoji", label: `Emoji :${m[2]}:`, url: `https://cdn.discordapp.com/emojis/${m[3]}.${ext}?size=256` });
    }
    const stickers = Array.isArray(msg?.sticker_items) ? msg.sticker_items : [];
    for (const s of stickers) {
      if (!s?.id) continue;
      items.push({ kind: "sticker", label: `Sticker ${s.name || s.id}`, url: `https://media.discordapp.net/stickers/${s.id}.png?size=320` });
    }
    return items;
  };

  phoenix.ui?.addMessageAction?.({
    label: "Eucord: Media Toolbox",
    visible: (ctx) => {
      try { return collectMedia(ctx.message).length > 0; } catch { return false; }
    },
    onPress: async (ctx) => {
      try {
        const items = collectMedia(ctx.message);
        if (!items.length) { phoenix.ui.toast("No media or emojis found."); return; }
        const text = items.map((it, i) => `${i + 1}. [${it.kind.toUpperCase()}] ${it.label}\n   ${it.url}`).join("\n\n");
        const firstText = items.find((it) => it.kind === "text" && it.size <= 512 * 1024);
        const opts = ["Copy All URLs", "Open First Media"];
        if (firstText) opts.push(`Copy Text File (${firstText.label})`);
        opts.push("Close");
        const pick = await phoenix.ui.showSheet({ title: `Eucord Media Toolbox (${items.length})`, text, options: opts });
        if (pick === 0) {
          phoenix.ui.copy(items.map((x) => x.url).join("\n"));
          phoenix.ui.toast("Media URLs copied.");
        } else if (pick === 1) {
          phoenix.ui.openUrl?.(items[0].url);
        } else if (firstText && opts[pick]?.startsWith("Copy Text File")) {
          const res = await phoenix.http.fetch(firstText.url);
          if (res.ok) {
            phoenix.ui.copy(res.text());
            phoenix.ui.toast(`Copied contents of ${firstText.label}.`);
          } else {
            phoenix.ui.toast(`Failed to download file (HTTP ${res.status}).`);
          }
        }
      } catch (e) {
        phoenix.ui.toast(`Media toolbox error: ${e}`);
      }
    },
  });
})();
