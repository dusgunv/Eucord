// @description Quick picker for stylish symbols, arrows, stars, and checkmarks (/symbols).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const SYM = {
    arrows: "→ ← ↑ ↓ ↗ ↘ ➔ ⟶",
    stars: "★ ☆ ✦ ✧ ✩ ✪ ✫ ✬",
    checks: "✓ ✔ ✕ ✖ ● ○ ◆ ◇",
    math: "± × ÷ ≈ ≠ ≤ ≥ ∞ π √",
  };
  phoenix.commands?.register?.({
    name: "symbols",
    description: "Browse and copy useful Unicode symbols",
    options: [{ name: "pack", type: "string", required: false, choices: Object.keys(SYM).map((k) => ({ name: k, value: k })) }],
    execute: (_a, ctx) => {
      const s = SYM[String(ctx.options?.pack || "stars")] || SYM.stars;
      phoenix.ui.copy(s); phoenix.ui.toast(`Copied symbols: ${s}`);
    },
  });
})();
