// @description Turn text into fun clickable bubble-wrap spoilers with /bubblewrap.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "bubblewrap",
    description: "Wrap each word or character in clickable spoiler bubbles",
    options: [
      { name: "text", type: "string", required: true, description: "Text to bubble-wrap" },
      { name: "by_char", type: "boolean", required: false, description: "Spoiler every character instead of words" },
    ],
    execute: (_a, ctx) => {
      const raw = String(ctx.options?.text || "").replace(/\|\|/g, "").slice(0, 260);
      const out = ctx.options?.by_char
        ? [...raw].map((c) => (c === " " ? " " : `||${c}||`)).join("")
        : raw.split(/\s+/).map((w) => `||${w}||`).join(" ");
      return { content: out.slice(0, 1950) };
    },
  });
})();
