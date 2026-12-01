(() => {
  UI.header('Reversi');
  const $ = id => document.getElementById(id);
  const B = 1, W = 2;
  const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const WEIGHTS = [
    100, -20, 10, 5, 5, 10, -20, 100,
    -20, -50, -2, -2, -2, -2, -50, -20,
    10, -2, 1, 1, 1, 1, -2, 10,
    5, -2, 1, 0, 0, 1, -2, 5,
    5, -2, 1, 0, 0, 1, -2, 5,
    10, -2, 1, 1, 1, 1, -2, 10,
    -20, -50, -2, -2, -2, -2, -50, -20,
    100, -20, 10, 5, 5, 10, -20, 100
  ];
  const REWARD = { 1: 5, 3: 15, 5: 40 };
  let bd, turn, over, mode = 'ai', depth = 3, last = -1, thinking = false, gen = 0;

  const cells = [];
  for (let i = 0; i < 64; i++) {
    const d = document.createElement('div');
    d.className = 'sq';
    d.onclick = () => humanMove(i);
    $('board').appendChild(d);
    cells.push(d);
  }

  function flipsFor(b, i, p) {
    if (b[i]) return [];
    const r = i >> 3, c = i & 7, o = 3 - p, out = [];
    for (const [dr, dc] of DIRS) {
      const line = [];
      let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === o) { line.push(rr * 8 + cc); rr += dr; cc += dc; }
      if (line.length && rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === p) out.push(...line);
    }
    return out;
  }
  const moves = (b, p) => { const m = []; for (let i = 0; i < 64; i++) { const f = flipsFor(b, i, p); if (f.length) m.push([i, f]); } return m; };
  const count = (b, p) => b.reduce((a, v) => a + (v === p), 0);

  function evaluate(b) {
    let s = 0;
    for (let i = 0; i < 64; i++) if (b[i] === W) s += WEIGHTS[i]; else if (b[i] === B) s -= WEIGHTS[i];
    s += (moves(b, W).length - moves(b, B).length) * 5;
    return s;
  }
  function search(b, d, alpha, beta, p) {
    const ms = moves(b, p);
    if (d === 0 || (!ms.length && !moves(b, 3 - p).length)) {
      if (!ms.length && !moves(b, 3 - p).length) { const diff = count(b, W) - count(b, B); return { s: diff * 1000 }; }
      return { s: evaluate(b) };
    }
    if (!ms.length) return { s: search(b, d - 1, alpha, beta, 3 - p).s };
    let best = { s: p === W ? -Infinity : Infinity, m: ms[0] };
    for (const m of ms) {
      const nb = b.slice(); nb[m[0]] = p; m[1].forEach(k => { nb[k] = p; });
      const s = search(nb, d - 1, alpha, beta, 3 - p).s;
      if (p === W ? s > best.s : s < best.s) best = { s, m };
      if (p === W) alpha = Math.max(alpha, s); else beta = Math.min(beta, s);
      if (beta <= alpha) break;
    }
    return best;
  }

  function apply(i, flips, p) {
    bd[i] = p; last = i;
    flips.forEach(k => { bd[k] = p; });
    render(i, flips);
    Sfx.play(flips.length >= 4 ? 'coin' : 'click');
    if (flips.length >= 5) { const r = cells[i].getBoundingClientRect(); Fx.floatText(`¡${flips.length}!`, '#ffd23f', { x: r.left + r.width / 2, y: r.top }); }
    turn = 3 - p;
    nextTurn();
  }

  function nextTurn() {
    const my = moves(bd, turn);
    if (!my.length) {
      if (!moves(bd, 3 - turn).length) return end();
      $('status').textContent = `${turn === B ? '⚫' : '⚪'} no puede mover: pasa turno`;
      turn = 3 - turn;
      const g = gen;
      setTimeout(() => { if (g === gen) nextTurn(); }, 900);
      render();
      return;
    }
    render();
    if (mode === 'ai' && turn === W) {
      thinking = true; status();
      const g = gen;
      setTimeout(() => {
        if (g !== gen) return;
        const r = depth === 1 && Math.random() < 0.3 ? { m: my[Math.floor(Math.random() * my.length)] } : search(bd, depth, -Infinity, Infinity, W);
        thinking = false;
        apply(r.m[0], r.m[1], W);
      }, 420);
    } else status();
  }

  function humanMove(i) {
    if (over || thinking || (mode === 'ai' && turn === W)) return;
    const f = flipsFor(bd, i, turn);
    if (!f.length) { Sfx.play('error'); return; }
    apply(i, f, turn);
  }

  function render(placed = -1, flips = []) {
    const hints = !over && !(mode === 'ai' && turn === W) ? new Set(moves(bd, turn).map(m => m[0])) : new Set();
    for (let i = 0; i < 64; i++) {
      const c = cells[i];
      c.classList.toggle('hint', hints.has(i));
      c.classList.toggle('last', i === last);
      if (!bd[i]) { c.innerHTML = ''; continue; }
      const cls = bd[i] === B ? 'b' : 'w';
      let disc = c.firstChild;
      if (!disc) { disc = document.createElement('div'); c.appendChild(disc); }
      disc.className = `disc ${cls}${i === placed ? ' pop' : flips.includes(i) ? ' flip' : ''}`;
    }
    $('nb').textContent = count(bd, B);
    $('nw').textContent = count(bd, W);
  }
  function status() {
    const name = p => mode === 'ai' ? (p === B ? 'Tú (⚫)' : 'IA (⚪)') : (p === B ? 'Negras' : 'Blancas');
    $('status').textContent = thinking ? '🤖 La IA está pensando…' : `Turno: ${name(turn)}`;
  }

  function end() {
    over = true;
    render();
    const b = count(bd, B), w = count(bd, W);
    let t;
    if (b > w) {
      t = mode === 'ai' ? `🎉 ¡Ganaste ${b} a ${w}!` : `🎉 Ganan las negras ${b} a ${w}`;
      if (mode === 'ai') Wallet.addTickets(REWARD[depth]);
      Sfx.play('big');
    } else if (w > b) { t = mode === 'ai' ? `🤖 Gana la IA ${w} a ${b}` : `🎉 Ganan las blancas ${w} a ${b}`; Sfx.play(mode === 'ai' ? 'lose' : 'win'); }
    else { t = '🤝 Empate'; Sfx.play('click'); }
    $('status').textContent = t;
    Progress.round();
  }

  function reset() {
    gen++;
    bd = Array(64).fill(0);
    bd[27] = W; bd[28] = B; bd[35] = B; bd[36] = W;
    turn = B; over = false; last = -1; thinking = false;
    cells.forEach(c => { c.innerHTML = ''; });
    nextTurn();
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
