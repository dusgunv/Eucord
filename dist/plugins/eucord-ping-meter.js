// @description Measure local HTTP round-trip latency to Discord's gateway edge (/latency).
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions http
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "latency",
    description: "Measure round-trip latency to Eucord's edge worker",
    execute: async () => {
      try {
        const t0 = Date.now();
        const res = await phoenix.http.fetch("https://eucord-badges.camexilekod.workers.dev/health");
        const ms = Date.now() - t0;
        phoenix.ui.toast(res.ok ? `Edge latency: ${ms} ms` : `HTTP ${res.status} (${ms} ms)`);
      } catch { phoenix.ui.toast("Latency check failed."); }
    },
  });
})();
