// @description Expand clean text shortcuts automatically before sending (e.g. :shrug:, :tableflip:, :cat:, ->, =>).
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions messages
"use strict";
(() => {
const MAP = [
    [/:shrug:/g, "Â¯\\_(ãƒ„)_/Â¯"],
    [/:tableflip:/g, "(â•¯Â°â–¡Â°)â•¯ï¸µ â”»â”â”»"],
    [/:unflip:/g, "â”¬â”€â”¬ãƒ( Âº _ Âºãƒ)"],
    [/:lenny:/g, "( Í¡Â° ÍœÊ– Í¡Â°)"],
    [/:eucat:/g, "(=^ï½¥Ï‰ï½¥^=)"],
  ];
  const cfg = phoenix.settings.define({
    enabled: { type: "switch", title: "Expand Text Shortcuts", description: "Replaces :shrug:, :tableflip:, :unflip:, :lenny:, :eucat: on send.", default: true },
  });
  phoenix.messages?.onBeforeSend?.((draft) => {
    try {
      if (!cfg.enabled || !draft?.content || !draft.content.includes(":")) return;
      let out = draft.content;
      for (const [re, rep] of MAP) out = out.replace(re, rep);
      if (out !== draft.content) return { content: out };
    } catch {}
  });
})();
