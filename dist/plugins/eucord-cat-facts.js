// @description Cozy built-in offline cat facts and Eucord Cat wisdom (/catfact).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const FACTS = [
    "Cats sleep 12 to 16 hours a day — just like the Eucord mascot cat.",
    "A group of cats is called a clowder, and a group of kittens is a kindle.",
    "Cats can make over 100 distinct vocal sounds.",
    "Purring vibrates between 25 and 150 Hz, a range linked to calm and recovery.",
    "Every cat's nose print is as unique as a human fingerprint.",
    "Cats spend roughly 30-50% of their waking hours grooming.",
    "Whiskers are roughly as wide as a cat's body to judge tight spaces.",
  ];
  phoenix.commands?.register?.({
    name: "catfact",
    description: "Drop a cozy cat fact into chat",
    execute: () => ({ content: `🐱 ${FACTS[Math.floor(Math.random() * FACTS.length)]}` }),
  });
})();
