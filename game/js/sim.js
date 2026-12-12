'use strict';
// Axe and Mutton — sim core (28fps logic, GF_SIM.step).
// Mechanics per READ THIS FIRST.txt v0.02: run/jump platforming,
// treasure, baddies, meat bonus (+3 lives), hearts, 2 cycling
// levels, scoring = heart bonus + time bonus, extra life/level.
const SIM = (() => {
  const LV = (typeof require !== 'undefined') ? require('./level.js') : window.LEVEL;
  const { LEVELS, TILE, W, H } = LV;
  const PH = DATA.physics, RL = DATA.rules;

  function solidAt(tx, ty, level) {
    if (tx < 0 || tx >= W) return true;
    if (ty < 0 || ty >= H) return ty >= H; // below = pit death handled separately
    const ch = level[ty][tx];
    return ch === '#' || ch === '=';
  }
  const hazardAt = (tx, ty, level) => ty >= 0 && ty < H && tx >= 0 && tx < W && level[ty][tx] === '^';

  function buildLevel(idx) {
    const grid = LEVELS[idx % LEVELS.length];
    const ents = { treasure: [], meat: [], hearts: [], baddies: [], player: null, exit: null };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = grid[y][x];
      const px = x * TILE + TILE / 2, py = y * TILE + TILE / 2;
      if (ch === 'T') ents.treasure.push({ x: px, y: py, got: false });
      else if (ch === 'M') ents.meat.push({ x: px, y: py, got: false });
      else if (ch === 'H') ents.hearts.push({ x: px, y: py, got: false });
      else if (ch === 'B') ents.baddies.push({ x: px, y: py, speed: 1.1, alive: true, dir: Math.random() < 0.5 ? -1 : 1 });
      else if (ch === 'P') ents.player = { x: px, y: py };
      else if (ch === 'E') ents.exit = { x: px, y: py };
    }
    // settle baddies onto the ground beneath their spawn column
    for (const b of ents.baddies) {
      for (let i = 0; i < 40; i++) {
        const fy = Math.floor((b.y + 14) / TILE);
        if (fy >= H || solidAt(Math.floor(b.x / TILE), fy, grid)) break;
        b.y += 6;
      }
    }
    return { grid, ents, idx: idx % LEVELS.length, time: 0, done: false };
  }

  function create() {
    return { phase: 'title', score: 0, lives: RL.startLives, levelNum: 0,
      level: null, player: null, camX: 0, msg: '', msgT: 0, deaths: 0, time: 0, fps: 28 };
  }

  function start(s, levelNum) {
    s.levelNum = (levelNum || 0) % LEVELS.length;
    s.level = buildLevel(s.levelNum);
    const p = s.level.ents.player;
    s.player = { x: p.x, y: p.y, w: 18, h: 26, vx: 0, vy: 0, onGround: false,
      coyote: 0, jumpBuf: 0, face: 1, invuln: 0, hearts: RL.startHearts, anim: 0 };
    s.level.time = 0; s.level.done = false; s.msg = ''; s.msgT = 0;
    s.phase = 'play';
  }

  function rectHitsSolid(s, x, y, w, h) {
    const x0 = Math.floor(x / TILE), x1 = Math.floor((x + w - 1) / TILE);
    const y0 = Math.floor(y / TILE), y1 = Math.floor((y + h - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++)
      if (solidAt(tx, ty, s.level.grid)) return { tx, ty };
    return null;
  }

  function overlap(a, b) { return Math.abs(a.x - b.x) < (a.w || 20) / 2 + (b.w || 20) / 2 && Math.abs(a.y - b.y) < (a.h || 24) / 2 + (b.w || 20) / 2; }

  function hurt(s) {
    const p = s.player;
    if (p.invuln > 0) return;
    p.hearts--; p.invuln = 90; s.deaths++;
    if (p.hearts <= 0) {
      s.lives--;
      if (s.lives < 0) { s.phase = 'gameover'; return; }
      // lose a heart-row? readme: hearts remaining score bonus; lives are attempts.
      p.hearts = RL.startHearts; p.x = s.level.ents.player.x; p.y = s.level.ents.player.y; p.vx = p.vy = 0;
    }
  }

  function levelComplete(s) {
    // readme scoring: extra life per level, 1000 pts per heart
    // remaining, 20 pts per time unit under par.
    const under = Math.max(0, RL.parTime - Math.floor(s.level.time / 28));
    const bonus = p_bonus(s) + under * RL.timeBonusPerUnit;
    s.score += bonus;
    s.lives++; // extra life per level
    s.msg = `LEVEL CLEAR +${bonus} (hearts ${p_bonus(s)} + time ${under * RL.timeBonusPerUnit})`;
    s.msgT = 180;
    s.phase = 'levelclear';
  }
  function p_bonus(s) { return s.player.hearts * RL.heartBonus; }

  function step(s, input) {
    s.time++;
    if (s.msgT > 0) s.msgT--;
    if (s.phase === 'levelclear') {
      if (input.confirm) { start(s, s.levelNum + 1); }
      return;
    }
    if (s.phase !== 'play') return;
    const p = s.player, lv = s.level, PHd = DATA.physics;
    lv.time++;

    // horizontal
    if (input.left) { p.vx -= PHd.runAccel; p.face = -1; }
    if (input.right) { p.vx += PHd.runAccel; p.face = 1; }
    if (!input.left && !input.right) p.vx *= PHd.friction;
    p.vx = Math.max(-PHd.maxRun, Math.min(PHd.maxRun, p.vx));

    // jump: buffer + coyote (standard platformer feel)
    if (input.jumpPressed) p.jumpBuf = PHd.jumpBuffer;
    else if (p.jumpBuf > 0) p.jumpBuf--;
    if (p.onGround) p.coyote = PHd.coyote; else if (p.coyote > 0) p.coyote--;
    if (p.jumpBuf > 0 && p.coyote > 0) { p.vy = PHd.jumpV; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; }
    if (!input.jump && p.vy < -2.5) p.vy = -2.5; // variable jump height

    p.vy += PHd.gravity;

    // integrate X then resolve
    p.x += p.vx;
    let hit = rectHitsSolid(s, p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
    if (hit) {
      if (p.vx > 0) p.x = hit.tx * TILE - p.w / 2 - 0.01;
      else if (p.vx < 0) p.x = (hit.tx + 1) * TILE + p.w / 2 + 0.01;
      p.vx = 0;
    }
    // integrate Y then resolve
    const wasGround = p.onGround;
    p.y += p.vy; p.onGround = false;
    hit = rectHitsSolid(s, p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
    if (hit) {
      if (p.vy > 0) { p.y = hit.ty * TILE - p.h / 2 - 0.01; p.vy = 0; p.onGround = true; }
      else if (p.vy < 0) { p.y = (hit.ty + 1) * TILE + p.h / 2 + 0.01; p.vy = 0; }
    }
    if (!wasGround && p.onGround) p.anim = 0;

    // pit death: fell below level
    if (p.y - p.h / 2 > H * TILE + 40) hurt(s), respawnIfDead(s);

    // hazards: spikes hurt on overlap
    const ptx = Math.floor(p.x / TILE), pty = Math.floor(p.y / TILE);
    for (let ty = pty - 1; ty <= pty + 1; ty++) for (let tx = ptx - 1; tx <= ptx + 1; tx++)
      if (hazardAt(tx, ty, lv.grid) && p.invuln <= 0) {
        // only if player's feet near spike row
        if (p.y + p.h / 2 > ty * TILE + 2) hurt(s);
      }

    // pickups
    const take = (arr, fn) => { for (const it of arr) if (!it.got && Math.hypot(it.x - p.x, it.y - p.y) < 22) { it.got = true; fn(it); } };
    take(lv.ents.treasure, () => { s.score += 100; });
    take(lv.ents.meat, () => { s.lives += RL.meatBonusLives - 1; s.score += 250; s.msg = `MEAT BONUS +${RL.meatBonusLives} LIVES`; s.msgT = 120; });
    take(lv.ents.hearts, () => { p.hearts = Math.min(5, p.hearts + 1); s.score += 150; });

    // baddies: patrol, turn at walls/edges
    for (const b of lv.ents.baddies) {
      if (!b.alive) continue;
      b.x += b.speed * b.dir;
      const footTy = Math.floor((b.y + 12) / TILE), aheadTx = Math.floor((b.x + b.dir * 14) / TILE);
      const wall = solidAt(aheadTx, Math.floor(b.y / TILE), lv.grid);
      const ledge = !solidAt(aheadTx, footTy, lv.grid) && footTy < H;
      if (wall || (ledge && footTy >= 0)) b.dir *= -1;
      // touch damage
      if (p.invuln <= 0 && Math.abs(b.x - p.x) < 22 && Math.abs(b.y - p.y) < 26) hurt(s);
      // stomp? keep simple: touch hurts (readme says damage/death)
    }

    // exit
    if (lv.ents.exit && Math.abs(lv.ents.exit.x - p.x) < 26 && Math.abs(lv.ents.exit.y - p.y) < 40) levelComplete(s);

    if (p.invuln > 0) p.invuln--;
    // camera
    const target = p.x - 480;
    s.camX += (target - s.camX) * 0.15;
    s.camX = Math.max(0, Math.min(W * TILE - 960, s.camX));
  }
  function respawnIfDead(s) {
    // pit death already applied hurt(); nothing extra needed
  }

  return { create, start, step, buildLevel };
})();
if (typeof module !== 'undefined') module.exports = SIM;
