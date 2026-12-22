// @description Convert short text into 8-bit binary bytes or decode binary back to text (/binary).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "binary",
    description: "Encode or decode 8-bit ASCII binary",
    subcommands: [
      { name: "encode", options: [{ name: "text", type: "string", required: true }] },
      { name: "decode", options: [{ name: "bits", type: "string", required: true }] },
    ],
    execute: (_a, ctx) => {
      if (ctx.subcommand?.[0] === "decode") {
        const out = String(ctx.options?.bits || "").trim().split(/\s+/).map((b) => String.fromCharCode(parseInt(b, 2) || 32)).join("");
        phoenix.ui.copy(out); phoenix.ui.toast(`Decoded: ${out}`); return;
      }
      const out = [...String(ctx.options?.text || "").slice(0, 120)].map((c) => c.charCodeAt(0).toString(2).padStart(8, "0")).join(" ");
      return { content: out };
    },
  });
})();
