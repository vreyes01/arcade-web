(() => {
  UI.header('Baccarat');
  const { Shoe, cardEl, chipPicker, BetBoard, sleep } = Casino;
  const $ = id => document.getElementById(id);

  const shoe = Shoe(8);
  const picker = chipPicker($('chips'), { initial: 10 });
  const board = BetBoard(picker, { onChange: ui });
  board.spot('P', $('sP')); board.spot('T', $('sT')); board.spot('B', $('sB'));

  let busy = false, done = false;
  const history = [];
  const pts = cards => cards.reduce((a, c) => a + (c.v >= 10 ? 0 : c.v), 0) % 10;

  function ui() {
    $('deal').disabled = busy;
    $('clear').disabled = busy;
    $('repeat').disabled = busy || !board.hasLast || board.total() > 0;
  }

  function clearTable() {
    $('pHand').innerHTML = ''; $('bHand').innerHTML = '';
    $('pT').textContent = '–'; $('bT').textContent = '–';
    ['sP', 'sT', 'sB'].forEach(id => $(id).classList.remove('win'));
    done = false;
  }

  async function give(hand, el, totalEl, c) {
    hand.push(c);
    el.appendChild(cardEl(c));
    totalEl.textContent = pts(hand);
    Sfx.play('click');
    await sleep(420);
  }

  async function deal() {
    if (busy) return;
    if (board.total() <= 0) { UI.toast('Coloca una apuesta primero', 'err'); Sfx.play('error'); return; }
    if (done) clearTable();
    busy = true; board.locked = true; board.remember(); ui();
    $('msg').textContent = '';
    const P = [], B = [];
    const pe = $('pHand'), be = $('bHand'), pt = $('pT'), bt = $('bT');
    await give(P, pe, pt, shoe.draw());
    await give(B, be, bt, shoe.draw());
    await give(P, pe, pt, shoe.draw());
    await give(B, be, bt, shoe.draw());

    let p = pts(P), b = pts(B);
    if (p < 8 && b < 8) {
      let p3 = null;
      if (p <= 5) { p3 = shoe.draw(); await give(P, pe, pt, p3); }
      b = pts(B);
      let bankDraws;
      if (p3 === null) bankDraws = b <= 5;
      else {
        const v = p3.v >= 10 ? 0 : p3.v;
        bankDraws = b <= 2 || (b === 3 && v !== 8) || (b === 4 && v >= 2 && v <= 7) ||
          (b === 5 && v >= 4 && v <= 7) || (b === 6 && (v === 6 || v === 7));
      }
      if (bankDraws) await give(B, be, bt, shoe.draw());
    }
    p = pts(P); b = pts(B);
    const winner = p > b ? 'P' : b > p ? 'B' : 'T';
    settle(winner, p, b);
  }

  function settle(w, p, b) {
    const staked = board.total();
    let ret = 0;
    const sP = board.take('P'), sB = board.take('B'), sT = board.take('T');
    if (w === 'P') ret += sP * 2;
    if (w === 'B') ret += sB * 1.95;
    if (w === 'T') ret += sT * 9 + sP + sB;
    ret = Math.floor(ret);
    if (ret) Wallet.addChips(ret);
    $({ P: 'sP', B: 'sB', T: 'sT' }[w]).classList.add('win');
    const name = { P: 'Gana el Jugador', B: 'Gana la Banca', T: 'Empate' }[w];
    const net = ret - staked;
    $('msg').textContent = `${name} (${p} a ${b}) · ${net > 0 ? `+${UI.fmt(net)}` : net === 0 ? '±0' : UI.fmt(net)} fichas`;
    Sfx.play(net > 0 ? 'win' : net < 0 ? 'lose' : 'click');
    history.unshift(w);
    if (history.length > 30) history.pop();
    $('hist').innerHTML = history.map(h => `<span style="background:${h === 'P' ? '#2563eb' : h === 'B' ? '#e0193f' : '#16a34a'}">${h === 'P' ? 'J' : h}</span>`).join('');
    busy = false; done = true; board.locked = false; ui();
  }

  $('deal').onclick = deal;
  $('clear').onclick = () => { board.clear(); ui(); };
  $('repeat').onclick = () => { if (done) clearTable(); board.repeat(); ui(); };
  ['sP', 'sT', 'sB'].forEach(id => $(id).addEventListener('click', () => { if (done && !busy) clearTable(); }, true));
  window.addEventListener('keydown', e => { if (e.key === 'Enter') deal(); });
  ui();
})();
