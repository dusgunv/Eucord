// @description Focus & Zen Mode: built-in Pomodoro focus timer (/focus) with gentle completion alerts and optional keyword highlight/mute watchlist.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
  let timer = null;
  let endsAt = 0;
  let focusLabel = "";

  const cfg = phoenix.settings.define({
    keywords: {
      type: "text",
      title: "Highlight Keywords (comma-separated)",
      description: "Optional words to flag with an inline marker under matching messages.",
      default: "",
    },
  });

  const getKeywords = () =>
    String(cfg.keywords ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length >= 2)
      .slice(0, 20);

  if (typeof phoenix.ui?.addMessageAccessory === "function") {
    phoenix.ui.addMessageAccessory({
      placement: "content",
      priority: 30,
      render: (ctx) => {
        try {
          const words = getKeywords();
          if (!words.length) return null;
          const lower = String(ctx.message?.content ?? "").toLowerCase();
          const hit = words.find((w) => lower.includes(w));
          return hit ? { text: `Keyword match: "${hit}"`, color: 0xe4c26b } : null;
        } catch { return null; }
      },
    });
  }

  const clearFocus = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    endsAt = 0;
    focusLabel = "";
  };

  phoenix.commands?.register?.({
    name: "focus",
    description: "Start, check, or stop a Eucord Pomodoro focus session",
    subcommands: [
      {
        name: "start",
        description: "Start a focus countdown (minutes)",
        options: [
          { name: "minutes", type: "integer", required: true, minValue: 1, maxValue: 180, description: "Duration in minutes" },
          { name: "task", type: "string", required: false, description: "What you are focusing on" },
        ],
      },
      { name: "status", description: "Check remaining focus time" },
      { name: "stop", description: "Cancel the active focus timer" },
    ],
    execute: (_args, ctx) => {
      try {
        const sub = ctx.subcommand?.[0] || "status";
        if (sub === "stop") {
          clearFocus();
          phoenix.ui.toast("Focus timer stopped.");
          return;
        }
        if (sub === "start") {
          clearFocus();
          const mins = Math.min(180, Math.max(1, Number(ctx.options?.minutes) || 25));
          focusLabel = String(ctx.options?.task ?? "Focus Session").trim().slice(0, 60);
          endsAt = Date.now() + mins * 60_000;
          timer = setTimeout(() => {
            const doneName = focusLabel || "Focus Session";
            clearFocus();
            phoenix.ui.notify?.({ title: "Eucord Focus Complete", body: `"${doneName}" finished! Time for a short break.`, accent: 0xff52c987 });
          }, mins * 60_000);
          phoenix.ui.toast(`Focus started: ${focusLabel} (${mins} min)`);
          return;
        }
        if (endsAt > Date.now()) {
          const left = Math.ceil((endsAt - Date.now()) / 60_000);
          phoenix.ui.toast(`Focusing on "${focusLabel}" — ${left} min left.`);
        } else {
          phoenix.ui.toast("No active focus timer. Use /focus start 25.");
        }
      } catch {}
    },
  });

  phoenix.onUnload?.(clearFocus);
})();
