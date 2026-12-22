// @description Instantly recolor Discord's brand accent to any HEX color using /accent #hex.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "accent",
    description: "Change Discord's accent color live (e.g. #52c987)",
    options: [{ name: "hex", type: "string", required: true, description: "6-digit HEX color like #52c987" }],
    execute: (_a, ctx) => {
      try {
        const raw = String(ctx.options?.hex || "").trim();
        const clean = raw.startsWith("#") ? raw : "#" + raw;
        if (!/^#[0-9a-f]{6}$/i.test(clean)) { phoenix.ui.toast("Enter a valid 6-digit hex color like #52c987."); return; }
        phoenix.themes?.setCss?.(`:root { --brand-500: ${clean}; --control-brand-foreground: ${clean}; }`);
        phoenix.ui.toast(`Updated accent color to ${clean}`);
      } catch {}
    },
  });
})();
