(() => {
  UI.header('Detén la Luz');
  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const W = cv.width, CX = W / 2, CY = W / 2, RAD = 250;
  const COST = 10, JKEY = 'neonArcade.jackpot.v1';
  const N = 40;
  // Valor de cada luz (0 = jackpot, arriba del todo)
  const VALUES = Array.from({ length: N }, (_, i) => {
    if (i === 0) return 'J';
    const d = Math.min(i, N - i);
    if (d === 1) return 25;
    if (d === 2) return 10;
    if (i === N / 2) return 50;
    return [2, 3, 2, 5, 2, 3][i % 6];
  });
  let jackpot = +(localStorage.getItem(JKEY) || 200);
  let pos = 0, running = false, speed = 0, acc = 0, laps = 0, stopped = -1, blink = 0, plays = 0, won = 0;

  const saveJack = () => { localStorage.setItem(JKEY, String(jackpot)); $('jack').textContent = UI.fmt(jackpot); };
  saveJack();

  function insert() {
    if (running) return;
    if (!Wallet.spendChips(COST)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
    Sfx.play('coin');
    jackpot += 5; saveJack();
    running = true; stopped = -1; laps = 0;
    speed = 26 + Math.random() * 6;   // luces por segundo
    pos = Math.floor(Math.random() * N);
    plays++; $('plays').textContent = plays;
    $('status').textContent = '¡Atento… y para!';
    ui();
  }
  function stop() {
    if (!running) return;
    running = false;
    stopped = Math.floor(pos) % N;
    const v = VALUES[stopped];
    let t = v === 'J' ? jackpot : v;
    if (v === 'J') {
      $('status').textContent = `💥 ¡¡JACKPOT!! +${UI.fmt(t)} 🎟️`;
      Fx.banner('💡 ¡JACKPOT!', `+${UI.fmt(t)} 🎟️`, 'gold', 3000);
      Fx.rain(160); Fx.shake(1.5); Fx.flash();
      jackpot = 200; saveJack();
    } else {
      const d = Math.min(stopped, N - stopped);
      $('status').textContent = d <= 2 ? `¡Uy, casi! +${t} 🎟️` : `+${t} 🎟️`;
      Sfx.play(t >= 10 ? 'win' : 'coin');
    }
    Wallet.addTickets(t);
    won += t; $('won').textContent = won;
    blink = 1.6;
    ui();
  }
  function ui() { $('coin').disabled = running; $('stop').disabled = !running; }

  $('coin').onclick = insert;
  $('stop').onclick = stop;
  cv.addEventListener('pointerdown', () => (running ? stop() : insert()));
  window.addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) running ? stop() : insert(); } });

  function angleOf(i) { return -Math.PI / 2 + (i / N) * Math.PI * 2; }

  function draw(t) {
    ctx.clearRect(0, 0, W, W);
    // Fondo circular
    const g = ctx.createRadialGradient(CX, CY, 40, CX, CY, RAD + 50);
    g.addColorStop(0, '#2a1260'); g.addColorStop(1, '#0c0920');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX, CY, RAD + 50, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9b6bff'; ctx.lineWidth = 4; ctx.stroke();
    const cur = Math.floor(pos) % N;
    for (let i = 0; i < N; i++) {
      const a = angleOf(i), x = CX + Math.cos(a) * RAD, y = CY + Math.sin(a) * RAD;
      const v = VALUES[i];
      const isJ = v === 'J';
      const lit = running ? (i === cur || i === (cur - 1 + N) % N) : (i === stopped && Math.floor(t * 8) % 2 === 0 && blink > 0) || (i === stopped && blink <= 0);
      const trail = running && i === (cur - 1 + N) % N;
      const r = isJ ? 30 : 18;
      const base = isJ ? '#ffd23f' : v >= 25 ? '#ff3cac' : v >= 10 ? '#9b6bff' : '#2de2e6';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = lit ? base : '#1a1240';
      ctx.shadowColor = base; ctx.shadowBlur = lit ? (trail ? 10 : 30) : 0;
      ctx.globalAlpha = trail ? 0.6 : 1;
      ctx.fill();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      ctx.lineWidth = 3; ctx.strokeStyle = base; ctx.stroke();
      // Etiqueta
      const lx = CX + Math.cos(a) * (RAD - (isJ ? 58 : 42)), ly = CY + Math.sin(a) * (RAD - (isJ ? 58 : 42));
      ctx.fillStyle = lit ? '#fff' : base;
      ctx.font = `900 ${isJ ? 15 : 13}px system-ui`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(isJ ? 'JACKPOT' : v, lx, ly);
    }
    // Centro
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 22px system-ui';
    ctx.fillText('JACKPOT', CX, CY - 40);
    ctx.font = '900 64px system-ui';
    ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 20 + Math.sin(t * 4) * 10;
    ctx.fillText(UI.fmt(jackpot), CX, CY + 10);
    ctx.shadowBlur = 0;
    ctx.font = '700 16px system-ui'; ctx.fillStyle = '#a59cd3';
    ctx.fillText('TICKETS', CX, CY + 56);
  }

  let last = performance.now(), lastTick = -1;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (running) {
      const prev = Math.floor(pos);
      pos += speed * dt;
      if (Math.floor(pos / N) > Math.floor((pos - speed * dt) / N)) { laps++; speed = Math.min(48, speed + 1.2); }
      const c = Math.floor(pos);
      if (c !== prev && c !== lastTick) { lastTick = c; if (c % 2 === 0) Sfx.play('tick'); }
    }
    if (blink > 0) blink -= dt;
    draw(now / 1000);
    requestAnimationFrame(loop);
  }
  ui();
  requestAnimationFrame(loop);
})();
