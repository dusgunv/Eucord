// @description Offline tech, gaming, and science trivia questions via /trivia.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const BANK = [
    ["Which programming language powers Discord Phoenix's native UI?", "Rust (with GPUI)"],
    ["What does HTTP status code 418 mean?", "I'm a teapot"],
    ["How many bits are in a Discord Snowflake ID?", "64 bits"],
    ["What year was Discord first released?", "2015"],
    ["Which color model uses Hue, Saturation, and Lightness?", "HSL"],
    ["What is the fastest known terrestrial animal?", "Cheetah"],
  ];
  phoenix.commands?.register?.({
    name: "trivia",
    description: "Pop a quick offline trivia card",
    execute: async () => {
      const [q, a] = BANK[Math.floor(Math.random() * BANK.length)];
      await phoenix.ui.showSheet({ title: "Eucord Trivia Spark", text: `Question:\n${q}\n\nAnswer:\n${a}`, options: ["Close"] });
    },
  });
})();
