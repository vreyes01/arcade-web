(() => {
  UI.header('Tiro al Blanco');
  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const COST = 10, DURATION = 45, MAG = 6;
  const LANES = [{ y: 150, dir: 1, speed: 120 }, { y: 270, dir: -1, speed: 160 }, { y: 390, dir: 1, speed: 200 }];
  let state = 'idle', time = 0, score = 0, ammo = MAG, reloading = 0, mult = 1, streak = 0;
  let targets = [], popups = [], holes = [], spawnT = 0, aim = { x: W / 2, y: H / 2 }, recoil = 0;
  const ov = UI.overlay($('ov'));

  function spawn() {
    const lane = LANES[Math.floor(Math.random() * LANES.length)];
    const r = Math.random();
    const type = r < 0.08 ? 'star' : r < 0.2 ? 'bomb' : r < 0.55 ? 'bull' : 'can';
    const speed = lane.speed * (type === 'star' ? 2.2 : 1) * (1 + time / DURATION * 0.6);
    targets.push({ type, lane, x: lane.dir > 0 ? -40 : W + 40, y: lane.y, vx: lane.dir * speed, hit: 0, bob: Math.random() * 6, r: type === 'bull' ? 30 : type === 'star' ? 24 : 26 });
  }

  function shoot(x, y) {
    if (state !== 'play') return;
    if (reloading > 0) return;
    if (ammo <= 0) { Sfx.play('error'); popups.push({ x, y: y - 30, text: '¡Recarga!', color: '#ff5a5f', t: 0 }); return; }
    ammo--; recoil = 1;
    Sfx.play('thud');
    let hit = null;
    for (let i = targets.length - 1; i >= 0; i--) {
      const t = targets[i];
      if (t.hit) continue;
      if (Math.hypot(x - t.x, y - (t.y + Math.sin(t.bob) * 6)) < t.r) { hit = t; break; }
    }
    if (!hit) {
      streak = 0; mult = 1;
      holes.push({ x, y, t: 0 });
      return;
    }
    hit.hit = 0.01;
    let pts;
    if (hit.type === 'bomb') { pts = -50; streak = 0; mult = 1; Sfx.play('lose'); Fx.shake(0.8); }
    else {
      const center = Math.hypot(x - hit.x, y - hit.y) < 9;
      pts = hit.type === 'star' ? 75 : hit.type === 'bull' ? (center ? 50 : 20) : 10;
      streak++;
      mult = Math.min(5, 1 + Math.floor(streak / 4));
      pts *= mult;
      Sfx.play(hit.type === 'star' || center ? 'coin' : 'tick');
      const r = cv.getBoundingClientRect();
      Fx.sparkle(r.left + x * r.width / W, r.top + y * r.height / H, center ? 26 : 12, hit.type === 'star' ? '#ffd23f' : '#ff8c42');
      if (center) popups.push({ x, y: y - 50, text: '¡CENTRO!', color: '#ffd23f', t: 0 });
    }
    score = Math.max(0, score + pts);
    popups.push({ x, y: y - 20, text: (pts > 0 ? '+' : '') + pts, color: pts > 0 ? '#3ddc84' : '#ff5a5f', t: 0 });
    hud();
  }
  function reload() {
    if (state !== 'play' || reloading > 0 || ammo === MAG) return;
    reloading = 0.9; Sfx.play('motor');
  }

  function hud() { $('score').textContent = score; $('best').textContent = Wallet.best('tiro'); }

  function start() {
    if (!Wallet.spendChips(COST)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
    Sfx.play('coin');
    ov.hide();
    state = 'play'; time = 0; score = 0; ammo = MAG; reloading = 0; mult = 1; streak = 0;
    targets = []; popups = []; holes = []; spawnT = 0;
    hud();
  }
  function end() {
    state = 'over';
    const tickets = Math.floor(score / 25);
    if (tickets) Wallet.addTickets(tickets);
    const rec = Wallet.record('tiro', score);
    hud();
    Sfx.play('win');
    setTimeout(() => ov.show(rec && score ? '¡Nuevo récord!' : '¡Tiempo!', `<span class="result">${score} puntos</span><br>Ganaste <b>${tickets} 🎟️</b>`, `Otra partida (${COST} 🪙)`, start), 400);
  }

  const pt = e => UI.canvasPoint(cv, e);
  cv.addEventListener('pointermove', e => { aim = pt(e); });
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    aim = pt(e);
    if (e.button === 2) { reload(); return; }
    // Tocar la caja de munición recarga
    if (aim.x > W - 190 && aim.y > H - 70) { reload(); return; }
    shoot(aim.x, aim.y);
  });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => { if (e.key === 'r' || e.key === 'R') reload(); });

  // ---------- Dibujo ----------
  function drawTarget(t) {
    const y = t.y + Math.sin(t.bob) * 6;
    ctx.save();
    ctx.translate(t.x, y);
    if (t.hit) { ctx.rotate(t.hit * 6); ctx.globalAlpha = Math.max(0, 1 - t.hit * 2); ctx.translate(0, t.hit * 80); }
    // Palito
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(-3, t.r - 4, 6, 40);
    if (t.type === 'bull') {
      ['#fff', '#e0193f', '#fff', '#e0193f', '#ffd23f'].forEach((c, i) => {
        ctx.beginPath(); ctx.arc(0, 0, t.r * (1 - i * 0.2), 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
      });
    } else if (t.type === 'can') {
      ctx.fillStyle = '#c0c4d6'; ctx.fillRect(-16, -24, 32, 48);
      ctx.fillStyle = '#2563eb'; ctx.fillRect(-16, -12, 32, 24);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('NEÓN', 0, 1);
      ctx.fillStyle = '#9aa0b8'; ctx.fillRect(-16, -26, 32, 4); ctx.fillRect(-16, 22, 32, 4);
    } else if (t.type === 'star') {
      ctx.fillStyle = '#ffd23f'; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 20;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? t.r * 0.45 : t.r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(0, 2, t.r * 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff5a5f'; ctx.fillRect(-4, -t.r, 8, 10);
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(4, -t.r - 4, 4 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, 3);
    }
    ctx.restore();
  }

  function draw(now) {
    // Fondo de feria
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1d0f4a'); g.addColorStop(1, '#3a1d6e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // Toldo
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? '#e0193f' : '#fff';
      ctx.beginPath(); ctx.moveTo(i * 50, 0); ctx.lineTo(i * 50 + 50, 0); ctx.lineTo(i * 50 + 50, 40); ctx.quadraticCurveTo(i * 50 + 25, 62, i * 50, 40); ctx.fill();
    }
    // Bombillas
    for (let i = 0; i < 20; i++) {
      const on = Math.floor(now * 4 + i) % 2;
      ctx.beginPath(); ctx.arc(20 + i * 40, 75, 5, 0, Math.PI * 2);
      ctx.fillStyle = on ? '#ffd23f' : '#6b4a10'; ctx.fill();
    }
    // Carriles
    for (const l of LANES) {
      ctx.fillStyle = '#5a2e14'; ctx.fillRect(0, l.y + 52, W, 14);
      ctx.fillStyle = '#7a4a22'; ctx.fillRect(0, l.y + 52, W, 4);
    }
    for (const t of targets) drawTarget(t);
    // Agujeros de bala en el fondo
    for (const h of holes) {
      ctx.globalAlpha = Math.max(0, 1 - h.t / 2);
      ctx.fillStyle = '#05030a'; ctx.beginPath(); ctx.arc(h.x, h.y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (const p of popups) {
      ctx.globalAlpha = Math.max(0, 1 - p.t * 1.4);
      ctx.fillStyle = p.color; ctx.font = '900 26px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y - p.t * 50);
      ctx.globalAlpha = 1;
    }
    // Barra inferior: tiempo, multiplicador, munición
    ctx.fillStyle = 'rgba(12,9,32,.85)'; ctx.fillRect(0, H - 70, W, 70);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const left = state === 'play' ? Math.max(0, DURATION - time) : DURATION;
    ctx.fillStyle = left < 8 ? '#ff5a5f' : '#fff'; ctx.font = '900 30px system-ui';
    ctx.fillText(`⏱ ${Math.ceil(left)}`, 20, H - 35);
    ctx.fillStyle = mult > 1 ? '#ff3cac' : '#a59cd3'; ctx.font = '900 24px system-ui';
    ctx.fillText(`x${mult}`, 150, H - 35);
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 28px system-ui';
    ctx.fillText(`${score}`, 230, H - 35);
    // Munición
    ctx.fillStyle = 'rgba(255,255,255,.08)'; UI.roundRect(ctx, W - 190, H - 62, 176, 54, 10); ctx.fill();
    for (let i = 0; i < MAG; i++) {
      ctx.fillStyle = i < ammo ? '#ffd23f' : '#3a2f6a';
      UI.roundRect(ctx, W - 180 + i * 27, H - 52, 16, 34, 6); ctx.fill();
    }
    if (reloading > 0) { ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('RECARGANDO…', W - 102, H - 76); }
    else if (ammo === 0 && state === 'play') { ctx.fillStyle = '#ff5a5f'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('CLIC DERECHO / R', W - 102, H - 76); }
    // Mira
    ctx.save();
    ctx.translate(aim.x, aim.y + recoil * 6);
    ctx.strokeStyle = '#ff3cac'; ctx.lineWidth = 3; ctx.shadowColor = '#ff3cac'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(0, 0, 18 + recoil * 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-28, 0); ctx.lineTo(-8, 0); ctx.moveTo(8, 0); ctx.lineTo(28, 0); ctx.moveTo(0, -28); ctx.lineTo(0, -8); ctx.moveTo(0, 8); ctx.lineTo(0, 28); ctx.stroke();
    ctx.fillStyle = '#ff3cac'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state === 'play') {
      time += dt;
      spawnT -= dt;
      if (spawnT <= 0) { spawn(); spawnT = 0.75 - time / DURATION * 0.35; }
      if (time >= DURATION) end();
    }
    if (reloading > 0) { reloading -= dt; if (reloading <= 0) { ammo = MAG; Sfx.play('click'); } }
    for (let i = targets.length - 1; i >= 0; i--) {
      const t = targets[i];
      t.x += t.vx * dt; t.bob += dt * 4;
      if (t.hit) t.hit += dt;
      if (t.hit > 0.6 || t.x < -80 || t.x > W + 80) targets.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) { popups[i].t += dt; if (popups[i].t > 0.8) popups.splice(i, 1); }
    for (let i = holes.length - 1; i >= 0; i--) { holes[i].t += dt; if (holes[i].t > 2) holes.splice(i, 1); }
    recoil = Math.max(0, recoil - dt * 8);
    draw(now / 1000);
    requestAnimationFrame(loop);
  }
  hud();
  ov.show('Tiro al Blanco', '45 segundos y 6 balas por cargador. ¡Cuidado con las bombas!', `Jugar (${COST} 🪙)`, start);
  requestAnimationFrame(loop);
})();
