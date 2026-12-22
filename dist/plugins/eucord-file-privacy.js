// @description Generates clean randomized privacy-safe filenames for screenshots and documents (/anonname).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "anonname",
    description: "Generate and copy a clean randomized filename (e.g. png, jpg, mp4, zip)",
    options: [{ name: "ext", type: "string", required: false, description: "Extension (default: png)" }],
    execute: (_a, ctx) => {
      const ext = String(ctx.options?.ext || "png").replace(/[^a-z0-9]/gi, "").slice(0, 8) || "png";
      const rand = Math.random().toString(36).slice(2, 10);
      const name = `eu_${Date.now().toString(36)}_${rand}.${ext}`;
      phoenix.ui.copy(name);
      phoenix.ui.toast(`Copied anonymous filename: ${name}`);
    },
  });
})();
