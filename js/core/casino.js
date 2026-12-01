// Utilidades de casino: baraja, cartas animadas, selector de fichas y mesa de apuestas.
window.Casino = (() => {
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  // Azar criptográfico (más uniforme que Math.random)
  function rand(n) {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] % n;
  }
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function newDeck(decks = 1) {
    const d = [];
    for (let k = 0; k < decks; k++) for (const s of SUITS) RANKS.forEach((r, i) => d.push({ r, s, v: i + 1, red: s === '♥' || s === '♦' }));
    return shuffle(d);
  }
  // Zapato de varias barajas que se rebaraja al quedar un 25 %
  function Shoe(decks) {
    let cards = newDeck(decks);
    const total = cards.length;
    return {
      draw() {
        if (cards.length < total * 0.25) { cards = newDeck(decks); UI.toast('🔀 Barajando el zapato…'); }
        return cards.pop();
      },
      get left() { return cards.length; }
    };
  }

  function cardEl(c, faceDown = false) {
    const el = document.createElement('div');
    el.className = 'pcard deal' + (faceDown ? ' down' : '');
    el.innerHTML = `<div class="in"><div class="f ${c.red ? 'red' : ''}">
      <span class="tl">${c.r}<br>${c.s}</span><span class="mid">${c.s}</span><span class="br">${c.r}<br>${c.s}</span>
      </div><div class="b"></div></div>`;
    return el;
  }
  const flip = (el, up = true) => el.classList.toggle('down', !up);

  const CHIP_VALUES = [5, 10, 25, 100, 500];
  const CHIP_COLORS = { 1: '#8a8aa0', 2: '#c2410c', 5: '#e0193f', 10: '#2563eb', 25: '#16a34a', 50: '#d97706', 100: '#222', 250: '#db2777', 500: '#7c3aed' };

  function chipPicker(el, { values = CHIP_VALUES, initial = values[1], onChange } = {}) {
    let val = initial;
    el.classList.add('chips-row');
    el.innerHTML = values.map(v => `<button class="chip" data-v="${v}" style="background:${CHIP_COLORS[v] || '#555'}" aria-label="Ficha de ${v}">${v}</button>`).join('');
    const paint = () => el.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', +b.dataset.v === val));
    el.addEventListener('click', e => {
      const b = e.target.closest('.chip');
      if (!b) return;
      val = +b.dataset.v; Sfx.play('click'); paint();
      onChange && onChange(val);
    });
    paint();
    return { get value() { return val; } };
  }

  // Mesa de apuestas: cada "spot" es un elemento donde se colocan fichas.
  // Las fichas se descuentan del monedero al colocarlas; "clear" las devuelve.
  function BetBoard(picker, { onChange } = {}) {
    const bets = new Map(), spots = new Map();
    let locked = false, last = null;
    const changed = () => { for (const k of spots.keys()) paint(k); onChange && onChange(); };
    function paint(key) {
      const el = spots.get(key);
      if (!el) return;
      let badge = el.querySelector(':scope > .stake');
      const amt = bets.get(key) || 0;
      if (!amt) { badge && badge.remove(); return; }
      if (!badge) { badge = document.createElement('span'); badge.className = 'stake'; el.appendChild(badge); }
      badge.textContent = UI.fmt(amt);
      badge.style.background = CHIP_COLORS[[...CHIP_VALUES].reverse().find(v => amt >= v)] || '#e0193f';
    }
    const api = {
      spot(key, el, { canBet } = {}) {
        spots.set(key, el);
        el.addEventListener('click', () => {
          if (locked || (canBet && !canBet())) { Sfx.play('error'); return; }
          api.place(key, picker.value);
        });
        el.addEventListener('contextmenu', e => { e.preventDefault(); if (!locked && (!canBet || canBet())) api.remove(key); });
      },
      place(key, v) {
        if (!Wallet.spendChips(v)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return false; }
        bets.set(key, (bets.get(key) || 0) + v);
        Sfx.play('click'); changed();
        return true;
      },
      remove(key) {
        const a = bets.get(key);
        if (!a) return;
        Wallet.addChips(a, { quiet: true }); bets.delete(key); changed();
      },
      clear() {
        if (locked) return;
        const t = api.total();
        if (t) Wallet.addChips(t, { quiet: true });
        bets.clear(); changed();
      },
      // Devuelve la apuesta de una casilla y la retira (sin reembolsar)
      take(key) { const a = bets.get(key) || 0; bets.delete(key); changed(); return a; },
      amount: key => bets.get(key) || 0,
      total: () => [...bets.values()].reduce((a, b) => a + b, 0),
      entries: () => [...bets.entries()],
      remember() { last = new Map(bets); },
      repeat() {
        if (!last || locked) return;
        for (const [k, v] of last) if (!api.place(k, v)) break;
      },
      get hasLast() { return !!last && last.size > 0; },
      get locked() { return locked; },
      set locked(v) { locked = v; for (const el of spots.values()) el.classList.toggle('locked', v); }
    };
    return api;
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  return { SUITS, RANKS, rand, shuffle, newDeck, Shoe, cardEl, flip, chipPicker, BetBoard, CHIP_VALUES, CHIP_COLORS, sleep };
})();
