// @description Generate strong local offline random passphrases & passwords directly to clipboard (/genpass).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const SET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_";
  phoenix.commands?.register?.({
    name: "genpass",
    description: "Generate a strong local random password to clipboard (never sent to chat)",
    options: [{ name: "length", type: "integer", required: false, minValue: 8, maxValue: 64 }],
    execute: (_a, ctx) => {
      const len = Math.min(64, Math.max(8, Number(ctx.options?.length) || 20));
      let pw = "";
      for (let i = 0; i < len; i++) pw += SET[Math.floor(Math.random() * SET.length)];
      phoenix.ui.copy(pw);
      phoenix.ui.toast(`Copied ${len}-char password to clipboard (not sent in chat).`);
    },
  });
})();
