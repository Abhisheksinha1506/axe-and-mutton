'use strict';
// Axe and Mutton — canvas renderer.
// Layered parallax scenery, textured tiles, animated characters,
// particles, warm lighting, styled HUD. 960x540 logical space.
const RENDER = (() => {
  const TILE = 24;
  const { W, H } = (typeof require !== 'undefined') ? require('./level.js') : window.LEVEL;
  const FX = (typeof require !== 'undefined') ? require('./fx.js') : window.FX;

  // ---------- static scenery (per level index, cached) ----------
  const bgCache = {};
  function makeBg(idx) {
    const cv = document.createElement('canvas');
    cv.width = 960 * 2; cv.height = 540 * 2;
    const c = cv.getContext('2d'); c.scale(2, 2);
    const rng = FX.rng(1000 + idx * 77);
    const hue = idx % 2 === 0 ? 0 : 1; // two palettes: day / dusk
    const skyT = hue ? ['#2a3560', '#7a5a8a', '#e8a06a'] : ['#3a7ac8', '#9ad0f0', '#f4f0c8'];
    const g = c.createLinearGradient(0, 0, 0, 540);
    g.addColorStop(0, skyT[0]); g.addColorStop(0.55, skyT[1]); g.addColorStop(1, skyT[2]);
    c.fillStyle = g; c.fillRect(0, 0, 960, 540);
    // sun / moon
    const sx = hue ? 740 : 200, sy = hue ? 120 : 90;
    const sg = c.createRadialGradient(sx, sy, 8, sx, sy, 130);
    sg.addColorStop(0, hue ? 'rgba(255,220,160,0.9)' : 'rgba(255,250,220,0.95)');
    sg.addColorStop(0.25, hue ? 'rgba(255,180,110,0.45)' : 'rgba(255,240,180,0.5)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sg; c.fillRect(0, 0, 960, 540);
    c.fillStyle = hue ? '#ffd9a0' : '#fff6d8';
    c.beginPath(); c.arc(sx, sy, hue ? 30 : 38, 0, 7); c.fill();
    // clouds
    c.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 6; i++) {
      const cx = rng() * 1100 - 80, cy = 30 + rng() * 110, cw = 60 + rng() * 90;
      c.beginPath(); c.ellipse(cx, cy, cw, cw * 0.22, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(cx + cw * 0.4, cy - 8, cw * 0.5, cw * 0.18, 0, 0, 7); c.fill();
    }
    // far mountains
    ridge(c, rng, 300, 90, hue ? '#3a3a5e' : '#5a7aa8', 0.5);
    // hills (mid)
    ridge(c, rng, 380, 70, hue ? '#4a3a55' : '#6a8a58', 0.7);
    // treeline (near)
    c.fillStyle = hue ? '#2e2438' : '#3a5a34';
    for (let x = -20; x < 1100; x += 34 + rng() * 30) {
      const th = 40 + rng() * 46, ty = 430;
      c.beginPath(); c.moveTo(x, ty); c.lineTo(x + 17, ty - th); c.lineTo(x + 34, ty); c.fill();
      c.fillRect(x + 15, ty - 6, 4, 10);
    }
    // distant castle silhouette on hills (right side)
    c.fillStyle = hue ? '#241d33' : '#46586a';
    const bx = 780;
    c.fillRect(bx, 350, 90, 80);
    c.fillRect(bx + 10, 330, 26, 30); c.fillRect(bx + 56, 322, 26, 38);
    c.beginPath(); c.moveTo(bx + 4, 330); c.lineTo(bx + 23, 306); c.lineTo(bx + 42, 330); c.fill();
    c.beginPath(); c.moveTo(bx + 50, 322); c.lineTo(bx + 69, 296); c.lineTo(bx + 88, 322); c.fill();
    c.fillStyle = hue ? '#ffb45e' : '#ffe9a0';
    for (const wx of [bx + 16, bx + 62, bx + 40]) c.fillRect(wx, 360, 6, 9);
    return cv;
  }
  function ridge(c, rng, baseY, amp, color, jag) {
    c.fillStyle = color; c.beginPath(); c.moveTo(-10, 540);
    let x = -10;
    while (x < 980) {
      const w = 120 + rng() * 200;
      c.quadraticCurveTo(x + w / 2, baseY - amp * (0.4 + rng() * jag * 2), x + w, baseY + rng() * 20);
      x += w;
    }
    c.lineTo(980, 540); c.closePath(); c.fill();
  }

  // ---------- decorative particles ----------
  let decor = [];
  let lastLevel = null;
  let lastHearts = -1, lastLives = -1, wasGround = false, msgSeen = '';

  function stepDecor(s) {
    const dt = 1 / 60;
    // ambient pollen / leaves (world coords, spawn across the view)
    if (FX.motion() && Math.random() < 0.10) {
      const cam = s.camX || 0;
      decor.push({ x: cam - 40 + Math.random() * 1040, y: -8, vx: 8 + Math.random() * 14, vy: 12 + Math.random() * 16,
        life: 6, ttl: 6, r: 1.4 + Math.random() * 1.6, color: ['#ffe9a0', '#c8e8a0', '#ffd0e0'][(Math.random() * 3) | 0], kind: 'dot', drag: 1, grav: 0 });
    }
    const p = s.player;
    if (p && s.level) {
      // jump / land dust
      if (p.onGround && !wasGround) FX.burst(decor, p.x, p.y + 10, FX.motion() ? 6 : 2, { color: '#c8b088', speed: 60, life: 0.4, r: 3, kind: 'smoke', grav: -20, drag: 0.9 });
      if (!p.onGround && p.vy < -2 && wasGround && FX.motion()) FX.burst(decor, p.x, p.y + 12, 3, { color: '#e0d0b0', speed: 40, life: 0.3, r: 2.5, kind: 'smoke', grav: -10 });
      wasGround = p.onGround;
      // hurt
      if (lastHearts >= 0 && p.hearts < lastHearts) FX.burst(decor, p.x, p.y, FX.motion() ? 12 : 5, { color: ['#ff6a55', '#ffd977'], speed: 150, life: 0.5, r: 3, grav: 200 });
      if (lastLives >= 0 && s.lives < lastLives) FX.burst(decor, p.x, p.y, FX.motion() ? 22 : 8, { color: ['#ff6a55', '#8a5a3a', '#ffd977'], speed: 220, life: 0.8, r: 4, kind: 'dot', grav: 300 });
      lastHearts = p.hearts; lastLives = s.lives;
      // pickups collected: sparkle at player
      if (s.msg && s.msg !== msgSeen && /MEAT|CLEAR/.test(s.msg)) FX.burst(decor, p.x, p.y - 10, 10, { color: '#ffd977', speed: 90, life: 0.6, r: 2.5, kind: 'glow', grav: -40 });
      msgSeen = s.msg || '';
    }
    FX.stepParts(decor, dt * (FX.motion() || 0.0001));
    // cull decor outside the view
    const cam = s.camX || 0;
    decor = decor.filter(d => d.x > cam - 90 && d.x < cam + 1050 && d.life > 0);
  }

  // ---------- tiles ----------
  function drawTiles(ctx, s) {
    const lv = s.level, cam = s.camX;
    const x0 = Math.max(0, Math.floor(cam / TILE) - 1), x1 = Math.min(W - 1, Math.ceil((cam + 960) / TILE) + 1);
    for (let ty = 0; ty < H; ty++) {
      const row = lv.grid[ty];
      for (let tx = x0; tx <= x1; tx++) {
        const ch = row[tx], sx = tx * TILE - cam, sy = ty * TILE;
        if (ch === '#') drawStone(ctx, sx, sy, tx, ty);
        else if (ch === '=') drawPlatform(ctx, sx, sy, tx);
        else if (ch === '^') drawSpikes(ctx, sx, sy);
        else if (ch === 'E') drawExit(ctx, sx, sy, s.time);
      }
    }
  }
  function drawStone(ctx, x, y, tx, ty) {
    // brick block with bevel + mortar
    ctx.fillStyle = '#4a3b28'; ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#5d4a33'; ctx.fillRect(x, y, TILE, 5);
    ctx.fillStyle = '#3a2d1e'; ctx.fillRect(x, y + TILE - 5, TILE, 5);
    ctx.fillRect(x, y, 4, TILE); ctx.fillRect(x + TILE - 4, y, 4, TILE);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    // brick seam offset per row
    if (ty % 2 === 0) { ctx.beginPath(); ctx.moveTo(x + TILE / 2, y + 5); ctx.lineTo(x + TILE / 2, y + TILE - 5); ctx.stroke(); }
    // speckle
    const h = (tx * 31 + ty * 17) % 7;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x + 5 + h * 2, y + 8 + (h * 5) % 12, 3, 3);
  }
  function drawPlatform(ctx, x, y, tx) {
    // wooden plank platform
    ctx.fillStyle = '#6b543a'; ctx.fillRect(x, y, TILE, 12);
    ctx.fillStyle = '#7d6547'; ctx.fillRect(x, y, TILE, 4);
    ctx.fillStyle = '#4a3a26'; ctx.fillRect(x, y + 10, TILE, 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, 11);
    ctx.beginPath(); ctx.moveTo(x + TILE / 2, y + 2); ctx.lineTo(x + TILE / 2, y + 11); ctx.stroke();
    // support strut on odd tiles
    if (tx % 2 === 0) { ctx.fillStyle = '#5a4630'; ctx.fillRect(x + TILE / 2 - 3, y + 12, 6, 6); }
  }
  function drawSpikes(ctx, x, y) {
    // metal spikes rising from tile bottom
    for (let i = 0; i < 3; i++) {
      const sx = x + i * 8;
      const g = ctx.createLinearGradient(sx, y + TILE, sx, y + 4);
      g.addColorStop(0, '#8a8f9a'); g.addColorStop(1, '#e8ecf4');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(sx + 1, y + TILE); ctx.lineTo(sx + 4, y + 5); ctx.lineTo(sx + 7, y + TILE); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.fillStyle = '#5a4630'; ctx.fillRect(x, y + TILE - 4, TILE, 4);
  }
  function drawExit(ctx, x, y, time) {
    // castle doorway with waving banner
    ctx.fillStyle = '#2a2018'; ctx.fillRect(x + 2, y - 6, TILE - 4, TILE + 6);
    ctx.fillStyle = '#4a3423'; ctx.fillRect(x + 2, y - 6, TILE - 4, 6);
    ctx.fillStyle = '#1a120c'; ctx.fillRect(x + 5, y - 2, TILE - 10, TILE + 2);
    // banner pole + flag
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + TILE - 6, y - 6); ctx.lineTo(x + TILE - 6, y - 22); ctx.stroke();
    const wv = Math.sin((time || 0) * 0.15) * 3;
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.moveTo(x + TILE - 6, y - 22); ctx.lineTo(x + TILE + 4, y - 18 + wv); ctx.lineTo(x + TILE - 6, y - 13); ctx.closePath(); ctx.fill();
    // glow when player near? keep static warm light
    FX.glow(ctx, x + TILE / 2, y + TILE / 2, 30, '#ffb45e', 0.25 + Math.sin((time || 0) * 2) * 0.08);
  }

  // ---------- entities ----------
  function drawPickups(ctx, s) {
    const lv = s.level;
    const draw = (it, kind) => {
      if (it.got) return;
      const sx = it.x - s.camX, sy = it.y + Math.sin((s.time || 0) * 0.1 + it.x) * 2;
      if (sx < -30 || sx > 990) return;
      if (kind === 'treasure') {
        FX.glow(ctx, sx, sy, 22, '#ffd977', 0.55);
        // coin pile
        ctx.fillStyle = '#c8982a'; ctx.beginPath(); ctx.ellipse(sx, sy + 3, 9, 4, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffd977';
        ctx.beginPath(); ctx.arc(sx - 3, sy, 5, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(sx + 3, sy - 1, 5, 0, 7); ctx.fill();
        ctx.strokeStyle = '#8a6a1a'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(sx - 3, sy, 3, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.arc(sx + 3, sy - 1, 3, 0, 7); ctx.stroke();
      } else if (kind === 'meat') {
        FX.glow(ctx, sx, sy, 18, '#ff8a5e', 0.4);
        // roasted drumstick
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(-0.5);
        ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-9, -2, 12, 4); // bone
        ctx.fillStyle = '#e07050'; ctx.beginPath(); ctx.ellipse(3, 0, 8, 6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#c05038'; ctx.beginPath(); ctx.ellipse(5, 1, 4, 3, 0, 0, 7); ctx.fill();
        ctx.restore();
      } else { // heart
        FX.glow(ctx, sx, sy, 18, '#ff5577', 0.45);
        ctx.fillStyle = '#ff5577';
        ctx.beginPath();
        ctx.moveTo(sx, sy + 7);
        ctx.bezierCurveTo(sx - 10, sy - 1, sx - 6, sy - 9, sx, sy - 4);
        ctx.bezierCurveTo(sx + 6, sy - 9, sx + 10, sy - 1, sx, sy + 7);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath(); ctx.arc(sx - 3, sy - 4, 2, 0, 7); ctx.fill();
      }
    };
    for (const it of lv.ents.treasure) draw(it, 'treasure');
    for (const it of lv.ents.meat) draw(it, 'meat');
    for (const it of lv.ents.hearts) draw(it, 'heart');
  }

  function drawBaddies(ctx, s) {
    for (const b of s.level.ents.baddies) {
      if (!b.alive) continue;
      const sx = b.x - s.camX, sy = b.y;
      if (sx < -40 || sx > 1000) continue;
      const wob = Math.sin((s.time || 0) * 0.3 + b.x) * 1.5;
      ctx.save(); ctx.translate(sx, sy + wob);
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(0, 10, 12, 4, 0, 0, 7); ctx.fill();
      // boar/wolf creature facing dir
      ctx.scale(b.dir, 1);
      // body
      ctx.fillStyle = '#7a3b2e';
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = FX.shade('#7a3b2e', -0.4); ctx.lineWidth = 1.6; ctx.stroke();
      // head
      ctx.fillStyle = '#8a4a3a';
      ctx.beginPath(); ctx.ellipse(10, -2, 6, 5, 0, 0, 7); ctx.fill();
      // snout
      ctx.fillStyle = '#5a2a20'; ctx.beginPath(); ctx.ellipse(15, -1, 3, 2.4, 0, 0, 7); ctx.fill();
      // tusks
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath(); ctx.moveTo(12, 2); ctx.lineTo(14, 6); ctx.lineTo(15, 2); ctx.fill();
      // ear
      ctx.fillStyle = '#5a2a20'; ctx.beginPath(); ctx.moveTo(8, -6); ctx.lineTo(11, -10); ctx.lineTo(13, -5); ctx.fill();
      // eye
      ctx.fillStyle = '#ffd977'; ctx.beginPath(); ctx.arc(11, -4, 1.8, 0, 7); ctx.fill();
      ctx.fillStyle = '#20140c'; ctx.beginPath(); ctx.arc(11.4, -4, 0.9, 0, 7); ctx.fill();
      // legs scurry
      const lp = Math.sin((s.time || 0) * 0.9 + b.x * 0.1) * 3;
      ctx.strokeStyle = '#5a2a20'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (const [lx, ph] of [[-6, 0], [0, 1.5], [6, 3]]) {
        const sw = Math.sin((s.time || 0) * 0.9 + b.x * 0.1 + ph) * 3;
        ctx.beginPath(); ctx.moveTo(lx, 6); ctx.lineTo(lx + sw * 0.4, 12); ctx.stroke();
      }
      // back bristles
      ctx.strokeStyle = '#4a2018'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(-8 + i * 5, -7); ctx.lineTo(-7 + i * 5, -11); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPlayer(ctx, s) {
    const p = s.player;
    if (!p) return;
    const blink = p.invuln > 0 && Math.floor(s.time / 4) % 2 === 0;
    if (blink) return;
    const sx = p.x - s.camX, sy = p.y;
    const moving = Math.abs(p.vx) > 0.3;
    const ph = (s.time || 0) * 0.3;
    const lp = moving ? Math.sin(ph) * 4 : 0;
    ctx.save(); ctx.translate(sx, sy); ctx.scale(p.face, 1);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(0, 14, 11, 4, 0, 0, 7); ctx.fill();
    // legs
    ctx.strokeStyle = '#4a3423'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(-3 + lp * 0.4, 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, 6); ctx.lineTo(3 - lp * 0.4, 14); ctx.stroke();
    // tunic body
    ctx.fillStyle = '#a0522d';
    ctx.beginPath(); ctx.moveTo(-8, -12); ctx.lineTo(8, -12); ctx.lineTo(9, 8); ctx.lineTo(-9, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = FX.shade('#a0522d', -0.4); ctx.lineWidth = 1.6; ctx.stroke();
    // belt + buckle
    ctx.fillStyle = '#4a3423'; ctx.fillRect(-9, 0, 18, 4);
    ctx.fillStyle = '#ffd977'; ctx.fillRect(-2, 0, 4, 4);
    // fur trim
    ctx.fillStyle = '#d8cfc0';
    ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(-12, -9); ctx.lineTo(-9, -7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, -12); ctx.lineTo(12, -9); ctx.lineTo(9, -7); ctx.fill();
    // head
    ctx.fillStyle = '#e8b88a'; ctx.beginPath(); ctx.arc(0, -19, 8, 0, 7); ctx.fill();
    // beard
    ctx.fillStyle = '#7a4a2a';
    ctx.beginPath(); ctx.moveTo(-6, -15); ctx.quadraticCurveTo(0, -4, 6, -15); ctx.lineTo(4, -18); ctx.lineTo(-4, -18); ctx.fill();
    // hair + horned helmet
    ctx.fillStyle = '#5a3a22'; ctx.beginPath(); ctx.arc(0, -23, 7, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#8a8f9a';
    ctx.beginPath(); ctx.arc(0, -24, 8, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    ctx.strokeStyle = '#8a8f9a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-7, -28); ctx.lineTo(-12, -36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -28); ctx.lineTo(12, -36); ctx.stroke();
    // eye
    ctx.fillStyle = '#20140c'; ctx.beginPath(); ctx.arc(3.5, -20, 1.5, 0, 7); ctx.fill();
    // arm + AXE (game name!)
    const swing = !p.onGround ? -0.9 : (moving ? Math.sin(ph) * 0.5 : 0.15);
    ctx.save(); ctx.translate(6, -8); ctx.rotate(swing);
    ctx.strokeStyle = '#e8b88a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(12, 2); ctx.stroke();
    // axe: handle + head
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(20, 8); ctx.stroke();
    ctx.fillStyle = '#b8c0cc';
    ctx.beginPath(); ctx.moveTo(18, 2); ctx.quadraticCurveTo(30, -2, 27, 12); ctx.quadraticCurveTo(22, 8, 17, 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6a7280'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  // ---------- screens ----------
  function drawTitle(ctx, s) {
    // backdrop scene without level
    const idx = 0;
    const bg = bgCache[idx] || (bgCache[idx] = makeBg(idx));
    ctx.drawImage(bg, 0, 0, 960, 540);
    // ground strip
    ctx.fillStyle = '#3a5a34'; ctx.fillRect(0, 430, 960, 110);
    ctx.fillStyle = '#2e4a28';
    for (let x = 0; x < 960; x += 30) { ctx.beginPath(); ctx.moveTo(x, 470); ctx.lineTo(x + 8, 440); ctx.lineTo(x + 16, 470); ctx.fill(); }
    // barbarian + axe silhouette center
    ctx.save(); ctx.translate(480, 430); ctx.scale(1.6, 1.6);
    ctx.fillStyle = '#1a2412';
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-8, -34); ctx.lineTo(8, -34); ctx.lineTo(12, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -42, 9, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1a2412'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(8, -26); ctx.lineTo(30, -44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(28, -48); ctx.lineTo(38, -34); ctx.stroke();
    ctx.restore();
    // treasure glint
    FX.glow(ctx, 620, 420, 40, '#ffd977', 0.5);
    ctx.fillStyle = '#ffd977'; ctx.beginPath(); ctx.arc(620, 420, 6, 0, 7); ctx.fill();
    // text — device pixels for readability
    deviceText(ctx, s, 'AXE AND MUTTON', '#ffd977', 0.16, true);
    deviceText(ctx, s, DATA.texts.sub, '#e8e0c8', 0.085, false);
    deviceText(ctx, s, 'ARROWS/AD move · Z/SPACE jump · ENTER start', '#cfe0a0', 0.055, false, 0.30);
    deviceText(ctx, s, 'collect treasure · dodge spikes & beasts · reach the EXIT', '#9ab070', 0.045, false, 0.36);
    deviceText(ctx, s, 'M — reduce motion', '#7a8a60', 0.04, false, 0.42);
  }

  // draw text in real device px (letterboxed canvas handled by transform reset)
  function deviceText(ctx, s, str, color, sizeFrac, bold, yFrac) {
    const cv = ctx.canvas;
    const dpr = cv.width / (cv.clientWidth || 960);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = cv.clientWidth || 960, H = cv.clientHeight || 540;
    const size = Math.max(12, W * sizeFrac);
    const y = yFrac != null ? H * yFrac : H * 0.40;
    FX.text(ctx, str, W / 2, y, size, color, { bold, stroke: true, strokeColor: 'rgba(10,16,6,0.7)' });
    ctx.restore();
  }

  function drawEnd(ctx, s, kind) {
    ctx.fillStyle = 'rgba(6,10,4,0.78)'; ctx.fillRect(0, 0, 960, 540);
    deviceText(ctx, s, kind === 'gameover' ? 'GAME OVER' : 'LEVEL CLEAR', kind === 'gameover' ? '#ff8866' : '#ffd977', 0.09, true, 0.36);
    deviceText(ctx, s, `score ${s.score} · level ${s.levelNum + 1} · ${s.deaths} falls`, '#e8e0c8', 0.05, false, 0.46);
    if (s.msg) deviceText(ctx, s, s.msg, '#ffd977', 0.045, false, 0.52);
    deviceText(ctx, s, kind === 'gameover' ? 'ENTER — restart' : 'ENTER — next level', '#cfe0a0', 0.05, false, 0.60);
  }

  function drawHUD(ctx, s) {
    // top-left panel: score/lives
    FX.panel(ctx, 10, 8, 190, 74, { fill: 'rgba(10,14,6,0.72)', border: 'rgba(255,255,255,0.12)', radius: 10 });
    FX.text(ctx, `SCORE ${s.score}`, 20, 26, 15, '#ffd977', { align: 'left', bold: true });
    FX.text(ctx, `LIVES ${Math.max(0, s.lives)}`, 20, 48, 13, '#e8e0c8', { align: 'left' });
    FX.text(ctx, `♥ ${s.player ? s.player.hearts : 0}`, 20, 68, 12, '#ff8899', { align: 'left' });
    // top-center: level goal
    FX.text(ctx, `LEVEL ${s.levelNum + 1} — ${DATA.texts.goal}`, 480, 22, 14, '#cfe0a0', { bold: true, stroke: true, strokeColor: 'rgba(10,16,6,0.8)' });
    // top-right: time + fps
    FX.panel(ctx, 760, 8, 190, 44, { fill: 'rgba(10,14,6,0.72)', border: 'rgba(255,255,255,0.12)', radius: 10 });
    FX.text(ctx, `TIME ${Math.floor((s.level ? s.level.time : 0) / 28)}s`, 855, 22, 13, '#e8e0c8');
    FX.text(ctx, `FPS ${s.fps}`, 855, 40, 11, '#8aa060');
    // toast
    if (s.msgT > 0) {
      FX.text(ctx, s.msg, 480, 300, 20, '#ffd977', { bold: true, stroke: true, strokeColor: 'rgba(10,16,6,0.8)', alpha: Math.min(1, s.msgT / 30) });
    }
  }

  // ---------- main ----------
  function draw(ctx, s, opts) {
    // scenery backdrop always (even without level)
    const idx = s.level ? s.level.idx : 0;
    const bg = bgCache[idx] || (bgCache[idx] = makeBg(idx));
    ctx.drawImage(bg, 0, 0, 960, 540);

    if (!s.level || s.phase === 'title') { drawTitle(ctx, s); FX.vignette(ctx, 960, 540, 0.35); return; }

    if (s.level !== lastLevel) { lastLevel = s.level; decor = []; lastHearts = s.player ? s.player.hearts : -1; lastLives = s.lives; wasGround = false; msgSeen = ''; }
    stepDecor(s);

    const cam = s.camX;
    drawTiles(ctx, s);
    drawPickups(ctx, s);
    drawBaddies(ctx, s);
    drawPlayer(ctx, s);
    ctx.save(); ctx.translate(-s.camX, 0); FX.drawParts(ctx, decor); ctx.restore();

    // warm daylight + gentle vignette
    FX.vignette(ctx, 960, 540, 0.30, '20,30,10');

    if (s.phase === 'play') drawHUD(ctx, s);
    if (s.phase === 'levelclear') drawEnd(ctx, s, 'levelclear');
    if (s.phase === 'gameover') drawEnd(ctx, s, 'gameover');
  }

  return { draw };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
