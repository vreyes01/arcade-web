(() => {
  UI.header('Tragamonedas Clásica');

  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

  // Símbolos: w = peso (frecuencia), p = pago por tres iguales en una línea.
  const SYMS = [
    { s: '🍒', w: 24, p: 10 },
    { s: '🍋', w: 20, p: 15 },
    { s: '🍊', w: 18, p: 20 },
    { s: '🍇', w: 14, p: 30 },
    { s: '🔔', w: 10, p: 50 },
    { s: '⭐', w: 7, p: 100 },
    { s: '💎', w: 4, p: 250 },
    { s: '7️⃣', w: 3, p: 500 }
  ];
  const TOTAL_W = SYMS.reduce((a, s) => a + s.w, 0);
  const CHERRY = SYMS[0];
  const randomSym = () => {
    let r = Math.random() * TOTAL_W;
    for (const s of SYMS) if ((r -= s.w) < 0) return s;
    return SYMS[0];
  };

  // Filas por rodillo para cada línea (0 = arriba).
  const LINES = [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]];
  const LINE_COLORS = ['#ffd23f', '#ff3cac', '#2de2e6', '#3ddc84', '#b48cff'];
  const BETS = [1, 2, 5, 10, 25, 50];

  const REEL_W = 150, CELL = 110, GAP = 18;
  const OX = (W - (REEL_W * 3 + GAP * 2)) / 2;
  const OY = (H - CELL * 3) / 2;

  // Cada rodillo es una tira de símbolos; "pos" es el índice (con decimales) de la tira.
  // La fila r muestra syms[floor(pos) + 2 - r], así que al crecer pos los símbolos bajan.
  const reels = [0, 1, 2].map(() => ({
    syms: [randomSym(), randomSym(), randomSym(), randomSym()],
    pos: 0, from: 0, to: 0, start: 0, dur: 0, spinning: false, lastTick: 0
  }));

  let betIdx = 0, lines = 5, spinning = false, auto = false;
  let wins = [], lastWin = 0;

  const $ = id => document.getElementById(id);
  const statusEl = $('status');

  // ---------- Tabla de premios ----------
  $('paytable').innerHTML = SYMS.slice().reverse()
    .map(s => `<tr><td class="sym">${s.s}${s.s}${s.s}</td><td>${s.p}×</td></tr>`).join('') +
    `<tr><td class="sym">🍒🍒 ·</td><td>4×</td></tr><tr><td class="sym">🍒 · ·</td><td>1×</td></tr>`;

  function updateUI() {
    const bet = BETS[betIdx];
    $('bet').value = bet; $('bet').textContent = bet;
    $('lines').value = lines; $('lines').textContent = lines;
    $('total').textContent = UI.fmt(bet * lines);
    $('win').textContent = UI.fmt(lastWin);
    $('spin').disabled = spinning;
    ['betDown', 'betUp', 'linesDown', 'linesUp'].forEach(id => { $(id).disabled = spinning; });
    $('auto').textContent = `🔁 Giro automático: ${auto ? 'SÍ' : 'NO'}`;
    $('auto').classList.toggle('active', auto);
  }

  $('betDown').onclick = () => { betIdx = Math.max(0, betIdx - 1); Sfx.play('click'); updateUI(); };
  $('betUp').onclick = () => { betIdx = Math.min(BETS.length - 1, betIdx + 1); Sfx.play('click'); updateUI(); };
  $('linesDown').onclick = () => { lines = Math.max(1, lines - 1); Sfx.play('click'); updateUI(); };
  $('linesUp').onclick = () => { lines = Math.min(5, lines + 1); Sfx.play('click'); updateUI(); };
  $('spin').onclick = spin;
  $('auto').onclick = () => {
    auto = !auto; updateUI();
    if (auto && !spinning) spin();
  };
  window.addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); spin(); }
  });

  // ---------- Lógica ----------
  function spin() {
    if (spinning) return;
    const bet = BETS[betIdx];
    if (!Wallet.spendChips(bet * lines)) {
      UI.toast('No tienes fichas suficientes', 'err');
      Sfx.play('error');
      auto = false; updateUI();
      return;
    }
    spinning = true; wins = []; lastWin = 0;
    statusEl.textContent = '¡Girando!';
    Sfx.play('coin');
    const now = performance.now();
    reels.forEach((rl, i) => {
      const n = 22 + i * 7;
      for (let k = 0; k < n; k++) rl.syms.push(randomSym());
      rl.from = rl.pos; rl.to = rl.pos + n;
      rl.start = now; rl.dur = 1000 + i * 380;
      rl.spinning = true; rl.lastTick = Math.floor(rl.pos);
    });
    updateUI();
  }

  // Desacelera con un pequeño rebote al final (máx. 0,3 símbolos de exceso).
  function reelEase(t) {
    const over = 0.3;
    if (t < 0.85) { const u = t / 0.85; return { k: 1 - Math.pow(1 - u, 3), over }; }
    const u = (t - 0.85) / 0.15;
    return { k: 1, over: over * (1 - u * u) };
  }

  function grid() {
    return reels.map(rl => [0, 1, 2].map(r => rl.syms[Math.floor(rl.pos) + 2 - r]));
  }

  function evaluate() {
    const g = grid();
    const bet = BETS[betIdx];
    let total = 0;
    wins = [];
    for (let l = 0; l < lines; l++) {
      const s = LINES[l].map((row, reel) => g[reel][row]);
      let mult = 0, count = 0;
      if (s[0] === s[1] && s[1] === s[2]) { mult = s[0].p; count = 3; }
      else if (s[0] === CHERRY && s[1] === CHERRY) { mult = 4; count = 2; }
      else if (s[0] === CHERRY) { mult = 1; count = 1; }
      if (mult) { total += mult * bet; wins.push({ l, count, amt: mult * bet }); }
    }
    lastWin = total;
    if (total > 0) {
      Wallet.addChips(total);
      const big = total >= bet * lines * 10;
      Sfx.play(big ? 'big' : 'win');
      statusEl.textContent = big ? `🎉 ¡GRAN PREMIO! +${UI.fmt(total)} fichas` : `¡Ganaste ${UI.fmt(total)} fichas!`;
      if (Wallet.record('tragamonedas', total) && big) UI.toast('¡Nuevo récord de premio!', 'win');
    } else {
      statusEl.textContent = 'Sin premio… ¡otra vez!';
    }
    updateUI();
    if (auto) setTimeout(() => { if (auto && !spinning) spin(); }, total ? 1400 : 550);
  }

  function update(now) {
    for (const rl of reels) {
      if (!rl.spinning) continue;
      const t = Math.min(1, (now - rl.start) / rl.dur);
      const e = reelEase(t);
      rl.pos = rl.from + (rl.to - rl.from) * e.k + (e.k === 1 ? e.over : e.over * e.k);
      const f = Math.floor(rl.pos);
      if (f !== rl.lastTick && t < 0.85) { rl.lastTick = f; Sfx.play('tick'); }
      if (t >= 1) {
        rl.syms = rl.syms.slice(rl.to);
        rl.pos = 0; rl.from = 0; rl.to = 0;
        rl.spinning = false;
        Sfx.play('thud');
      }
    }
    if (spinning && reels.every(r => !r.spinning)) { spinning = false; evaluate(); }
  }

  // ---------- Dibujo ----------
  const lineY = (row) => OY + row * CELL + CELL / 2;
  const reelX = (i) => OX + i * (REEL_W + GAP);
  // Marcadores laterales: posición vertical de cada número de línea.
  const MARK_Y = [lineY(1), lineY(0), lineY(2), lineY(0) + 30, lineY(2) - 30];

  function draw(now) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#3a1260'); bg.addColorStop(1, '#14072a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Bombillas del marco
    const n = 26;
    for (let i = 0; i < n; i++) {
      const on = (Math.floor(now / (spinning ? 90 : 400)) + i) % 3 === 0;
      const x = 20 + (i / (n - 1)) * (W - 40);
      for (const y of [16, H - 16]) {
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = on ? '#ffd23f' : '#5b3a10';
        ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = on ? 12 : 0;
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    reels.forEach((rl, i) => {
      const x = reelX(i);
      ctx.save();
      UI.roundRect(ctx, x, OY, REEL_W, CELL * 3, 14);
      ctx.clip();
      const rg = ctx.createLinearGradient(x, 0, x + REEL_W, 0);
      rg.addColorStop(0, '#cfc8dc'); rg.addColorStop(0.5, '#ffffff'); rg.addColorStop(1, '#cfc8dc');
      ctx.fillStyle = rg;
      ctx.fillRect(x, OY, REEL_W, CELL * 3);

      const f = Math.floor(rl.pos), frac = rl.pos - f;
      ctx.font = `76px ${EMOJI_FONT}`;
      const fast = rl.spinning && (performance.now() - rl.start) / rl.dur < 0.6;
      for (let r = -1; r <= 2; r++) {
        const sym = rl.syms[f + 2 - r];
        if (!sym) continue;
        const y = OY + (r + frac) * CELL + CELL / 2;
        if (fast) {
          // Estela de movimiento
          ctx.globalAlpha = 0.25; ctx.fillText(sym.s, x + REEL_W / 2, y - 18);
          ctx.globalAlpha = 0.6;
        }
        ctx.fillText(sym.s, x + REEL_W / 2, y + 4);
        ctx.globalAlpha = 1;
      }
      const sh = ctx.createLinearGradient(0, OY, 0, OY + CELL * 3);
      sh.addColorStop(0, 'rgba(20,0,40,.55)'); sh.addColorStop(0.2, 'rgba(20,0,40,0)');
      sh.addColorStop(0.8, 'rgba(20,0,40,0)'); sh.addColorStop(1, 'rgba(20,0,40,.55)');
      ctx.fillStyle = sh;
      ctx.fillRect(x, OY, REEL_W, CELL * 3);
      ctx.restore();

      UI.roundRect(ctx, x, OY, REEL_W, CELL * 3, 14);
      ctx.lineWidth = 4; ctx.strokeStyle = '#ffcf4a';
      ctx.stroke();
    });

    // Marcadores de línea
    ctx.font = 'bold 15px system-ui, sans-serif';
    for (let l = 0; l < 5; l++) {
      const active = l < lines;
      for (const mx of [OX - 22, W - OX + 22]) {
        ctx.beginPath(); ctx.arc(mx, MARK_Y[l], 13, 0, Math.PI * 2);
        ctx.fillStyle = active ? LINE_COLORS[l] : '#2a1d4a';
        ctx.fill();
        ctx.fillStyle = active ? '#14072a' : '#6d5d99';
        ctx.fillText(String(l + 1), mx, MARK_Y[l] + 1);
      }
    }

    // Líneas ganadoras parpadeantes
    if (!spinning && wins.length) {
      const blink = Math.floor(now / 350) % 2 === 0;
      for (const w of wins) {
        const L = LINES[w.l];
        ctx.strokeStyle = LINE_COLORS[w.l];
        ctx.globalAlpha = blink ? 0.95 : 0.45;
        ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.shadowColor = LINE_COLORS[w.l]; ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(OX - 8, lineY(L[0]));
        L.forEach((row, i) => ctx.lineTo(reelX(i) + REEL_W / 2, lineY(row)));
        ctx.lineTo(W - OX + 8, lineY(L[2]));
        ctx.stroke();
        // Recuadro en las celdas que pagan
        for (let i = 0; i < w.count; i++) {
          UI.roundRect(ctx, reelX(i) + 6, OY + L[i] * CELL + 6, REEL_W - 12, CELL - 12, 10);
          ctx.lineWidth = 4; ctx.stroke();
        }
        ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      }
    }
  }

  function loop(now) {
    update(now);
    draw(now);
    requestAnimationFrame(loop);
  }
  updateUI();
  requestAnimationFrame(loop);
})();
