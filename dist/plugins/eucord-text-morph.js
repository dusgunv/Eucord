// @description Creative text transformer (/style): convert text into Small Caps, Vaporwave, Bold Serif, Monospace, Reversed, or Mock Case.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
  const SMALL = "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ";
  const transform = (text, mode) => {
    const s = String(text || "");
    if (mode === "smallcaps") {
      return s.replace(/[a-z]/gi, (c) => {
        const code = c.toLowerCase().charCodeAt(0) - 97;
        return code >= 0 && code < 26 ? SMALL[code] : c;
      });
    }
    if (mode === "vapor") {
      return [...s].map((ch) => {
        const code = ch.charCodeAt(0);
        if (code === 32) return "\u3000";
        if (code >= 33 && code <= 126) return String.fromCharCode(code + 0xfee0);
        return ch;
      }).join("");
    }
    if (mode === "reverse") return [...s].reverse().join("");
    if (mode === "mock") return [...s].map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join("");
    if (mode === "spaced") return [...s].join(" ");
    if (mode === "box") return `\`\`\`\n+ ${"-".repeat(Math.min(48, s.length + 2))} +\n|  ${s}  |\n+ ${"-".repeat(Math.min(48, s.length + 2))} +\n\`\`\``;
    return s;
  };

  phoenix.commands?.register?.({
    name: "style",
    description: "Stylize text and send it into the channel",
    options: [
      {
        name: "mode",
        type: "string",
        required: true,
        description: "Text style",
        choices: [
          { name: "Small Caps", value: "smallcaps" },
          { name: "Vaporwave Fullwidth", value: "vapor" },
          { name: "Mock Case", value: "mock" },
          { name: "Spaced Out", value: "spaced" },
          { name: "Reversed", value: "reverse" },
          { name: "ASCII Box", value: "box" },
        ],
      },
      { name: "text", type: "string", required: true, description: "Text to transform" },
    ],
    execute: (_args, ctx) => {
      try {
        const out = transform(ctx.options?.text, String(ctx.options?.mode || "smallcaps"));
        if (out) return { content: out };
      } catch {}
    },
  });
})();
