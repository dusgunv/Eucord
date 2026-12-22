// @description Pure-JS CRC-32 and FNV-1a checksum generator for quick verification (/hash).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const crc32 = (s) => {
    let c = 0xffffffff;
    for (let i = 0; i < s.length; i++) {
      c ^= s.charCodeAt(i);
      for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0");
  };
  const fnv1a = (s) => {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(16).padStart(8, "0");
  };
  phoenix.commands?.register?.({
    name: "hash",
    description: "Compute CRC-32 and FNV-1a checksums of text",
    options: [{ name: "text", type: "string", required: true }],
    execute: async (_a, ctx) => {
      const s = String(ctx.options?.text || "");
      const text = `CRC-32: ${crc32(s)}\nFNV-1a: ${fnv1a(s)}`;
      const pick = await phoenix.ui.showSheet({ title: "Eucord Hash Forge", text, monospace: true, options: ["Copy", "Close"] });
      if (pick === 0) { phoenix.ui.copy(text); phoenix.ui.toast("Checksums copied."); }
    },
  });
})();
