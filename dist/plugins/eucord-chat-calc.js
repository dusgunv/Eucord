// @description Safe built-in math calculator supporting +, -, *, /, %, ^, and parentheses without eval() (/calc).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const calc = (expr) => {
    const tokens = String(expr || "").replace(/\s+/g, "").match(/\d+(?:\.\d+)?|[()+\-*/%^]/g);
    if (!tokens) throw new Error("Empty expression");
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];
    const parseExpr = () => {
      let left = parseTerm();
      while (peek() === "+" || peek() === "-") { const op = next(); const r = parseTerm(); left = op === "+" ? left + r : left - r; }
      return left;
    };
    const parseTerm = () => {
      let left = parsePow();
      while (peek() === "*" || peek() === "/" || peek() === "%") {
        const op = next(); const r = parsePow();
        left = op === "*" ? left * r : op === "/" ? left / r : left % r;
      }
      return left;
    };
    const parsePow = () => {
      let left = parseUnary();
      if (peek() === "^") { next(); left = Math.pow(left, parsePow()); }
      return left;
    };
    const parseUnary = () => {
      if (peek() === "-") { next(); return -parseUnary(); }
      if (peek() === "+") { next(); return parseUnary(); }
      if (peek() === "(") { next(); const v = parseExpr(); if (next() !== ")") throw new Error("Unclosed ("); return v; }
      const n = Number(next());
      if (!Number.isFinite(n)) throw new Error("Invalid number");
      return n;
    };
    const val = parseExpr();
    if (pos !== tokens.length) throw new Error("Unexpected token");
    return val;
  };
  phoenix.commands?.register?.({
    name: "calc",
    description: "Evaluate a math expression safely (e.g. (128 * 4) + 2^8)",
    options: [{ name: "expression", type: "string", required: true }],
    execute: (_a, ctx) => {
      try {
        const expr = String(ctx.options?.expression || "");
        const res = calc(expr);
        const line = `${expr} = ${Number(res.toFixed(8))}`;
        phoenix.ui.copy(String(Number(res.toFixed(8))));
        phoenix.ui.toast(line);
      } catch (e) { phoenix.ui.toast(`Math error: ${e.message}`); }
    },
  });
})();
