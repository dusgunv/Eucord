// @description Generate aesthetic bio separators and profile status layouts to paste into your Discord bio (/biokit).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const TEMPLATES = [
    "✦ ─── ･ ｡ﾟ☆: *.☽ .* :☆ﾟ. ─── ✦",
    "╭── ⋅ ⋅ ── ✩ ── ⋅ ⋅ ──╮\n   your bio text here\n╰── ⋅ ⋅ ── ✩ ── ⋅ ⋅ ──╯",
    "▸ role · timezone · links\n▸ powered by eucord",
  ];
  phoenix.commands?.register?.({
    name: "biokit",
    description: "Copy aesthetic profile bio framing templates",
    execute: async () => {
      const pick = await phoenix.ui.choose({ title: "Eucord Bio Templates", options: ["Starlight Bar", "Framed Box", "Minimal Bullet", "Cancel"] });
      if (pick >= 0 && pick < TEMPLATES.length) { phoenix.ui.copy(TEMPLATES[pick]); phoenix.ui.toast("Bio template copied!"); }
    },
  });
})();
