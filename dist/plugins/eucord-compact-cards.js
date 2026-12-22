// @description Applies tighter corner radii and sleek compact geometry scale with /compact-ui.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "compact-ui",
    description: "Apply sleek compact corner radius scale",
    execute: () => {
      try { phoenix.themes?.setCss?.(":root { --radius-scale: 0.65; }"); phoenix.ui.toast("Applied Compact UI radius scale."); } catch {}
    },
  });
})();
