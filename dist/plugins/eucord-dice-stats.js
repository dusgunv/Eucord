// @description Generate a balanced 6-stat D&D character array (4d6 drop lowest) via /statroll.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "statroll",
    description: "Roll a 6-stat 4d6-drop-lowest RPG character array",
    execute: () => {
      const rollStat = () => {
        const d = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)).sort((a, b) => a - b);
        return d[1] + d[2] + d[3];
      };
      const stats = Array.from({ length: 6 }, rollStat);
      return { content: `⚔️ RPG Stat Roll (4d6 drop lowest): **[${stats.join(", ")}]** (Total: ${stats.reduce((a, b) => a + b, 0)})` };
    },
  });
})();
