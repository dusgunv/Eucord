// @description Ask the cozy Eucord Cat 8-Ball any yes/no question (/catball).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const ANSWERS = [
    "Purr-fectly yes! (=^･ω･^=)",
    "The cat nods sleepily — definitely.",
    "Chances look bright like emerald gold.",
    "Ask again after a quick catnap.",
    "The cat flicked its tail... maybe later.",
    "Not right now, try another angle.",
    "Unlikely — the cat rolled back over.",
    "100% paws-itively yes!",
  ];
  phoenix.commands?.register?.({
    name: "catball",
    description: "Ask the Eucord Cat 8-Ball a question",
    options: [{ name: "question", type: "string", required: true }],
    execute: (_a, ctx) => {
      const q = String(ctx.options?.question || "").trim();
      const a = ANSWERS[Math.floor(Math.random() * ANSWERS.length)];
      return { content: `🐱 **Q:** ${q}\n**Eucord Cat:** ${a}` };
    },
  });
})();
