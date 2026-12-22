// @description Convert any Unix epoch timestamp (seconds or ms) into readable UTC & local time (/epoch).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "epoch",
    description: "Convert a Unix timestamp into human-readable dates",
    options: [{ name: "ts", type: "string", required: true, description: "Unix seconds or milliseconds" }],
    execute: async (_a, ctx) => {
      const n = Number(String(ctx.options?.ts || "").trim());
      if (!Number.isFinite(n)) { phoenix.ui.toast("Enter a valid Unix number."); return; }
      const ms = n > 1e12 ? n : n * 1000;
      const d = new Date(ms);
      const text = `UTC: ${d.toISOString()}\nLocal: ${d.toString()}\nDiscord Tag: <t:${Math.floor(ms / 1000)}:F>`;
      await phoenix.ui.showSheet({ title: "Epoch Reader", text, options: ["Close"] });
    },
  });
})();
