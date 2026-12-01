(() => {
  UI.header('Batalla Naval');
  const $ = id => document.getElementById(id);
  const SHIPS = [['Portaaviones', 5], ['Acorazado', 4], ['Crucero', 3], ['Crucero', 3], ['Destructor', 2]];
  let me, foe, over, turn, shots, hits, aiQueue, aiTried, gen = 0, started;

  function placeFleet() {
    const grid = Array(100).fill(-1), ships = [];
    SHIPS.forEach(([name, len], id) => {
      for (;;) {
        const hor = Math.random() < 0.5;
        const r = Math.floor(Math.random() * (hor ? 10 : 11 - len)), c = Math.floor(Math.random() * (hor ? 11 - len : 10));
        const cellsIdx = Array.from({ length: len }, (_, k) => (r + (hor ? 0 : k)) * 10 + c + (hor ? k : 0));
        // Sin tocarse (ni siquiera en diagonal)
        const ok = cellsIdx.every(i => {
          const rr = Math.floor(i / 10), cc = i % 10;
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const nr = rr + dr, nc = cc + dc;
            if (nr >= 0 && nr < 10 && nc >= 0 && nc < 10 && grid[nr * 10 + nc] !== -1) return false;
          }
          return true;
        });
        if (!ok) continue;
        cellsIdx.forEach(i => { grid[i] = id; });
        ships.push({ name, len, cells: cellsIdx, hits: 0 });
        break;
      }
    });
    return { grid, ships, shot: Array(100).fill(false) };
  }

  function build(el, onClick) {
    el.innerHTML = '';
    for (let i = 0; i < 100; i++) {
      const d = document.createElement('div');
      d.className = 'sq';
      if (onClick) d.onclick = () => onClick(i);
      el.appendChild(d);
    }
  }

  function render() {
    const draw = (el, side, reveal) => {
      [...el.children].forEach((d, i) => {
        const id = side.grid[i];
        let cls = 'sq';
        if (reveal && id >= 0) cls += ' ship';
        if (side.shot[i]) cls += ` shot ${id >= 0 ? 'hit' : 'miss'}`;
        if (id >= 0 && side.ships[id].hits === side.ships[id].len) cls += ' sunk';
        d.className = cls;
      });
    };
    draw($('enemy'), foe, over);
    draw($('mine'), me, true);
    const fleet = side => side.ships.map(s => `<span class="${s.hits === s.len ? 'dead' : ''}">${s.name} (${s.len})</span>`).join('');
    $('fleetE').innerHTML = fleet(foe);
    $('fleetM').innerHTML = fleet(me);
    $('shots').textContent = shots;
    $('acc').textContent = shots ? `${Math.round(hits / shots * 100)} %` : '–';
    $('enemy').classList.toggle('locked', turn !== 'me' || over);
    $('shuffle').disabled = started;
  }

  function fire(side, i) {
    side.shot[i] = true;
    const id = side.grid[i];
    if (id < 0) return { hit: false };
    const ship = side.ships[id];
    ship.hits++;
    return { hit: true, sunk: ship.hits === ship.len ? ship : null };
  }

  function playerShot(i) {
    if (over || turn !== 'me' || foe.shot[i]) return;
    started = true;
    shots++;
    const r = fire(foe, i);
    const cell = $('enemy').children[i].getBoundingClientRect();
    const at = { x: cell.left + cell.width / 2, y: cell.top + cell.height / 2 };
    if (r.hit) {
      hits++;
      Sfx.play('thud'); Fx.sparkle(at.x, at.y, 18, '#ff8c42');
      if (r.sunk) { Sfx.play('win'); Fx.floatText(`¡${r.sunk.name} hundido!`, '#ffd23f', at); Fx.shake(0.7); }
      $('status').textContent = r.sunk ? `¡Hundiste el ${r.sunk.name.toLowerCase()}! Dispara otra vez` : '¡Tocado! Dispara otra vez';
    } else {
      Sfx.play('drop');
      $('status').textContent = 'Agua…';
      turn = 'ai';
      const g = gen;
      setTimeout(() => { if (g === gen) aiTurn(); }, 700);
    }
    render();
    if (foe.ships.every(s => s.hits === s.len)) end(true);
  }

  // IA: busca en patrón de damero y, al tocar, persigue el barco
  function aiPick() {
    while (aiQueue.length) {
      const i = aiQueue.shift();
      if (!me.shot[i]) return i;
    }
    const free = [];
    for (let i = 0; i < 100; i++) if (!me.shot[i] && ((Math.floor(i / 10) + i % 10) % 2 === 0)) free.push(i);
    const pool = free.length ? free : [...Array(100).keys()].filter(i => !me.shot[i]);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function aiTurn() {
    if (over) return;
    const i = aiPick();
    const r = fire(me, i);
    if (r.hit) {
      Sfx.play('thud');
      const rr = Math.floor(i / 10), cc = i % 10;
      if (r.sunk) aiQueue = [];
      else {
        const prevHits = aiTried.filter(k => me.grid[k] === me.grid[i] && me.shot[k]);
        const neighbours = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dr, dc]) => [rr + dr, cc + dc]).filter(([a, b]) => a >= 0 && a < 10 && b >= 0 && b < 10).map(([a, b]) => a * 10 + b);
        if (prevHits.length) {
          // Ya conoce la orientación: sigue la línea
          const horiz = prevHits.some(k => Math.floor(k / 10) === rr);
          aiQueue = neighbours.filter(k => horiz ? Math.floor(k / 10) === rr : k % 10 === cc).concat(aiQueue);
        } else aiQueue = neighbours.concat(aiQueue);
      }
      aiTried.push(i);
      $('status').textContent = r.sunk ? `💥 La IA hundió tu ${r.sunk.name.toLowerCase()}` : '💥 La IA te ha tocado';
      render();
      if (me.ships.every(s => s.hits === s.len)) return end(false);
      const g = gen;
      setTimeout(() => { if (g === gen) aiTurn(); }, 650);
    } else {
      Sfx.play('drop');
      turn = 'me';
      $('status').textContent = 'La IA falló. ¡Tu turno!';
      render();
    }
  }

  function end(won) {
    over = true;
    render();
    if (won) {
      const bonus = Math.max(0, 70 - shots);
      const t = 20 + bonus;
      Wallet.addTickets(t);
      $('status').textContent = `🎉 ¡Victoria en ${shots} disparos! +${t} 🎟️`;
      Sfx.play('big');
    } else {
      $('status').textContent = '☠ La IA hundió tu flota';
      Sfx.play('lose');
    }
    Progress.round();
  }

  function reset() {
    gen++;
    me = placeFleet(); foe = placeFleet();
    over = false; turn = 'me'; shots = 0; hits = 0; aiQueue = []; aiTried = []; started = false;
    build($('enemy'), playerShot);
    build($('mine'));
    $('status').textContent = 'Dispara al mar enemigo';
    render();
  }
  $('new').onclick = reset;
  $('shuffle').onclick = () => { if (!started) { me = placeFleet(); render(); Sfx.play('click'); } };
  reset();
})();
