// @description Convert integers between Binary, Octal, Decimal, and Hexadecimal (/radix).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "radix",
    description: "Convert a decimal integer to BIN / OCT / HEX",
    options: [{ name: "value", type: "integer", required: true }],
    execute: async (_a, ctx) => {
      const n = Math.trunc(Number(ctx.options?.value || 0));
      const text = `DEC: ${n}\nHEX: 0x${n.toString(16).toUpperCase()}\nBIN: 0b${n.toString(2)}\nOCT: 0o${n.toString(8)}`;
      await phoenix.ui.showSheet({ title: "Base Converter", text, monospace: true, options: ["Close"] });
    },
  });
})();
