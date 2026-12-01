(() => {
  UI.header('Video Póker');
  const { newDeck, cardEl, flip, sleep } = Casino;
  const $ = id => document.getElementById(id);

  const PAY = [
    ['Escalera real', 800], ['Escalera de color', 50], ['Póker', 25], ['Full', 9],
    ['Color', 6], ['Escalera', 4], ['Trío', 3], ['Doble pareja', 2], ['Jotas o mejor', 1]
  ];
  const BETS = [1, 5, 10, 25, 50, 100];
  let betIdx = 2, state = 'idle', deck, hand = [], held = [], els = [];

  $('pay').innerHTML = PAY.map(([n, m], i) => `<tr data-i="${i}"><td>${n}</td><td>${m}×</td></tr>`).join('');

  // Devuelve el índice de PAY o -1
  function evaluate(cards) {
    const vals = cards.map(c => c.v).sort((a, b) => a - b);
    const counts = {};
    vals.forEach(v => { counts[v] = (counts[v] || 0) + 1; });
    const groups = Object.entries(counts).map(([v, n]) => ({ v: +v, n })).sort((a, b) => b.n - a.n || b.v - a.v);
    const flush = cards.every(c => c.s === cards[0].s);
    const uniq = groups.length === 5;
    const wheel = vals.join() === '1,2,3,4,5';
    const royalVals = vals.join() === '1,10,11,12,13';
    const straight = uniq && (vals[4] - vals[0] === 4 || wheel || royalVals);
    if (flush && royalVals) return 0;
    if (flush && straight) return 1;
    if (groups[0].n === 4) return 2;
    if (groups[0].n === 3 && groups[1].n === 2) return 3;
    if (flush) return 4;
    if (straight) return 5;
    if (groups[0].n === 3) return 6;
    if (groups[0].n === 2 && groups[1].n === 2) return 7;
    if (groups[0].n === 2 && (groups[0].v >= 11 || groups[0].v === 1)) return 8;
    return -1;
  }

  function highlight(i) {
    document.querySelectorAll('#pay tr').forEach(tr => tr.classList.toggle('hit', +tr.dataset.i === i));
  }

  function render(newIdx = []) {
    const h = $('hand');
    h.innerHTML = '';
    els = hand.map((c, i) => {
      const el = cardEl(c, newIdx.includes(i));
      el.classList.add('sel');
      if (!newIdx.includes(i)) el.classList.remove('deal');
      if (held[i]) el.classList.add('held');
      el.addEventListener('click', () => toggle(i));
      h.appendChild(el);
      return el;
    });
  }

  function toggle(i) {
    if (state !== 'hold') return;
    held[i] = !held[i];
    els[i].classList.toggle('held', held[i]);
    Sfx.play('click');
  }

  function ui() {
    const bet = BETS[betIdx];
    $('bet').textContent = bet; $('betV').textContent = bet;
    $('go').textContent = state === 'hold' ? 'CAMBIAR' : 'REPARTIR';
    $('down').disabled = $('up').disabled = state === 'hold' || state === 'busy';
    $('go').disabled = state === 'busy';
  }

  async function go() {
    if (state === 'busy') return;
    if (state === 'idle') {
      const bet = BETS[betIdx];
      if (!Wallet.spendChips(bet)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
      state = 'busy'; ui();
      deck = newDeck(1);
      hand = Array.from({ length: 5 }, () => deck.pop());
      held = [false, false, false, false, false];
      $('winV').textContent = 0;
      render([0, 1, 2, 3, 4]);
      for (let i = 0; i < 5; i++) { await sleep(110); flip(els[i], true); Sfx.play('click'); }
      const pre = evaluate(hand);
      highlight(pre);
      $('msg').textContent = pre >= 0 ? `Tienes: ${PAY[pre][0]}` : 'Elige qué cartas retener';
      state = 'hold'; ui();
    } else if (state === 'hold') {
      state = 'busy'; ui();
      const changed = [];
      hand = hand.map((c, i) => { if (held[i]) return c; changed.push(i); return deck.pop(); });
      held = held.map(() => false);
      render(changed);
      for (const i of changed) { await sleep(130); flip(els[i], true); Sfx.play('click'); }
      const r = evaluate(hand);
      highlight(r);
      if (r >= 0) {
        const win = BETS[betIdx] * PAY[r][1];
        Wallet.addChips(win);
        $('winV').textContent = UI.fmt(win);
        $('msg').textContent = `¡${PAY[r][0]}! Ganas ${UI.fmt(win)} fichas`;
        Sfx.play(PAY[r][1] >= 9 ? 'big' : 'win');
        els.forEach(el => el.classList.add('win'));
      } else {
        $('msg').textContent = 'Sin premio. ¡Otra mano!';
        Sfx.play('lose');
      }
      state = 'idle'; ui();
    }
  }

  $('go').onclick = go;
  $('down').onclick = () => { betIdx = Math.max(0, betIdx - 1); Sfx.play('click'); ui(); };
  $('up').onclick = () => { betIdx = Math.min(BETS.length - 1, betIdx + 1); Sfx.play('click'); ui(); };
  window.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    if (/^[1-5]$/.test(e.key)) toggle(+e.key - 1);
  });

  // Mano de muestra boca abajo
  hand = newDeck(1).slice(0, 5);
  render([0, 1, 2, 3, 4]);
  ui();
  window.__vp = { evaluate };
})();
