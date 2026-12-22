// @description One-command summary of today's date, UTC/local clocks, and quick productivity check (/brief).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "brief",
    description: "Display your quick Eucord daily overview",
    execute: async () => {
      const now = new Date();
      const text = [
        `Date: ${now.toDateString()}`,
        `Local Time: ${now.toTimeString().slice(0, 8)}`,
        `UTC Time: ${now.toISOString().replace("T", " ").slice(0, 19)} UTC`,
        `Platform: ${phoenix.platform || "desktop"}`,
        "",
        "Quick Commands: /todo · /remind · /focus · /vault · /eucord-theme",
      ].join("\n");
      await phoenix.ui.showSheet({ title: "Eucord Daily Brief", text, options: ["Close"] });
    },
  });
})();
