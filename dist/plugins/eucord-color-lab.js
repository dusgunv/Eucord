// @description Inspect any HEX color: RGB/HSL values, WCAG contrast against dark/light surfaces, and shade palette (/color).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const hexToRgb = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h.trim()); if (!m) return null; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  phoenix.commands?.register?.({
    name: "color",
    description: "Inspect a HEX color's RGB, luminance, and WCAG contrast",
    options: [{ name: "hex", type: "string", required: true, description: "e.g. #52c987" }],
    execute: async (_a, ctx) => {
      const rgb = hexToRgb(String(ctx.options?.hex || ""));
      if (!rgb) { phoenix.ui.toast("Enter a 6-digit hex color like #52c987."); return; }
      const l = lum(...rgb);
      const onDark = ((Math.max(l, 0.015) + 0.05) / (Math.min(l, 0.015) + 0.05)).toFixed(2);
      const onLight = ((Math.max(l, 1) + 0.05) / (Math.min(l, 1) + 0.05)).toFixed(2);
      const hex = "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");
      const text = `HEX: ${hex.toUpperCase()}\nRGB: rgb(${rgb.join(", ")})\nLuminance: ${(l * 100).toFixed(1)}%\nContrast on Dark (#151821): ${onDark}:1\nContrast on White (#FFFFFF): ${onLight}:1`;
      await phoenix.ui.showSheet({ title: `Color Lab — ${hex.toUpperCase()}`, text, options: ["Close"] });
    },
  });
})();
