(() => {
  UI.header('Pinball');
  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const R = 9, GRAV = 1100, COST = 15;
  const LANE_X = 432;                 // pared del carril de lanzamiento

  // ---------- Geometría de la mesa ----------
  const walls = [];
  const seg = (x1, y1, x2, y2, e = 0.5) => walls.push({ x1, y1, x2, y2, e });
  // Arco superior
  const ARC_C = { x: 240, y: 230 }, ARC_R = 220;
  let prev = null;
  for (let k = 0; k <= 24; k++) {
    const a = Math.PI + (k / 24) * Math.PI;
    const p = { x: ARC_C.x + Math.cos(a) * ARC_R, y: ARC_C.y + Math.sin(a) * ARC_R };
    if (prev) seg(prev.x, prev.y, p.x, p.y, 0.4);
    prev = p;
  }
  seg(20, 230, 20, 610);                    // pared izquierda
  seg(22, 236, 92, 296, 0.95);              // deflector: manda la bola hacia los bumpers
  seg(460, 230, 460, 800);                  // pared derecha (exterior del carril)
  seg(LANE_X, 300, LANE_X, 800);            // pared interior del carril
  seg(20, 610, 140, 700);                   // guía izquierda hacia el flipper
  seg(LANE_X, 610, 340, 700);               // guía derecha hacia el flipper
  // Carriles de retorno interiores
  seg(60, 520, 60, 600, 0.3); seg(60, 600, 120, 650, 0.3);
  seg(392, 520, 392, 600, 0.3); seg(392, 600, 332, 650, 0.3);
  // Puerta de un solo sentido a la salida del carril
  const gate = { x1: LANE_X, y1: 300, x2: 460, y2: 262, e: 0.3, oneWay: true };

  const slings = [
    { x1: 90, y1: 540, x2: 120, y2: 620, nx: 0.94, ny: -0.35 },
    { x1: 362, y1: 540, x2: 332, y2: 620, nx: -0.94, ny: -0.35 }
  ];
  const bumpers = [{ x: 170, y: 250, r: 26 }, { x: 290, y: 250, r: 26 }, { x: 230, y: 335, r: 26 }].map(b => ({ ...b, flash: 0 }));
  const targets = [{ x: 70, y: 380, r: 12 }, { x: 380, y: 380, r: 12 }, { x: 225, y: 455, r: 12 }].map(t => ({ ...t, flash: 0 }));
  const lights = [{ x: 120, y: 190, on: false }, { x: 240, y: 165, on: false }, { x: 360, y: 190, on: false }];

  const FL_LEN = 72, FL_W = 9;
  const flippers = [
    { x: 140, y: 705, dir: 1, angle: 0.5, rest: 0.5, up: -0.45, w: 0, key: false },
    { x: 340, y: 705, dir: -1, angle: 0.5, rest: 0.5, up: -0.45, w: 0, key: false }
  ];
  const flTip = f => ({ x: f.x + Math.cos(f.angle) * FL_LEN * f.dir, y: f.y + Math.sin(f.angle) * FL_LEN });

  // ---------- Estado ----------
  let ball = null, state = 'idle', score = 0, balls = 3, mult = 1, plunger = 0, charging = false, extraGiven = false, tilt = 0;
  const ov = UI.overlay($('ov'));
  function hud() {
    $('score').textContent = UI.fmt(score);
    $('best').textContent = UI.fmt(Wallet.best('pinball'));
    $('balls').textContent = balls;
    $('mult').textContent = `x${mult}`;
  }
  function add(pts, x, y) {
    const p = pts * mult;
    score += p;
    if (!extraGiven && score >= 25000) { extraGiven = true; balls++; Fx.banner('¡BOLA EXTRA!', '25.000 puntos', 'cyan'); Sfx.play('big'); }
    if (x !== undefined && p >= 250) {
      const r = cv.getBoundingClientRect();
      Fx.floatText(`+${p}`, '#ffd23f', { x: r.left + x * r.width / W, y: r.top + y * r.height / H });
    }
    hud();
  }
  function newBall() {
    ball = { x: 446, y: 740, vx: 0, vy: 0, inLane: true };
  }
  function start() {
    if (!Wallet.spendChips(COST)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
    Sfx.play('coin'); ov.hide();
    state = 'play'; score = 0; balls = 3; mult = 1; extraGiven = false;
    lights.forEach(l => { l.on = false; });
    newBall(); hud();
  }
  function drain() {
    balls--;
    Sfx.play('lose');
    hud();
    if (balls <= 0) {
      state = 'over'; ball = null;
      const t = Math.floor(score / 1000);
      if (t) Wallet.addTickets(t);
      const rec = Wallet.record('pinball', score);
      hud();
      setTimeout(() => ov.show(rec && score ? '¡Nuevo récord!' : 'Fin de la partida', `<span class="result">${UI.fmt(score)} puntos</span><br>Ganaste <b>${t} 🎟️</b>`, `Otra partida (${COST} 🪙)`, start), 500);
    } else {
      mult = 1; hud();
      setTimeout(newBall, 700);
    }
  }

  // ---------- Colisiones ----------
  function closest(px, py, x1, y1, x2, y2) {
    const sx = x2 - x1, sy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((px - x1) * sx + (py - y1) * sy) / (sx * sx + sy * sy)));
    return { x: x1 + sx * t, y: y1 + sy * t, t };
  }
  function hitSegment(s, extra = 0) {
    const c = closest(ball.x, ball.y, s.x1, s.y1, s.x2, s.y2);
    const dx = ball.x - c.x, dy = ball.y - c.y;
    const d = Math.hypot(dx, dy), min = R + extra;
    if (d >= min || d === 0) return null;
    const nx = dx / d, ny = dy / d;
    ball.x = c.x + nx * min; ball.y = c.y + ny * min;
    return { nx, ny, c };
  }
  function bounce(nx, ny, e, kick = 0) {
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) { ball.vx -= (1 + e) * vn * nx; ball.vy -= (1 + e) * vn * ny; }
    if (kick) { ball.vx += nx * kick; ball.vy += ny * kick; }
  }

  function step(dt) {
    // Flippers
    for (const f of flippers) {
      const target = f.key ? f.up : f.rest;
      const prevA = f.angle;
      const speed = 22;
      f.angle += Math.max(-speed * dt, Math.min(speed * dt, target - f.angle));
      f.w = (f.angle - prevA) / dt;
    }
    if (!ball) return;
    ball.vy += GRAV * dt;
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > 2200) { ball.vx *= 2200 / sp; ball.vy *= 2200 / sp; }

    for (const s of walls) { const h = hitSegment(s); if (h) bounce(h.nx, h.ny, s.e); }
    if (ball.vy > 0) { const h = hitSegment(gate); if (h) bounce(h.nx, h.ny, gate.e); }
    // Tope del lanzador
    if (ball.inLane && ball.x > LANE_X && ball.y > 748) { ball.y = 748; ball.vy = Math.min(ball.vy, 0); ball.vx = 0; }
    for (const s of slings) {
      const h = hitSegment(s);
      if (h) { bounce(h.nx, h.ny, 0.3, 380); add(100); Sfx.play('tick'); s.flash = 1; }
    }
    for (const b of bumpers) {
      const dx = ball.x - b.x, dy = ball.y - b.y, d = Math.hypot(dx, dy);
      if (d < b.r + R) {
        const nx = dx / d, ny = dy / d;
        ball.x = b.x + nx * (b.r + R); ball.y = b.y + ny * (b.r + R);
        bounce(nx, ny, 0.5, 520);
        b.flash = 1; add(250, b.x, b.y); Sfx.play('coin');
      }
    }
    for (const t of targets) {
      const dx = ball.x - t.x, dy = ball.y - t.y, d = Math.hypot(dx, dy);
      if (d < t.r + R) {
        const nx = dx / d, ny = dy / d;
        ball.x = t.x + nx * (t.r + R); ball.y = t.y + ny * (t.r + R);
        bounce(nx, ny, 0.6, 150);
        if (t.flash < 0.3) { add(500, t.x, t.y); Sfx.play('win'); }
        t.flash = 1;
      }
    }
    // Luces superiores (sin colisión)
    for (const l of lights) {
      if (!l.on && Math.hypot(ball.x - l.x, ball.y - l.y) < 18) {
        l.on = true; Sfx.play('click'); add(300);
        if (lights.every(x => x.on)) {
          mult = Math.min(5, mult + 1);
          lights.forEach(x => { x.on = false; });
          Fx.banner(`MULTIPLICADOR x${mult}`, '¡Las 3 luces encendidas!', 'violet', 1600);
          Sfx.play('big'); hud();
        }
      }
    }
    // Flippers como cápsulas giratorias
    for (const f of flippers) {
      const tip = flTip(f);
      const c = closest(ball.x, ball.y, f.x, f.y, tip.x, tip.y);
      const dx = ball.x - c.x, dy = ball.y - c.y, d = Math.hypot(dx, dy), min = R + FL_W;
      if (d < min && d > 0) {
        const nx = dx / d, ny = dy / d;
        ball.x = c.x + nx * min; ball.y = c.y + ny * min;
        // Velocidad del punto de contacto del flipper
        const rx = c.x - f.x, ry = c.y - f.y;
        // Velocidad del punto de contacto (el ángulo del flipper derecho está reflejado)
        const cvx = -f.w * ry * f.dir, cvy = f.w * rx * f.dir;
        const rvx = ball.vx - cvx, rvy = ball.vy - cvy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          ball.vx -= 1.25 * vn * nx; ball.vy -= 1.25 * vn * ny;
          if (Math.abs(f.w) > 1) Sfx.play('thud');
        }
      }
    }
    // Salida del carril
    if (ball.inLane && ball.y < 300) ball.inLane = false;
    // Desagüe
    if (ball.y > H + 20) { ball = null; drain(); }
  }

  // ---------- Controles ----------
  function setFlip(i, v) {
    if (state !== 'play') return;
    if (v && !flippers[i].key) Sfx.play('click');
    flippers[i].key = v;
  }
  function launch() {
    if (!ball || !ball.inLane || ball.y < 700) { plunger = 0; return; }
    ball.vy = -(900 + plunger * 1500);
    Sfx.play('drop');
    plunger = 0;
  }
  window.addEventListener('keydown', e => {
    if (['ArrowLeft', 'KeyZ', 'KeyA'].includes(e.code)) { setFlip(0, true); e.preventDefault(); }
    if (['ArrowRight', 'KeyM', 'KeyL'].includes(e.code)) { setFlip(1, true); e.preventDefault(); }
    if (['Space', 'ArrowDown'].includes(e.code)) {
      e.preventDefault();
      if (ov.visible) { if (!e.repeat && state !== 'play') start(); return; }
      charging = true;
    }
  });
  window.addEventListener('keyup', e => {
    if (['ArrowLeft', 'KeyZ', 'KeyA'].includes(e.code)) setFlip(0, false);
    if (['ArrowRight', 'KeyM', 'KeyL'].includes(e.code)) setFlip(1, false);
    if (['Space', 'ArrowDown'].includes(e.code) && charging) { charging = false; launch(); }
  });
  const touches = new Map();
  cv.addEventListener('pointerdown', e => {
    const p = UI.canvasPoint(cv, e);
    cv.setPointerCapture(e.pointerId);
    let what;
    if (p.x > LANE_X && p.y > 500) { what = 'plunger'; charging = true; }
    else { what = p.x < W / 2 ? 0 : 1; setFlip(what, true); }
    touches.set(e.pointerId, what);
  });
  const up = e => {
    const what = touches.get(e.pointerId);
    touches.delete(e.pointerId);
    if (what === 'plunger') { charging = false; launch(); }
    else if (what !== undefined) setFlip(what, false);
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);

  // ---------- Dibujo ----------
  function draw(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1d0f4a'); g.addColorStop(1, '#0b0720');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // Decoración del tablero
    ctx.save();
    ctx.globalAlpha = 0.08; ctx.fillStyle = '#ff3cac';
    ctx.beginPath(); ctx.arc(230, 300, 150, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.font = '900 46px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('NEÓN', 225, 560);
    // Paredes
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#9b6bff'; ctx.lineWidth = 6; ctx.shadowColor = '#9b6bff'; ctx.shadowBlur = 12;
    ctx.beginPath();
    for (const s of walls) { ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); }
    ctx.stroke();
    ctx.strokeStyle = '#2de2e6'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(gate.x1, gate.y1); ctx.lineTo(gate.x2, gate.y2); ctx.stroke();
    ctx.shadowBlur = 0;
    // Rebotadores
    for (const s of slings) {
      s.flash = Math.max(0, (s.flash || 0) - 0.05);
      ctx.strokeStyle = s.flash > 0 ? '#fff' : '#ff3cac'; ctx.lineWidth = 8; ctx.shadowColor = '#ff3cac'; ctx.shadowBlur = 10 + s.flash * 20;
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // Luces
    for (const l of lights) {
      ctx.beginPath(); ctx.arc(l.x, l.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = l.on ? '#ffd23f' : '#3a2f6a'; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = l.on ? 18 : 0; ctx.fill();
    }
    ctx.shadowBlur = 0;
    // Bumpers
    for (const b of bumpers) {
      b.flash = Math.max(0, b.flash - 0.06);
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + b.flash * 5, 0, Math.PI * 2);
      ctx.fillStyle = b.flash > 0 ? '#fff' : '#ff3cac'; ctx.shadowColor = '#ff3cac'; ctx.shadowBlur = 16 + b.flash * 30; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.55, 0, Math.PI * 2); ctx.fillStyle = '#1d0f4a'; ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('250', b.x, b.y + 1);
    }
    // Dianas
    for (const tg of targets) {
      tg.flash = Math.max(0, tg.flash - 0.03);
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
      ctx.fillStyle = tg.flash > 0 ? '#fff' : '#3ddc84'; ctx.shadowColor = '#3ddc84'; ctx.shadowBlur = 12 + tg.flash * 20; ctx.fill();
    }
    ctx.shadowBlur = 0;
    // Flippers
    for (const f of flippers) {
      const tip = flTip(f);
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = FL_W * 2; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(f.x, f.y, 5, 0, Math.PI * 2); ctx.fill();
    }
    // Lanzador
    const py = 760 + plunger * 30;
    ctx.fillStyle = '#c9c6d8'; ctx.fillRect(LANE_X + 8, py, 12, 800 - py);
    ctx.fillStyle = '#ff3cac'; ctx.fillRect(LANE_X + 4, py - 4, 20, 8);
    // Bola
    if (ball) {
      const bg = ctx.createRadialGradient(ball.x - 3, ball.y - 3, 1, ball.x, ball.y, R);
      bg.addColorStop(0, '#fff'); bg.addColorStop(1, '#8a8aa0');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(ball.x, ball.y, R, 0, Math.PI * 2); ctx.fill();
    }
    // Marcador en la mesa
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(UI.fmt(score), 30, 245);
    ctx.fillStyle = '#a59cd3'; ctx.font = '700 12px system-ui';
    ctx.fillText(`BOLAS ${balls} · x${mult}`, 30, 272);
    if (ball && ball.inLane && state === 'play') {
      ctx.fillStyle = `rgba(255,255,255,${0.5 + Math.sin(t * 6) * 0.3})`; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('ESPACIO', LANE_X + 14, 690);
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (charging) plunger = Math.min(1, plunger + dt * 1.2);
    const n = 10;
    for (let i = 0; i < n; i++) step(dt / n);
    draw(now / 1000);
    requestAnimationFrame(loop);
  }
  hud();
  ov.show('Pinball', 'Tienes 3 bolas. Ilumina las luces de arriba para multiplicar los puntos.', `Jugar (${COST} 🪙)`, start);
  requestAnimationFrame(loop);
})();
