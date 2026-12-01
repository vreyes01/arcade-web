(() => {
  UI.header('Memorama');
  const $ = id => document.getElementById(id);
  const ICONS = ['🍒', '🍋', '🍇', '🍉', '🍓', '🥝', '🍍', '🥥', '🦊', '🐼', '🐸', '🐙', '🦄', '🐝', '🚀', '🎸', '🎲', '💎', '⚽', '🎈'];
  const DIFF = { facil: { cols: 4, pairs: 6, reward: 5 }, normal: { cols: 4, pairs: 8, reward: 10 }, dificil: { cols: 6, pairs: 15, reward: 20 } };
  let diff = 'normal', cards, open, lock, moves, found, streak, bestStreak, t0, timer, started;

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function reset() {
    const d = DIFF[diff];
    const icons = shuffle(ICONS.slice()).slice(0, d.pairs);
    cards = shuffle([...icons, ...icons].map((ic, i) => ({ ic, id: i, done: false })));
    open = []; lock = false; moves = 0; found = 0; streak = 0; bestStreak = 0; started = false;
    clearInterval(timer);
    $('time').textContent = '0:00';
    const board = $('board');
    board.style.gridTemplateColumns = `repeat(${d.cols}, 1fr)`;
    board.style.maxWidth = d.cols === 6 ? '640px' : '460px';
    board.innerHTML = '';
    cards.forEach((c, i) => {
      const el = document.createElement('div');
      el.className = 'mcard';
      el.innerHTML = `<div class="in"><div class="b">?</div><div class="f">${c.ic}</div></div>`;
      el.onclick = () => flip(i);
      board.appendChild(el);
      c.el = el;
    });
    const best = Wallet.best(`memorama_${diff}`);
    $('best').textContent = best ? `${1000 - best} mov.` : '–';
    $('status').textContent = 'Encuentra todas las parejas';
    hud();
  }
  function hud() { $('moves').textContent = moves; $('streak').textContent = streak; }

  function flip(i) {
    const c = cards[i];
    if (lock || c.done || open.includes(c)) return;
    if (!started) {
      started = true; t0 = Date.now();
      timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); $('time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 500);
    }
    c.el.classList.add('up');
    Sfx.play('click');
    open.push(c);
    if (open.length < 2) return;
    moves++;
    const [a, b] = open;
    if (a.ic === b.ic) {
      a.done = b.done = true;
      found++; streak++; bestStreak = Math.max(bestStreak, streak);
      setTimeout(() => { a.el.classList.add('done'); b.el.classList.add('done'); }, 250);
      const r = b.el.getBoundingClientRect();
      Fx.sparkle(r.left + r.width / 2, r.top + r.height / 2, 14 + streak * 4, '#ffd23f');
      if (streak >= 3) Fx.floatText(`¡Racha x${streak}!`, '#ff3cac', { x: r.left + r.width / 2, y: r.top });
      Sfx.play(streak >= 3 ? 'coin' : 'tick');
      open = [];
      if (found === cards.length / 2) win();
    } else {
      streak = 0; lock = true;
      a.el.classList.add('bad'); b.el.classList.add('bad');
      setTimeout(() => {
        a.el.classList.remove('up', 'bad'); b.el.classList.remove('up', 'bad');
        open = []; lock = false;
      }, 750);
    }
    hud();
  }

  function win() {
    clearInterval(timer);
    const d = DIFF[diff];
    const perfect = d.pairs * 1.6;
    const bonus = Math.max(0, Math.round((perfect - moves) / 2)) + (bestStreak >= 4 ? bestStreak : 0);
    const tickets = d.reward + bonus;
    const secs = Math.floor((Date.now() - t0) / 1000);
    setTimeout(() => {
      Wallet.addTickets(tickets);
      Progress.round();
      const rec = Wallet.record(`memorama_${diff}`, 1000 - moves);
      $('best').textContent = `${1000 - Wallet.best(`memorama_${diff}`)} mov.`;
      $('status').textContent = `🎉 ¡Completado en ${moves} movimientos y ${secs} s! +${tickets} 🎟️${rec ? ' · ¡Récord!' : ''}`;
      Sfx.play('big');
      Fx.confetti(innerWidth / 2, innerHeight * 0.4, 120);
    }, 500);
  }

  $('diff').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    $('diff').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    diff = b.dataset.v; reset();
  });
  $('new').onclick = reset;
  reset();
})();
