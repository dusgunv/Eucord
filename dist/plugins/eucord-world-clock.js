// @description Save personal UTC timezone offsets for friends and display their live local time on profiles and via /clock.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
  const STORE_KEY = "eucord_world_clock_v2";
  const loadMap = () => {
    try { const m = phoenix.storage.get(STORE_KEY); return m && typeof m === "object" ? m : {}; } catch { return {}; }
  };
  const saveMap = (m) => { try { phoenix.storage.set(STORE_KEY, m); } catch {} };

  const formatForOffset = (offsetHours) => {
    const mins = Math.round(Number(offsetHours) * 60);
    if (!Number.isFinite(mins)) return "-";
    const shifted = new Date(Date.now() + mins * 60_000);
    const hh = String(shifted.getUTCHours()).padStart(2, "0");
    const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
    const sign = offsetHours >= 0 ? "+" : "";
    return `${hh}:${mm} (UTC${sign}${offsetHours})`;
  };

  phoenix.ui?.addProfileSection?.({
    title: "Local Time",
    priority: 45,
    render: ({ userId }) => {
      try {
        const entry = loadMap()[String(userId)];
        if (!entry) return null;
        return { text: `${formatForOffset(entry.offset)}${entry.label ? ` · ${entry.label}` : ""}` };
      } catch { return null; }
    },
  });

  phoenix.commands?.register?.({
    name: "clock",
    description: "Set or view saved friend timezones",
    subcommands: [
      {
        name: "set",
        description: "Assign a UTC offset (e.g. +3, -5) to a user",
        options: [
          { name: "user", type: "user", required: true, description: "Target user" },
          { name: "offset", type: "number", required: true, minValue: -12, maxValue: 14, description: "UTC offset hours (e.g. 3 or -5)" },
          { name: "city", type: "string", required: false, description: "Optional city/zone label" },
        ],
      },
      { name: "list", description: "Show current local times for all saved contacts" },
    ],
    execute: async (_args, ctx) => {
      try {
        if (ctx.subcommand?.[0] === "set") {
          const uid = String(ctx.options?.user ?? "");
          const offset = Number(ctx.options?.offset ?? 0);
          if (!uid || !Number.isFinite(offset)) return;
          const map = loadMap();
          map[uid] = { offset, label: String(ctx.options?.city ?? "").trim().slice(0, 32) };
          saveMap(map);
          phoenix.ui.toast(`Saved timezone: ${formatForOffset(offset)}`);
          return;
        }
        const entries = Object.entries(loadMap());
        const text = entries.length
          ? entries.map(([uid, e]) => `${e.label || uid}: ${formatForOffset(e.offset)}`).join("\n")
          : "No timezones saved yet. Use /clock set <user> <offset>.";
        await phoenix.ui.showSheet({ title: "Eucord World Clock", text, options: ["Close"] });
      } catch {}
    },
  });
})();
