// @description Format structured server announcements with headers, bullet points, and timestamps (/announce).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "announce",
    description: "Format a clean announcement card",
    options: [
      { name: "title", type: "string", required: true, description: "Headline" },
      { name: "body", type: "string", required: true, description: "Announcement details" },
    ],
    execute: (_a, ctx) => {
      const title = String(ctx.options?.title || "").trim();
      const body = String(ctx.options?.body || "").trim();
      const now = Math.floor(Date.now() / 1000);
      return { content: `## 📣 ${title}\n${body}\n-# Posted <t:${now}:R>` };
    },
  });
})();
