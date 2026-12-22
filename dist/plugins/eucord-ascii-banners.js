// @description Insert clean decorative Unicode section dividers and framing lines (/divider).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const BARS = {
    minimal: "────────────────────────────",
    sparkle: "✦ ━━━━━━━━━━━━━━ ✦",
    emerald: "◈ ══════════════ ◈",
    cat: "🐾 ────────────── 🐾",
  };
  phoenix.commands?.register?.({
    name: "divider",
    description: "Send a clean decorative divider bar",
    options: [{ name: "style", type: "string", required: false, choices: Object.keys(BARS).map((k) => ({ name: k, value: k })) }],
    execute: (_a, ctx) => ({ content: BARS[String(ctx.options?.style || "sparkle")] || BARS.sparkle }),
  });
})();
