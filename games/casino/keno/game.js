(() => {
  UI.header('Keno');
  const { rand, shuffle, sleep } = Casino;
  const $ = id => document.getElementById(id);

  // PAYS[nº elegidos][aciertos] = multiplicador
  const PAYS = {
    1: { 1: 3.6 },
    2: { 2: 15 },
    3: { 2: 2, 3: 46 },
    4: { 2: 1, 3: 6, 4: 140 },
    5: { 3: 4, 4: 22, 5: 500 },
    6: { 3: 1, 4: 8, 5: 100, 6: 1800 },
    7: { 3: 1, 4: 3.5, 5: 22, 6: 340, 7: 4500 },
    8: { 4: 2.5, 5: 14, 6: 110, 7: 950, 8: 12000 },
    9: { 4: 1, 5: 6, 6: 50, 7: 300, 8: 3600, 9: 25000 },
    10: { 0: 2, 5: 3.5, 6: 22, 7: 130, 8: 1100, 9: 5500, 10: 55000 }
  };
  const BETS = [1, 5, 10, 25, 50, 100];
  let betIdx = 2, picks = new Set(), busy = false, drawn = new Set();
  const btns = [];

  for (let n = 1; n <= 80; n++) {
    const b = document.createElement('button');
    b.textContent = n;
    b.onclick = () => toggle(n);
    $('grid').appendChild(b);
    btns[n] = b;
  }

  function resetMarks() {
    drawn.clear();
    btns.forEach((b, n) => { if (b) b.classList.remove('drawn', 'hit'); });
    $('nHits').textContent = '–';
  }

  function toggle(n) {
    if (busy) return;
    if (drawn.size) resetMarks();
    if (picks.has(n)) picks.delete(n);
    else if (picks.size < 10) picks.add(n);
    else { UI.toast('Máximo 10 números'); return; }
    Sfx.play('click');
    paint();
  }

  function paint(hits = -1) {
    btns.forEach((b, n) => { if (b) b.classList.toggle('pick', picks.has(n)); });
    $('nPicks').textContent = picks.size;
    $('bet').textContent = BETS[betIdx];
    const pay = PAYS[picks.size] || {};
    $('table').innerHTML = picks.size
      ? Object.entries(pay).sort((a, b) => b[0] - a[0]).map(([h, m]) => `<tr class="${+h === hits ? 'hit' : ''}"><td>${h} aciertos</td><td>${UI.fmt(m)}×</td></tr>`).join('')
      : '<tr><td colspan="2" style="color:var(--muted)">Elige números para ver los premios</td></tr>';
    $('play').disabled = busy || !picks.size;
    $('quick').disabled = $('clear').disabled = busy;
  }

  async function play() {
    if (busy || !picks.size) return;
    const bet = BETS[betIdx];
    if (!Wallet.spendChips(bet)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
    resetMarks();
    busy = true; paint();
    $('msg').textContent = 'Sorteando…';
    const pool = shuffle(Array.from({ length: 80 }, (_, i) => i + 1)).slice(0, 20);
    let hits = 0;
    for (const n of pool) {
      drawn.add(n);
      const b = btns[n];
      b.classList.add(picks.has(n) ? 'hit' : 'drawn', 'pop');
      setTimeout(() => b.classList.remove('pop'), 300);
      if (picks.has(n)) { hits++; Sfx.play('coin'); } else Sfx.play('tick');
      $('nHits').textContent = hits;
      await sleep(120);
    }
    const m = (PAYS[picks.size] || {})[hits] || 0;
    const win = Math.floor(bet * m);
    busy = false;
    paint(hits);
    if (win) {
      Wallet.addChips(win);
      Sfx.play(m >= 20 ? 'big' : 'win');
      $('msg').textContent = `¡${hits} aciertos! Ganas ${UI.fmt(win)} fichas`;
    } else {
      Sfx.play('lose');
      $('msg').textContent = `${hits} aciertos. Sin premio esta vez`;
    }
  }

  $('play').onclick = play;
  $('quick').onclick = () => {
    if (busy) return;
    resetMarks();
    const n = picks.size || 6;
    picks = new Set(shuffle(Array.from({ length: 80 }, (_, i) => i + 1)).slice(0, n));
    Sfx.play('click'); paint();
  };
  $('clear').onclick = () => { if (!busy) { resetMarks(); picks.clear(); paint(); } };
  $('down').onclick = () => { betIdx = Math.max(0, betIdx - 1); paint(); };
  $('up').onclick = () => { betIdx = Math.min(BETS.length - 1, betIdx + 1); paint(); };
  window.addEventListener('keydown', e => { if (e.key === 'Enter') play(); });
  paint();
})();
