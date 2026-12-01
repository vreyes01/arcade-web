(() => {
  UI.header('Rasca y Gana');
  const { rand, shuffle } = Casino;
  const $ = id => document.getElementById(id);

  const cv = $('cv'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const PRICE = 20;
  const AMOUNTS = [10, 20, 40, 100, 200, 1000, 5000];
  // Probabilidad de cada premio (el resto, sin premio). Retorno ≈ 88 %.
  const ODDS = [[10, 0.15], [20, 0.08], [40, 0.05], [100, 0.025], [200, 0.01], [1000, 0.003], [5000, 0.001]];
  const GX = 60, GY = 110, CW = 160, CH = 92, GAP = 0;

  // Capa plateada que se rasca
  const scratch = document.createElement('canvas');
  scratch.width = W; scratch.height = H;
  const sctx = scratch.getContext('2d');

  let cells = [], winAmount = 0, state = 'idle', cards = 0, won = 0, lastPt = null, checkT = 0;

  function cellRect(i) {
    const c = i % 3, r = Math.floor(i / 3);
    return { x: GX + c * (CW + GAP), y: GY + r * (CH + GAP), w: CW, h: CH };
  }

  function generate() {
    let r = Math.random(), amount = 0;
    for (const [a, p] of ODDS) { if (r < p) { amount = a; break; } r -= p; }
    const vals = [];
    if (amount) vals.push(amount, amount, amount);
    // Relleno: cada cantidad como mucho dos veces (y el premio no se repite más)
    const counts = {};
    if (amount) counts[amount] = 3;
    while (vals.length < 9) {
      const a = AMOUNTS[rand(AMOUNTS.length)];
      if ((counts[a] || 0) >= 2) continue;
      counts[a] = (counts[a] || 0) + 1;
      vals.push(a);
    }
    return { amount, cells: shuffle(vals) };
  }

  function paintScratchLayer() {
    sctx.globalCompositeOperation = 'source-over';
    sctx.clearRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) {
      const r = cellRect(i);
      const g = sctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
      g.addColorStop(0, '#b9b6c9'); g.addColorStop(0.5, '#e9e7f2'); g.addColorStop(1, '#a5a2b8');
      sctx.fillStyle = g;
      sctx.fillRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12);
      sctx.fillStyle = 'rgba(80,70,120,.35)';
      for (let k = 0; k < 40; k++) sctx.fillRect(r.x + 6 + Math.random() * (r.w - 14), r.y + 6 + Math.random() * (r.h - 14), 2, 2);
      sctx.fillStyle = 'rgba(60,50,100,.55)';
      sctx.font = '900 15px system-ui'; sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
      sctx.fillText('RASCA AQUÍ', r.x + r.w / 2, r.y + r.h / 2);
    }
  }

  function buy() {
    if (state === 'scratch') return;
    if (!Wallet.spendChips(PRICE)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
    Sfx.play('coin');
    const g = generate();
    cells = g.cells; winAmount = g.amount;
    paintScratchLayer();
    state = 'scratch';
    cards++; $('nCards').textContent = cards;
    $('msg').textContent = 'Raspa las casillas: ¿encuentras tres iguales?';
    $('buy').disabled = true; $('reveal').disabled = false;
  }

  function scratchAt(x, y) {
    sctx.globalCompositeOperation = 'destination-out';
    sctx.lineCap = 'round'; sctx.lineWidth = 34;
    sctx.beginPath();
    sctx.moveTo(lastPt ? lastPt.x : x, lastPt ? lastPt.y : y);
    sctx.lineTo(x, y);
    sctx.stroke();
    lastPt = { x, y };
    if (Math.random() < 0.25) Sfx.play('tick');
  }

  // Fracción rascada de cada casilla (muestreo de píxeles)
  function cellCleared(i) {
    const r = cellRect(i);
    const d = sctx.getImageData(r.x + 6, r.y + 6, r.w - 12, r.h - 12).data;
    let clear = 0, total = 0;
    for (let k = 3; k < d.length; k += 4 * 23) { total++; if (d[k] < 40) clear++; }
    return clear / total;
  }

  function check() {
    if (state !== 'scratch') return;
    const all = Array.from({ length: 9 }, (_, i) => cellCleared(i));
    if (all.every(f => f > 0.55)) finish();
  }

  function finish() {
    state = 'done';
    sctx.clearRect(0, 0, W, H);
    $('buy').disabled = false; $('reveal').disabled = true;
    if (winAmount) {
      Wallet.addChips(winAmount);
      won += winAmount; $('won').textContent = UI.fmt(won);
      Sfx.play(winAmount >= 200 ? 'big' : 'win');
      $('msg').textContent = `🎉 ¡Tres de ${UI.fmt(winAmount)}! Ganas ${UI.fmt(winAmount)} fichas`;
    } else {
      Sfx.play('lose');
      $('msg').textContent = 'Sin premio. ¡Prueba otra tarjeta!';
    }
  }

  cv.addEventListener('pointerdown', e => {
    if (state !== 'scratch') return;
    cv.setPointerCapture(e.pointerId);
    lastPt = null;
    const p = UI.canvasPoint(cv, e);
    scratchAt(p.x, p.y);
  });
  cv.addEventListener('pointermove', e => {
    if (state !== 'scratch' || !(e.buttons & 1) && e.pointerType === 'mouse') return;
    if (e.pointerType !== 'mouse' && !cv.hasPointerCapture(e.pointerId)) return;
    const p = UI.canvasPoint(cv, e);
    scratchAt(p.x, p.y);
  });
  cv.addEventListener('pointerup', () => { lastPt = null; check(); });
  $('buy').onclick = buy;
  $('reveal').onclick = finish;

  function draw(t) {
    // Tarjeta
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#ff3cac'); g.addColorStop(0.5, '#9b6bff'); g.addColorStop(1, '#2de2e6');
    ctx.fillStyle = '#0c0920'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = g;
    UI.roundRect(ctx, 10, 10, W - 20, H - 20, 22); ctx.fill();
    ctx.fillStyle = 'rgba(12,9,32,.86)';
    UI.roundRect(ctx, 22, 22, W - 44, H - 44, 16); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 34px system-ui';
    ctx.fillStyle = '#ffd23f';
    ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 16;
    ctx.fillText('RASCA Y GANA', W / 2, 62);
    ctx.shadowBlur = 0;
    ctx.font = '600 13px system-ui'; ctx.fillStyle = '#a59cd3';
    ctx.fillText('Tres cantidades iguales = premio', W / 2, 92);
    // Casillas con premios
    for (let i = 0; i < 9; i++) {
      const r = cellRect(i);
      ctx.fillStyle = '#1d1642';
      ctx.fillRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12);
      ctx.strokeStyle = '#2f2668'; ctx.lineWidth = 2;
      ctx.strokeRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12);
      if (cells.length) {
        const v = cells[i];
        const isWin = state === 'done' && v === winAmount;
        if (isWin) { ctx.fillStyle = `rgba(255,210,63,${0.25 + Math.sin(t * 6) * 0.15})`; ctx.fillRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12); }
        ctx.font = '900 30px system-ui';
        ctx.fillStyle = v >= 1000 ? '#ffd23f' : v >= 100 ? '#2de2e6' : '#fff';
        ctx.fillText(UI.fmt(v), r.x + r.w / 2, r.y + r.h / 2 - 6);
        ctx.font = '700 11px system-ui'; ctx.fillStyle = '#a59cd3';
        ctx.fillText('FICHAS', r.x + r.w / 2, r.y + r.h / 2 + 20);
      }
    }
    if (state === 'scratch') ctx.drawImage(scratch, 0, 0);
    if (state === 'idle') {
      ctx.fillStyle = 'rgba(12,9,32,.6)'; ctx.fillRect(GX, GY, CW * 3, CH * 3);
      ctx.font = '800 20px system-ui'; ctx.fillStyle = '#fff';
      ctx.fillText('Compra una tarjeta', W / 2, GY + CH * 1.5);
    }
  }

  function loop(now) {
    checkT += 1;
    if (state === 'scratch' && checkT % 30 === 0) check();
    draw(now / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
