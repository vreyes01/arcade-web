(() => {
  UI.header('Hi-Lo');
  const { newDeck, cardEl } = Casino;
  const $ = id => document.getElementById(id);

  const BETS = [5, 10, 25, 50, 100, 250];
  const EDGE = 0.96;                 // ventaja de la casa del 4 %
  let betIdx = 1, playing = false, pot = 0, current = null, skips = 2, deck = [];

  // Baraja "infinita": cada carta se saca de una baraja nueva para que las probabilidades sean fijas.
  const drawCard = () => { if (deck.length < 10) deck = newDeck(2); return deck.pop(); };
  const pHi = v => (13 - v) / 13;
  const pLo = v => (v - 1) / 13;
  const mult = p => p > 0 ? Math.floor((EDGE / p) * 100) / 100 : 0;

  function show(card) {
    const wrap = $('card');
    wrap.innerHTML = '';
    const el = cardEl(card);
    el.classList.add('big');
    wrap.appendChild(el);
  }
  function addTrail(card) {
    const el = cardEl(card);
    el.classList.remove('deal');
    $('trail').appendChild(el);
  }

  function ui() {
    const v = current ? current.v : 0;
    $('bet').textContent = BETS[betIdx];
    $('pot').textContent = UI.fmt(Math.floor(pot));
    $('hi').disabled = !playing || pHi(v) === 0;
    $('lo').disabled = !playing || pLo(v) === 0;
    $('hiM').textContent = playing && pHi(v) ? `×${mult(pHi(v)).toFixed(2)} · ${Math.round(pHi(v) * 100)} %` : '–';
    $('loM').textContent = playing && pLo(v) ? `×${mult(pLo(v)).toFixed(2)} · ${Math.round(pLo(v) * 100)} %` : '–';
    $('start').disabled = playing;
    $('cash').disabled = !playing;
    $('cash').textContent = playing ? `💰 Cobrar ${UI.fmt(Math.floor(pot))}` : '💰 Cobrar';
    $('skip').disabled = !playing || skips <= 0;
    $('skip').textContent = `Saltar carta (quedan ${skips})`;
    $('down').disabled = $('up').disabled = playing;
  }

  function start() {
    const bet = BETS[betIdx];
    if (!Wallet.spendChips(bet)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
    Sfx.play('coin');
    playing = true; pot = bet; skips = 2;
    $('trail').innerHTML = '';
    current = drawCard();
    show(current);
    $('msg').textContent = '¿La siguiente será mayor o menor?';
    ui();
  }

  function guess(dir) {
    if (!playing) return;
    const p = dir === 'hi' ? pHi(current.v) : pLo(current.v);
    if (!p) return;
    const m = mult(p);
    const next = drawCard();
    addTrail(current);
    const ok = dir === 'hi' ? next.v > current.v : next.v < current.v;
    const same = next.v === current.v;
    current = next;
    show(next);
    if (ok) {
      pot *= m;
      Sfx.play('coin');
      $('msg').textContent = `¡Acierto! ×${m.toFixed(2)}`;
    } else {
      Sfx.play('lose');
      $('msg').textContent = same ? 'Misma carta: pierdes el bote' : 'Fallaste: pierdes el bote';
      pot = 0; playing = false;
    }
    ui();
  }

  function cash() {
    if (!playing) return;
    const win = Math.floor(pot);
    Wallet.addChips(win);
    Sfx.play(win >= BETS[betIdx] * 5 ? 'big' : 'win');
    $('msg').textContent = `Cobraste ${UI.fmt(win)} fichas 🎉`;
    Wallet.record('hilo', win);
    playing = false; pot = 0;
    ui();
  }

  function skip() {
    if (!playing || skips <= 0) return;
    skips--;
    addTrail(current);
    current = drawCard();
    show(current);
    Sfx.play('click');
    ui();
  }

  $('start').onclick = start;
  $('hi').onclick = () => guess('hi');
  $('lo').onclick = () => guess('lo');
  $('cash').onclick = cash;
  $('skip').onclick = skip;
  $('down').onclick = () => { betIdx = Math.max(0, betIdx - 1); ui(); };
  $('up').onclick = () => { betIdx = Math.min(BETS.length - 1, betIdx + 1); ui(); };
  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') { e.preventDefault(); guess('hi'); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); guess('lo'); }
    else if (e.key === 'c' || e.key === 'C') cash();
    else if (e.key === 'Enter' && !playing) start();
  });
  ui();
})();
