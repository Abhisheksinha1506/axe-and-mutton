'use strict';
// Axe and Mutton — canvas renderer (parallax 2-layer option per readme).
const RENDER = (() => {
  const TILE = 24;
  const { W, H } = (typeof require !== 'undefined') ? require('./level.js') : window.LEVEL;
  function draw(ctx, s, opts) {
    const layers = (opts && opts.layers) || 2; // readme: parallax 4->2 layers option
    ctx.fillStyle = '#1a2b12'; ctx.fillRect(0, 0, 960, 540);
    // sky bands (parallax)
    for (let i = 0; i < layers; i++) {
      ctx.fillStyle = i === 0 ? 'rgba(60,90,40,0.5)' : 'rgba(30,50,25,0.6)';
      const off = (s.camX * (0.2 + i * 0.2)) % 480;
      for (let x = -off; x < 960; x += 480)
        ctx.fillRect(x, 300 - i * 60 - 40, 240, 500);
    }
    if (!s.level) {
      // no level is loaded on the title screen
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd977'; ctx.font = '42px monospace'; ctx.fillText(DATA.texts.title, 480, 200);
      ctx.fillStyle = '#e8e0c8'; ctx.font = '16px monospace'; ctx.fillText(DATA.texts.sub, 480, 240);
      ctx.fillText('ARROWS/AD move · Z/SPACE jump · ENTER start', 480, 300);
      return;
    }
    const lv = s.level, cam = s.camX;
    // tiles
    const x0 = Math.max(0, Math.floor(cam / TILE) - 1), x1 = Math.min(W - 1, Math.ceil((cam + 960) / TILE) + 1);
    for (let ty = 0; ty < H; ty++) for (let tx = x0; tx <= x1; tx++) {
      const ch = lv.grid[ty][tx], sx = tx * TILE - cam, sy = ty * TILE;
      if (ch === '#') { ctx.fillStyle = '#4a3b28'; ctx.fillRect(sx, sy, TILE, TILE); ctx.fillStyle = '#5d4a33'; ctx.fillRect(sx, sy, TILE, 6); }
      else if (ch === '=') { ctx.fillStyle = '#6b543a'; ctx.fillRect(sx, sy, TILE, 10); ctx.fillStyle = '#7d6547'; ctx.fillRect(sx, sy, TILE, 4); }
      else if (ch === '^') { ctx.fillStyle = '#c8c8d0'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(sx + i * 8, sy + TILE); ctx.lineTo(sx + i * 8 + 4, sy + 6); ctx.lineTo(sx + i * 8 + 8, sy + TILE); ctx.fill(); } }
      else if (ch === 'E') { ctx.fillStyle = '#ffd977'; ctx.font = '20px monospace'; ctx.textAlign = 'center'; ctx.fillText('EXIT', sx + 12, sy + 18); }
    }
    // pickups
    for (const it of [...lv.ents.treasure, ...lv.ents.meat, ...lv.ents.hearts]) {
      if (it.got) continue;
      const sx = it.x - cam, sy = it.y;
      if (it === lv.ents.treasure.find(t => t === it)) {}
      if (lv.ents.treasure.includes(it)) { ctx.fillStyle = '#ffd977'; ctx.beginPath(); ctx.arc(sx, sy, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#8a6a1a'; ctx.fillRect(sx - 2, sy - 5, 4, 10); }
      else if (lv.ents.meat.includes(it)) { ctx.fillStyle = '#e07050'; ctx.beginPath(); ctx.ellipse(sx, sy, 9, 6, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(sx + 5, sy - 2, 3, 3); }
      else { ctx.fillStyle = '#ff5577'; ctx.beginPath(); ctx.moveTo(sx, sy - 8); ctx.bezierCurveTo(sx + 8, sy, sx + 6, sy + 8, sx, sy + 8); ctx.bezierCurveTo(sx - 6, sy + 8, sx - 8, sy, sx, sy - 8); ctx.fill(); }
    }
    // baddies
    for (const b of lv.ents.baddies) {
      if (!b.alive) continue;
      const sx = b.x - cam, sy = b.y;
      ctx.fillStyle = '#7a3b2e'; ctx.beginPath(); ctx.ellipse(sx, sy, 11, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffcc66'; ctx.beginPath(); ctx.arc(sx + b.dir * 5, sy - 2, 2.5, 0, 7); ctx.fill();
    }
    // player (BRANN.L / BRANN.R frames approximated)
    const p = s.player;
    if (p && (p.invuln <= 0 || Math.floor(s.time / 4) % 2 === 0)) {
      const sx = p.x - cam, sy = p.y + Math.sin(p.anim * 0.3) * (p.onGround ? 0 : 2);
      p.anim += Math.abs(p.vx) > 0.3 ? 1 : 0;
      ctx.save(); ctx.translate(sx, sy); ctx.scale(p.face, 1);
      ctx.fillStyle = '#c85a2e'; // barbarian hide tunic
      ctx.fillRect(-8, -14, 16, 20);
      ctx.fillStyle = '#e8b88a'; ctx.beginPath(); ctx.arc(0, -20, 7, 0, 7); ctx.fill(); // head
      ctx.fillStyle = '#8a5a2e'; ctx.fillRect(-8, -27, 16, 5); // helmet/hair
      ctx.fillStyle = '#d8d8e0'; ctx.fillRect(6, -8, 10, 4); // sword
      ctx.restore();
    }
    // HUD: score, lives, hearts, time, fps (readme: fps bottom-left)
    ctx.fillStyle = '#eaf4d0'; ctx.font = '14px monospace'; ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${s.score}`, 12, 22);
    ctx.fillText(`LIVES ${Math.max(0, s.lives)}`, 12, 40);
    ctx.fillText(`♥ ${p ? p.hearts : 0}`, 12, 58);
    ctx.fillText(`TIME ${Math.floor((s.level ? s.level.time : 0) / 28)}s`, 12, 76);
    ctx.fillText(`FPS ${s.fps}`, 12, 530);
    ctx.textAlign = 'center';
    ctx.fillText(`LEVEL ${s.levelNum + 1} — ${DATA.texts.goal}`, 480, 22);
    if (s.msgT > 0) { ctx.fillStyle = '#ffd977'; ctx.font = '18px monospace'; ctx.fillText(s.msg, 480, 300); }
    if (s.phase === 'title') {
      ctx.fillStyle = '#000a'; ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#ffd977'; ctx.font = '42px monospace'; ctx.fillText(DATA.texts.title, 480, 200);
      ctx.fillStyle = '#cfe0a0'; ctx.font = '16px monospace';
      ctx.fillText(DATA.texts.sub, 480, 240);
      ctx.fillText('ARROWS move · Z/SPACE jump · ENTER start · M mute', 480, 300);
      ctx.fillText('collect treasure · avoid baddies & spikes · find the EXIT', 480, 330);
    }
    if (s.phase === 'levelclear') {
      ctx.fillStyle = '#000a'; ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#ffd977'; ctx.font = '30px monospace'; ctx.fillText('LEVEL CLEAR', 480, 220);
      ctx.fillStyle = '#cfe0a0'; ctx.font = '16px monospace'; ctx.fillText(s.msg, 480, 260);
      ctx.fillText('ENTER — next level', 480, 310);
    }
    if (s.phase === 'gameover') {
      ctx.fillStyle = '#000a'; ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#ff8866'; ctx.font = '36px monospace'; ctx.fillText('GAME OVER', 480, 240);
      ctx.fillStyle = '#cfe0a0'; ctx.font = '16px monospace';
      ctx.fillText(`final score ${s.score}`, 480, 290);
      ctx.fillText('ENTER — restart', 480, 340);
    }
  }
  return { draw };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
