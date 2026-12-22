// @description Inspect the clean JSON payload of any chat message directly from the message context menu.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.ui?.addMessageAction?.({
    label: "Eucord: View Message JSON",
    onPress: async (ctx) => {
      try {
        const json = JSON.stringify(ctx.message, null, 2);
        const pick = await phoenix.ui.showSheet({ title: "Raw Message JSON", text: json, monospace: true, options: ["Copy JSON", "Close"] });
        if (pick === 0) { phoenix.ui.copy(json); phoenix.ui.toast("Message JSON copied."); }
      } catch {}
    },
  });
})();
