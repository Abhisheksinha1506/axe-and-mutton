'use strict';
// Axe and Mutton — browser shell, 28fps logic tick.
// Canvas fills the window; the 960x540 logical scene letterboxes to fit.
(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const s = SIM.create();
  const keys = {};
  let acc = 0, last = 0;

  function fit() {
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(cw * dpr));
    canvas.height = Math.max(1, Math.round(ch * dpr));
    const scale = Math.min(cw / 960, ch / 540);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale,
      dpr * (cw - 960 * scale) / 2, dpr * (ch - 540 * scale) / 2);
  }
  fit();
  addEventListener('resize', fit);

  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
    if (!keys[k]) {
      if (k === 'z' || k === ' ' || k === 'k') s._jumpPressed = true;
      if (k === 'enter') s._confirm = true;
    }
    keys[k] = true;
    if (s.phase === 'title' && k === 'enter') SIM.start(s, 0);
    else if (s.phase === 'gameover' && k === 'enter') { s.score = 0; s.lives = DATA.rules.startLives; s.deaths = 0; SIM.start(s, 0); }
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    acc += Math.min(100, ts - last); last = ts;
    while (acc >= DATA.TICK_MS) {
      acc -= DATA.TICK_MS;
      SIM.step(s, {
        left: keys['arrowleft'] || keys['a'],
        right: keys['arrowright'] || keys['d'],
        jump: keys['z'] || keys[' '] || keys['k'] || keys['arrowup'] || keys['w'],
        jumpPressed: !!s._jumpPressed, confirm: !!s._confirm,
      });
      s._jumpPressed = false; s._confirm = false;
      // fps meter (readme: displayed bottom-left)
      s.fps = Math.round(1000 / DATA.TICK_MS);
    }
    RENDER.draw(ctx, s);
  }
  requestAnimationFrame(frame);
})();
