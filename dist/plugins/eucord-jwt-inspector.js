// @description Locally decode JWT header and payload JSON claims without sending tokens anywhere (/jwt).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const b64UrlDecode = (part) => {
    const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    const s = String(part || "").replace(/-/g, "+").replace(/_/g, "/");
    const bytes = [];
    for (let i = 0; i < s.length; i += 4) {
      const a = CHARS.indexOf(s[i]), b = CHARS.indexOf(s[i + 1]), c = CHARS.indexOf(s[i + 2]), d = CHARS.indexOf(s[i + 3]);
      bytes.push((a << 2) | (b >> 4));
      if (c >= 0) bytes.push(((b & 15) << 4) | (c >> 2));
      if (d >= 0) bytes.push(((c & 3) << 6) | d);
    }
    return decodeURIComponent(escape(String.fromCharCode(...bytes)));
  };
  phoenix.commands?.register?.({
    name: "jwt",
    description: "Locally decode a JWT header & payload (read-only)",
    options: [{ name: "token", type: "string", required: true }],
    execute: async (_a, ctx) => {
      try {
        const parts = String(ctx.options?.token || "").trim().split(".");
        if (parts.length < 2) throw new Error("Not a JWT");
        const head = JSON.stringify(JSON.parse(b64UrlDecode(parts[0])), null, 2);
        const body = JSON.stringify(JSON.parse(b64UrlDecode(parts[1])), null, 2);
        await phoenix.ui.showSheet({ title: "JWT Inspector (Local)", text: `HEADER:\n${head}\n\nPAYLOAD:\n${body}`, monospace: true, options: ["Close"] });
      } catch { phoenix.ui.toast("Could not decode JWT."); }
    },
  });
})();
