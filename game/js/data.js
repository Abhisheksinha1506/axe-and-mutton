'use strict';
// Axe and Mutton — data recovered from READ THIS FIRST.txt (v0.02, 15 Nov 2000)
const DATA = {
  // Timing: original ran at 28fps = "100% speed" per readme.
  TICK_MS: 1000 / 28,
  physics: {
    gravity: 0.35, jumpV: -7.2, runAccel: 0.35, maxRun: 3.4,
    friction: 0.82, coyote: 6, jumpBuffer: 6,
  },
  rules: {
    // readme: extra life per level, 1000 pts per heart remaining,
    // 20 pts per time unit; meat bonus item grants +3 lives.
    heartBonus: 1000, timeBonusPerUnit: 20, meatBonusLives: 3,
    parTime: 90, // seconds — units under par score 20 pts each
    startLives: 3, startHearts: 3,
  },
  levels: 2, // readme: "2 levels cycle"
  texts: {
    title: 'AXE AND MUTTON',
    sub: 'Chop. Jump. Feast.',
    goal: 'REACH THE EXIT',
  },
};
if (typeof module !== 'undefined') module.exports = DATA;
