(() => {
  UI.header('Blackjack 21');
  const { Shoe, cardEl, flip, chipPicker, BetBoard, sleep } = Casino;
  const $ = id => document.getElementById(id);

  const shoe = Shoe(6);
  const picker = chipPicker($('chips'), { initial: 10 });
  const board = BetBoard(picker);
  board.spot('main', $('spot'));

  let state = 'bet';        // bet | play | dealer | done
  let dealer = { cards: [], els: [] };
  let hands = [];           // { cards, bet, el, done, doubled, fromSplit, result }
  let active = 0;

  const cardVal = c => c.v > 10 ? 10 : c.v;
  function score(cards) {
    let t = 0, aces = 0;
    for (const c of cards) { let v = cardVal(c); if (v === 1) { aces++; v = 11; } t += v; }
    while (t > 21 && aces) { t -= 10; aces--; }
    return { total: t, soft: aces > 0 };
  }
  const isBJ = h => h.cards.length === 2 && score(h.cards).total === 21 && !h.fromSplit;

  // ---------- Render ----------
  function renderHands() {
    const wrap = $('hands');
    wrap.innerHTML = '';
    hands.forEach((h, i) => {
      const box = document.createElement('div');
      box.className = 'hand-box';
      const s = score(h.cards);
      const res = h.result ? `<span class="badge-res ${h.result.cls}">${h.result.text}</span>` : '';
      box.innerHTML = `<div class="label">${hands.length > 1 ? `Mano ${i + 1} · ` : 'Tú · '}${UI.fmt(h.bet)} 🪙<span class="total">${s.soft && s.total < 21 ? `${s.total - 10}/${s.total}` : s.total}</span></div>`;
      const hd = document.createElement('div');
      hd.className = 'hand' + (state === 'play' && i === active && hands.length > 1 ? ' active' : '');
      h.cards.forEach((c, k) => {
        const el = cardEl(c);
        if (k < h.shown) el.classList.remove('deal');
        hd.appendChild(el);
      });
      h.shown = h.cards.length;
      box.appendChild(hd);
      if (res) box.insertAdjacentHTML('beforeend', res);
      wrap.appendChild(box);
    });
  }
  function dealerCard(c, faceDown = false) {
    dealer.cards.push(c);
    const el = cardEl(c, faceDown);
    dealer.els.push(el);
    $('dealer').appendChild(el);
    Sfx.play('click');
    updateDealerTotal();
  }
  function updateDealerTotal(full = false) {
    const t = $('dTotal');
    const visible = full ? dealer.cards : dealer.cards.filter((_, i) => !dealer.els[i].classList.contains('down'));
    if (!visible.length) { t.hidden = true; return; }
    t.hidden = false;
    t.textContent = score(visible).total;
  }

  function updateButtons() {
    const h = hands[active];
    const playing = state === 'play' && h;
    $('actions').hidden = !playing;
    $('deal').disabled = state === 'play' || state === 'dealer';
    $('clear').disabled = state !== 'bet' && state !== 'done';
    $('repeat').disabled = !(state === 'bet' || state === 'done') || !board.hasLast || board.total() > 0;
    $('spot').style.display = state === 'play' || state === 'dealer' ? 'none' : '';
    if (!playing) return;
    const two = h.cards.length === 2;
    $('double').disabled = !two || Wallet.chips < h.bet;
    $('split').disabled = !(two && hands.length === 1 && cardVal(h.cards[0]) === cardVal(h.cards[1]) && Wallet.chips >= h.bet);
  }
  const msg = t => { $('msg').textContent = t; };

  // ---------- Flujo ----------
  async function deal() {
    if (state === 'done') resetTable();
    const bet = board.total();
    if (bet <= 0) { UI.toast('Coloca una apuesta primero', 'err'); Sfx.play('error'); return; }
    board.remember();
    board.take('main');
    board.locked = true;
    state = 'play'; active = 0;
    hands = [{ cards: [], bet, shown: 0 }];
    msg('');
    updateButtons();
    hands[0].cards.push(shoe.draw()); renderHands(); Sfx.play('click'); await sleep(280);
    dealerCard(shoe.draw()); await sleep(280);
    hands[0].cards.push(shoe.draw()); renderHands(); Sfx.play('click'); await sleep(280);
    dealerCard(shoe.draw(), true); await sleep(300);

    const up = cardVal(dealer.cards[0]);
    const dealerBJ = score(dealer.cards).total === 21;
    if (isBJ(hands[0]) || ((up === 1 || up === 10) && dealerBJ)) {
      await revealDealer();
      return settle();
    }
    msg('¿Pides carta o te plantas?');
    updateButtons();
  }

  async function hit() {
    if (state !== 'play') return;
    const h = hands[active];
    h.cards.push(shoe.draw());
    Sfx.play('click');
    renderHands();
    const t = score(h.cards).total;
    if (t > 21) { Sfx.play('lose'); h.result = { text: 'Te pasaste', cls: 'lose' }; h.busted = true; await sleep(450); nextHand(); }
    else if (t === 21) { await sleep(300); nextHand(); }
    else updateButtons();
  }
  function stand() { if (state === 'play') nextHand(); }
  async function double() {
    if (state !== 'play') return;
    const h = hands[active];
    if (h.cards.length !== 2 || !Wallet.spendChips(h.bet)) return;
    h.bet *= 2; h.doubled = true;
    Sfx.play('coin');
    h.cards.push(shoe.draw());
    renderHands();
    if (score(h.cards).total > 21) { h.result = { text: 'Te pasaste', cls: 'lose' }; h.busted = true; Sfx.play('lose'); }
    await sleep(500);
    nextHand();
  }
  async function split() {
    if (state !== 'play' || $('split').disabled) return;
    const h = hands[0];
    if (!Wallet.spendChips(h.bet)) return;
    Sfx.play('coin');
    const aces = h.cards[0].v === 1;
    hands = [
      { cards: [h.cards[0]], bet: h.bet, fromSplit: true, shown: 1 },
      { cards: [h.cards[1]], bet: h.bet, fromSplit: true, shown: 1 }
    ];
    for (const nh of hands) { nh.cards.push(shoe.draw()); renderHands(); Sfx.play('click'); await sleep(300); }
    if (aces) { hands.forEach(x => { x.done = true; }); return dealerTurn(); }
    active = 0;
    renderHands(); updateButtons();
    if (score(hands[0].cards).total === 21) nextHand();
  }

  function nextHand() {
    hands[active].done = true;
    if (active < hands.length - 1) {
      active++;
      renderHands(); updateButtons();
      if (score(hands[active].cards).total === 21) nextHand();
    } else dealerTurn();
  }

  async function revealDealer() {
    flip(dealer.els[1], true);
    Sfx.play('click');
    updateDealerTotal(true);
    await sleep(500);
  }

  async function dealerTurn() {
    state = 'dealer';
    updateButtons(); renderHands();
    await revealDealer();
    if (hands.some(h => !h.busted)) {
      while (score(dealer.cards).total < 17) {
        dealerCard(shoe.draw());
        await sleep(550);
      }
    }
    settle();
  }

  function settle() {
    state = 'done';
    const d = score(dealer.cards).total;
    const dBJ = dealer.cards.length === 2 && d === 21;
    let paid = 0, staked = 0;
    for (const h of hands) {
      staked += h.bet;
      const p = score(h.cards).total;
      let ret = 0, res;
      if (h.busted) res = { text: 'Te pasaste', cls: 'lose' };
      else if (isBJ(h) && !dBJ) { ret = h.bet * 2.5; res = { text: '¡Blackjack! 3:2', cls: 'win' }; }
      else if (isBJ(h) && dBJ) { ret = h.bet; res = { text: 'Empate', cls: 'push' }; }
      else if (dBJ) res = { text: 'Blackjack del crupier', cls: 'lose' };
      else if (d > 21) { ret = h.bet * 2; res = { text: 'El crupier se pasa', cls: 'win' }; }
      else if (p > d) { ret = h.bet * 2; res = { text: 'Ganas', cls: 'win' }; }
      else if (p === d) { ret = h.bet; res = { text: 'Empate', cls: 'push' }; }
      else res = { text: 'Pierdes', cls: 'lose' };
      h.result = res;
      paid += ret;
    }
    if (paid) Wallet.addChips(Math.round(paid));
    const net = Math.round(paid - staked);
    if (net > 0) { Sfx.play(paid >= staked * 2.5 ? 'big' : 'win'); msg(`Ganas ${UI.fmt(net)} fichas 🎉`); }
    else if (net === 0) msg('Empate: recuperas tu apuesta');
    else { Sfx.play('lose'); msg(`Pierdes ${UI.fmt(-net)} fichas`); }
    board.locked = false;
    renderHands(); updateButtons();
  }

  function resetTable() {
    dealer = { cards: [], els: [] };
    $('dealer').innerHTML = '';
    $('dTotal').hidden = true;
    hands = [];
    renderHands();
    state = 'bet';
    msg('Haz tu apuesta');
  }

  // ---------- Controles ----------
  $('deal').onclick = deal;
  $('hit').onclick = hit;
  $('stand').onclick = stand;
  $('double').onclick = double;
  $('split').onclick = split;
  $('clear').onclick = () => { if (state === 'done') resetTable(); board.clear(); updateButtons(); };
  $('repeat').onclick = () => { if (state === 'done') resetTable(); board.repeat(); updateButtons(); };
  $('spot').addEventListener('click', () => { if (state === 'done') { resetTable(); updateButtons(); } }, true);
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (k === 'h') hit(); else if (k === 's') stand(); else if (k === 'd') double(); else if (k === 'p') split();
    else if (k === 'enter' && (state === 'bet' || state === 'done')) deal();
  });
  Wallet.onChange(updateButtons);
  updateButtons();
})();
