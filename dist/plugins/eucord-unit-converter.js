// @description Fast unit converter for temperature (C/F), distance (km/mi), data (MB/GB), and CSS (px/rem) via /convert.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "convert",
    description: "Convert units (c2f, f2c, km2mi, mi2km, mb2gb, px2rem)",
    options: [
      { name: "value", type: "number", required: true, description: "Numeric value" },
      {
        name: "mode", type: "string", required: true, description: "Conversion",
        choices: [
          { name: "Celsius -> Fahrenheit", value: "c2f" },
          { name: "Fahrenheit -> Celsius", value: "f2c" },
          { name: "km -> miles", value: "km2mi" },
          { name: "miles -> km", value: "mi2km" },
          { name: "MB -> GB", value: "mb2gb" },
          { name: "px -> rem (base 16)", value: "px2rem" },
        ],
      },
    ],
    execute: (_a, ctx) => {
      const v = Number(ctx.options?.value);
      const m = String(ctx.options?.mode || "c2f");
      let out = "";
      if (m === "c2f") out = `${v}°C = ${((v * 9) / 5 + 32).toFixed(2)}°F`;
      else if (m === "f2c") out = `${v}°F = ${(((v - 32) * 5) / 9).toFixed(2)}°C`;
      else if (m === "km2mi") out = `${v} km = ${(v * 0.621371).toFixed(3)} mi`;
      else if (m === "mi2km") out = `${v} mi = ${(v * 1.60934).toFixed(3)} km`;
      else if (m === "mb2gb") out = `${v} MB = ${(v / 1024).toFixed(4)} GB`;
      else out = `${v} px = ${(v / 16).toFixed(4)} rem`;
      phoenix.ui.copy(out);
      phoenix.ui.toast(out);
    },
  });
})();
