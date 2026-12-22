// @description Build polished Discord markdown callouts, headers, subtext, and dividers cleanly with /md.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "md",
    description: "Format text with clean Discord markdown templates",
    options: [
      {
        name: "style", type: "string", required: true, description: "Template",
        choices: [
          { name: "Big Title (#)", value: "h1" },
          { name: "Section Header (##)", value: "h2" },
          { name: "Subtext (-#)", value: "sub" },
          { name: "Block Quote (>>>)", value: "quote" },
          { name: "Inline Code", value: "code" },
        ],
      },
      { name: "text", type: "string", required: true, description: "Content" },
    ],
    execute: (_a, ctx) => {
      const t = String(ctx.options?.text || "");
      const s = String(ctx.options?.style || "h1");
      if (s === "h1") return { content: `# ${t}` };
      if (s === "h2") return { content: `## ${t}` };
      if (s === "sub") return { content: `-# ${t}` };
      if (s === "quote") return { content: `>>> ${t}` };
      return { content: `\`${t.replace(/\`/g, "'")}\`` };
    },
  });
})();
