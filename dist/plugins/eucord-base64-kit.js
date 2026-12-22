// @description Fast Base64 encoder and decoder right inside Discord via /b64.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const b64Encode = (str) => {
    const bytes = [...unescape(encodeURIComponent(str))].map((c) => c.charCodeAt(0));
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i], b1 = bytes[i + 1], b2 = bytes[i + 2];
      out += CHARS[b0 >> 2] + CHARS[((b0 & 3) << 4) | ((b1 || 0) >> 4)] + (b1 === undefined ? "=" : CHARS[((b1 & 15) << 2) | ((b2 || 0) >> 6)]) + (b2 === undefined ? "=" : CHARS[b2 & 63]);
    }
    return out;
  };
  const b64Decode = (str) => {
    const clean = str.replace(/[^A-Za-z0-9+/]/g, "");
    const bytes = [];
    for (let i = 0; i < clean.length; i += 4) {
      const a = CHARS.indexOf(clean[i]), b = CHARS.indexOf(clean[i + 1]), c = CHARS.indexOf(clean[i + 2]), d = CHARS.indexOf(clean[i + 3]);
      bytes.push((a << 2) | (b >> 4));
      if (c >= 0) bytes.push(((b & 15) << 4) | (c >> 2));
      if (d >= 0) bytes.push(((c & 3) << 6) | d);
    }
    return decodeURIComponent(escape(String.fromCharCode(...bytes)));
  };
  phoenix.commands?.register?.({
    name: "b64",
    description: "Base64 encode or decode text",
    subcommands: [
      { name: "encode", options: [{ name: "text", type: "string", required: true }] },
      { name: "decode", options: [{ name: "text", type: "string", required: true }] },
    ],
    execute: async (_a, ctx) => {
      try {
        const sub = ctx.subcommand?.[0] || "encode";
        const out = sub === "decode" ? b64Decode(String(ctx.options?.text || "")) : b64Encode(String(ctx.options?.text || ""));
        const pick = await phoenix.ui.showSheet({ title: `Base64 ${sub}`, text: out, monospace: true, options: ["Copy", "Close"] });
        if (pick === 0) { phoenix.ui.copy(out); phoenix.ui.toast("Copied."); }
      } catch { phoenix.ui.toast("Invalid Base64 input."); }
    },
  });
})();
