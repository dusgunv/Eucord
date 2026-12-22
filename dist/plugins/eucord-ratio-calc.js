// @description Calculate aspect ratios and scaled video/stream resolutions (e.g. 1920x1080 -> 16:9) via /aspect.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  phoenix.commands?.register?.({
    name: "aspect",
    description: "Compute aspect ratio for width and height",
    options: [
      { name: "width", type: "integer", required: true, minValue: 1 },
      { name: "height", type: "integer", required: true, minValue: 1 },
    ],
    execute: (_a, ctx) => {
      const w = Number(ctx.options?.width), h = Number(ctx.options?.height);
      const g = gcd(w, h);
      phoenix.ui.toast(`${w}x${h} -> ${w / g}:${h / g} (${(w / h).toFixed(3)})`);
    },
  });
})();
