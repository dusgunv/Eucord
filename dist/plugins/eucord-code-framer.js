// @description Wrap pasted code cleanly inside a language-tagged fenced block with normalized whitespace (/code).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "code",
    description: "Wrap code in a clean syntax-highlighted fenced block",
    options: [
      { name: "lang", type: "string", required: true, description: "Language (js, rs, py, ts, css, sh)" },
      { name: "snippet", type: "string", required: true, description: "Code text" },
    ],
    execute: (_a, ctx) => {
      const lang = String(ctx.options?.lang || "").replace(/[^a-z0-9_+-]/gi, "").slice(0, 16);
      const body = String(ctx.options?.snippet || "").replace(/\r\n/g, "\n").trim();
      return { content: `\`\`\`${lang}\n${body}\n\`\`\`` };
    },
  });
})();
