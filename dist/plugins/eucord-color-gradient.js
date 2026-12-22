// @description Generate smooth CSS linear-gradient snippets between any two HEX colors (/gradient).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "gradient",
    description: "Generate a CSS linear-gradient between two colors",
    options: [
      { name: "from", type: "string", required: true, description: "Start HEX e.g. #52c987" },
      { name: "to", type: "string", required: true, description: "End HEX e.g. #e4c26b" },
      { name: "angle", type: "integer", required: false, minValue: 0, maxValue: 360 },
    ],
    execute: (_a, ctx) => {
      const a = String(ctx.options?.from || "#52c987").trim();
      const b = String(ctx.options?.to || "#e4c26b").trim();
      const deg = Number(ctx.options?.angle ?? 135);
      const css = `linear-gradient(${deg}deg, ${a} 0%, ${b} 100%)`;
      phoenix.ui.copy(css); phoenix.ui.toast(`Copied: ${css}`);
    },
  });
})();
