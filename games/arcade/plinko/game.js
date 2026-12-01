(() => {
  UI.header('Plinko');

  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const COST = 3, MAX_BALLS = 8;
  const BALL_R = 8, PEG_R = 5, GRAV = 1100;
  const VALUES = [20, 8, 4, 2, 1, 1, 1, 2, 4, 8, 20];
  const BIN_W = W / VALUES.length;
  const BIN_TOP = 680, FLOOR = 745;
  const BIN_COLORS = ['#ffd23f', '#ff3cac', '#9b6bff', '#2de2e6', '#3ddc84'];

  // Clavos en filas alternas
  const pegs = [];
  for (let r = 0; r < 12; r++) {
    const y = 140 + r * 44;
    const off = r % 2 ? 25 : 0;
    for (let x = 25 + off; x < W - 10; x += 50) {
      if (x < 18 || x > W - 18) continue;
      pegs.push({ x, y, hit: 0 });
    }
  }

  const balls = [];
  let dropX = W / 2, drops = 0, won = 0;
  const history = [];
  const binFlash = VALUES.map(() => 0);
  const $ = id => document.getElementById(id);

  function drop() {
    if (balls.length >= MAX_BALLS) { $('status').textContent = 'Espera a que caigan algunas fichas'; return; }
    if (!Wallet.spendChips(COST)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
    balls.push({ x: dropX + (Math.random() - 0.5) * 2, y: 60, vx: (Math.random() - 0.5) * 20, vy: 0, trail: [] });
    drops++;
    $('drops').textContent = drops;
    Sfx.play('click');
  }

  function land(b) {
    const i = Math.max(0, Math.min(VALUES.length - 1, Math.floor(b.x / BIN_W)));
    const v = VALUES[i];
    won += v; Wallet.addTickets(v);
    binFlash[i] = 1;
    Sfx.play(v >= 8 ? 'big' : v >= 2 ? 'coin' : 'tick');
    if (v >= 20) UI.toast(`¡Casilla de ${v} 🎟️!`, 'win');
    $('won').textContent = won;
    history.unshift(v);
    if (history.length > 12) history.pop();
    $('history').textContent = history.map(h => `${h}🎟`).join('  ');
    $('status').textContent = `+${v} 🎟️`;
  }

  function step(dt) {
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.vy += GRAV * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      // Clavos
      for (const p of pegs) {
        const dx = b.x - p.x, dy = b.y - p.y;
        const min = BALL_R + PEG_R;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 0.01;
        const nx = dx / d, ny = dy / d;
        b.x = p.x + nx * min; b.y = p.y + ny * min;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny;
          b.vx += (Math.random() - 0.5) * 40;   // pequeño azar
          if (p.hit < 0.5) Sfx.play('tick');
          p.hit = 1;
        }
      }
      // Paredes
      if (b.x < BALL_R) { b.x = BALL_R; b.vx = Math.abs(b.vx) * 0.5; }
      if (b.x > W - BALL_R) { b.x = W - BALL_R; b.vx = -Math.abs(b.vx) * 0.5; }
      // Separadores de casillas
      if (b.y > BIN_TOP - BALL_R) {
        for (let k = 1; k < VALUES.length; k++) {
          const sx = k * BIN_W;
          const top = BIN_TOP;
          const cy = Math.max(top, b.y);
          const dx = b.x - sx, dy = b.y - cy;
          const d = Math.hypot(dx, dy);
          const min = BALL_R + 3;
          if (d < min && d > 0) {
            const nx = dx / d, ny = dy / d;
            b.x = sx + nx * min; b.y = cy + ny * min;
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) { b.vx -= 1.4 * vn * nx; b.vy -= 1.4 * vn * ny; }
          }
        }
      }
      // Ligera fricción del aire
      b.vx *= 0.999;
      if (b.y > FLOOR) { land(b); balls.splice(i, 1); }
    }
  }

  // ---------- Controles ----------
  const setX = e => { dropX = Math.max(30, Math.min(W - 30, UI.canvasPoint(cv, e).x)); };
  cv.addEventListener('pointermove', setX);
  cv.addEventListener('pointerdown', e => { setX(e); drop(); });
  $('dropBtn').onclick = drop;
  const keys = {};
  window.addEventListener('keydown', e => {
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { keys[e.code] = true; e.preventDefault(); }
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) drop(); }
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  // ---------- Dibujo ----------
  function draw(time) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1d0f4a'); bg.addColorStop(1, '#0b0720');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // Soltador
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(0, 40, W, 40);
    ctx.fillStyle = '#ff3cac';
    ctx.beginPath(); ctx.moveTo(dropX - 14, 40); ctx.lineTo(dropX + 14, 40); ctx.lineTo(dropX, 58); ctx.closePath(); ctx.fill();
    ctx.setLineDash([3, 6]); ctx.strokeStyle = 'rgba(255,60,172,.35)';
    ctx.beginPath(); ctx.moveTo(dropX, 60); ctx.lineTo(dropX, 130); ctx.stroke(); ctx.setLineDash([]);

    // Clavos
    for (const p of pegs) {
      const glow = p.hit;
      ctx.beginPath(); ctx.arc(p.x, p.y, PEG_R + glow * 2, 0, Math.PI * 2);
      ctx.fillStyle = glow > 0.05 ? `rgba(45,226,230,${0.5 + glow * 0.5})` : '#b8b0e0';
      ctx.shadowColor = '#2de2e6'; ctx.shadowBlur = glow * 16;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Casillas
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    VALUES.forEach((v, i) => {
      const x = i * BIN_W;
      const dist = Math.abs(i - (VALUES.length - 1) / 2);
      const col = BIN_COLORS[Math.min(BIN_COLORS.length - 1, 4 - Math.round(dist * 0.9))];
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.18 + binFlash[i] * 0.6;
      ctx.fillRect(x + 3, BIN_TOP, BIN_W - 6, H - BIN_TOP);
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      ctx.font = `900 ${v >= 10 ? 20 : 22}px system-ui`;
      ctx.fillText(String(v), x + BIN_W / 2, BIN_TOP + 40);
      ctx.font = '10px system-ui'; ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.fillText('TICKETS', x + BIN_W / 2, BIN_TOP + 60);
    });
    ctx.fillStyle = '#c9c6d8';
    for (let k = 1; k < VALUES.length; k++) ctx.fillRect(k * BIN_W - 2, BIN_TOP, 4, H - BIN_TOP);

    // Fichas
    for (const b of balls) {
      b.trail.forEach((t, i) => {
        ctx.globalAlpha = (i / b.trail.length) * 0.3;
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath(); ctx.arc(t.x, t.y, BALL_R * 0.7, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, BALL_R);
      g.addColorStop(0, '#fff6c2'); g.addColorStop(1, '#f0a500');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); ctx.fill();
    }
    // Ficha fantasma en el soltador
    if (balls.length < MAX_BALLS) {
      ctx.globalAlpha = 0.5 + Math.sin(time * 5) * 0.2;
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(dropX, 70, BALL_R, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  let last = performance.now();
  function loop(now) {
    const frame = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (keys.ArrowLeft) dropX = Math.max(30, dropX - frame * 300);
    if (keys.ArrowRight) dropX = Math.min(W - 30, dropX + frame * 300);
    const n = Math.ceil(frame / (1 / 240));
    for (let i = 0; i < n; i++) step(frame / n);
    for (const b of balls) { b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 8) b.trail.shift(); }
    for (const p of pegs) p.hit = Math.max(0, p.hit - frame * 3);
    for (let i = 0; i < binFlash.length; i++) binFlash[i] = Math.max(0, binFlash[i] - frame * 1.5);
    draw(now / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
