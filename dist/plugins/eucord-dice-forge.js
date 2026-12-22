// @description RPG dice roller supporting notation like 2d20+5, 4d6, 1d100 (/roll).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "roll",
    description: "Roll dice (e.g. 2d20+5, 4d6, 1d100)",
    options: [{ name: "dice", type: "string", required: false, description: "Dice notation (default: 1d20)" }],
    execute: (_a, ctx) => {
      const raw = String(ctx.options?.dice || "1d20").trim().toLowerCase();
      const m = /^(\d{1,2})d(\d{1,4})([+-]\d{1,4})?$/.exec(raw);
      if (!m) { phoenix.ui.toast("Use format like 2d20+5 or 4d6."); return; }
      const count = Math.min(20, Math.max(1, Number(m[1])));
      const sides = Math.min(1000, Math.max(2, Number(m[2])));
      const mod = m[3] ? Number(m[3]) : 0;
      const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
      const total = rolls.reduce((a, b) => a + b, 0) + mod;
      return { content: `🎲 Rolled **${raw}**: [${rolls.join(", ")}]${mod ? (mod > 0 ? ` + ${mod}` : ` - ${Math.abs(mod)}`) : ""} = **${total}**` };
    },
  });
})();
