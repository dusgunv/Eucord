// @description Quickly inspect the Eucord Studio theme & badge studio URLs and shortcuts (/studio).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "studio",
    description: "Show quick tips for opening Eucord Theme & Wallpaper Studio and Badge Studio",
    execute: async () => {
      const text = [
        "Eucord Design Studios:",
        "",
        "1. Theme & Wallpaper Studio (Auto-Adjust):",
        "   Settings -> Eucord -> Themes -> Theme & Wallpaper Studio",
        "",
        "2. Badge & Profile Upload Studio:",
        "   Settings -> Eucord -> Themes -> Badge Studio",
        "",
        "Standard Discord Shortcut: Ctrl + Shift + E",
      ].join("\n");
      await phoenix.ui.showSheet({ title: "Eucord Studios", text, options: ["Close"] });
    },
  });
})();
