(() => {
  UI.header('Dominó');
  const $ = id => document.getElementById(id);
  const PIP = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const NAMES = ['Tú', 'Bot Norte', 'Bot Este', 'Bot Oeste'];
  let nPlayers = 2, hands, bone, chain, L, Rgt, turn, passes, over, pending = null, gen = 0, scores = [0, 0, 0, 0], matchOver = false;

  const pips = t => t[0] + t[1];
  const handPips = h => h.reduce((a, t) => a + pips(t), 0);
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function tileEl(t, orient = 'h', back = false) {
    const el = document.createElement('div');
    el.className = `tile ${orient}${back ? ' back' : ''}`;
    for (const v of t) {
      const h = document.createElement('div');
      h.className = 'half';
      for (let k = 0; k < 9; k++) { const i = document.createElement('i'); if (PIP[v].includes(k)) i.className = 'on'; h.appendChild(i); }
      el.appendChild(h);
    }
    return el;
  }

  const fits = t => chain.length === 0 || t[0] === L || t[1] === L || t[0] === Rgt || t[1] === Rgt;
  const sides = t => {
    if (!chain.length) return ['R'];
    const s = [];
    if (t[0] === L || t[1] === L) s.push('L');
    if (t[0] === Rgt || t[1] === Rgt) s.push('R');
    return s;
  };

  function place(p, idx, side) {
    const t = hands[p].splice(idx, 1)[0];
    let placed;
    if (!chain.length) { placed = t; L = t[0]; Rgt = t[1]; chain.push(placed); }
    else if (side === 'L') {
      placed = t[1] === L ? t : [t[1], t[0]];
      L = placed[0]; chain.unshift(placed);
    } else {
      placed = t[0] === Rgt ? t : [t[1], t[0]];
      Rgt = placed[1]; chain.push(placed);
    }
    placed.fresh = true;
    passes = 0;
    Sfx.play('click');
    render();
    if (!hands[p].length) return endRound(p);
    next();
  }

  function next() {
    turn = (turn + 1) % nPlayers;
    render();
    if (turn !== 0) {
      const g = gen;
      setTimeout(() => { if (g === gen) aiTurn(); }, 750);
    } else if (!hands[0].some(fits) && !bone.length) {
      $('msg').textContent = 'No puedes jugar: pasa';
    } else $('msg').textContent = 'Tu turno';
  }

  function aiTurn() {
    if (over) return;
    const h = hands[turn];
    let options = h.map((t, i) => ({ t, i })).filter(o => fits(o.t));
    while (!options.length && bone.length && nPlayers === 2) {
      h.push(bone.pop());
      Sfx.play('tick');
      options = h.map((t, i) => ({ t, i })).filter(o => fits(o.t));
    }
    if (!options.length) return doPass(turn);
    // Prefiere dobles y fichas de muchos puntos
    options.sort((a, b) => (pips(b.t) + (b.t[0] === b.t[1] ? 6 : 0)) - (pips(a.t) + (a.t[0] === a.t[1] ? 6 : 0)));
    const o = options[0];
    const s = sides(o.t);
    place(turn, o.i, s[Math.floor(Math.random() * s.length)]);
  }

  function doPass(p) {
    passes++;
    $('msg').textContent = `${NAMES[p]} pasa`;
    Sfx.play('error');
    if (passes >= nPlayers) return endRound(null);
    next();
  }

  function endRound(winner) {
    over = true;
    let pts = 0, w = winner;
    if (w === null) {
      // Cierre: gana quien tenga menos puntos
      const totals = hands.map(handPips);
      w = totals.indexOf(Math.min(...totals));
      pts = totals.reduce((a, b, i) => a + (i === w ? 0 : b), 0);
    } else pts = hands.reduce((a, h, i) => a + (i === w ? 0 : handPips(h)), 0);
    scores[w] += pts;
    render(true);
    const closed = winner === null ? 'Juego cerrado. ' : '';
    if (w === 0) {
      const t = nPlayers === 4 ? 15 : 8;
      Wallet.addTickets(t);
      $('msg').textContent = `${closed}🎉 ¡Ganas la ronda! +${pts} puntos`;
      Sfx.play('win');
    } else {
      $('msg').textContent = `${closed}${NAMES[w]} gana la ronda (+${pts})`;
      Sfx.play('lose');
    }
    Progress.round();
    if (scores[w] >= 100) {
      matchOver = true;
      if (w === 0) { setTimeout(() => { Wallet.addTickets(30); Fx.banner('🏆 ¡PARTIDA GANADA!', 'Llegaste a 100 puntos', 'gold'); }, 800); }
      $('msg').textContent += ` · ${w === 0 ? '¡Ganaste la partida!' : `${NAMES[w]} gana la partida`}`;
      $('new').textContent = 'Nueva partida';
    } else $('new').textContent = 'Siguiente ronda ▶';
    renderScore();
  }

  function render(reveal = false) {
    // Mesa
    const ch = $('chain');
    ch.innerHTML = '';
    chain.forEach(t => {
      const el = tileEl(t, t[0] === t[1] ? 'v' : 'h');
      if (t.fresh) { el.classList.add('new'); t.fresh = false; }
      ch.appendChild(el);
    });
    if (!chain.length) ch.innerHTML = '<span class="label">La mesa está vacía</span>';
    // Rivales
    $('opps').innerHTML = '';
    for (let p = 1; p < nPlayers; p++) {
      const d = document.createElement('div');
      d.className = `opp${turn === p && !over ? ' turn' : ''}`;
      d.innerHTML = `<span>${NAMES[p]} · ${hands[p].length} fichas</span>`;
      const backs = document.createElement('div');
      backs.className = 'backs';
      hands[p].forEach(t => backs.appendChild(tileEl(t, 'v', !reveal)));
      d.appendChild(backs);
      $('opps').appendChild(d);
    }
    // Mi mano
    const hd = $('hand');
    hd.innerHTML = '';
    const myTurn = turn === 0 && !over;
    hands[0].forEach((t, i) => {
      const el = tileEl(t, 'v');
      el.style.setProperty('--t', '34px');
      const ok = myTurn && fits(t);
      el.classList.add(ok ? 'ok' : myTurn ? 'no' : 'idle');
      el.onclick = () => humanPick(i);
      hd.appendChild(el);
    });
    $('myPips').textContent = handPips(hands[0]);
    $('bone').textContent = bone.length;
    const canPlay = hands[0].some(fits);
    $('draw').disabled = !myTurn || canPlay || !bone.length || nPlayers === 4;
    $('pass').disabled = !myTurn || canPlay || (bone.length > 0 && nPlayers === 2);
    $('ends').hidden = pending === null;
  }
  function renderScore() {
    $('score').innerHTML = scores.slice(0, nPlayers).map((s, i) => `<div style="display:flex;justify-content:space-between;padding:6px 10px;border-radius:10px;background:var(--bg2);border:1px solid var(--line);font-weight:700"><span>${NAMES[i]}</span><b>${s}</b></div>`).join('');
  }

  function humanPick(i) {
    if (turn !== 0 || over) return;
    const t = hands[0][i];
    if (!fits(t)) { Sfx.play('error'); return; }
    const s = sides(t);
    if (s.length === 2 && L !== Rgt) { pending = i; render(); $('msg').textContent = '¿En qué extremo la pones?'; return; }
    pending = null;
    place(0, i, s[0]);
  }
  $('playL').onclick = () => { const i = pending; pending = null; place(0, i, 'L'); };
  $('playR').onclick = () => { const i = pending; pending = null; place(0, i, 'R'); };
  $('draw').onclick = () => { if (bone.length) { hands[0].push(bone.pop()); Sfx.play('tick'); render(); } };
  $('pass').onclick = () => doPass(0);

  function deal() {
    gen++;
    if (matchOver) { scores = [0, 0, 0, 0]; matchOver = false; }
    const set = [];
    for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) set.push([a, b]);
    shuffle(set);
    hands = Array.from({ length: nPlayers }, () => set.splice(0, 7));
    bone = nPlayers === 2 ? set : [];
    chain = []; L = Rgt = null; passes = 0; over = false; pending = null;
    // Empieza quien tenga el doble más alto (y lo juega)
    let starter = 0, best = -1, idx = 0;
    hands.forEach((h, p) => h.forEach((t, i) => { if (t[0] === t[1] && t[0] > best) { best = t[0]; starter = p; idx = i; } }));
    if (best < 0) { // nadie tiene dobles: la ficha más alta
      hands.forEach((h, p) => h.forEach((t, i) => { if (pips(t) > best) { best = pips(t); starter = p; idx = i; } }));
    }
    $('new').textContent = 'Nueva partida';
    renderScore();
    turn = starter;
    $('msg').textContent = `${NAMES[starter]} sale`;
    render();
    setTimeout(() => place(starter, idx, 'R'), 600);
  }

  $('new').onclick = deal;
  $('count').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    $('count').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    nPlayers = +b.dataset.v; scores = [0, 0, 0, 0]; deal();
  });
  deal();
})();
