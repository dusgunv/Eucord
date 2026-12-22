// @description Smart long-message splitter: cleanly splits text longer than 1900 characters along paragraph and word boundaries via /split.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord
"use strict";
(() => {
  const splitClean = (text, maxLen = 1900) => {
    const chunks = [];
    let rest = String(text || "");
    while (rest.length > maxLen) {
      let cut = rest.lastIndexOf("\n\n", maxLen);
      if (cut < maxLen * 0.4) cut = rest.lastIndexOf("\n", maxLen);
      if (cut < maxLen * 0.4) cut = rest.lastIndexOf(" ", maxLen);
      if (cut <= 0) cut = maxLen;
      chunks.push(rest.slice(0, cut).trimEnd());
      rest = rest.slice(cut).trimStart();
    }
    if (rest.length) chunks.push(rest);
    return chunks;
  };

  phoenix.commands?.register?.({
    name: "split",
    description: "Split a long text cleanly into Discord-sized chunks and send sequentially",
    options: [{ name: "text", type: "string", required: true, description: "Long text to send in clean parts" }],
    execute: async (_args, ctx) => {
      try {
        const chunks = splitClean(ctx.options?.text, 1900).slice(0, 6);
        if (!chunks.length) return;
        if (chunks.length === 1) return { content: chunks[0] };
        const chId = ctx.channelId || phoenix.here?.()?.channelId;
        if (!chId) { phoenix.ui.copy(chunks.join("\n---\n")); phoenix.ui.toast("Split chunks copied."); return; }
        for (const part of chunks) {
          await phoenix.discord.post(`/channels/${encodeURIComponent(String(chId))}/messages`, { content: part });
        }
        phoenix.ui.toast(`Sent ${chunks.length} clean message chunks.`);
      } catch (e) {
        phoenix.ui.toast(`Split failed: ${e}`);
      }
    },
  });
})();
