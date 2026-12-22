// @description Send adorable curated cat & classic kaomoji emoticons instantly with /kaomoji.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KAOMOJI = {
    cat: "(=^･ω･^=)",
    sleepy: "(=‐ω‐=)",
    happy: "(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧",
    shrug: "¯\\_(ツ)_/¯",
    sparkle: "(✨ω✨)",
    hug: "(づ｡◕‿‿◕｡)づ",
    cool: "(⌐■_■)",
    wave: "( ^_^)/",
  };
  phoenix.commands?.register?.({
    name: "kaomoji",
    description: "Send a curated kaomoji emoticon",
    options: [{ name: "mood", type: "string", required: true, choices: Object.keys(KAOMOJI).map((k) => ({ name: k, value: k })) }],
    execute: (_a, ctx) => ({ content: KAOMOJI[String(ctx.options?.mood || "cat")] || KAOMOJI.cat }),
  });
})();
