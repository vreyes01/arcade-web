(() => {
  UI.header('Damas');
  const $ = id => document.getElementById(id);
  // 0 vacío · 1 peón rojo · 2 dama roja · 3 peón negro · 4 dama negra
  const RED = 'r', BLK = 'k';
  const side = v => v === 1 || v === 2 ? RED : v === 3 || v === 4 ? BLK : null;
  const isKing = v => v === 2 || v === 4;
  const REWARD = { 2: 5, 4: 15, 6: 40 };
  let bd, turn, over, mode = 'ai', depth = 4, sel = -1, legal = [], busy = false, gen = 0, noCapture = 0;

  const cells = [];
  for (let i = 0; i < 64; i++) {
    const d = document.createElement('div');
    const dark = ((i >> 3) + (i & 7)) % 2 === 1;
    d.className = `sq ${dark ? 'dark' : 'light'}`;
    if (dark) d.onclick = () => click(i);
    $('board').appendChild(d);
    cells.push(d);
  }

  const dirsFor = v => isKing(v) ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : side(v) === RED ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
  const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const promoteRow = v => side(v) === RED ? 0 : 7;

  // Movimientos: { path: [origen, ...destinos], caps: [...capturas] }
  function capturesFrom(b, pos, v, path, caps, out) {
    const r = pos >> 3, c = pos & 7;
    let found = false;
    for (const [dr, dc] of dirsFor(v)) {
      const mr = r + dr, mc = c + dc, lr = r + 2 * dr, lc = c + 2 * dc;
      if (!inB(lr, lc)) continue;
      const mid = mr * 8 + mc, land = lr * 8 + lc;
      if (side(b[mid]) && side(b[mid]) !== side(v) && !caps.includes(mid) && b[land] === 0) {
        found = true;
        const nb = b.slice(); nb[pos] = 0; nb[land] = v;
        const promoted = !isKing(v) && lr === promoteRow(v);
        if (promoted) out.push({ path: [...path, land], caps: [...caps, mid] });
        else capturesFrom(nb, land, v, [...path, land], [...caps, mid], out);
      }
    }
    if (!found && caps.length) out.push({ path, caps });
  }
  function allMoves(b, s) {
    const caps = [], steps = [];
    for (let i = 0; i < 64; i++) {
      const v = b[i];
      if (side(v) !== s) continue;
      capturesFrom(b, i, v, [i], [], caps);
      if (caps.length) continue;
      const r = i >> 3, c = i & 7;
      for (const [dr, dc] of dirsFor(v)) {
        const nr = r + dr, nc = c + dc;
        if (inB(nr, nc) && b[nr * 8 + nc] === 0) steps.push({ path: [i, nr * 8 + nc], caps: [] });
      }
    }
    return caps.length ? caps : steps;
  }
  function applyMove(b, m) {
    const nb = b.slice();
    const from = m.path[0], to = m.path[m.path.length - 1];
    let v = nb[from];
    nb[from] = 0;
    m.caps.forEach(k => { nb[k] = 0; });
    if (!isKing(v) && (to >> 3) === promoteRow(v)) v += 1;
    nb[to] = v;
    return nb;
  }

  // ---------- IA ----------
  function evaluate(b) {
    let s = 0;
    for (let i = 0; i < 64; i++) {
      const v = b[i];
      if (!v) continue;
      const r = i >> 3, c = i & 7;
      let val = isKing(v) ? 175 : 100;
      if (!isKing(v)) val += (side(v) === BLK ? r : 7 - r) * 4;
      if (c >= 2 && c <= 5 && r >= 2 && r <= 5) val += 6;
      s += side(v) === BLK ? val : -val;
    }
    return s;
  }
  function search(b, d, a, beta, s) {
    const ms = allMoves(b, s);
    if (!ms.length) return { v: s === BLK ? -10000 - d : 10000 + d };
    if (d === 0) return { v: evaluate(b) };
    let best = { v: s === BLK ? -Infinity : Infinity, m: ms[0] };
    for (const m of ms) {
      const v = search(applyMove(b, m), d - 1, a, beta, s === BLK ? RED : BLK).v;
      if (s === BLK ? v > best.v : v < best.v) best = { v, m };
      if (s === BLK) a = Math.max(a, v); else beta = Math.min(beta, v);
      if (beta <= a) break;
    }
    return best;
  }

  // ---------- Interacción ----------
  function click(i) {
    if (over || busy || (mode === 'ai' && turn === BLK)) return;
    if (side(bd[i]) === turn) {
      const ms = legal.filter(m => m.path[0] === i);
      if (!ms.length) { Sfx.play('error'); flashMovable(); return; }
      sel = i; Sfx.play('click'); render();
      return;
    }
    if (sel >= 0) {
      const m = legal.find(mv => mv.path[0] === sel && mv.path[mv.path.length - 1] === i);
      if (m) doMove(m);
    }
  }
  function flashMovable() {
    const from = new Set(legal.map(m => m.path[0]));
    from.forEach(k => { cells[k].classList.add('can'); setTimeout(() => cells[k].classList.remove('can'), 600); });
  }

  async function doMove(m) {
    busy = true; sel = -1;
    const g = gen;
    // Animación salto a salto
    let v = bd[m.path[0]];
    for (let k = 1; k < m.path.length; k++) {
      bd[m.path[k - 1]] = 0;
      if (m.caps[k - 1] !== undefined) {
        bd[m.caps[k - 1]] = 0;
        const r = cells[m.caps[k - 1]].getBoundingClientRect();
        Fx.sparkle(r.left + r.width / 2, r.top + r.height / 2, 16, '#ff5a5f');
        Sfx.play('coin');
      } else Sfx.play('click');
      bd[m.path[k]] = v;
      render(m.path[k]);
      await new Promise(r => setTimeout(r, 260));
      if (g !== gen) return;
    }
    const to = m.path[m.path.length - 1];
    if (!isKing(v) && (to >> 3) === promoteRow(v)) {
      bd[to] = v + 1;
      const r = cells[to].getBoundingClientRect();
      Fx.floatText('♛ ¡Dama!', '#ffd23f', { x: r.left + r.width / 2, y: r.top });
      Sfx.play('win');
    }
    noCapture = m.caps.length ? 0 : noCapture + 1;
    if (m.caps.length >= 2) Fx.floatText(`¡Doble x${m.caps.length}!`, '#ff3cac');
    busy = false;
    turn = turn === RED ? BLK : RED;
    startTurn();
  }

  function startTurn() {
    legal = allMoves(bd, turn);
    render();
    if (!legal.length) return end(turn === RED ? BLK : RED);
    if (noCapture >= 80) return end(null);
    status();
    if (mode === 'ai' && turn === BLK) {
      $('status').textContent = '🤖 La IA está pensando…';
      const g = gen;
      setTimeout(() => {
        if (g !== gen) return;
        const m = depth === 2 && Math.random() < 0.25 ? legal[Math.floor(Math.random() * legal.length)] : search(bd, depth, -Infinity, Infinity, BLK).m;
        doMove(m);
      }, 380);
    }
  }

  function render(lastTo = -1) {
    const targets = sel >= 0 ? new Set(legal.filter(m => m.path[0] === sel).map(m => m.path[m.path.length - 1])) : new Set();
    let nr = 0, nk = 0;
    for (let i = 0; i < 64; i++) {
      const c = cells[i], v = bd[i];
      c.classList.toggle('hint', targets.has(i));
      c.classList.toggle('last', i === lastTo);
      if (!v) { c.innerHTML = ''; continue; }
      side(v) === RED ? nr++ : nk++;
      c.innerHTML = `<div class="disc ${side(v)}${isKing(v) ? ' king' : ''}${i === sel ? ' lift' : ''}"></div>`;
    }
    $('nr').textContent = nr; $('nk').textContent = nk;
  }
  function status() {
    const name = mode === 'ai' ? (turn === RED ? 'Tú (🔴)' : 'IA (⚫)') : (turn === RED ? 'Rojas' : 'Negras');
    const must = legal.length && legal[0].caps.length ? ' · ¡Captura obligatoria!' : '';
    $('status').textContent = `Turno: ${name}${must}`;
  }
  function end(winner) {
    over = true;
    if (!winner) { $('status').textContent = '🤝 Tablas'; Sfx.play('click'); }
    else if (mode === 'ai') {
      if (winner === RED) { $('status').textContent = '🎉 ¡Has ganado!'; Wallet.addTickets(REWARD[depth]); Sfx.play('big'); }
      else { $('status').textContent = '🤖 Gana la IA'; Sfx.play('lose'); }
    } else { $('status').textContent = `🎉 Ganan las ${winner === RED ? 'rojas' : 'negras'}`; Sfx.play('win'); }
    Progress.round();
  }

  function reset() {
    gen++;
    bd = Array(64).fill(0);
    for (let i = 0; i < 64; i++) {
      const r = i >> 3, c = i & 7;
      if ((r + c) % 2 !== 1) continue;
      if (r < 3) bd[i] = 3; else if (r > 4) bd[i] = 1;
    }
    turn = RED; over = false; sel = -1; busy = false; noCapture = 0;
    startTurn();
  }
  function seg(id, fn) {
    $(id).addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      fn(b.dataset.v); reset();
    });
  }
  seg('mode', v => { mode = v; });
  seg('diff', v => { depth = +v; });
  $('new').onclick = reset;
  reset();
})();
