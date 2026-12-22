// @description Display Eucord v2.0.0 info, GitHub link, and cat mascot greeting (/eucord).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "eucord",
    description: "Show Eucord v2.0.0 info and official GitHub repository",
    execute: async () => {
      const text = "Eucord v2.0.0 (=^･ω･^=)\n100% Original Client Mod for Discord Phoenix & Standard Discord\n\nOfficial GitHub: https://github.com/dusgunv/Eucord";
      const pick = await phoenix.ui.showSheet({ title: "About Eucord", text, options: ["Open GitHub", "Close"] });
      if (pick === 0) phoenix.ui.openUrl?.("https://github.com/dusgunv/Eucord");
    },
  });
})();
