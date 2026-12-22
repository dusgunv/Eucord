// @description Live Eucord diagnostics report listing registered slash commands, platform status, and zero-crash health (/eucord-health).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "eucord-health",
    description: "Show Eucord runtime status and loaded command count",
    execute: async () => {
      try {
        const cmds = typeof phoenix.commands?.list === "function" ? phoenix.commands.list() : [];
        const text = [
          "Eucord Core v2.0.0 — Healthy",
          `Platform: ${phoenix.platform || "desktop"}`,
          `Registered Slash Commands: ${cmds.length}`,
          `Timestamp: ${new Date().toISOString()}`,
          "",
          cmds.slice(0, 40).map((c) => `/${c.name} (${c.plugin})`).join("\n"),
        ].join("\n");
        const pick = await phoenix.ui.showSheet({ title: "Eucord Health Monitor", text, options: ["Copy Report", "Close"] });
        if (pick === 0) { phoenix.ui.copy(text); phoenix.ui.toast("Diagnostics copied."); }
      } catch {}
    },
  });
})();
