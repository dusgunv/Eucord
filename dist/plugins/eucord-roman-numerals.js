// @description Convert integers to Roman numerals (e.g. 2026 -> MMXXVI) via /roman.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const toRoman = (num) => {
    const map = [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
    let n = Math.min(3999, Math.max(1, Math.floor(num))), out = "";
    for (const [v, sym] of map) while (n >= v) { out += sym; n -= v; }
    return out;
  };
  phoenix.commands?.register?.({
    name: "roman",
    description: "Convert a number (1-3999) into Roman numerals",
    options: [{ name: "number", type: "integer", required: true, minValue: 1, maxValue: 3999 }],
    execute: (_a, ctx) => {
      const r = toRoman(Number(ctx.options?.number || 1));
      phoenix.ui.copy(r); phoenix.ui.toast(`${ctx.options?.number} = ${r}`);
    },
  });
})();
