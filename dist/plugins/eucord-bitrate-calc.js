// @description Calculate estimated video/audio file size from bitrate (kbps) and duration (/bitrate).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "bitrate",
    description: "Estimate media size in MB from kbps and minutes",
    options: [
      { name: "kbps", type: "number", required: true, description: "Bitrate in kbps (e.g. 6000)" },
      { name: "minutes", type: "number", required: true, description: "Duration in minutes" },
    ],
    execute: (_a, ctx) => {
      const mb = (Number(ctx.options?.kbps) * Number(ctx.options?.minutes) * 60) / 8192;
      phoenix.ui.toast(`Estimated size: ${mb.toFixed(2)} MB (${(mb / 1024).toFixed(2)} GB)`);
    },
  });
})();
