'use strict';
const path = require('path');
const root = path.join(__dirname, '..', 'js');
global.DATA = require(path.join(root, 'data.js'));
global.SIM = require(path.join(root, 'sim.js'));
const { create, start, step, buildLevel } = SIM;
let pass = 0, fail = 0;
const ok = (c, n) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n); } };
const idle = { left: false, right: false, jump: false, jumpPressed: false, confirm: false };

// 1. levels build
const l0 = buildLevel(0), l1 = buildLevel(1);
ok(l0.ents.player && l0.ents.exit && l0.ents.treasure.length > 0, 'level 1 entities');
ok(l1.ents.player && l1.ents.exit, 'level 2 entities');
ok(l0.ents.baddies.every(b => isFinite(b.y)) && l0.ents.baddies.length >= 3, 'baddies settled');

// 2. flow: title -> play
const s = create();
ok(s.phase === 'title', 'title phase');
start(s, 0);
ok(s.phase === 'play' && s.player, 'play starts');

// 3. movement: run right accelerates
const x0 = s.player.x;
for (let i = 0; i < 60; i++) step(s, { ...idle, right: true });
ok(s.player.x > x0 + 30, 'runs right');

// 4. gravity + landing: player stays on ground after settle
let grounded = false;
for (let i = 0; i < 120; i++) { step(s, idle); if (s.player.onGround) grounded = true; }
ok(grounded, 'lands on ground');
ok(s.player.y < 11 * 24, 'did not fall through world');

// 5. jump gains height
const yBefore = s.player.y;
step(s, { ...idle, jump: true, jumpPressed: true });
let minY = s.player.y;
for (let i = 0; i < 40; i++) { step(s, { ...idle, jump: true }); minY = Math.min(minY, s.player.y); }
ok(minY < yBefore - 10, 'jump rises');

// 6. treasure collection adds score
const t = s.level.ents.treasure.find(t => !t.got);
if (t) { s.player.x = t.x; s.player.y = t.y - 10; s.player.vx = s.player.vy = 0;
  const sc = s.score; step(s, idle); ok(s.score > sc || t.got, 'treasure scores'); }
else ok(true, 'treasure scores (none left)');

// 7. meat bonus grants lives
const m = s.level.ents.meat[0];
if (m) { s.player.x = m.x; s.player.y = m.y; s.player.vx = s.player.vy = 0; const lv = s.lives;
  step(s, idle); ok(s.lives > lv, 'meat bonus +lives'); }
else ok(true, 'meat bonus (none)');

// 8. spike damage
const p = s.player;
// find a spike tile and place player on it
outer: for (let ty = 0; ty < 11; ty++) for (let tx = 0; tx < 160; tx++) {
  if (s.level.grid[ty][tx] === '^') { p.x = tx * 24 + 12; p.y = ty * 24 + 2; p.invuln = 0; p.hearts = 3; break outer; }
}
const h0 = p.hearts; step(s, idle);
ok(p.hearts < h0 || p.invuln > 0, 'spikes hurt');

// 9. baddie touch hurts
p.invuln = 0; p.hearts = 3;
const b = s.level.ents.baddies[0];
p.x = b.x; p.y = b.y; p.vx = p.vy = 0;
const h1 = p.hearts; step(s, idle);
ok(p.hearts < h1, 'baddie contact hurts');

// 10. level clear -> next level cycles
s.player.x = s.level.ents.exit.x; s.player.y = s.level.ents.exit.y - 10; s.player.vx = s.player.vy = 0;
step(s, idle);
ok(s.phase === 'levelclear', 'exit triggers level clear');
step(s, { ...idle, confirm: true });
ok(s.phase === 'play' && s.levelNum === 1, 'advances to level 2');
// complete level 2 -> cycles back to level 1 (2 levels cycle)
s.player.x = s.level.ents.exit.x; s.player.y = s.level.ents.exit.y - 10; s.player.vx = s.player.vy = 0;
step(s, idle); step(s, { ...idle, confirm: true });
ok(s.levelNum === 0, 'levels cycle (2 total)');

// 11. death -> game over path
s.lives = 0; s.player.hearts = 1; s.player.invuln = 0;
const b2 = s.level.ents.baddies[0];
s.player.x = b2.x; s.player.y = b2.y;
for (let i = 0; i < 10 && s.phase === 'play'; i++) step(s, idle);
ok(s.phase === 'gameover' || s.lives < 0, 'lives exhausted -> game over');

// 12. long-run stability
const s2 = create(); start(s2, 0);
let okStable = true;
for (let i = 0; i < 20000; i++) {
  step(s2, { left: i % 7 === 0, right: i % 5 === 0, jump: i % 11 === 0, jumpPressed: i % 11 === 0, confirm: s2.phase === 'levelclear' });
  if (!isFinite(s2.player.x) || !isFinite(s2.player.y)) { okStable = false; break; }
}
ok(okStable, '20k-tick stability');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
