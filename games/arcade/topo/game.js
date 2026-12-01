(() => {
  UI.header('Golpea al Topo');

  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const COST = 10, DURATION = 30;
  const XS = [160, 360, 560], YS = [215, 345, 480], SC = [0.85, 0.93, 1];

  const holes = [];
  YS.forEach((y, r) => XS.forEach(x => holes.push({ x, y, s: SC[r], type: null, h: 0, phase: 'down', t: 0, up: 0 })));

  let state = 'idle', time = 0, score = 0, combo = 0, spawnT = 0;
  let hammer = { x: W / 2, y: H / 2, swing: 0 };
  const popups = [];
  const $ = id => document.getElementById(id);
  const ov = UI.overlay($('ov'));

  function hud() {
    $('score').textContent = score;
    $('best').textContent = Wallet.best('topo');
  }

  function start() {
    if (!Wallet.spendChips(COST)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
    Sfx.play('coin');
    ov.hide();
    state = 'play'; time = 0; score = 0; combo = 0; spawnT = 0.5;
    for (const h of holes) { h.type = null; h.h = 0; h.phase = 'down'; }
    hud();
  }

  function end() {
    state = 'over';
    const tickets = Math.max(0, Math.floor(score / 2));
    if (tickets) Wallet.addTickets(tickets);
    const rec = Wallet.record('topo', score);
    hud();
    Sfx.play(score >= 30 ? 'big' : 'win');
    setTimeout(() => ov.show(rec && score > 0 ? '¡Nuevo récord!' : '¡Tiempo!',
      `<span class="result">${score} puntos</span><br>Ganaste <b>${tickets} 🎟️</b>`,
      `Otra partida (${COST} 🪙)`, start), 500);
  }

  function spawn() {
    const free = holes.filter(h => h.phase === 'down');
    if (!free.length) return;
    const h = free[Math.floor(Math.random() * free.length)];
    const p = Math.min(1, time / DURATION);
    const r = Math.random();
    h.type = r < 0.1 ? 'gold' : r < 0.25 ? 'spiky' : 'mole';
    h.phase = 'rising'; h.t = 0;
    h.up = (1.15 - p * 0.6) * (h.type === 'gold' ? 0.7 : 1);
  }

  function whack(x, y) {
    hammer.swing = 1;
    if (state !== 'play') return;
    let hit = null;
    for (const h of holes) {
      if (h.h < 0.35 || h.phase === 'hit' || h.phase === 'down') continue;
      const top = h.y - 95 * h.s * h.h;
      if (Math.abs(x - h.x) < 58 * h.s && y > top - 10 && y < h.y + 22) { hit = h; break; }
    }
    if (!hit) { combo = 0; Sfx.play('thud'); return; }
    hit.phase = 'hit'; hit.t = 0;
    let pts;
    if (hit.type === 'spiky') { pts = -3; combo = 0; Sfx.play('error'); }
    else {
      combo++;
      pts = hit.type === 'gold' ? 3 : 1;
      if (combo >= 8) pts *= 2;
      Sfx.play(hit.type === 'gold' ? 'coin' : 'grab');
    }
    score = Math.max(0, score + pts);
    popups.push({ x: hit.x, y: hit.y - 100 * hit.s, text: (pts > 0 ? '+' : '') + pts, color: pts > 0 ? (hit.type === 'gold' ? '#ffd23f' : '#3ddc84') : '#ff5a5f', t: 0 });
    hud();
  }

  cv.addEventListener('pointermove', e => { const p = UI.canvasPoint(cv, e); hammer.x = p.x; hammer.y = p.y; });
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    const p = UI.canvasPoint(cv, e);
    hammer.x = p.x; hammer.y = p.y;
    whack(p.x, p.y);
  });
  cv.addEventListener('pointerleave', () => { hammer.x = -100; });

  // ---------- Dibujo ----------
  function drawMole(h) {
    const s = h.s;
    const rise = h.h * 95 * s;
    ctx.save();
    // Recorte: el topo solo se ve por encima del borde del agujero
    ctx.beginPath();
    ctx.rect(h.x - 80 * s, h.y - 140 * s, 160 * s, 140 * s);
    ctx.ellipse(h.x, h.y, 62 * s, 22 * s, 0, 0, Math.PI);
    ctx.clip();
    const cx = h.x, cy = h.y - rise + 52 * s;
    const body = h.type === 'gold' ? '#f5c518' : h.type === 'spiky' ? '#6b4a2b' : '#8a5a3c';
    if (h.type === 'spiky') {
      ctx.fillStyle = '#3b2615';
      for (let i = 0; i < 11; i++) {
        const a = Math.PI + (i / 10) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a - 0.15) * 44 * s, cy - 10 * s + Math.sin(a - 0.15) * 50 * s);
        ctx.lineTo(cx + Math.cos(a) * 68 * s, cy - 10 * s + Math.sin(a) * 74 * s);
        ctx.lineTo(cx + Math.cos(a + 0.15) * 44 * s, cy - 10 * s + Math.sin(a + 0.15) * 50 * s);
        ctx.fill();
      }
    }
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(cx, cy, 46 * s, 62 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = h.type === 'gold' ? '#ffe680' : '#c79a76';
    ctx.beginPath(); ctx.ellipse(cx, cy + 6 * s, 28 * s, 36 * s, 0, 0, Math.PI * 2); ctx.fill();
    // Ojos
    const ey = cy - 26 * s;
    if (h.phase === 'hit') {
      ctx.strokeStyle = '#111'; ctx.lineWidth = 3 * s;
      for (const ex of [-15, 15]) {
        ctx.beginPath();
        ctx.moveTo(cx + (ex - 5) * s, ey - 5 * s); ctx.lineTo(cx + (ex + 5) * s, ey + 5 * s);
        ctx.moveTo(cx + (ex + 5) * s, ey - 5 * s); ctx.lineTo(cx + (ex - 5) * s, ey + 5 * s);
        ctx.stroke();
      }
    } else {
      for (const ex of [-15, 15]) {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + ex * s, ey, 8 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = h.type === 'spiky' ? '#d81b3c' : '#111';
        ctx.beginPath(); ctx.arc(cx + ex * s, ey + 1 * s, 4.5 * s, 0, Math.PI * 2); ctx.fill();
      }
      if (h.type === 'spiky') { // cejas enfadadas
        ctx.strokeStyle = '#111'; ctx.lineWidth = 3 * s;
        ctx.beginPath(); ctx.moveTo(cx - 24 * s, ey - 14 * s); ctx.lineTo(cx - 8 * s, ey - 8 * s);
        ctx.moveTo(cx + 24 * s, ey - 14 * s); ctx.lineTo(cx + 8 * s, ey - 8 * s); ctx.stroke();
      }
    }
    // Nariz y dientes
    ctx.fillStyle = '#ff6b8b'; ctx.beginPath(); ctx.ellipse(cx, cy - 10 * s, 9 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
    if (h.type !== 'spiky') {
      ctx.fillStyle = '#fff'; ctx.fillRect(cx - 6 * s, cy - 3 * s, 5 * s, 8 * s); ctx.fillRect(cx + 1 * s, cy - 3 * s, 5 * s, 8 * s);
    }
    if (h.type === 'gold') { // corona
      ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#a87c00'; ctx.lineWidth = 2;
      ctx.beginPath();
      const ty = cy - 60 * s;
      ctx.moveTo(cx - 22 * s, ty + 14 * s); ctx.lineTo(cx - 22 * s, ty); ctx.lineTo(cx - 11 * s, ty + 8 * s);
      ctx.lineTo(cx, ty - 6 * s); ctx.lineTo(cx + 11 * s, ty + 8 * s); ctx.lineTo(cx + 22 * s, ty); ctx.lineTo(cx + 22 * s, ty + 14 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    if (h.phase === 'hit' && h.type !== 'spiky') {
      ctx.font = `${22 * s}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; ctx.fillStyle = '#fff';
      for (let i = 0; i < 3; i++) {
        const a = h.t * 8 + i * 2.1;
        ctx.fillText('⭐', h.x + Math.cos(a) * 34 * s, h.y - rise - 10 * s + Math.sin(a) * 10 * s);
      }
    }
  }

  function draw() {
    // Césped
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1f6b3a'); g.addColorStop(1, '#0f3d22');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.04)';
    for (let i = 0; i < 80; i++) { const x = (i * 97) % W, y = 100 + (i * 53) % (H - 100); ctx.fillRect(x, y, 3, 8); }
    // Panel superior
    ctx.fillStyle = 'rgba(12,9,32,.85)'; ctx.fillRect(0, 0, W, 64);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 30px system-ui'; ctx.fillStyle = '#ffd23f';
    ctx.fillText(`${score}`, 90, 34);
    ctx.font = '700 12px system-ui'; ctx.fillStyle = '#a59cd3'; ctx.fillText('PUNTOS', 90, 54);
    const left = state === 'play' ? Math.max(0, DURATION - time) : DURATION;
    ctx.font = '900 30px system-ui'; ctx.fillStyle = left < 6 ? '#ff5a5f' : '#fff';
    ctx.fillText(`${Math.ceil(left)}`, W / 2, 34);
    ctx.font = '700 12px system-ui'; ctx.fillStyle = '#a59cd3'; ctx.fillText('SEGUNDOS', W / 2, 54);
    ctx.font = '900 26px system-ui'; ctx.fillStyle = combo >= 8 ? '#ff3cac' : '#2de2e6';
    ctx.fillText(combo >= 8 ? `🔥 x2` : `${combo}`, W - 90, 34);
    ctx.font = '700 12px system-ui'; ctx.fillStyle = '#a59cd3'; ctx.fillText('RACHA', W - 90, 54);
    // Barra de tiempo
    ctx.fillStyle = '#2de2e6'; ctx.fillRect(0, 62, W * (left / DURATION), 3);

    // Agujeros (fondo) y topos
    for (const h of holes) {
      ctx.fillStyle = '#0a1f10';
      ctx.beginPath(); ctx.ellipse(h.x, h.y, 64 * h.s, 24 * h.s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#051208';
      ctx.beginPath(); ctx.ellipse(h.x, h.y + 3 * h.s, 54 * h.s, 18 * h.s, 0, 0, Math.PI * 2); ctx.fill();
      if (h.h > 0.01) drawMole(h);
      // Borde delantero de tierra
      ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 8 * h.s;
      ctx.beginPath(); ctx.ellipse(h.x, h.y, 64 * h.s, 24 * h.s, 0, 0, Math.PI); ctx.stroke();
    }
    // Textos flotantes
    for (const p of popups) {
      ctx.globalAlpha = Math.max(0, 1 - p.t * 1.5);
      ctx.font = '900 28px system-ui'; ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y - p.t * 50);
      ctx.globalAlpha = 1;
    }
    // Martillo
    if (hammer.x > 0) {
      ctx.save();
      ctx.translate(hammer.x + 30, hammer.y + 30);
      ctx.rotate(-0.6 + hammer.swing * -0.9 + 0.9);
      ctx.fillStyle = '#8a5a3c'; ctx.fillRect(-5, -10, 10, 70);
      ctx.fillStyle = '#ff3cac';
      UI.roundRect(ctx, -32, -40, 64, 34, 8); ctx.fill();
      ctx.fillStyle = '#ffd1ea'; ctx.fillRect(-32, -34, 64, 6);
      ctx.restore();
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state === 'play') {
      time += dt;
      spawnT -= dt;
      const p = Math.min(1, time / DURATION);
      if (spawnT <= 0) { spawn(); if (Math.random() < p * 0.4) spawn(); spawnT = 0.85 - p * 0.47; }
      if (time >= DURATION) end();
    }
    for (const h of holes) {
      h.t += dt;
      if (h.phase === 'rising') { h.h = Math.min(1, h.h + dt * 7); if (h.h >= 1) { h.phase = 'up'; h.t = 0; } }
      else if (h.phase === 'up') { if (h.t > h.up) h.phase = 'hiding'; }
      else if (h.phase === 'hiding') {
        h.h = Math.max(0, h.h - dt * 6);
        if (h.h <= 0) { if (h.type !== 'spiky' && state === 'play') combo = 0; h.phase = 'down'; h.type = null; }
      } else if (h.phase === 'hit') {
        if (h.t > 0.35) h.h = Math.max(0, h.h - dt * 8);
        if (h.h <= 0) { h.phase = 'down'; h.type = null; }
      }
    }
    for (let i = popups.length - 1; i >= 0; i--) { popups[i].t += dt; if (popups[i].t > 0.8) popups.splice(i, 1); }
    hammer.swing = Math.max(0, hammer.swing - dt * 6);
    draw();
    requestAnimationFrame(loop);
  }

  hud();
  ov.show('Golpea al Topo', '30 segundos. Los topos dorados valen +3 y los erizos restan 3.', `Jugar (${COST} 🪙)`, start);
  requestAnimationFrame(loop);
})();
