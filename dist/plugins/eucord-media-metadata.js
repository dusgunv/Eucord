// @description Inspect resolution, file size, content type, and filenames for every attachment in a message.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.ui?.addMessageAction?.({
    label: "Eucord: Attachment Details",
    visible: (ctx) => Array.isArray(ctx.message?.attachments) && ctx.message.attachments.length > 0,
    onPress: async (ctx) => {
      try {
        const atts = ctx.message.attachments;
        const text = atts.map((a, i) => [
          `#${i + 1} ${a.filename || "Unnamed"}`,
          `Type: ${a.content_type || "unknown"}`,
          `Size: ${a.size ? (a.size / 1024).toFixed(1) + " KB" : "-"}`,
          a.width && a.height ? `Dimensions: ${a.width}x${a.height}` : "",
        ].filter(Boolean).join(" | ")).join("\n\n");
        await phoenix.ui.showSheet({ title: `Attachments (${atts.length})`, text, options: ["Close"] });
      } catch {}
    },
  });
})();
