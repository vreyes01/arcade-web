(() => {
  UI.header('Tres en Raya');
  const $ = id => document.getElementById(id);
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  let b, turn, over, mode = 'facil', starter = 'X';
  const score = { X: 0, O: 0 };

  const cells = [];
  for (let i = 0; i < 9; i++) {
    const d = document.createElement('div');
    d.className = 'sq';
    d.onclick = () => play(i);
    $('board').appendChild(d);
    cells.push(d);
  }

  const winner = bd => {
    for (const l of LINES) if (bd[l[0]] && bd[l[0]] === bd[l[1]] && bd[l[1]] === bd[l[2]]) return { p: bd[l[0]], line: l };
    return bd.every(Boolean) ? { p: null } : null;
  };
  function minimax(bd, p) {
    const w = winner(bd);
    if (w) return { s: w.p === 'O' ? 10 : w.p === 'X' ? -10 : 0 };
    let best = { s: p === 'O' ? -Infinity : Infinity, i: -1 };
    for (let i = 0; i < 9; i++) {
      if (bd[i]) continue;
      bd[i] = p;
      const r = minimax(bd, p === 'O' ? 'X' : 'O');
      bd[i] = null;
      const s = r.s * 0.9;
      if (p === 'O' ? s > best.s : s < best.s) best = { s, i };
    }
    return best;
  }
  function aiMove() {
    const free = b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    let i;
    if (mode === 'facil') {
      // Gana si puede, bloquea a veces, si no al azar
      const tryLine = p => free.find(k => { b[k] = p; const w = winner(b); b[k] = null; return w && w.p === p; });
      i = tryLine('O');
      if (i === undefined && Math.random() < 0.55) i = tryLine('X');
      if (i === undefined) i = free[Math.floor(Math.random() * free.length)];
    } else {
      i = free.length === 9 ? [0, 2, 4, 6, 8][Math.floor(Math.random() * 5)] : minimax(b.slice(), 'O').i;
    }
    setTimeout(() => place(i), 380);
  }

  function place(i) {
    if (over || b[i]) return;
    b[i] = turn;
    cells[i].className = `sq ${turn.toLowerCase()}`;
    cells[i].innerHTML = `<span>${turn === 'X' ? '✕' : '◯'}</span>`;
    Sfx.play('click');
    const w = winner(b);
    if (w) return end(w);
    turn = turn === 'X' ? 'O' : 'X';
    status();
    if (mode !== 'pvp' && turn === 'O') aiMove();
  }
  function play(i) {
    if (over || b[i] || (mode !== 'pvp' && turn === 'O')) return;
    place(i);
  }

  function end(w) {
    over = true;
    if (w.p) {
      score[w.p]++;
      w.line.forEach(k => cells[k].classList.add('win'));
      if (mode !== 'pvp' && w.p === 'X') { Wallet.addTickets(3); Sfx.play('win'); }
      else if (mode !== 'pvp') Sfx.play('lose');
      else Sfx.play('win');
    } else {
      if (mode === 'imposible') Wallet.addTickets(3);
      Sfx.play('click');
    }
    Progress.round();
    $('s1').textContent = score.X; $('s2').textContent = score.O;
    status(w);
  }

  function status(w) {
    const vsAI = mode !== 'pvp';
    let t;
    if (w) t = w.p ? (vsAI ? (w.p === 'X' ? '🎉 ¡Ganaste!' : '🤖 Gana la IA') : `🎉 ¡Gana ${w.p === 'X' ? '✕' : '◯'}!`) : '🤝 Empate';
    else t = vsAI ? (turn === 'X' ? 'Tu turno (✕)' : 'La IA piensa…') : `Turno de ${turn === 'X' ? '✕' : '◯'}`;
    $('status').textContent = t;
  }

  function reset() {
    b = Array(9).fill(null); over = false;
    turn = starter;
    starter = starter === 'X' ? 'O' : 'X';
    cells.forEach(c => { c.className = 'sq'; c.innerHTML = ''; });
    status();
    if (mode !== 'pvp' && turn === 'O') aiMove();
  }

  $('mode').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    $('mode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
    mode = btn.dataset.v; score.X = score.O = 0; starter = 'X';
    $('s1').textContent = 0; $('s2').textContent = 0;
    reset();
  });
  $('new').onclick = reset;
  reset();
})();
