// @description Quick theme switcher and Eucord Theme & Wallpaper Studio companion with built-in original color palettes.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
  const PRESETS = {
    "cat-mocha": {
      label: "Cat Mocha",
      css: `:root { --brand-500: #52c987; --background-base-lowest: #100f0e; --background-base-low: #151413; --background-base-lower: #1e1c1a; --background-surface-high: #262320; --text-default: #f2ece4; --text-muted: #9e958a; }`,
    },
    "emerald-night": {
      label: "Emerald Night",
      css: `:root { --brand-500: #3fd48a; --background-base-lowest: #09100d; --background-base-low: #0d1613; --background-base-lower: #13211c; --background-surface-high: #1a2d26; --text-default: #eaf7f0; --text-muted: #8cb29e; }`,
    },
    "midnight-glass": {
      label: "Midnight Glass",
      css: `:root { --brand-500: #74a9ff; --background-base-lowest: #0a0d14; --background-base-low: #10141e; --background-base-lower: #171d2c; --background-surface-high: #20283d; --text-default: #eef3fc; --text-muted: #8f9bb8; }`,
    },
    "sakura-velvet": {
      label: "Sakura Velvet",
      css: `:root { --brand-500: #f28cb1; --background-base-lowest: #130e12; --background-base-low: #1b141a; --background-base-lower: #261c25; --background-surface-high: #322531; --text-default: #f9edf2; --text-muted: #b395a3; }`,
    },
    "obsidian-gold": {
      label: "Obsidian Gold",
      css: `:root { --brand-500: #e4c26b; --background-base-lowest: #0b0b0d; --background-base-low: #111113; --background-base-lower: #1a191d; --background-surface-high: #242228; --text-default: #f4f1ea; --text-muted: #a19b8d; }`,
    },
  };

  const applyPreset = (id) => {
    try {
      if (id === "default") {
        phoenix.themes?.clear?.();
        phoenix.ui.toast("Restored Discord default theme.");
        return;
      }
      const p = PRESETS[id];
      if (!p) return;
      if (typeof phoenix.themes?.setCss === "function") {
        phoenix.themes.setCss(p.css);
        phoenix.ui.toast(`Applied Eucord preset: ${p.label}`);
      } else {
        phoenix.ui.toast("Open Settings -> Eucord -> Themes to customize themes.");
      }
    } catch (e) {
      phoenix.log?.warn?.(`[eucord-theme-sync] ${e}`);
    }
  };

  phoenix.settings.define({
    preset: {
      type: "select",
      title: "Quick Theme Preset",
      description: "Switch between handcrafted Eucord color palettes instantly.",
      options: [
        { label: "Keep Active Theme", value: "keep" },
        { label: "Discord Default", value: "default" },
        ...Object.entries(PRESETS).map(([value, p]) => ({ label: p.label, value })),
      ],
      default: "keep",
      onChange: (val) => { if (val && val !== "keep") applyPreset(val); },
    },
  });

  phoenix.commands?.register?.({
    name: "eucord-theme",
    description: "Switch Eucord quick theme presets or reset to default",
    options: [
      {
        name: "preset",
        description: "Theme preset to apply",
        type: "string",
        required: true,
        choices: [
          { name: "Discord Default", value: "default" },
          ...Object.entries(PRESETS).map(([value, p]) => ({ name: p.label, value })),
        ],
      },
    ],
    execute: (_args, ctx) => {
      const val = String(ctx.options?.preset ?? "default");
      applyPreset(val);
    },
  });
})();
