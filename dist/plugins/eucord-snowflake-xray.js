// @description Decode any Discord Snowflake ID into exact UTC creation date, Unix timestamp, worker ID, and increment (/snowflake).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const EPOCH = 1420070400000n;
  phoenix.commands?.register?.({
    name: "snowflake",
    description: "Decode a Discord Snowflake ID into timestamp and metadata",
    options: [{ name: "id", type: "string", required: true, description: "Discord numeric ID" }],
    execute: async (_a, ctx) => {
      try {
        const raw = String(ctx.options?.id || "").replace(/\D/g, "");
        if (!raw) { phoenix.ui.toast("Enter a valid numeric Discord ID."); return; }
        const n = BigInt(raw);
        const ms = Number((n >> 22n) + EPOCH);
        const worker = Number((n & 0x3e0000n) >> 17n);
        const proc = Number((n & 0x1f000n) >> 12n);
        const inc = Number(n & 0xfffn);
        const text = `ID: ${raw}\nUTC Time: ${new Date(ms).toISOString()}\nUnix (sec): ${Math.floor(ms / 1000)}\nWorker: ${worker} · Process: ${proc} · Increment: ${inc}`;
        const pick = await phoenix.ui.showSheet({ title: "Snowflake X-Ray", text, options: ["Copy", "Close"] });
        if (pick === 0) { phoenix.ui.copy(text); phoenix.ui.toast("Decoded snowflake copied."); }
      } catch { phoenix.ui.toast("Could not parse snowflake."); }
    },
  });
})();
