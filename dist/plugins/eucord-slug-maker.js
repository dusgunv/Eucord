// @description Convert titles into clean URL/filename slugs with /slug.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "slug",
    description: "Convert any title into a URL-safe slug",
    options: [{ name: "text", type: "string", required: true }],
    execute: (_a, ctx) => {
      const slug = String(ctx.options?.text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      phoenix.ui.copy(slug); phoenix.ui.toast(`Copied slug: ${slug}`);
    },
  });
})();
