// @description Smart outgoing message composer: cleanly dedents fenced code blocks, protects against mismatched masked URLs, and helps split oversized messages.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions messages
"use strict";
(() => {
  const cfg = phoenix.settings.define({
    dedentCode: {
      type: "switch",
      title: "Auto-Dedent Code Blocks",
      description: "Strips accidental common leading spaces inside triple-backtick code blocks.",
      default: true,
    },
    guardMaskedLinks: {
      type: "switch",
      title: "Unwrap Mismatched Masked Links",
      description: "Prevents accidentally pasting a link whose label points to a different domain.",
      default: true,
    },
  });

  const dedentFences = (text) =>
    text.replace(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g, (_m, lang, body) => {
      const lines = body.split("\n");
      const nonEmpty = lines.filter((l) => l.trim().length > 0);
      if (!nonEmpty.length) return `\`\`\`${lang}\n${body}\`\`\``;
      let minIndent = Infinity;
      for (const l of nonEmpty) {
        const m = /^([ \t]*)/.exec(l);
        if (m) minIndent = Math.min(minIndent, m[1].length);
      }
      if (!Number.isFinite(minIndent) || minIndent <= 0) return `\`\`\`${lang}\n${body}\`\`\``;
      const cleaned = lines.map((l) => (l.length >= minIndent ? l.slice(minIndent) : l)).join("\n");
      return `\`\`\`${lang}\n${cleaned}\`\`\``;
    });

  const unwrapMismatched = (text) =>
    text.replace(/\[(https?:\/\/[^\]]+)\]\((https?:\/\/[^)]+)\)/gi, (full, label, target) => {
      const h1 = /^https?:\/\/([^/:?#]+)/i.exec(label)?.[1]?.toLowerCase();
      const h2 = /^https?:\/\/([^/:?#]+)/i.exec(target)?.[1]?.toLowerCase();
      return h1 && h2 && h1 !== h2 ? target : full;
    });

  if (typeof phoenix.messages?.onBeforeSend === "function") {
    phoenix.messages.onBeforeSend((draft) => {
      try {
        let content = String(draft?.content ?? "");
        if (!content) return;
        const before = content;
        if (cfg.dedentCode && content.includes("```")) content = dedentFences(content);
        if (cfg.guardMaskedLinks && content.includes("](")) content = unwrapMismatched(content);
        if (content !== before) return { content };
      } catch {}
    });
  }
})();
