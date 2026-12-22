// @description Quickly build clean Discord role/channel/user mention syntax from raw IDs (/mention).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "mention",
    description: "Format a Discord user, role, or channel mention from an ID",
    options: [
      { name: "kind", type: "string", required: true, choices: [{ name: "User", value: "u" }, { name: "Role", value: "r" }, { name: "Channel", value: "c" }] },
      { name: "id", type: "string", required: true },
    ],
    execute: (_a, ctx) => {
      const id = String(ctx.options?.id || "").replace(/\D/g, "");
      const k = String(ctx.options?.kind || "u");
      if (!id) { phoenix.ui.toast("Enter a numeric ID."); return; }
      const tag = k === "r" ? `<@&${id}>` : k === "c" ? `<#${id}>` : `<@${id}>`;
      phoenix.ui.copy(tag); phoenix.ui.toast(`Copied mention: ${tag}`);
    },
  });
})();
