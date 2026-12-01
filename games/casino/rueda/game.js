(() => {
  UI.header('Rueda de la Fortuna');
  const { rand, chipPicker, BetBoard } = Casino;
  const $ = id => document.getElementById(id);

  const TYPES = [
    { m: 1, count: 25, color: '#ffd23f', text: '#2a1800' },
    { m: 2, count: 15, color: '#2563eb', text: '#fff' },
    { m: 5, count: 7, color: '#ff3cac', text: '#fff' },
    { m: 10, count: 4, color: '#16a34a', text: '#fff' },
    { m: 20, count: 2, color: '#7c3aed', text: '#fff' },
    { m: 40, count: 1, color: '#e0193f', text: '#fff' }
  ];
  const N = 54, STEP = Math.PI * 2 / N;

  // Reparte cada tipo de forma uniforme (los más raros primero)
  const segs = new Array(N).fill(null);
  [...TYPES].sort((a, b) => a.count - b.count).forEach((t, ti) => {
    for (let k = 0; k < t.count; k++) {
      let idx = Math.round((k + 0.37 * (ti + 1)) * N / t.count) % N;
      while (segs[idx]) idx = (idx + 1) % N;
      segs[idx] = t;
    }
  });

  // ---------- Apuestas ----------
  const picker = chipPicker($('chips'), { initial: 10 });
  const board = BetBoard(picker, { onChange: ui });
  $('spots').innerHTML = TYPES.map(t => `<div class="bet-spot" data-m="${t.m}" style="border-color:${t.color};background:${t.color}33">${t.m}<small>paga ${t.m}:1</small></div>`).join('');
  $('spots').querySelectorAll('.bet-spot').forEach(el => board.spot(+el.dataset.m, el));

  // ---------- Rueda ----------
  const cv = $('cv'), ctx = cv.getContext('2d');
  const W = cv.width, CX = W / 2, CY = W / 2, R = 240;
  let rot = -Math.PI / 2 - STEP / 2, spinning = false, anim = null, lastSeg = -1, flap = 0, result = null;
  const history = [];

  // Pre-render de la rueda
  const wheel = document.createElement('canvas');
  wheel.width = wheel.height = R * 2 + 20;
  (() => {
    const g = wheel.getContext('2d');
    const c = R + 10;
    for (let i = 0; i < N; i++) {
      const t = segs[i];
      g.beginPath(); g.moveTo(c, c);
      g.arc(c, c, R, i * STEP, (i + 1) * STEP); g.closePath();
      g.fillStyle = t.color; g.fill();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.stroke();
      g.save();
      g.translate(c, c); g.rotate((i + 0.5) * STEP);
      g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillStyle = t.text; g.font = `900 ${t.m >= 10 ? 17 : 19}px system-ui`;
      g.fillText(String(t.m), R - 12, 1);
      g.restore();
    }
    // Clavos del borde
    for (let i = 0; i < N; i++) {
      const a = i * STEP;
      g.beginPath(); g.arc(c + Math.cos(a) * (R - 3), c + Math.sin(a) * (R - 3), 3.5, 0, Math.PI * 2);
      g.fillStyle = '#eee'; g.fill();
    }
    g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.lineWidth = 8; g.strokeStyle = '#ffd23f'; g.stroke();
    g.beginPath(); g.arc(c, c, 80, 0, Math.PI * 2);
    const hub = g.createRadialGradient(c - 20, c - 20, 10, c, c, 80);
    hub.addColorStop(0, '#3a2a7a'); hub.addColorStop(1, '#120a2c');
    g.fillStyle = hub; g.fill();
    g.lineWidth = 5; g.strokeStyle = '#ffd23f'; g.stroke();
  })();

  const segAtPointer = r => {
    let a = (-Math.PI / 2 - r) % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    return Math.floor(a / STEP) % N;
  };

  function spin() {
    if (spinning) return;
    if (board.total() <= 0) { UI.toast('Coloca una apuesta primero', 'err'); Sfx.play('error'); return; }
    board.remember(); board.locked = true;
    spinning = true; result = null;
    document.querySelectorAll('#spots .bet-spot').forEach(e => e.classList.remove('win'));
    const target = rand(N);
    const jitter = (Math.random() - 0.5) * STEP * 0.7;
    const want = -Math.PI / 2 - (target + 0.5) * STEP + jitter;
    let delta = (want - rot) % (Math.PI * 2);
    if (delta < 0) delta += Math.PI * 2;
    anim = { from: rot, to: rot + Math.PI * 2 * 6 + delta, t: 0, dur: 5.5, target };
    $('msg').textContent = '¡Girando!';
    Sfx.play('coin');
    ui();
  }

  function finish(idx) {
    const t = segs[idx];
    const stake = board.amount(t.m);
    const staked = board.total();
    for (const ty of TYPES) board.take(ty.m);
    const ret = stake * (t.m + 1);
    if (ret) Wallet.addChips(ret);
    document.querySelector(`#spots .bet-spot[data-m="${t.m}"]`).classList.add('win');
    const net = ret - staked;
    $('msg').textContent = `Salió el ${t.m} · ${net > 0 ? `¡Ganas ${UI.fmt(net)}!` : net === 0 ? 'Recuperas tu apuesta' : `Pierdes ${UI.fmt(-net)}`}`;
    Sfx.play(net > 0 ? (t.m >= 10 ? 'big' : 'win') : 'lose');
    history.unshift(t);
    if (history.length > 16) history.pop();
    $('hist').innerHTML = history.map(h => `<span style="background:${h.color};color:${h.text}">${h.m}</span>`).join('');
    spinning = false; board.locked = false;
    ui();
  }

  function ui() {
    $('spin').disabled = spinning;
    $('clear').disabled = spinning;
    $('repeat').disabled = spinning || !board.hasLast || board.total() > 0;
  }

  $('spin').onclick = spin;
  $('clear').onclick = () => board.clear();
  $('repeat').onclick = () => board.repeat();
  window.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); spin(); } });

  function draw() {
    ctx.clearRect(0, 0, W, W);
    // Halo
    const halo = ctx.createRadialGradient(CX, CY, R * 0.8, CX, CY, R + 30);
    halo.addColorStop(0, 'rgba(255,210,63,0)'); halo.addColorStop(1, 'rgba(255,210,63,.25)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(CX, CY, R + 30, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(CX, CY); ctx.rotate(rot);
    ctx.drawImage(wheel, -(R + 10), -(R + 10));
    ctx.restore();
    // Centro
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 22px system-ui';
    ctx.fillText(result ? `×${result.m}` : 'GIRA', CX, CY);
    // Lengüeta
    ctx.save();
    ctx.translate(CX, CY - R - 14);
    ctx.rotate(flap * 0.5);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(-14, -12); ctx.lineTo(14, -12); ctx.lineTo(0, 26); ctx.closePath();
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 8;
    ctx.fill();
    ctx.restore();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (anim) {
      anim.t += dt;
      const k = Math.min(1, anim.t / anim.dur);
      const e = 1 - Math.pow(1 - k, 4);
      rot = anim.from + (anim.to - anim.from) * e;
      if (k >= 1) { const tgt = anim.target; anim = null; result = segs[tgt]; finish(tgt); }
    }
    const s = segAtPointer(rot);
    if (s !== lastSeg) { if (spinning) { Sfx.play('tick'); flap = 1; } lastSeg = s; }
    flap = Math.max(0, flap - dt * 8);
    draw();
    requestAnimationFrame(loop);
  }
  ui();
  requestAnimationFrame(loop);
})();
