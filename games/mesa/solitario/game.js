(() => {
  UI.header('Solitario');
  const $ = id => document.getElementById(id);
  const table = $('table');
  const { newDeck, cardEl } = Casino;

  let drawN = 1, P, els = new Map(), history = [], moves = 0, t0 = 0, timer = null, won = false;
  let L = {};   // geometría

  // ---------- Estado ----------
  function deal() {
    const deck = newDeck(1).map((c, i) => ({ ...c, id: i, up: false }));
    P = { stock: [], waste: [], found: [[], [], [], []], tab: [[], [], [], [], [], [], []] };
    for (let i = 0; i < 7; i++) for (let j = i; j < 7; j++) P.tab[j].push(deck.pop());
    P.tab.forEach(col => { col[col.length - 1].up = true; });
    P.stock = deck;
    history = []; moves = 0; won = false;
    clearInterval(timer); t0 = 0; $('time').textContent = '0:00';
    table.querySelectorAll('.pcard').forEach(e => e.remove());
    els = new Map();
    for (const c of allCards()) {
      const el = cardEl(c, true);
      el.dataset.id = c.id;
      table.appendChild(el);
      els.set(c.id, el);
    }
    $('status').textContent = 'Ordena las cartas por palo, del as al rey';
    layout(true);
  }
  const allCards = () => [...P.stock, ...P.waste, ...P.found.flat(), ...P.tab.flat()];
  const snapshot = () => JSON.stringify({ s: P.stock.map(c => c.id), w: P.waste.map(c => c.id), f: P.found.map(f => f.map(c => c.id)), t: P.tab.map(t => t.map(c => [c.id, c.up])) });
  function restore(json) {
    const d = JSON.parse(json), byId = new Map(allCards().map(c => [c.id, c]));
    const get = id => { const c = byId.get(id); c.up = true; return c; };
    P.stock = d.s.map(id => { const c = byId.get(id); c.up = false; return c; });
    P.waste = d.w.map(get);
    P.found = d.f.map(f => f.map(get));
    P.tab = d.t.map(t => t.map(([id, up]) => { const c = byId.get(id); c.up = up; return c; }));
  }
  function startTimer() {
    if (t0) return;
    t0 = Date.now();
    timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); $('time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 500);
  }

  // ---------- Geometría y dibujo ----------
  function geometry() {
    const W = table.clientWidth || 600;
    const gap = Math.max(4, W * 0.012);
    const cw = Math.min(96, (W - gap * 8) / 7);
    const ch = cw * 1.4;
    const x = i => gap + i * (cw + gap);
    L = { W, gap, cw, ch, x, y0: gap, yT: ch + gap * 3, dDown: ch * 0.11, dUp: ch * 0.24 };
    table.style.setProperty('--cw', `${cw}px`);
  }
  function slot(cls, i, y, text = '') {
    let s = table.querySelector(`.slot[data-k="${cls}${i}"]`);
    if (!s) { s = document.createElement('div'); s.className = `slot ${cls}`; s.dataset.k = cls + i; s.textContent = text; table.prepend(s); }
    Object.assign(s.style, { left: `${L.x(i)}px`, top: `${y}px`, width: `${L.cw}px`, height: `${L.ch}px` });
    return s;
  }
  function place(c, x, y, z) {
    const el = els.get(c.id);
    el.style.width = `${L.cw}px`;
    el.style.left = `${x}px`; el.style.top = `${y}px`; el.style.zIndex = z;
    el.classList.toggle('down', !c.up);
  }
  function layout() {
    geometry();
    const st = slot('stock', 0, L.y0, P.stock.length ? '' : '↻');
    st.textContent = P.stock.length ? '' : '↻';
    slot('waste', 1, L.y0);
    ['♠', '♥', '♦', '♣'].forEach((s, i) => slot('found', i + 3, L.y0, 'A'));
    for (let i = 0; i < 7; i++) slot('tab', i, L.yT);
    let z = 1;
    P.stock.forEach((c, k) => place(c, L.x(0) - Math.min(k, 3) * 0.5, L.y0 - Math.min(k, 3) * 0.5, z++));
    const fan = drawN === 3 ? 3 : 1;
    P.waste.forEach((c, k) => {
      const fromTop = P.waste.length - 1 - k;
      const off = fromTop < fan ? (fan - 1 - fromTop) * L.cw * 0.28 : 0;
      place(c, L.x(1) + off, L.y0, z++);
    });
    P.found.forEach((f, i) => f.forEach(c => place(c, L.x(i + 3), L.y0, z++)));
    let maxY = L.yT + L.ch;
    P.tab.forEach((col, i) => {
      let y = L.yT;
      col.forEach(c => { place(c, L.x(i), y, z++); y += c.up ? L.dUp : L.dDown; });
      maxY = Math.max(maxY, y - (col.length ? (col[col.length - 1].up ? L.dUp : L.dDown) : 0) + L.ch);
    });
    table.style.height = `${maxY + L.gap * 2}px`;
    $('moves').textContent = moves;
    $('undo').disabled = !history.length;
    $('auto').hidden = !(P.stock.length === 0 && P.waste.length === 0 && P.tab.every(col => col.every(c => c.up))) || won;
  }
  new ResizeObserver(() => P && layout()).observe(table);

  // ---------- Reglas ----------
  const canFound = (c, f) => f.length ? (f[f.length - 1].s === c.s && c.v === f[f.length - 1].v + 1) : c.v === 1;
  const canTab = (c, col) => col.length ? (col[col.length - 1].up && col[col.length - 1].red !== c.red && c.v === col[col.length - 1].v - 1) : c.v === 13;

  function locate(id) {
    if (P.waste.length && P.waste[P.waste.length - 1].id === id) return { pile: 'waste', idx: P.waste.length - 1 };
    for (let i = 0; i < 4; i++) { const f = P.found[i]; if (f.length && f[f.length - 1].id === id) return { pile: 'found', n: i, idx: f.length - 1 }; }
    for (let i = 0; i < 7; i++) { const k = P.tab[i].findIndex(c => c.id === id); if (k >= 0) return { pile: 'tab', n: i, idx: k }; }
    if (P.stock.some(c => c.id === id)) return { pile: 'stock' };
    return null;
  }
  function source(loc) {
    if (loc.pile === 'waste') return P.waste;
    if (loc.pile === 'found') return P.found[loc.n];
    return P.tab[loc.n];
  }
  function tryMove(loc, dest) {
    const src = source(loc);
    const stack = src.slice(loc.idx);
    if (!stack.length || !stack[0].up) return false;
    let ok = false;
    if (dest.pile === 'found') ok = stack.length === 1 && canFound(stack[0], P.found[dest.n]);
    else if (dest.pile === 'tab') ok = dest.n !== (loc.pile === 'tab' ? loc.n : -1) && canTab(stack[0], P.tab[dest.n]);
    if (!ok) return false;
    history.push(snapshot());
    if (history.length > 200) history.shift();
    src.splice(loc.idx);
    (dest.pile === 'found' ? P.found[dest.n] : P.tab[dest.n]).push(...stack);
    if (loc.pile === 'tab' && src.length && !src[src.length - 1].up) src[src.length - 1].up = true;
    moves++;
    startTimer();
    Sfx.play(dest.pile === 'found' ? 'coin' : 'click');
    if (dest.pile === 'found') {
      const el = els.get(stack[0].id);
      setTimeout(() => { const r = el.getBoundingClientRect(); Fx.sparkle(r.left + r.width / 2, r.top + r.height / 2, 12, '#ffd23f'); }, 200);
    }
    layout();
    checkWin();
    return true;
  }
  function autoMove(loc) {
    const src = source(loc), c = src[loc.idx];
    if (loc.idx === src.length - 1 && loc.pile !== 'found') {
      for (let i = 0; i < 4; i++) if (canFound(c, P.found[i])) return tryMove(loc, { pile: 'found', n: i });
    }
    const order = [...Array(7).keys()].sort((a, b) => (P.tab[b].length > 0) - (P.tab[a].length > 0));
    for (const i of order) if (tryMove(loc, { pile: 'tab', n: i })) return true;
    return false;
  }
  function drawStock() {
    history.push(snapshot());
    if (!P.stock.length) {
      if (!P.waste.length) { history.pop(); return; }
      P.stock = P.waste.reverse();
      P.stock.forEach(c => { c.up = false; });
      P.waste = [];
    } else {
      for (let k = 0; k < drawN && P.stock.length; k++) { const c = P.stock.pop(); c.up = true; P.waste.push(c); }
    }
    moves++;
    startTimer();
    Sfx.play('tick');
    layout();
  }
  const allCardsRaw = () => [...P.stock, ...P.waste, ...P.found.flat(), ...P.tab.flat()];

  function checkWin() {
    if (won || P.found.some(f => f.length < 13)) return;
    won = true;
    clearInterval(timer);
    const t = drawN === 3 ? 50 : 30;
    const secs = Math.floor((Date.now() - t0) / 1000);
    $('status').textContent = `🎉 ¡Solitario completado en ${moves} movimientos y ${secs} s!`;
    // Cascada de cartas
    allCardsRaw().forEach((c, k) => setTimeout(() => {
      const el = els.get(c.id);
      el.style.transition = 'left 1s ease-in, top 1s cubic-bezier(.5,-0.6,.8,1), transform 1s';
      el.style.left = `${Math.random() * L.W}px`;
      el.style.top = `${parseFloat(table.style.height) - L.ch}px`;
      el.style.transform = `rotate(${(Math.random() - 0.5) * 80}deg)`;
    }, k * 35));
    setTimeout(() => { Wallet.addTickets(t); Progress.round(); Fx.rain(120); Sfx.play('big'); }, 600);
  }

  async function autoComplete() {
    $('auto').hidden = true;
    let moved = true;
    while (moved && !won) {
      moved = false;
      for (let i = 0; i < 7 && !moved; i++) {
        const col = P.tab[i];
        if (!col.length) continue;
        const loc = { pile: 'tab', n: i, idx: col.length - 1 };
        for (let f = 0; f < 4; f++) if (canFound(col[col.length - 1], P.found[f])) { tryMove(loc, { pile: 'found', n: f }); moved = true; break; }
      }
      await new Promise(r => setTimeout(r, 90));
    }
  }

  function findHint() {
    const tops = [];
    if (P.waste.length) tops.push({ pile: 'waste', idx: P.waste.length - 1 });
    P.tab.forEach((col, i) => col.forEach((c, k) => { if (c.up) tops.push({ pile: 'tab', n: i, idx: k }); }));
    for (const loc of tops) {
      const src = source(loc), c = src[loc.idx];
      if (loc.idx === src.length - 1 && P.found.some(f => canFound(c, f))) return c;
      for (let i = 0; i < 7; i++) {
        if (loc.pile === 'tab' && loc.n === i) continue;
        if (canTab(c, P.tab[i]) && !(c.v === 13 && loc.pile === 'tab' && loc.idx === 0)) {
          // Evita sugerir mover cartas que ya están bien colocadas
          if (loc.pile === 'tab' && loc.idx > 0 && src[loc.idx - 1].up) continue;
          return c;
        }
      }
    }
    return null;
  }

  // ---------- Entrada: clic y arrastre ----------
  let drag = null;
  table.addEventListener('pointerdown', e => {
    if (won) return;
    const cardDom = e.target.closest('.pcard');
    if (!cardDom) {
      if (e.target.closest('.slot.stock')) drawStock();
      return;
    }
    const id = +cardDom.dataset.id;
    const loc = locate(id);
    if (!loc) return;
    if (loc.pile === 'stock') { drawStock(); return; }
    const src = source(loc);
    if (!src[loc.idx].up) return;
    const stack = src.slice(loc.idx).map(c => els.get(c.id));
    drag = { loc, stack, sx: e.clientX, sy: e.clientY, moved: false, base: stack.map(el => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) })) };
    table.setPointerCapture(e.pointerId);
  });
  table.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    const k = table.clientWidth / table.getBoundingClientRect().width;
    drag.stack.forEach((el, i) => {
      el.classList.add('drag');
      el.style.zIndex = 1000 + i;
      el.style.left = `${drag.base[i].x + dx * k}px`;
      el.style.top = `${drag.base[i].y + dy * k}px`;
    });
  });
  table.addEventListener('pointerup', e => {
    if (!drag) return;
    const d = drag; drag = null;
    d.stack.forEach(el => el.classList.remove('drag'));
    if (!d.moved) { if (!autoMove(d.loc)) { Sfx.play('error'); layout(); } return; }
    // Columna/base bajo la carta arrastrada
    const r = table.getBoundingClientRect();
    const k = table.clientWidth / r.width;
    const cx = (e.clientX - r.left) * k, cy = (e.clientY - r.top) * k;
    const col = Math.floor((cx - L.gap / 2) / (L.cw + L.gap));
    let ok = false;
    if (col >= 0 && col < 7) {
      if (cy < L.yT - L.gap && col >= 3) ok = tryMove(d.loc, { pile: 'found', n: col - 3 });
      else if (cy >= L.yT - L.gap) ok = tryMove(d.loc, { pile: 'tab', n: col });
    }
    if (!ok) layout();
  });

  // ---------- Botones ----------
  $('new').onclick = () => { Sfx.play('click'); deal(); };
  $('undo').onclick = () => { if (history.length && !won) { restore(history.pop()); moves++; layout(); Sfx.play('click'); } };
  $('auto').onclick = autoComplete;
  $('hint').onclick = () => {
    const c = findHint();
    if (!c) { UI.toast(P.stock.length || P.waste.length ? 'Prueba a robar del mazo 🂠' : 'No quedan movimientos'); return; }
    const el = els.get(c.id);
    el.classList.add('hintc');
    setTimeout(() => el.classList.remove('hintc'), 1200);
  };
  $('mode').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    $('mode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    drawN = +b.dataset.v; deal();
  });
  window.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); $('undo').click(); } });

  deal();
})();
