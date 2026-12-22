// @description Interactive /timecode builder for Discord dynamic timestamps (<t:unix:R>, <t:unix:F>, etc.) from relative offsets like +30m, +2h, +3d.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
  const parseOffsetSec = (raw) => {
    const s = String(raw || "").trim().toLowerCase();
    if (!s || s === "now") return Math.floor(Date.now() / 1000);
    const rel = /^([+-]?)(\d+)\s*([smhdw])$/.exec(s);
    if (rel) {
      const sign = rel[1] === "-" ? -1 : 1;
      const mult = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 }[rel[3]] || 60;
      return Math.floor(Date.now() / 1000) + sign * Number(rel[2]) * mult;
    }
    const parsed = Date.parse(s);
    return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : null;
  };

  phoenix.commands?.register?.({
    name: "timecode",
    description: "Generate a Discord dynamic timestamp tag (e.g. +30m, +2h, +1d, or YYYY-MM-DD HH:MM)",
    options: [
      { name: "when", type: "string", required: true, description: "Offset (+15m, +2h, +3d, now) or ISO date" },
      {
        name: "style",
        type: "string",
        required: false,
        description: "Discord display format",
        choices: [
          { name: "Relative (in 30 minutes)", value: "R" },
          { name: "Full Date & Time", value: "F" },
          { name: "Short Date & Time", value: "f" },
          { name: "Short Time (17:30)", value: "t" },
          { name: "Long Date", value: "D" },
        ],
      },
      { name: "send", type: "boolean", required: false, description: "Send directly to chat instead of copying" },
    ],
    execute: (_args, ctx) => {
      try {
        const unix = parseOffsetSec(ctx.options?.when);
        if (unix === null) { phoenix.ui.toast("Could not parse time. Try +30m, +2h, +1d, or 2026-12-25 18:00."); return; }
        const style = String(ctx.options?.style || "R");
        const tag = `<t:${unix}:${style}>`;
        if (ctx.options?.send) return { content: tag };
        phoenix.ui.copy(tag);
        phoenix.ui.toast(`Copied timestamp tag: ${tag}`);
      } catch {}
    },
  });
})();
