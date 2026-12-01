(() => {
  UI.header('Corta la Cuerda');

  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const PR = 22;               // radio del regalo
  const GRAV = 1400;
  const DT = 1 / 60;
  const EMOJI = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

  // ropes: [anclaX, anclaY, largo] · pins: [x, y, radio] · walls: [x1, y1, x2, y2]
  // spikes: [x, y, w, h] · basket: [x centro, y borde, ancho]
  const LEVELS = [
    { name: 'Primer corte', prize: [240, 260], ropes: [[240, 90, 150]], stars: [[240, 380], [240, 470], [240, 560]], basket: [240, 650, 120] },
    { name: 'Dos cuerdas', prize: [240, 250], ropes: [[110, 90, 210], [370, 90, 210]], stars: [[330, 330], [385, 430], [390, 545]], basket: [390, 650, 120] },
    { name: 'Péndulo', prize: [420, 200], ropes: [[240, 110, 202]], stars: [[330, 292], [240, 311], [150, 292]], spikes: [[320, 430, 160, 18]], basket: [90, 650, 120] },
    { name: 'Ancla elástica', prize: [240, 200], ropes: [[240, 80, 110]], pins: [[150, 360, 115]], stars: [[240, 300], [150, 455], [75, 420]], spikes: [[150, 700, 330, 20]], basket: [70, 650, 110] },
    { name: 'Pinchos', prize: [240, 300], ropes: [[60, 120, 256], [420, 120, 256]], stars: [[300, 360], [400, 385], [415, 530]], spikes: [[140, 520, 200, 18]], basket: [410, 650, 120] },
    { name: 'Rampa', prize: [110, 220], ropes: [[110, 80, 140]], walls: [[40, 400, 300, 500]], stars: [[110, 330], [220, 445], [405, 560]], basket: [405, 650, 130] },
    { name: 'Triple', prize: [240, 240], ropes: [[80, 100, 215], [240, 70, 170], [400, 100, 215]], pins: [[390, 430, 125]], stars: [[310, 300], [400, 330], [395, 560]], spikes: [[0, 700, 300, 20]], basket: [400, 650, 120] },
    { name: 'Zigzag', prize: [400, 190], ropes: [[400, 70, 110]], walls: [[470, 320, 190, 390], [30, 470, 300, 560]], stars: [[400, 280], [250, 345], [250, 520]], basket: [400, 665, 130] }
  ];

  // ---------- Progreso guardado ----------
  const PKEY = 'neonArcade.cuerda.v1';
  let progress;
  try { progress = JSON.parse(localStorage.getItem(PKEY)) || {}; } catch (e) { progress = {}; }
  const saveProgress = () => { try { localStorage.setItem(PKEY, JSON.stringify(progress)); } catch (e) { /* */ } };

  // ---------- Estado ----------
  let lvlIdx = 0, L, points, ropes, prize, stars, pins, state, collected, trail = [], winT = 0, popT = 0;

  function makePoint(x, y, pinned = false, im = 1) { return { x, y, ox: x, oy: y, pinned, im }; }

  function addRope(ax, ay, len) {
    const dist = Math.hypot(prize.x - ax, prize.y - ay);
    const n = Math.max(4, Math.round(len / 14));
    const seg = len / n;
    const pts = [makePoint(ax, ay, true, 0)];
    for (let i = 1; i < n; i++) {
      const t = i / n;
      // Si sobra cuerda, la dejamos caer un poco (curva)
      const sag = Math.max(0, len - dist) * Math.sin(Math.PI * t) * 0.5;
      pts.push(makePoint(ax + (prize.x - ax) * t, ay + (prize.y - ay) * t + sag));
    }
    pts.push(prize);
    points.push(...pts.slice(0, -1));
    const cons = [];
    for (let i = 0; i < n; i++) cons.push({ a: pts[i], b: pts[i + 1], len: seg, cut: false });
    ropes.push({ pts, cons });
  }

  function load(i) {
    lvlIdx = i;
    L = LEVELS[i];
    points = []; ropes = []; trail = [];
    prize = makePoint(L.prize[0], L.prize[1], false, 0.35);
    points.push(prize);
    for (const r of L.ropes) addRope(r[0], r[1], r[2]);
    stars = L.stars.map(s => ({ x: s[0], y: s[1], got: false, t: 0 }));
    pins = (L.pins || []).map(p => ({ x: p[0], y: p[1], r: p[2], used: false }));
    collected = 0; state = 'play'; winT = 0; popT = 0;
    ov.hide();
    renderLevels();
    document.getElementById('lvlName').textContent = `Nivel ${i + 1}: ${L.name}`;
    setStatus('Corta las cuerdas para dejar caer el regalo');
  }

  const statusEl = document.getElementById('status');
  const setStatus = t => { statusEl.textContent = t; };

  // ---------- Física (Verlet) ----------
  function step() {
    for (const p of points) {
      if (p.pinned) continue;
      const vx = (p.x - p.ox) * 0.995, vy = (p.y - p.oy) * 0.995;
      p.ox = p.x; p.oy = p.y;
      p.x += vx; p.y += vy + GRAV * DT * DT;
    }
    for (let it = 0; it < 30; it++) {
      for (const r of ropes) for (const c of r.cons) {
        if (c.cut) continue;
        const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y;
        const d = Math.hypot(dx, dy);
        if (d <= c.len || d === 0) continue;   // la cuerda solo tira, no empuja
        const diff = (d - c.len) / d;
        const wsum = c.a.im + c.b.im;
        if (!wsum) continue;
        const ka = c.a.im / wsum, kb = c.b.im / wsum;
        c.a.x += dx * diff * ka; c.a.y += dy * diff * ka;
        c.b.x -= dx * diff * kb; c.b.y -= dy * diff * kb;
      }
    }
    // Paredes laterales para el regalo
    if (prize.x < PR) { const v = prize.x - prize.ox; prize.x = PR; prize.ox = prize.x + v * 0.4; }
    if (prize.x > W - PR) { const v = prize.x - prize.ox; prize.x = W - PR; prize.ox = prize.x + v * 0.4; }
    for (const w of (L.walls || [])) collideSegment(prize, w[0], w[1], w[2], w[3]);
    if (state === 'play') checkEvents();
  }

  function collideSegment(p, x1, y1, x2, y2) {
    const sx = x2 - x1, sy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((p.x - x1) * sx + (p.y - y1) * sy) / (sx * sx + sy * sy)));
    const cx = x1 + sx * t, cy = y1 + sy * t;
    const dx = p.x - cx, dy = p.y - cy;
    const d = Math.hypot(dx, dy);
    if (d >= PR || d === 0) return;
    const nx = dx / d, ny = dy / d;
    p.x = cx + nx * PR; p.y = cy + ny * PR;
    let vx = p.x - p.ox, vy = p.y - p.oy;
    const vn = vx * nx + vy * ny;
    if (vn < 0) { vx -= 1.2 * vn * nx; vy -= 1.2 * vn * ny; }
    p.ox = p.x - vx * 0.995; p.oy = p.y - vy * 0.995;
  }

  function checkEvents() {
    for (const s of stars) {
      if (!s.got && Math.hypot(prize.x - s.x, prize.y - s.y) < PR + 16) {
        s.got = true; collected++;
        Sfx.play('coin');
      }
    }
    for (const p of pins) {
      if (!p.used && Math.hypot(prize.x - p.x, prize.y - p.y) < p.r) {
        p.used = true;
        addRope(p.x, p.y, Math.hypot(prize.x - p.x, prize.y - p.y) * 0.95);
        Sfx.play('grab');
      }
    }
    for (const s of (L.spikes || [])) {
      const cx = Math.max(s[0], Math.min(prize.x, s[0] + s[2]));
      const cy = Math.max(s[1], Math.min(prize.y, s[1] + s[3]));
      if (Math.hypot(prize.x - cx, prize.y - cy) < PR) return lose('¡Pinchazo! El regalo se rompió');
    }
    const [bx, by, bw] = L.basket;
    if (prize.y > by + 8 && prize.y < by + 70 && Math.abs(prize.x - bx) < bw / 2 - 8 && prize.y - prize.oy > 0) return win();
    if (prize.y > H + 60) lose('El regalo se perdió');
  }

  function cutAt(x1, y1, x2, y2) {
    let any = false;
    for (const r of ropes) for (const c of r.cons) {
      if (c.cut) continue;
      if (segIntersect(x1, y1, x2, y2, c.a.x, c.a.y, c.b.x, c.b.y)) { c.cut = true; any = true; }
    }
    if (any) Sfx.play('tick');
    return any;
  }
  function cutNear(x, y) {
    let best = null, bd = 12;
    for (const r of ropes) for (const c of r.cons) {
      if (c.cut) continue;
      const d = distToSeg(x, y, c.a.x, c.a.y, c.b.x, c.b.y);
      if (d < bd) { bd = d; best = c; }
    }
    if (best) { best.cut = true; Sfx.play('tick'); }
  }
  function segIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if (d === 0) return false;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d;
    const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }
  function distToSeg(px, py, x1, y1, x2, y2) {
    const sx = x2 - x1, sy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((px - x1) * sx + (py - y1) * sy) / (sx * sx + sy * sy || 1)));
    return Math.hypot(px - x1 - sx * t, py - y1 - sy * t);
  }

  // ---------- Victoria / derrota ----------
  const ov = UI.overlay(document.getElementById('ov'));
  function win() {
    state = 'win';
    window.Progress && Progress.round();
    const prev = progress[lvlIdx];
    let tickets = 0;
    if (prev == null) tickets += 10;
    const prevStars = prev || 0;
    if (collected > prevStars) tickets += (collected - prevStars) * 5;
    progress[lvlIdx] = Math.max(prevStars, collected);
    saveProgress();
    if (tickets) Wallet.addTickets(tickets);
    Sfx.play(collected === 3 ? 'big' : 'win');
    renderLevels();
    setStatus('¡Regalo entregado!');
    const next = lvlIdx + 1 < LEVELS.length;
    setTimeout(() => ov.show('¡Conseguido!',
      `<span class="result">${'⭐'.repeat(collected)}${'☆'.repeat(3 - collected)}</span><br>${tickets ? `Ganaste <b>${tickets} 🎟️</b>` : 'Sin tickets nuevos (ya lo habías superado)'}`,
      next ? 'Siguiente nivel ▶' : 'Volver al nivel 1',
      () => load(next ? lvlIdx + 1 : 0)), 700);
  }
  function lose(text) {
    state = 'lose';
    window.Progress && Progress.round();
    popT = 0.01;
    Sfx.play('lose');
    setStatus(text);
    setTimeout(() => ov.show('¡Oh no!', text, 'Reintentar ↻', () => load(lvlIdx)), 700);
  }

  // ---------- Interfaz ----------
  function renderLevels() {
    const el = document.getElementById('levels');
    el.innerHTML = LEVELS.map((lv, i) => {
      const s = progress[i];
      const unlocked = i === 0 || progress[i - 1] != null;
      return `<button class="btn ${i === lvlIdx ? 'on' : ''}" data-i="${i}" ${unlocked ? '' : 'disabled'} title="${lv.name}">
        ${unlocked ? i + 1 : '🔒'}<small>${s != null ? '★'.repeat(s) + '☆'.repeat(3 - s) : '&nbsp;'}</small></button>`;
    }).join('');
  }
  document.getElementById('levels').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && !b.disabled) { Sfx.play('click'); load(+b.dataset.i); }
  });
  document.getElementById('restart').onclick = () => { Sfx.play('click'); load(lvlIdx); };
  window.addEventListener('keydown', e => { if (e.key === 'r' || e.key === 'R') load(lvlIdx); });

  let dragging = false, last = null;
  cv.addEventListener('pointerdown', e => {
    if (state !== 'play') return;
    const p = UI.canvasPoint(cv, e);
    dragging = true; last = p;
    cv.setPointerCapture(e.pointerId);
    cutNear(p.x, p.y);
    trail.push({ x: p.x, y: p.y, t: 0 });
  });
  cv.addEventListener('pointermove', e => {
    if (!dragging || state !== 'play') return;
    const p = UI.canvasPoint(cv, e);
    cutAt(last.x, last.y, p.x, p.y);
    trail.push({ x: p.x, y: p.y, t: 0 });
    last = p;
  });
  const stop = () => { dragging = false; };
  cv.addEventListener('pointerup', stop);
  cv.addEventListener('pointercancel', stop);

  // ---------- Dibujo ----------
  function draw(time) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#24135a'); bg.addColorStop(1, '#0d0826');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // Patrón de puntos de fondo
    ctx.fillStyle = 'rgba(255,255,255,.04)';
    for (let y = 20; y < H; y += 40) for (let x = 20 + (y / 40 % 2) * 20; x < W; x += 40) ctx.fillRect(x, y, 3, 3);

    // Canasta
    const [bx, by, bw] = L.basket;
    ctx.save();
    ctx.shadowColor = '#2de2e6'; ctx.shadowBlur = 18;
    ctx.fillStyle = 'rgba(45,226,230,.12)';
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2, by); ctx.lineTo(bx + bw / 2, by);
    ctx.lineTo(bx + bw / 2 - 14, by + 66); ctx.lineTo(bx - bw / 2 + 14, by + 66); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2de2e6'; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(45,226,230,.35)'; ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) { const x = bx - bw / 2 + (bw / 5) * i; ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(bx + (x - bx) * 0.75, by + 66); ctx.stroke(); }

    // Paredes
    for (const w of (L.walls || [])) {
      ctx.strokeStyle = '#9b6bff'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.shadowColor = '#9b6bff'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.lineTo(w[2], w[3]); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    // Pinchos
    for (const s of (L.spikes || [])) {
      ctx.fillStyle = '#ff5a5f';
      const n = Math.max(2, Math.round(s[2] / 16));
      for (let i = 0; i < n; i++) {
        const x = s[0] + (s[2] / n) * i;
        ctx.beginPath(); ctx.moveTo(x, s[1] + s[3]); ctx.lineTo(x + s[2] / n / 2, s[1]); ctx.lineTo(x + s[2] / n, s[1] + s[3]); ctx.fill();
      }
    }
    // Anclajes elásticos
    for (const p of pins) {
      if (!p.used) {
        ctx.setLineDash([6, 8]); ctx.lineDashOffset = -time * 20;
        ctx.strokeStyle = 'rgba(255,210,63,.6)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      bolt(p.x, p.y, '#ffd23f');
    }
    // Estrellas
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';   // los emoji heredan la opacidad del relleno
    for (const s of stars) {
      if (s.got) { s.t += 1 / 60; if (s.t > 0.5) continue; }
      const sc = s.got ? 1 + s.t * 3 : 1 + Math.sin(time * 4 + s.x) * 0.08;
      ctx.globalAlpha = s.got ? 1 - s.t * 2 : 1;
      ctx.font = `${30 * sc}px ${EMOJI}`;
      ctx.fillText('⭐', s.x, s.y);
      ctx.globalAlpha = 1;
    }
    // Cuerdas
    for (const r of ropes) {
      for (const c of r.cons) {
        if (c.cut) continue;
        ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
        ctx.strokeStyle = '#d9a35f'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
      }
      bolt(r.pts[0].x, r.pts[0].y, '#c9c6d8');
    }
    // Regalo
    if (state !== 'lose' || popT < 0.3) {
      const s = state === 'win' ? Math.max(0, 1 - winT * 2) : 1;
      ctx.save();
      ctx.translate(prize.x, prize.y);
      ctx.rotate((prize.x - prize.ox) * 0.03);
      ctx.scale(s, s);
      ctx.shadowColor = '#ff3cac'; ctx.shadowBlur = 20;
      ctx.font = `${PR * 2.1}px ${EMOJI}`;
      ctx.fillText('🎁', 0, 2);
      ctx.restore();
    }
    if (state === 'lose' && popT > 0) {
      ctx.font = `${40 + popT * 80}px ${EMOJI}`;
      ctx.globalAlpha = Math.max(0, 1 - popT * 2);
      ctx.fillText('💥', prize.x, prize.y);
      ctx.globalAlpha = 1;
    }
    // Estela del corte
    if (trail.length > 1) {
      ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i];
        ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.9 - b.t * 3)})`;
        ctx.lineWidth = 4 * Math.max(0.2, 1 - b.t * 3);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    // Contador de estrellas
    ctx.font = `22px ${EMOJI}`; ctx.textAlign = 'left';
    ctx.fillText('⭐'.repeat(collected) + '☆'.repeat(3 - collected), 14, 24);
  }
  function bolt(x, y, color) {
    ctx.fillStyle = '#2a1d4a'; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
  }

  let acc = 0, lastT = performance.now();
  function loop(now) {
    acc += Math.min(0.25, (now - lastT) / 1000);
    lastT = now;
    while (acc >= DT) {
      if (state !== 'lose') step();
      if (state === 'win') winT += DT;
      if (state === 'lose') popT += DT;
      for (const t of trail) t.t += DT;
      trail = trail.filter(t => t.t < 0.35);
      acc -= DT;
    }
    draw(now / 1000);
    requestAnimationFrame(loop);
  }

  // Interfaz de prueba (para comprobar que los niveles se pueden resolver)
  window.__cuerda = {
    load, levels: LEVELS.length,
    cut(ropeIdx) { for (const c of ropes[ropeIdx].cons) { if (!c.cut) { c.cut = true; break; } } },
    cutLast(ropeIdx) { const cs = ropes[ropeIdx].cons; cs[cs.length - 1].cut = true; },
    run(n) { for (let i = 0; i < n && state === 'play'; i++) step(); return this.info(); },
    info() { return { state, collected, x: Math.round(prize.x), y: Math.round(prize.y), vx: Math.round((prize.x - prize.ox) * 60), ropes: ropes.length }; }
  };

  load(0);
  requestAnimationFrame(loop);
})();
