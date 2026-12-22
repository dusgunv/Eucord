// @description Encode text into Morse code or decode Morse back into English (/morse).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const M = { A:".-",B:"-...",C:"-.-.",D:"-..",E:".",F:"..-.",G:"--.",H:"....",I:"..",J:".---",K:"-.-",L:".-..",M:"--",N:"-.",O:"---",P:".--.",Q:"--.-",R:".-.",S:"...",T:"-",U:"..-",V:"...-",W:".--",X:"-..-",Y:"-.--",Z:"--..","0":"-----","1":".----","2":"..---","3":"...--","4":"....-","5":".....","6":"-....","7":"--...","8":"---..","9":"----." };
  const REV = Object.fromEntries(Object.entries(M).map(([k, v]) => [v, k]));
  phoenix.commands?.register?.({
    name: "morse",
    description: "Encode or decode Morse code",
    subcommands: [
      { name: "encode", options: [{ name: "text", type: "string", required: true }] },
      { name: "decode", options: [{ name: "code", type: "string", required: true }] },
    ],
    execute: (_a, ctx) => {
      if (ctx.subcommand?.[0] === "decode") {
        const out = String(ctx.options?.code || "").trim().split(" / ").map((w) => w.split(" ").map((c) => REV[c] || "?").join("")).join(" ");
        phoenix.ui.copy(out); phoenix.ui.toast(`Decoded: ${out}`); return;
      }
      const out = String(ctx.options?.text || "").toUpperCase().split(/\s+/).map((w) => [...w].map((c) => M[c] || "").filter(Boolean).join(" ")).join(" / ");
      return { content: out };
    },
  });
})();
