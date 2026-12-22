// @description Quick frame-time budget calculator for gamers & devs (e.g. 144 FPS -> 6.94 ms) via /frametime.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "frametime",
    description: "Convert FPS to frame time in milliseconds",
    options: [{ name: "fps", type: "number", required: true, minValue: 1, maxValue: 1000 }],
    execute: (_a, ctx) => {
      const fps = Number(ctx.options?.fps || 60);
      phoenix.ui.toast(`${fps} FPS = ${(1000 / fps).toFixed(3)} ms per frame`);
    },
  });
})();
