(() => {
  UI.header('Encaja la Llave');

  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const EMOJI = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  const COST = 30;

  const COLS = 4, LW = 130, LH = 110, GX = 10, GY = 12, X0 = 40, Y0 = 40;
  const ROWS = [
    { tol: 4, items: [['🏆', 500], ['🎮', 300], ['🛹', 250], ['🎸', 350]] },
    { tol: 6, items: [['🎧', 150], ['⌚', 120], ['🕶️', 100], ['📷', 180]] },
    { tol: 9, items: [['🧸', 60], ['🎒', 50], ['🍫', 30], ['🪀', 40]] }
  ];
  const RAIL_Y = 520, TOP_Y = 30, MIN_X = 30, MAX_X = W - 30;
  const SPEED_H = 300, SPEED_V = 260;

  const lockers = [];
  ROWS.forEach((row, r) => row.items.forEach(([icon, val], c) => {
    const x = X0 + c * (LW + GX), y = Y0 + r * (LH + GY);
    lockers.push({ r, c, x, y, icon, val, tol: row.tol, hx: x + LW / 2, hy: y + LH - 26, open: 0, opening: false });
  }));

  const key = { x: MIN_X, y: RAIL_Y, dir: 1, phase: 'idle', push: 0, result: null, shake: 0 };
  let dropPrize = null; // animación del premio cayendo a la bandeja

  const $ = id => document.getElementById(id);
  const statusEl = $('status');
  const setStatus = t => { statusEl.textContent = t; };

  function refresh() {
    $('coin').disabled = key.phase !== 'idle';
    $('stop').disabled = !(key.phase === 'h' || key.phase === 'v');
  }
  function renderInventory() {
    const icons = new Set(lockers.map(l => l.icon));
    $('inventory').textContent = Wallet.items.filter(i => icons.has(i)).join(' ');
  }

  function insertCoin() {
    if (key.phase !== 'idle') return;
    if (!Wallet.spendChips(COST)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
    Sfx.play('coin');
    key.x = MIN_X; key.y = RAIL_Y; key.dir = 1; key.push = 0; key.result = null;
    key.speedH = SPEED_H * (0.9 + Math.random() * 0.2);
    key.phase = 'h';
    setStatus('Para la llave bajo la columna que quieras');
    refresh();
  }

  function press() {
    if (key.phase === 'idle') return insertCoin();
    if (key.phase === 'h') {
      key.phase = 'v';
      Sfx.play('click');
      setStatus('Ahora para la llave a la altura de la cerradura');
    } else if (key.phase === 'v') {
      startPush();
    }
    refresh();
  }

  function startPush() {
    key.phase = 'push'; key.push = 0;
    Sfx.play('motor');
    setStatus('Empujando…');
    refresh();
  }

  function resolve() {
    let best = null, bd = Infinity;
    for (const l of lockers) {
      const d = Math.hypot(key.x - l.hx, key.y - l.hy);
      if (d < bd) { bd = d; best = l; }
    }
    const dx = Math.abs(key.x - best.hx), dy = Math.abs(key.y - best.hy);
    if (dx <= best.tol && dy <= best.tol) {
      key.result = 'win';
      best.opening = true;
      Sfx.play('big');
      Wallet.addTickets(best.val);
      Wallet.addItem(best.icon);
      UI.toast(`¡Encajó! ${best.icon} +${best.val} 🎟️`, 'win');
      setStatus(`🎉 ¡Abriste la puerta! Ganaste ${best.icon} (${best.val} 🎟️)`);
      dropPrize = { icon: best.icon, x: best.hx, y: best.y + 45, vy: 0, t: 0, locker: best };
      renderInventory();
    } else {
      key.result = 'miss';
      key.shake = 0.4;
      Sfx.play('error');
      const off = Math.max(dx, dy);
      setStatus(off < 20 ? `¡Casi! Te faltaron ${Math.round(off - best.tol)} px` : 'La llave no encajó');
    }
    setTimeout(() => { key.phase = 'idle'; refresh(); if (key.result === 'miss') setStatus('Inserta fichas para volver a intentarlo'); }, 1600);
  }

  // ---------- Controles ----------
  $('coin').onclick = insertCoin;
  $('stop').onclick = press;
  cv.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
  window.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) press(); }
  });

  // ---------- Dibujo ----------
  function drawLocker(l, time) {
    // Interior y premio
    ctx.fillStyle = '#120a2c';
    UI.roundRect(ctx, l.x, l.y, LW, LH, 10); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    const hidePrize = dropPrize && dropPrize.locker === l;
    if (!hidePrize) { ctx.font = `46px ${EMOJI}`; ctx.fillText(l.icon, l.hx, l.y + 46); }
    // Puerta (se abre hacia la izquierda)
    const open = l.open;
    const doorW = LW * (1 - open);
    if (doorW > 2) {
      const g = ctx.createLinearGradient(l.x, l.y, l.x + LW, l.y + LH);
      g.addColorStop(0, 'rgba(160,140,255,.22)'); g.addColorStop(1, 'rgba(80,60,180,.12)');
      ctx.fillStyle = g;
      UI.roundRect(ctx, l.x, l.y, doorW, LH, 10); ctx.fill();
      ctx.strokeStyle = l.r === 0 ? '#ffd23f' : l.r === 1 ? '#ff3cac' : '#2de2e6';
      ctx.lineWidth = 3;
      UI.roundRect(ctx, l.x, l.y, doorW, LH, 10); ctx.stroke();
      // Brillo del cristal
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(l.x + doorW * 0.2, l.y + 8); ctx.lineTo(l.x + doorW * 0.05, l.y + 40); ctx.stroke();
      if (open < 0.05) {
        // Placa y cerradura (el tamaño refleja la tolerancia)
        ctx.fillStyle = '#c9c6d8';
        ctx.beginPath(); ctx.arc(l.hx, l.hy, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#05030a';
        ctx.beginPath(); ctx.arc(l.hx, l.hy - 2, Math.max(2.5, l.tol * 0.55), 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(l.hx - Math.max(1.5, l.tol * 0.25), l.hy - 2, Math.max(3, l.tol * 0.5), 9);
      }
    }
    // Etiqueta de valor
    ctx.fillStyle = 'rgba(12,9,32,.8)';
    UI.roundRect(ctx, l.x + LW - 52, l.y + 6, 46, 20, 8); ctx.fill();
    ctx.fillStyle = '#2de2e6'; ctx.font = 'bold 12px system-ui';
    ctx.fillText(`${l.val}🎟`, l.x + LW - 29, l.y + 17);
  }

  function drawKey(time) {
    const shake = key.shake > 0 ? Math.sin(time * 80) * 4 * key.shake : 0;
    const x = key.x + shake, y = key.y;
    const active = key.phase !== 'idle';
    // Láseres guía
    if (key.phase === 'h' || key.phase === 'v') {
      ctx.strokeStyle = 'rgba(255,60,172,.35)'; ctx.lineWidth = 1; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(x, TOP_Y - 10); ctx.lineTo(x, RAIL_Y + 10); ctx.stroke();
      if (key.phase === 'v') { ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(W - 20, y); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    // Profundidad: el mango se acerca a la punta al empujar
    const depth = key.phase === 'push' || key.result ? Math.min(1, key.push) : 0;
    const bowDist = 46 * (1 - depth * 0.85);
    const bowR = 16 * (1 - depth * 0.5);
    ctx.globalAlpha = active ? 1 : 0.55;
    // Varilla
    ctx.strokeStyle = '#d9a520'; ctx.lineWidth = 6 * (1 - depth * 0.4); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + bowDist); ctx.stroke();
    // Mango
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(x, y + bowDist + bowR * 0.6, bowR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a5a00';
    ctx.beginPath(); ctx.arc(x, y + bowDist + bowR * 0.6, bowR * 0.4, 0, Math.PI * 2); ctx.fill();
    // Punta
    ctx.fillStyle = '#fff1a8';
    ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function draw(time) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2a1260'); bg.addColorStop(1, '#0e0826');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // Marco luminoso
    ctx.strokeStyle = '#9b6bff'; ctx.lineWidth = 3;
    ctx.shadowColor = '#9b6bff'; ctx.shadowBlur = 14;
    UI.roundRect(ctx, 20, 20, W - 40, 395, 14); ctx.stroke();
    ctx.shadowBlur = 0;
    for (const l of lockers) drawLocker(l, time);
    // Carril
    ctx.fillStyle = '#2a1d4a'; ctx.fillRect(MIN_X - 10, RAIL_Y + 50, MAX_X - MIN_X + 20, 8);
    ctx.fillStyle = '#ff3cac'; ctx.fillRect(key.x - 18, RAIL_Y + 48, 36, 12);
    // Bandeja de premios
    ctx.fillStyle = '#07040f';
    UI.roundRect(ctx, W / 2 - 120, H - 36, 240, 28, 10); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2;
    UI.roundRect(ctx, W / 2 - 120, H - 36, 240, 28, 10); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('PREMIOS', W / 2, H - 22);
    drawKey(time);
    if (dropPrize) {
      ctx.fillStyle = '#fff';
      ctx.font = `${46 + dropPrize.t * 20}px ${EMOJI}`;
      ctx.fillText(dropPrize.icon, dropPrize.x, dropPrize.y);
    }
  }

  // ---------- Bucle ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (key.phase === 'h') {
      key.x += key.dir * key.speedH * dt;
      if (key.x > MAX_X) { key.x = MAX_X; key.dir = -1; }
      if (key.x < MIN_X) { key.x = MIN_X; key.dir = 1; }
    } else if (key.phase === 'v') {
      key.y -= SPEED_V * dt;
      if (key.y <= TOP_Y) { key.y = TOP_Y; startPush(); }
    } else if (key.phase === 'push') {
      key.push += dt / 0.6;
      if (key.push >= 1) { key.push = 1; key.phase = 'done'; resolve(); }
    }
    if (key.shake > 0) key.shake -= dt;
    for (const l of lockers) {
      if (l.opening) { l.open = Math.min(1, l.open + dt * 2); }
      else if (l.open > 0) l.open = Math.max(0, l.open - dt * 1.5);
    }
    if (dropPrize) {
      dropPrize.vy += 1600 * dt;
      dropPrize.y += dropPrize.vy * dt;
      dropPrize.x += (W / 2 - dropPrize.x) * Math.min(1, dt * 3);
      if (dropPrize.y > H - 30) { dropPrize.locker.opening = false; dropPrize = null; Sfx.play('thud'); }
    }
    draw(now / 1000);
    requestAnimationFrame(loop);
  }

  renderInventory();
  refresh();
  requestAnimationFrame(loop);
})();
