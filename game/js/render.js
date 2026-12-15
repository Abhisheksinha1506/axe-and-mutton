'use strict';
// Axe and Mutton — canvas renderer. Reads the simulation and draws it;
// positions are smoothed between the 28 logic ticks per second.
const RENDER = (() => {
  const { W, H, TILE } = window.LEVEL;
  const TAU = FX.TAU, VW = 960, VH = 540;
  const ZOOM = 1.72;            // the level is 11 tiles high, so it is enlarged to fill the stage
  const GROUND = (H - 1) * TILE; // top of the lowest tile row
  const SLAB = "Rockwell,'Roboto Slab','Bookman Old Style',Georgia,serif";
  const THEMES = [
    { sky: ['#1d5266', '#6fb39a', '#ffe0a0'], sun: '#fff3c4', far: '#5f9c94', mid: '#357064', near: '#1c4740', trunk: '#12322f', grass: ['#b4e05a', '#4f9c3a'], soil: ['#8a5a38', '#3c2420'], fog: 'rgba(255,236,180,.30)', fly: '#fff2a0' },
    { sky: ['#2a2350', '#b0526a', '#ffb870'], sun: '#ffe3b0', far: '#83486c', mid: '#553058', near: '#321f42', trunk: '#23142f', grass: ['#f0b04a', '#a8562c'], soil: ['#74444a', '#2c1a2a'], fog: 'rgba(255,170,120,.28)', fly: '#ffb060' },
  ];

  const cam = { x: 0, y: 0, ready: false };
  let prev = null, shake = 0, stride = 0, airborne = false;

  // ---------- backdrop ----------
  function pine(g, x, y, h, color) {
    g.fillStyle = color; g.fillRect(x - h * 0.03, y - h * 0.3, h * 0.06, h * 0.32);
    for (let i = 0; i < 5; i++) {
      const yy = y - h * (0.12 + i * 0.17), w = h * (0.25 - i * 0.042);
      g.beginPath(); g.moveTo(x - w, yy); g.quadraticCurveTo(x - w * 0.3, yy - h * 0.05, x, yy - h * 0.28); g.quadraticCurveTo(x + w * 0.3, yy - h * 0.05, x + w, yy); g.quadraticCurveTo(x, yy + h * 0.045, x - w, yy); g.fill();
    }
  }
  function oak(g, x, y, h, color, leaf) {
    g.fillStyle = color; g.beginPath(); g.moveTo(x - h * 0.09, y); g.quadraticCurveTo(x - h * 0.03, y - h * 0.3, x - h * 0.05, y - h * 0.62); g.lineTo(x + h * 0.05, y - h * 0.62); g.quadraticCurveTo(x + h * 0.03, y - h * 0.3, x + h * 0.1, y); g.fill();
    g.strokeStyle = color; g.lineWidth = h * 0.04; g.beginPath(); g.moveTo(x, y - h * 0.45); g.lineTo(x - h * 0.2, y - h * 0.68); g.moveTo(x, y - h * 0.5); g.lineTo(x + h * 0.2, y - h * 0.72); g.stroke();
    g.fillStyle = leaf; g.beginPath();
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = h * (0.17 + FX.rnd(i + x) * 0.05), px = x + Math.cos(a) * h * 0.24, py = y - h * 0.8 + Math.sin(a) * h * 0.13; g.moveTo(px + r, py); g.arc(px, py, r, 0, TAU); }
    g.fill();
  }
  function hills(g, w, h, base, amp, seed, color) {
    g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
    // whole sine periods across the layer keep its edges seamless
    for (let x = 0; x <= w + 6; x += 6) g.lineTo(x, base - amp * (0.5 + 0.32 * Math.sin(x / w * TAU * 2 + seed) + 0.18 * Math.sin(x / w * TAU * 5 + seed * 2)));
    g.lineTo(w, h); g.fill();
  }

  /** Draws a seamless strip `span` wide, shifted by the camera times `depth`. */
  function strip(ctx, v, key, span, depth, paint) {
    const img = FX.layer(key, span, v.h, g => {
      // paint three copies so objects crossing the edge continue on the other side
      for (const d of [-span, 0, span]) { g.save(); g.translate(d, 0); paint(g, span, v.h); g.restore(); }
    });
    const shift = ((cam.x * depth) % span + span) % span;
    for (let x = v.x - shift; x < v.x + v.w; x += span) ctx.drawImage(img, x, v.y, span + 0.6, v.h);
  }

  function backdrop(ctx, v, th, n) {
    const hz = v.h * 0.7;
    const sky = FX.layer('sky' + n, v.w, v.h, (g, w, h) => {
      g.fillStyle = FX.fade(g, 0, 0, 0, hz, th.sky); g.fillRect(0, 0, w, h);
      const sx = w * 0.7, sy = hz * 0.5, gr = g.createRadialGradient(sx, sy, 10, sx, sy, 330);
      gr.addColorStop(0, th.sun); gr.addColorStop(0.13, th.sun); gr.addColorStop(0.15, 'rgba(255,236,180,.5)'); gr.addColorStop(1, 'rgba(255,220,160,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    ctx.drawImage(sky, v.x, v.y, v.w, v.h);
    strip(ctx, v, 'far' + n, 1400, 0.14, (g, w, h) => {
      g.fillStyle = th.far; g.beginPath(); g.moveTo(0, h);
      for (let i = 0; i <= 14; i++) g.lineTo(i * 100, hz - (i % 2 ? 50 : 170 + FX.rnd((i % 14) + n * 7) * 100));
      g.lineTo(w, h); g.fill();
      g.fillStyle = 'rgba(255,255,255,.3)';
      for (let i = 0; i < 14; i += 2) { const py = hz - (170 + FX.rnd(i + n * 7) * 100); FX.poly(g, [i * 100, py, i * 100 + 26, py + 36, i * 100 + 8, py + 28, i * 100 - 6, py + 42, i * 100 - 22, py + 34]); g.fill(); }
      g.fillStyle = FX.fade(g, 0, hz - 170, 0, hz + 30, ['rgba(255,255,255,0)', th.fog]); g.fillRect(0, hz - 170, w, 260);
    });
    strip(ctx, v, 'mid' + n, 1300, 0.3, (g, w, h) => {
      hills(g, w, h, hz + 30, 90, n + 1, th.mid);
      for (let i = 0; i < 24; i++) pine(g, i * 54 + FX.rnd(i) * 30, hz + 16 + FX.rnd(i + 4) * 24, 100 + FX.rnd(i + 8) * 90, th.mid);
      g.fillStyle = FX.fade(g, 0, hz - 60, 0, hz + 90, ['rgba(255,255,255,0)', th.fog]); g.fillRect(0, hz - 60, w, 150);
    });
    strip(ctx, v, 'near' + n, 1500, 0.52, (g, w, h) => {
      hills(g, w, h, hz + 86, 64, n + 4, th.near);
      for (let i = 0; i < 9; i++) (i % 3 ? pine : oak)(g, i * 166 + FX.rnd(i + 20) * 80, hz + 76, 200 + FX.rnd(i + 3) * 100, th.trunk, th.near);
    });
    if (!v.calm) { // slow light shafts
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const x = v.x + v.w * (0.3 + i * 0.19), a = 0.045 + Math.sin(v.t * 0.5 + i * 2) * 0.02;
        ctx.fillStyle = `rgba(255,232,170,${a})`; FX.poly(ctx, [x, v.y, x + 60, v.y, x - 190, v.y + v.h, x - 330, v.y + v.h]); ctx.fill();
      }
      ctx.restore();
    }
  }

  // ---------- tiles ----------
  const at = (grid, x, y) => y < 0 ? '.' : y >= H ? '#' : grid[y][FX.clamp(x, 0, W - 1)];

  function tile(ctx, grid, th, tx, ty, bottom) {
    const x = tx * TILE, y = ty * TILE, deep = ty === H - 1, h = deep ? bottom - y : TILE, r = FX.rnd(tx * 7 + ty * 31);
    const open = at(grid, tx, ty - 1) !== '#', lEnd = at(grid, tx - 1, ty) !== '#', rEnd = at(grid, tx + 1, ty) !== '#';
    ctx.fillStyle = deep ? FX.fade(ctx, 0, y, 0, y + 120, th.soil) : FX.fade(ctx, 0, y, 0, y + TILE, th.soil);
    const round = deep ? 0 : 7;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + TILE + 0.5, y);
    if (rEnd && round) { ctx.lineTo(x + TILE, y + h - round); ctx.quadraticCurveTo(x + TILE, y + h + 2, x + TILE - round, y + h + 2); } else ctx.lineTo(x + TILE + 0.5, y + h + (round ? 2 + r * 3 : 0));
    if (lEnd && round) { ctx.lineTo(x + round, y + h + 2); ctx.quadraticCurveTo(x, y + h + 2, x, y + h - round); } else ctx.lineTo(x, y + h + (round ? 2 + r * 3 : 0));
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,170,.17)'; FX.disc(ctx, x + 5 + r * 13, y + 14 + r * 4, 3 + r * 2.4, 2.2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.2)'; FX.disc(ctx, x + 18 - r * 12, y + 20, 2.6, 1.6); ctx.fill();
    if (deep) for (let i = 1; i < 4; i++) { const q = FX.rnd(tx * 13 + i); ctx.fillStyle = i % 2 ? 'rgba(255,220,170,.09)' : 'rgba(0,0,0,.2)'; FX.disc(ctx, x + q * TILE, y + 24 + i * 15 + q * 8, 3 + q * 4, 2 + q * 2.4); ctx.fill(); }
    if (lEnd) { ctx.fillStyle = 'rgba(255,230,180,.2)'; ctx.fillRect(x, y + 5, 2, h - 8); }
    if (rEnd) { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(x + TILE - 3, y + 5, 3, h - 8); }
    if (!open) return;
    ctx.fillStyle = th.grass[1]; ctx.beginPath(); ctx.moveTo(x - (lEnd ? 2 : 0), y - 1);
    ctx.lineTo(x + TILE + (rEnd ? 2 : 0.5), y - 1);
    for (let i = 4; i >= 0; i--) { ctx.lineTo(x + i * 6, y + 6 + FX.rnd(tx * 5 + i) * 5); if (i) ctx.lineTo(x + i * 6 - 3, y + 5); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = th.grass[0]; ctx.fillRect(x - (lEnd ? 2 : 0), y - 2, TILE + (lEnd ? 2 : 0) + (rEnd ? 2 : 0.5), 3.6);
    ctx.strokeStyle = th.grass[0]; ctx.lineWidth = 1.5;
    const sway = FX.view.calm ? 0 : Math.sin(FX.view.t * 1.8 + tx * 0.7) * 1.6;
    for (let i = 0; i < 3; i++) { const gx = x + 4 + FX.rnd(tx * 3 + i) * 17, gh = 4 + FX.rnd(tx + i * 9) * 5; ctx.beginPath(); ctx.moveTo(gx, y); ctx.quadraticCurveTo(gx, y - gh * 0.6, gx + sway, y - gh); ctx.stroke(); }
    if (r > 0.86) { ctx.fillStyle = r > 0.93 ? '#ff7a8a' : '#fff4c0'; for (let i = 0; i < 4; i++) { FX.disc(ctx, x + 12 + sway + Math.cos(i * TAU / 4) * 2.4, y - 9 + Math.sin(i * TAU / 4) * 2.4, 1.7); ctx.fill(); } }
  }

  function plank(ctx, grid, tx, ty) {
    const x = tx * TILE, y = ty * TILE;
    for (let i = 0; i < 2; i++) { FX.box(ctx, x + i * 12 + 0.6, y, 10.8, 8, 2); FX.ink(ctx, (tx + i) % 2 ? '#b07a44' : '#9a6636', 1.2, '#2a1810'); ctx.fillStyle = 'rgba(255,230,180,.35)'; ctx.fillRect(x + i * 12 + 2, y + 1, 8, 1.6); }
    ctx.strokeStyle = '#2a1810'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x + TILE, y + 10); ctx.stroke();
    if (at(grid, tx - 1, ty) !== '=' || at(grid, tx + 1, ty) !== '=') {
      const px = at(grid, tx - 1, ty) !== '=' ? x + 3 : x + TILE - 3;
      ctx.strokeStyle = '#d8b878'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(px, y + 2); ctx.lineTo(px, y - 400); ctx.stroke();
      FX.disc(ctx, px, y + 4, 3.4); FX.ink(ctx, '#e0c088', 1.1);
    }
  }

  function spikes(ctx, grid, tx, ty) {
    const x = tx * TILE, b = (ty + 1) * TILE, floats = at(grid, tx, ty + 1) !== '#' && at(grid, tx, ty + 1) !== '=';
    if (floats) { FX.box(ctx, x, b - 6, TILE, 7, 2); FX.ink(ctx, '#4a3a38', 1.2); }
    for (let i = 0; i < 3; i++) {
      FX.poly(ctx, [x + i * 8, b, x + i * 8 + 4, b - 19, x + i * 8 + 8, b]); FX.ink(ctx, FX.fade(ctx, x + i * 8, 0, x + i * 8 + 8, 0, ['#f2f5fa', '#7c8496']), 1.2);
      ctx.fillStyle = '#b8302c'; FX.poly(ctx, [x + i * 8 + 2.7, b - 13, x + i * 8 + 4, b - 19, x + i * 8 + 5.3, b - 13]); ctx.fill();
    }
  }

  function gate(ctx, grid, e, t) {
    const tx = Math.floor(e.x / TILE), ty = Math.floor(e.y / TILE);
    const base = at(grid, tx - 1, ty) === '#' ? ty * TILE : (ty + 1) * TILE, x = e.x;
    // floating step, since the gate tile itself is open air
    FX.poly(ctx, [x - 34, base, x + 34, base, x + 25, base + 12, x + 8, base + 19, x - 12, base + 16, x - 27, base + 9]); FX.ink(ctx, '#77757f', 1.5);
    ctx.fillStyle = '#b9b7c2'; ctx.fillRect(x - 33, base, 66, 3);
    FX.glow(ctx, x, base - 34, 120, '#ffc860', 0.55 + Math.sin(t * 3) * 0.08);
    ctx.beginPath(); ctx.moveTo(x - 17, base); ctx.lineTo(x - 17, base - 40); ctx.arc(x, base - 40, 17, Math.PI, 0); ctx.lineTo(x + 17, base); ctx.closePath();
    ctx.fillStyle = FX.fade(ctx, 0, base - 58, 0, base, ['#fff6c8', '#ffc24a', '#e8762a']); ctx.fill();
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) { const q = (t * 0.5 + i / 4) % 1; ctx.globalAlpha = 1 - q; FX.disc(ctx, x, base - 30, q * 26, q * 34); ctx.stroke(); }
    ctx.restore();
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { FX.box(ctx, x + s * 23 - 7, base - 13 - i * 13, 14, 13, 2); FX.ink(ctx, i % 2 ? '#8c8a96' : '#a6a4ae', 1.4); }
    for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) / 7 * Math.PI; ctx.save(); ctx.translate(x + Math.cos(a) * 23, base - 46 + Math.sin(a) * 20); ctx.rotate(a); FX.box(ctx, -7, -6, 14, 12, 2); FX.ink(ctx, i === 3 ? '#ffcf5a' : '#9a98a4', 1.4); ctx.restore(); }
  }

  // ---------- items ----------
  function coin(ctx, x, y, t) {
    const w = Math.cos(t * 3.4 + x); FX.glow(ctx, x, y, 24, '#ffd040', 0.45);
    FX.disc(ctx, x, y, Math.max(1.6, Math.abs(w) * 8.5), 8.5); FX.ink(ctx, w > 0 ? '#ffd23e' : '#e8a824', 1.5, '#6a3c08');
    if (Math.abs(w) > 0.4) { FX.disc(ctx, x, y, Math.abs(w) * 5.4, 5.6); ctx.strokeStyle = '#fff2b0'; ctx.lineWidth = 1.2; ctx.stroke(); FX.poly(ctx, [x - 2.4 * w, y - 3, x + 2.4 * w, y - 3, x, y + 4]); ctx.fillStyle = '#b8741a'; ctx.fill(); }
    if (Math.sin(t * 2.3 + x * 3) > 0.93) sparkle(ctx, x + 5, y - 6, 5);
  }
  function sparkle(ctx, x, y, r) { ctx.fillStyle = '#fff'; FX.poly(ctx, [x, y - r, x + 1.2, y - 1.2, x + r, y, x + 1.2, y + 1.2, x, y + r, x - 1.2, y + 1.2, x - r, y, x - 1.2, y - 1.2]); ctx.fill(); }
  function mutton(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(-0.6);
    for (const [c, w] of [['#2a140c', 7], ['#fbf2dc', 4.4]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(17, 0); ctx.stroke(); }
    for (const d of [-2.6, 2.6]) { FX.disc(ctx, 18, d, 3.1); FX.ink(ctx, '#fbf2dc', 1.2); }
    ctx.beginPath(); ctx.moveTo(10, -3); ctx.bezierCurveTo(2, -13, -15, -11, -14, 1); ctx.bezierCurveTo(-13, 12, 3, 11, 10, 3); ctx.closePath(); FX.ink(ctx, FX.fade(ctx, 0, -11, 0, 11, ['#e08a4a', '#8c3a20']), 1.6);
    ctx.strokeStyle = 'rgba(255,230,190,.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-4, 0, 7, 3.6, 4.9); ctx.stroke(); ctx.restore();
  }
  function heart(ctx, x, y, s, on) {
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.9); ctx.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.2, x, y - s * 0.35); ctx.bezierCurveTo(x + s * 0.8, y - s * 1.2, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); ctx.closePath();
    FX.ink(ctx, on === false ? 'rgba(20,10,14,.55)' : FX.fade(ctx, 0, y - s, 0, y + s, ['#ff7a86', '#d0203c']), 1.8, on === false ? 'rgba(255,255,255,.35)' : '#3a0812');
    if (on !== false) { ctx.fillStyle = 'rgba(255,255,255,.75)'; FX.disc(ctx, x - s * 0.45, y - s * 0.35, s * 0.2, s * 0.15); ctx.fill(); }
  }

  // ---------- characters ----------
  /** Tusked goblin boar; stands on y = 0 and faces right. */
  function baddie(ctx, t) {
    const w = Math.sin(t * 11), hop = Math.abs(w) * 1.3;
    for (const [x, p, c] of [[-7, w, '#4c2420'], [5, -w, '#4c2420'], [-4, -w, '#6c362c'], [8, w, '#6c362c']]) { FX.box(ctx, x - 2.4 + p * 2.4, -7, 5, 7, 1.8); FX.ink(ctx, c, 1.1); }
    ctx.save(); ctx.translate(0, -hop);
    ctx.strokeStyle = '#2a1210'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-12, -13); ctx.quadraticCurveTo(-18, -18, -16, -12 + w); ctx.stroke();
    FX.disc(ctx, 0, -12, 13.5, 9); FX.ink(ctx, FX.fade(ctx, 0, -21, 0, -3, ['#b85a44', '#6c2c28']), 1.6);
    for (let i = 0; i < 6; i++) { FX.poly(ctx, [-12 + i * 3.8, -18 - (i % 2), -10.5 + i * 3.8, -26 + Math.abs(i - 2.5), -7 + i * 3.8, -19]); FX.ink(ctx, '#2f1a1c', 0.8); }
    FX.poly(ctx, [5, -19, 4, -27, 10, -21]); FX.ink(ctx, '#8a3c34', 1.2);
    FX.disc(ctx, 10, -12, 7.4, 7); FX.ink(ctx, '#b85a44', 1.4); FX.disc(ctx, 16, -10, 3.4, 4); FX.ink(ctx, '#e89a7c', 1.2);
    ctx.fillStyle = '#2a1210'; FX.disc(ctx, 16.6, -11.2, 0.8); ctx.fill(); FX.disc(ctx, 16.6, -8.8, 0.8); ctx.fill();
    for (const x of [12, 15]) { FX.poly(ctx, [x - 1.4, -6.4, x + 1.6, -6.4, x + 2.4, -13]); FX.ink(ctx, '#fff4d8', 0.9); }
    FX.disc(ctx, 10.5, -14.5, 2.4, 2); ctx.fillStyle = '#ffe24a'; ctx.fill(); ctx.fillStyle = '#300'; FX.disc(ctx, 11.4, -14.3, 1); ctx.fill();
    ctx.strokeStyle = '#2a1210'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(7.5, -18.4); ctx.lineTo(13, -16); ctx.stroke(); ctx.restore();
  }

  function axe(ctx) {
    for (const [c, w] of [['#20120c', 5], ['#a06a3a', 3]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -19); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(1, -20); ctx.quadraticCurveTo(9, -22, 13, -26); ctx.quadraticCurveTo(17, -15, 13, -5); ctx.quadraticCurveTo(8, -10, 1, -11); ctx.closePath(); FX.ink(ctx, FX.fade(ctx, 2, 0, 15, 0, ['#707a8c', '#f2f7ff']), 1.4);
    FX.poly(ctx, [-1, -19, -7, -22, -7, -10, -1, -12]); FX.ink(ctx, '#8c96a8', 1.3);
  }

  /** Barbarian; feet at y = 0, facing right. Pose: run phase, speed 0..1, in air, vertical speed. */
  function hero(ctx, t, phase, speed, air, vy) {
    const s = Math.sin(phase), bob = air ? 0 : Math.abs(Math.cos(phase)) * 2 * speed + Math.sin(t * 3) * 0.5 * (1 - speed);
    const legA = air ? (vy < 0 ? 0.7 : 0.25) : s * 0.95 * speed, legB = air ? (vy < 0 ? -0.5 : -0.3) : -s * 0.95 * speed;
    const leg = (x, a, c, b) => { ctx.save(); ctx.translate(x, -11); ctx.rotate(-a); FX.box(ctx, -2.8, 0, 5.8, 8, 2.4); FX.ink(ctx, c, 1.2); FX.box(ctx, -3.3, 6, 8, 5.4, 2); FX.ink(ctx, b, 1.2); ctx.restore(); };
    ctx.save(); ctx.translate(0, -bob); ctx.rotate(air ? 0.06 : speed * 0.09);
    // cape
    const fl = Math.sin(t * 9) * 2 * (0.3 + speed), tail = -9 - speed * 9 - (air ? 4 : 0);
    ctx.beginPath(); ctx.moveTo(-3, -26); ctx.quadraticCurveTo(tail - 1, -18, tail, -7 + fl - (air ? 6 : 0)); ctx.lineTo(tail + 6, -4 - fl * 0.6); ctx.lineTo(1, -12); ctx.closePath(); FX.ink(ctx, '#a82a34', 1.4);
    leg(-2.5, legB, '#c48a5c', '#5a3622');
    ctx.save(); ctx.translate(-4, -22); ctx.rotate(air ? -1 : s * 0.7 * speed); FX.box(ctx, -2.4, 0, 5, 10, 2.4); FX.ink(ctx, '#c48a5c', 1.2); ctx.restore();
    leg(2.5, legA, '#e8ab78', '#74462a');
    // body: chest, fur kilt, belt, strap
    FX.box(ctx, -7.5, -26, 15, 15, 5); FX.ink(ctx, FX.fade(ctx, -7, 0, 8, 0, ['#d09260', '#f2b988']), 1.4);
    ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(8, -14); for (let i = 0; i < 6; i++) ctx.lineTo(8.5 - i * 3.2, i % 2 ? -8 : -5.5); ctx.closePath(); FX.ink(ctx, '#7a4a2c', 1.3);
    FX.box(ctx, -8, -15.5, 16, 3.6, 1.2); FX.ink(ctx, '#3a2418', 1); ctx.fillStyle = '#ffd050'; FX.disc(ctx, 2, -13.7, 2.4); ctx.fill();
    ctx.strokeStyle = '#5a3420'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(6, -15); ctx.stroke();
    // head: beard, face, helmet and horns
    ctx.save(); ctx.translate(1.5, -31);
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 6, -4); ctx.quadraticCurveTo(d * 14, -4, d * 13, -13); ctx.quadraticCurveTo(d * 9, -8, d * 5, -7.5); ctx.closePath(); FX.ink(ctx, '#f6ead0', 1.2); }
    FX.disc(ctx, 0, 0, 7.4, 7.4); FX.ink(ctx, '#f2b988', 1.4);
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-7, 9, 1, 12); ctx.quadraticCurveTo(9, 9, 7.6, 0.5); ctx.quadraticCurveTo(4, 4, 1, 2.4); ctx.quadraticCurveTo(-3, 4, -6, 0); ctx.closePath(); FX.ink(ctx, '#e0742a', 1.3);
    ctx.fillStyle = '#1c0f0a'; FX.disc(ctx, 4, -0.6, 1.2, 1.6); ctx.fill(); FX.disc(ctx, -0.6, -0.6, 1.1, 1.5); ctx.fill(); FX.disc(ctx, 6.6, 1.6, 2.1, 1.6); FX.ink(ctx, '#e89e6c', 0.8);
    ctx.beginPath(); ctx.arc(0, -2.4, 8, Math.PI, 0); ctx.closePath(); FX.ink(ctx, FX.fade(ctx, -8, 0, 8, 0, ['#6a7284', '#dfe6f2']), 1.4);
    ctx.fillStyle = '#ffd050'; ctx.fillRect(-1.2, -10, 2.8, 8); ctx.fillRect(-8, -3.8, 16, 2); ctx.restore();
    // axe arm
    ctx.save(); ctx.translate(5, -22); ctx.rotate(air ? (vy < 0 ? -1.3 : -0.8) : -0.35 - s * 0.6 * speed); FX.box(ctx, -2.6, 0, 5.4, 10, 2.5); FX.ink(ctx, '#f2b988', 1.2);
    ctx.translate(0.5, 10); ctx.rotate(0.75); axe(ctx); ctx.restore(); ctx.restore();
  }

  // ---------- events seen by comparing frames ----------
  function react(s) {
    const p = s.player, lv = s.level;
    if (!prev || prev.lv !== lv) {
      prev = { lv, hearts: p.hearts, lives: s.lives, got: new Set(), x: p.x, y: p.y };
      cam.ready = false; FX.clear(); airborne = false; return;
    }
    const spots = [['treasure', '#ffe070', '+100'], ['meat', '#ffb070', '+250'], ['hearts', '#ff8a9a', '+150']];
    for (const [k, c, label] of spots) for (const it of lv.ents[k]) if (it.got && !prev.got.has(it)) {
      prev.got.add(it); FX.burst(14, 130, { kind: 'spark', x: it.x, y: it.y, life: 0.5, size: 2.4, color: c, g: 120 });
      FX.emit({ kind: 'ring', x: it.x, y: it.y, life: 0.3, size: 5, grow: 90, color: c, width: 3 });
      FX.emit({ kind: 'text', str: label, x: it.x, y: it.y - 12, vx: 0, vy: -36, life: 0.8, size: 11, color: c });
    }
    if (p.hearts < prev.hearts || s.lives < prev.lives) { shake = 8; FX.burst(16, 150, { kind: 'chunk', x: prev.x, y: prev.y, life: 0.6, size: 2.2, color: '#ff5a5a', g: 300 }); }
    if (!p.onGround) airborne = true;
    else if (airborne) { airborne = false; FX.burst(7, 46, { kind: 'smoke', x: p.x, y: p.y + 13, life: 0.35, size: 2.5, grow: 12, color: '#e8d8b0', alpha: 0.2 }); }
    prev.hearts = p.hearts; prev.lives = s.lives; prev.x = p.x; prev.y = p.y;
  }

  /** Follows a 28-per-second logic position smoothly; jumps when it teleports. */
  function follow(obj) {
    const m = FX.mem(obj);
    if (m.x === undefined || Math.abs(m.x - obj.x) > 60 || Math.abs(m.y - obj.y) > 80) { m.x = obj.x; m.y = obj.y; }
    const k = FX.ease(32); m.x += (obj.x - m.x) * k; m.y += (obj.y - m.y) * k;
    return m;
  }

  function world(ctx, v, s) {
    const lv = s.level, p = s.player, th = THEMES[lv.idx % THEMES.length], vw = v.w / ZOOM, vh = v.h / ZOOM;
    react(s);
    const pm = follow(p), look = p.face * 34;
    const tx = FX.clamp(pm.x + look - vw / 2, 0, Math.max(0, W * TILE - vw));
    if (!cam.ready) { cam.x = tx; cam.ready = true; }
    cam.x += (tx - cam.x) * FX.ease(4.5); cam.y = H * TILE + 34 - vh;
    backdrop(ctx, v, th, lv.idx);
    shake = Math.max(0, shake - v.dt * 20);
    ctx.save(); ctx.translate(v.x, v.y); ctx.scale(ZOOM, ZOOM);
    ctx.translate(-cam.x + (v.calm ? 0 : (Math.random() - 0.5) * shake), -cam.y + (v.calm ? 0 : (Math.random() - 0.5) * shake));
    const x0 = Math.floor(cam.x / TILE) - 1, x1 = Math.ceil((cam.x + vw) / TILE) + 1, bottom = cam.y + vh + 10;
    // mist in the pits
    ctx.fillStyle = FX.fade(ctx, 0, GROUND - 6, 0, bottom, ['rgba(10,12,20,0)', 'rgba(10,10,20,.9)']); ctx.fillRect(cam.x - 20, GROUND - 6, vw + 40, bottom - GROUND + 6);
    for (let ty = 0; ty < H; ty++) for (let x = x0; x <= x1; x++) {
      const ch = at(lv.grid, x, ty);
      if (ch === '#') tile(ctx, lv.grid, th, x, ty, bottom); else if (x < 0 || x >= W) continue;
      else if (ch === '=') plank(ctx, lv.grid, x, ty); else if (ch === '^') spikes(ctx, lv.grid, x, ty);
    }
    if (lv.ents.exit) gate(ctx, lv.grid, lv.ents.exit, v.t);
    const near = it => it.x > cam.x - 60 && it.x < cam.x + vw + 60, bob = it => Math.sin(v.t * 2.6 + it.x) * 2;
    for (const it of lv.ents.treasure) if (!it.got && near(it)) coin(ctx, it.x, it.y + bob(it), v.t);
    for (const it of lv.ents.meat) if (!it.got && near(it)) { FX.glow(ctx, it.x, it.y, 34, '#ff9a40', 0.6); mutton(ctx, it.x, it.y + bob(it), 1); }
    for (const it of lv.ents.hearts) if (!it.got && near(it)) { FX.glow(ctx, it.x, it.y, 26, '#ff5a70', 0.5); heart(ctx, it.x, it.y + bob(it), 8); }
    for (const b of lv.ents.baddies) if (b.alive && near(b)) {
      const m = follow(b), foot = Math.ceil((b.y + 5) / TILE) * TILE;
      FX.shadow(ctx, m.x, foot, 14, 2.6, 0.35); ctx.save(); ctx.translate(m.x, foot); ctx.scale(b.dir, 1); baddie(ctx, v.t); ctx.restore();
    }
    if (s.phase !== 'gameover' && (p.invuln <= 0 || Math.floor(s.time / 3) % 2 === 0)) {
      const sp = Math.min(1, Math.abs(p.vx) / DATA.physics.maxRun); stride += v.dt * 14 * sp;
      if (p.onGround) FX.shadow(ctx, pm.x, pm.y + p.h / 2, 11, 2.4, 0.35);
      if (p.onGround && sp > 0.8 && !v.calm && Math.random() < v.dt * 9) FX.emit({ kind: 'smoke', x: pm.x - p.face * 8, y: pm.y + 12, vx: -p.face * 14, vy: -8, life: 0.35, size: 2.5, grow: 10, color: '#e8d8b0', alpha: 0.22 });
      ctx.save(); ctx.translate(pm.x, pm.y + p.h / 2); ctx.scale(p.face, 1); hero(ctx, v.t, stride, sp, !p.onGround, p.vy); ctx.restore();
    }
    FX.particles(ctx);
    ctx.restore();
    fireflies(ctx, v, th); FX.vignette(ctx, 0.55, '#05080c');
  }

  function fireflies(ctx, v, th) {
    if (v.calm) return;
    for (let i = 0; i < 16; i++) {
      const x = v.x + ((FX.rnd(i) * v.w * 1.2 + v.t * (6 + i) - cam.x * 0.7) % v.w + v.w) % v.w, y = v.y + v.h * (0.35 + FX.rnd(i + 5) * 0.5) + Math.sin(v.t + i) * 14;
      FX.glow(ctx, x, y, 9 + 4 * Math.sin(v.t * 3 + i), th.fly, 0.7);
    }
  }

  // ---------- screens ----------
  const say = (ctx, str, x, y, o) => FX.text(ctx, str, x, y, Object.assign({ font: SLAB, line: 'rgba(20,10,8,.85)', width: 4 }, o));

  function hud(ctx, v, s) {
    const p = s.player, L = v.x + 20, R = v.x + v.w - 20, T = v.y + 26;
    for (let i = 0; i < Math.max(3, p.hearts); i++) heart(ctx, L + 12 + i * 30, T, 11, i < p.hearts);
    ctx.save(); ctx.translate(L + 12, T + 34); ctx.scale(0.62, 0.62); ctx.translate(0, 31); hero(ctx, 0, 0, 0, false, 0); ctx.restore();
    ctx.save(); say(ctx, '× ' + Math.max(0, s.lives), L + 32, T + 36, { size: 18, align: 'left' }); ctx.restore();
    say(ctx, String(s.score), R, T, { size: 28, align: 'right', color: '#ffe08a' });
    say(ctx, Math.floor(s.level.time / 28) + ' s', R, T + 30, { size: 17, align: 'right' });
    say(ctx, 'Level ' + (s.levelNum + 1), VW / 2, T, { size: 22, color: '#fff2cc' });
    if (s.level.time < 28 * 6) say(ctx, 'Reach the glowing gate', VW / 2, T + 30, { size: 17 });
    if (s.msgT > 0 && s.phase === 'play') say(ctx, s.msg, VW / 2, VH * 0.32, { size: 28, color: '#ffd977', fit: 700 });
  }

  function panel(ctx, v, head, color, rows) {
    ctx.fillStyle = 'rgba(8,8,14,.5)'; ctx.fillRect(v.x, v.y, v.w, v.h);
    const y = VH / 2 - 120; FX.box(ctx, VW / 2 - 270, y, 540, 240, 14); FX.ink(ctx, FX.fade(ctx, 0, y, 0, y + 240, ['rgba(112,68,40,.97)', 'rgba(58,32,24,.97)']), 6, '#2a1610');
    FX.box(ctx, VW / 2 - 260, y + 10, 520, 220, 9); ctx.strokeStyle = 'rgba(255,220,160,.35)'; ctx.lineWidth = 2; ctx.stroke();
    say(ctx, head, VW / 2, y + 58, { size: 46, color, width: 7, fit: 480 });
    rows.forEach((r, i) => say(ctx, r, VW / 2, y + 118 + i * 40, { size: i ? 18 : 22, fit: 480 }));
  }

  function title(ctx, v) {
    const t = v.t, gy = VH * 0.83; cam.x = v.calm ? 0 : t * 22; backdrop(ctx, v, THEMES[0], 0);
    const grid = Array.from({ length: H }, (_, y) => (y === H - 1 ? '#' : '.').repeat(W));
    ctx.save(); ctx.translate(v.x, gy); ctx.scale(ZOOM, ZOOM); ctx.translate(0, -GROUND);
    for (let x = 0; x <= v.w / ZOOM / TILE + 1; x++) tile(ctx, grid, THEMES[0], x, H - 1, GROUND + (v.y + v.h - gy) / ZOOM + 4); ctx.restore();
    FX.glow(ctx, VW / 2, gy - 60, 250, '#ffb040', 0.4);
    ctx.save(); ctx.translate(VW / 2 - 130, gy); FX.shadow(ctx, 0, 0, 46, 9, 0.4); ctx.scale(3.7, 3.7); hero(ctx, t, 0, 0, false, 0); ctx.restore();
    ctx.save(); ctx.translate(VW / 2 + 130, gy); FX.shadow(ctx, 0, 0, 50, 9, 0.4); ctx.scale(-2.9, 2.9); baddie(ctx, t * 0.35); ctx.restore();
    mutton(ctx, VW / 2 + 6, gy - 34 + Math.sin(t * 2) * 5, 1.9);
    fireflies(ctx, v, THEMES[0]); FX.vignette(ctx, 0.6, '#05080c');
    ctx.save(); ctx.translate(VW / 2, 112); ctx.rotate(-0.025);
    say(ctx, DATA.texts.title, 0, 7, { size: 92, weight: 900, color: '#2a1008', line: '#2a1008', width: 20, fit: 820 });
    say(ctx, DATA.texts.title, 0, 0, { size: 92, weight: 900, color: FX.fade(ctx, 0, -44, 0, 44, ['#fff3c0', '#ffb030', '#d8501c']), line: '#5a1c0c', width: 10, fit: 820 }); ctx.restore();
    say(ctx, DATA.texts.sub, VW / 2, 192, { size: 25, color: '#fff2cc' });
    say(ctx, 'Press Enter to start', VW / 2, gy + 34, { size: 24 });
    say(ctx, 'Arrows or A D to move   Z or Space to jump', VW / 2, gy + 64, { size: 15, color: '#f0dfc0' });
  }

  function draw(ctx, s) {
    const v = FX.begin(ctx, VW, VH);
    if (!s.level || s.phase === 'title') { prev = null; title(ctx, v); return; }
    world(ctx, v, s);
    hud(ctx, v, s);
    if (s.phase === 'levelclear') panel(ctx, v, 'Level clear', '#ffd977', [s.msg.replace(/^LEVEL CLEAR /, ''), 'Enter for the next level']);
    if (s.phase === 'gameover') panel(ctx, v, 'Game over', '#ff9a7a', ['Final score ' + s.score, 'Enter to try again']);
  }
  return { draw };
})();
