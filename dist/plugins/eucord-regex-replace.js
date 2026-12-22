// @description Expand clean text shortcuts automatically before sending (e.g. :shrug:, :tableflip:, :cat:, :lenny:).
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions messages
"use strict";
(() => {
  const MAP = [
    [/:shrug:/g, "¯\\_(ツ)_/¯"],
    [/:tableflip:/g, "(╯°□°)╯︵ ┻━┻"],
    [/:unflip:/g, "┬─┬ノ( º _ ºノ)"],
    [/:lenny:/g, "( ͡° ͜ʖ ͡°)"],
    [/:eucat:/g, "(=^･ω･^=)"],
  ];
  const cfg = phoenix.settings.define({
    enabled: { type: "switch", title: "Expand Text Shortcuts", description: "Replaces :shrug:, :tableflip:, :unflip:, :lenny:, :eucat: on send.", default: true },
  });
  phoenix.messages?.onSend?.((text) => {
    try {
      const content = String(text ?? "");
      if (!cfg.enabled || !content || !content.includes(":")) return;
      let out = content;
      for (const [re, rep] of MAP) out = out.replace(re, rep);
      if (out !== content) return out;
    } catch {}
  });
})();
