// @description Pretty-print, validate, and copy JSON from /json or any message containing a JSON block.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "json",
    description: "Validate and pretty-print a JSON string",
    options: [{ name: "raw", type: "string", required: true }],
    execute: async (_a, ctx) => {
      try {
        const pretty = JSON.stringify(JSON.parse(String(ctx.options?.raw || "")), null, 2);
        const pick = await phoenix.ui.showSheet({ title: "Eucord JSON Beautifier", text: pretty, monospace: true, options: ["Copy JSON", "Close"] });
        if (pick === 0) { phoenix.ui.copy(pretty); phoenix.ui.toast("Formatted JSON copied."); }
      } catch (e) { phoenix.ui.toast(`Invalid JSON: ${e.message}`); }
    },
  });
})();
