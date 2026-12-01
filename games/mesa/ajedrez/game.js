(() => {
  UI.header('Ajedrez');
  const $ = id => document.getElementById(id);
  const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const REWARD = { 1: 10, 3: 30, 4: 80 };
  // Tablas de posición (desde el punto de vista de las blancas, fila 0 = octava)
  const PST = {
    p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20]
  };
  const color = p => p ? (p === p.toUpperCase() ? 'w' : 'b') : null;
  const typeOf = p => p.toLowerCase();
  const R = i => i >> 3, C = i => i & 7;

  let S, history = [], mode = 'ai', depth = 3, sel = -1, legal = [], lastMove = null, over = false, gen = 0, thinking = false;

  function initial() {
    const rows = ['rnbqkbnr', 'pppppppp', '', '', '', '', 'PPPPPPPP', 'RNBQKBNR'];
    const board = Array(64).fill(null);
    rows.forEach((row, r) => [...row].forEach((ch, c) => { board[r * 8 + c] = ch; }));
    return { board, turn: 'w', castle: { K: true, Q: true, k: true, q: true }, ep: -1, half: 0 };
  }

  // ---------- Generación de movimientos ----------
  function attacked(b, sq, by) {
    const r = R(sq), c = C(sq);
    const at = (rr, cc) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8 ? b[rr * 8 + cc] : undefined;
    const pawnDir = by === 'w' ? 1 : -1;
    for (const dc of [-1, 1]) { const p = at(r + pawnDir, c + dc); if (p && color(p) === by && typeOf(p) === 'p') return true; }
    for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) { const p = at(r + dr, c + dc); if (p && color(p) === by && typeOf(p) === 'n') return true; }
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const p = at(r + dr, c + dc); if (p && color(p) === by && typeOf(p) === 'k') return true; }
    const rays = (dirs, types) => {
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const p = b[rr * 8 + cc];
          if (p) { if (color(p) === by && types.includes(typeOf(p))) return true; break; }
          rr += dr; cc += dc;
        }
      }
      return false;
    };
    return rays([[1, 0], [-1, 0], [0, 1], [0, -1]], 'rq') || rays([[1, 1], [1, -1], [-1, 1], [-1, -1]], 'bq');
  }

  function pseudo(st) {
    const b = st.board, me = st.turn, out = [];
    const add = (from, to, extra = {}) => out.push({ from, to, piece: b[from], cap: b[to], ...extra });
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p || color(p) !== me) continue;
      const t = typeOf(p), r = R(i), c = C(i);
      if (t === 'p') {
        const dir = me === 'w' ? -1 : 1, start = me === 'w' ? 6 : 1, last = me === 'w' ? 0 : 7;
        const one = i + dir * 8;
        if (r + dir >= 0 && r + dir < 8 && !b[one]) {
          if (r + dir === last) add(i, one, { promo: me === 'w' ? 'Q' : 'q' }); else add(i, one);
          const two = i + dir * 16;
          if (r === start && !b[two]) add(i, two, { double: true });
        }
        for (const dc of [-1, 1]) {
          const cc = c + dc, rr = r + dir;
          if (cc < 0 || cc > 7 || rr < 0 || rr > 7) continue;
          const to = rr * 8 + cc;
          if (b[to] && color(b[to]) !== me) { if (rr === last) add(i, to, { promo: me === 'w' ? 'Q' : 'q' }); else add(i, to); }
          else if (to === st.ep) add(i, to, { ep: true, cap: me === 'w' ? 'p' : 'P' });
        }
      } else if (t === 'n' || t === 'k') {
        const d = t === 'n' ? [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
        for (const [dr, dc] of d) {
          const rr = r + dr, cc = c + dc;
          if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
          const to = rr * 8 + cc;
          if (!b[to] || color(b[to]) !== me) add(i, to);
        }
        if (t === 'k') {
          const opp = me === 'w' ? 'b' : 'w', home = me === 'w' ? 60 : 4;
          if (i === home && !attacked(b, home, opp)) {
            const [kS, qS] = me === 'w' ? ['K', 'Q'] : ['k', 'q'];
            if (st.castle[kS] && !b[home + 1] && !b[home + 2] && !attacked(b, home + 1, opp) && !attacked(b, home + 2, opp)) add(i, home + 2, { castle: 'k' });
            if (st.castle[qS] && !b[home - 1] && !b[home - 2] && !b[home - 3] && !attacked(b, home - 1, opp) && !attacked(b, home - 2, opp)) add(i, home - 2, { castle: 'q' });
          }
        }
      } else {
        const dirs = t === 'r' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : t === 'b' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
        for (const [dr, dc] of dirs) {
          let rr = r + dr, cc = c + dc;
          while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
            const to = rr * 8 + cc;
            if (b[to]) { if (color(b[to]) !== me) add(i, to); break; }
            add(i, to);
            rr += dr; cc += dc;
          }
        }
      }
    }
    return out;
  }

  function make(st, m) {
    const b = st.board.slice();
    const castle = { ...st.castle };
    b[m.to] = m.promo || b[m.from];
    b[m.from] = null;
    if (m.ep) b[m.to + (st.turn === 'w' ? 8 : -8)] = null;
    if (m.castle) {
      const home = st.turn === 'w' ? 60 : 4;
      if (m.castle === 'k') { b[home + 1] = b[home + 3]; b[home + 3] = null; }
      else { b[home - 1] = b[home - 4]; b[home - 4] = null; }
    }
    const t = typeOf(m.piece);
    if (t === 'k') { if (st.turn === 'w') { castle.K = castle.Q = false; } else { castle.k = castle.q = false; } }
    for (const [sq, key] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.from === sq || m.to === sq) castle[key] = false;
    return {
      board: b, castle,
      turn: st.turn === 'w' ? 'b' : 'w',
      ep: m.double ? (m.from + m.to) / 2 : -1,
      half: t === 'p' || m.cap ? 0 : st.half + 1
    };
  }
  const kingSq = (b, c) => b.indexOf(c === 'w' ? 'K' : 'k');
  const inCheck = st => attacked(st.board, kingSq(st.board, st.turn), st.turn === 'w' ? 'b' : 'w');
  function legalMoves(st) {
    return pseudo(st).filter(m => { const n = make(st, m); return !attacked(n.board, kingSq(n.board, st.turn), n.turn); });
  }

  // ---------- IA ----------
  function evaluate(st) {
    let s = 0;
    const b = st.board;
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p) continue;
      const t = typeOf(p);
      if (color(p) === 'w') s += VAL[t] + PST[t][i];
      else s -= VAL[t] + PST[t][(7 - R(i)) * 8 + C(i)];
    }
    return st.turn === 'w' ? s : -s;
  }
  function order(ms) { return ms.sort((a, b) => ((b.cap ? VAL[typeOf(b.cap)] * 10 - VAL[typeOf(b.piece)] : 0) + (b.promo ? 800 : 0)) - ((a.cap ? VAL[typeOf(a.cap)] * 10 - VAL[typeOf(a.piece)] : 0) + (a.promo ? 800 : 0))); }
  function quiesce(st, a, beta, d) {
    const stand = evaluate(st);
    if (stand >= beta) return beta;
    if (a < stand) a = stand;
    if (d <= 0) return a;
    const caps = order(legalMoves(st).filter(m => m.cap));
    for (const m of caps) {
      const v = -quiesce(make(st, m), -beta, -a, d - 1);
      if (v >= beta) return beta;
      if (v > a) a = v;
    }
    return a;
  }
  function negamax(st, d, a, beta, ply) {
    const ms = legalMoves(st);
    if (!ms.length) return inCheck(st) ? -100000 + ply : 0;
    if (d === 0) return quiesce(st, a, beta, 3);
    order(ms);
    for (const m of ms) {
      const v = -negamax(make(st, m), d - 1, -beta, -a, ply + 1);
      if (v >= beta) return beta;
      if (v > a) a = v;
    }
    return a;
  }
  function bestMove(st) {
    const ms = order(legalMoves(st));
    if (depth === 1 && Math.random() < 0.3) return ms[Math.floor(Math.random() * ms.length)];
    let best = ms[0], bv = -Infinity;
    for (const m of ms) {
      const v = -negamax(make(st, m), depth - 1, -Infinity, -bv, 1) + Math.random() * 4;
      if (v > bv) { bv = v; best = m; }
    }
    return best;
  }

  // ---------- Interfaz ----------
  const cells = [];
  for (let i = 0; i < 64; i++) {
    const d = document.createElement('div');
    d.className = `sq ${(R(i) + C(i)) % 2 ? 'd' : 'l'}`;
    if (R(i) === 7) d.insertAdjacentHTML('beforeend', `<span class="coord f">${'abcdefgh'[C(i)]}</span>`);
    if (C(i) === 0) d.insertAdjacentHTML('beforeend', `<span class="coord r">${8 - R(i)}</span>`);
    const pc = document.createElement('span');
    pc.className = 'pc';
    d.appendChild(pc);
    d.onclick = () => click(i);
    $('board').appendChild(d);
    cells.push({ d, pc });
  }

  function render() {
    const targets = new Map(legal.filter(m => m.from === sel).map(m => [m.to, m]));
    const checkSq = inCheck(S) ? kingSq(S.board, S.turn) : -1;
    for (let i = 0; i < 64; i++) {
      const p = S.board[i], { d, pc } = cells[i];
      pc.textContent = p ? GLYPH[typeOf(p)] : '';
      pc.className = `pc ${p ? color(p) : ''}`;
      d.classList.toggle('sel', i === sel);
      d.classList.toggle('hint', targets.has(i));
      d.classList.toggle('cap', targets.has(i) && !!targets.get(i).cap);
      d.classList.toggle('last', !!lastMove && (i === lastMove.from || i === lastMove.to));
      d.classList.toggle('check', i === checkSq);
    }
    // Piezas capturadas (diferencia respecto a la posición inicial)
    const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const cnt = { w: {}, b: {} };
    S.board.forEach(p => { if (p) { const c = color(p), t = typeOf(p); cnt[c][t] = (cnt[c][t] || 0) + 1; } });
    const lost = c => Object.keys(start).map(t => GLYPH[t].repeat(Math.max(0, start[t] - (cnt[c][t] || 0)))).join('');
    $('capW').innerHTML = `<span class="pc b">${lost('b')}</span>`;
    $('capB').innerHTML = `<span class="pc w">${lost('w')}</span>`;
    $('undo').disabled = !history.length || thinking;
  }

  function status() {
    if (over) return;
    const who = mode === 'ai' ? (S.turn === 'w' ? 'Tu turno (blancas)' : '🤖 La IA piensa…') : `Turno: ${S.turn === 'w' ? 'blancas' : 'negras'}`;
    $('status').textContent = who + (inCheck(S) ? ' · ¡JAQUE!' : '');
  }

  function click(i) {
    if (over || thinking || (mode === 'ai' && S.turn === 'b')) return;
    const p = S.board[i];
    if (p && color(p) === S.turn) { sel = i; Sfx.play('click'); render(); return; }
    if (sel >= 0) {
      const m = legal.find(x => x.from === sel && x.to === i);
      if (m) play(m); else { sel = -1; render(); }
    }
  }

  function play(m) {
    history.push({ S, lastMove });
    S = make(S, m);
    lastMove = m; sel = -1;
    legal = legalMoves(S);
    const check = inCheck(S);
    Sfx.play(m.cap ? 'thud' : 'click');
    if (m.cap) { const r = cells[m.to].d.getBoundingClientRect(); Fx.sparkle(r.left + r.width / 2, r.top + r.height / 2, 14, '#ff5a5f'); }
    if (m.promo) { Fx.floatText('♛ ¡Coronación!', '#ffd23f'); Sfx.play('win'); }
    if (check && legal.length) { Sfx.play('error'); Fx.shake(0.4); }
    render();
    if (!legal.length) return end(check ? (S.turn === 'w' ? 'b' : 'w') : null, check ? 'Jaque mate' : 'Ahogado');
    if (S.half >= 100) return end(null, 'Regla de los 50 movimientos');
    if (insufficient()) return end(null, 'Material insuficiente');
    status();
    if (mode === 'ai' && S.turn === 'b') aiTurn();
  }
  function insufficient() {
    const ps = S.board.filter(Boolean).map(p => typeOf(p)).filter(t => t !== 'k');
    return ps.length === 0 || (ps.length === 1 && (ps[0] === 'n' || ps[0] === 'b'));
  }
  function aiTurn() {
    thinking = true; status(); render();
    const g = gen;
    setTimeout(() => {
      if (g !== gen) return;
      const m = bestMove(S);
      thinking = false;
      play(m);
    }, 60);
  }
  function end(winner, why) {
    over = true;
    if (!winner) { $('status').textContent = `🤝 Tablas: ${why.toLowerCase()}`; Sfx.play('click'); }
    else if (mode === 'ai') {
      if (winner === 'w') { $('status').textContent = `🎉 ¡${why}! Has ganado`; Wallet.addTickets(REWARD[depth]); Sfx.play('big'); }
      else { $('status').textContent = `🤖 ${why}: gana la IA`; Sfx.play('lose'); }
    } else { $('status').textContent = `🎉 ${why}: ganan las ${winner === 'w' ? 'blancas' : 'negras'}`; Sfx.play('win'); }
    Progress.round();
    render();
  }

  function reset() {
    gen++;
    S = initial(); history = []; sel = -1; lastMove = null; over = false; thinking = false;
    legal = legalMoves(S);
    render(); status();
  }
  $('undo').onclick = () => {
    if (!history.length || thinking) return;
    gen++;
    let h = history.pop();
    if (mode === 'ai' && h.S.turn === 'b' && history.length) h = history.pop();
    S = h.S; lastMove = h.lastMove; over = false; sel = -1;
    legal = legalMoves(S);
    render(); status();
  };
  function seg(id, fn) {
    $(id).addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      fn(b.dataset.v); reset();
    });
  }
  seg('diff', v => { depth = +v; });
  seg('mode', v => { mode = v; });
  $('new').onclick = reset;
  reset();
  window.__chess = { perft: (d, st = initial()) => { if (!d) return 1; let n = 0; for (const m of legalMoves(st)) n += window.__chess.perft(d - 1, make(st, m)); return n; } };
})();
