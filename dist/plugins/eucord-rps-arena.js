// @description Play quick Rock-Paper-Scissors with persistent local win/loss score tracking (/rps).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_rps_score_v2";
  const MOVES = ["rock", "paper", "scissors"];
  phoenix.commands?.register?.({
    name: "rps",
    description: "Play Rock-Paper-Scissors against Eucord Cat",
    options: [{ name: "move", type: "string", required: true, choices: MOVES.map((m) => ({ name: m, value: m })) }],
    execute: (_a, ctx) => {
      const you = String(ctx.options?.move || "rock");
      const bot = MOVES[Math.floor(Math.random() * 3)];
      const sc = phoenix.storage.get(KEY) || { w: 0, l: 0, d: 0 };
      let res = "Draw!";
      if (you === bot) sc.d += 1;
      else if ((you === "rock" && bot === "scissors") || (you === "paper" && bot === "rock") || (you === "scissors" && bot === "paper")) { sc.w += 1; res = "You win!"; }
      else { sc.l += 1; res = "Eucord Cat wins!"; }
      phoenix.storage.set(KEY, sc);
      phoenix.ui.toast(`You: ${you} vs Cat: ${bot} — ${res} (${sc.w}W/${sc.l}L/${sc.d}D)`);
    },
  });
})();
