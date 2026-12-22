// @description Encode or decode URL components cleanly via /urlcodec.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "urlcodec",
    description: "URL encode or decode a string",
    subcommands: [
      { name: "encode", options: [{ name: "text", type: "string", required: true }] },
      { name: "decode", options: [{ name: "text", type: "string", required: true }] },
    ],
    execute: (_a, ctx) => {
      try {
        const sub = ctx.subcommand?.[0] || "encode";
        const raw = String(ctx.options?.text || "");
        const out = sub === "decode" ? decodeURIComponent(raw) : encodeURIComponent(raw);
        phoenix.ui.copy(out);
        phoenix.ui.toast(`Copied: ${out.slice(0, 80)}`);
      } catch { phoenix.ui.toast("Invalid URL encoding."); }
    },
  });
})();
