// @description Convert text between camelCase, snake_case, kebab-case, Title Case, and UPPERCASE (/case).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "case",
    description: "Convert text casing styles",
    options: [
      { name: "mode", type: "string", required: true, choices: [
        { name: "camelCase", value: "camel" }, { name: "snake_case", value: "snake" },
        { name: "kebab-case", value: "kebab" }, { name: "Title Case", value: "title" }, { name: "UPPERCASE", value: "upper" },
      ]},
      { name: "text", type: "string", required: true },
    ],
    execute: (_a, ctx) => {
      const m = String(ctx.options?.mode || "title");
      const words = String(ctx.options?.text || "").trim().split(/[\s_-]+/).filter(Boolean);
      let out = "";
      if (m === "camel") out = words.map((w, i) => i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()).join("");
      else if (m === "snake") out = words.map((w) => w.toLowerCase()).join("_");
      else if (m === "kebab") out = words.map((w) => w.toLowerCase()).join("-");
      else if (m === "upper") out = words.join(" ").toUpperCase();
      else out = words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(" ");
      phoenix.ui.copy(out); phoenix.ui.toast(`Copied: ${out}`);
    },
  });
})();
