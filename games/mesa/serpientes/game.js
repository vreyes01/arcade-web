(() => {
  UI.header('Serpientes y Escaleras');
  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const S = cv.width / 10;
  const SNAKES = { 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 };
  const LADDERS = { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 };
  const PLAYERS = [
    { name: 'Tú', color: '#ff3cac', bot: false },
    { name: 'Bot Azul', color: '#2de2e6', bot: true },
    { name: 'Bot Oro', color: '#ffd23f', bot: true },
    { name: 'Bot Verde', color: '#3ddc84', bot: true }
  ];
  const SNAKE_COLORS = ['#3ddc84', '#9b6bff', '#ff8c42', '#2de2e6', '#ff5a5f'];
  let count = 2, players, turn, busy, over, gen = 0;

  // Centro de la casilla n (1..100), en zigzag desde abajo a la izquierda
  function pos(n) {
    const i = n - 1, row = Math.floor(i / 10);
    const col = row % 2 === 0 ? i % 10 : 9 - (i % 10);
    return { x: col * S + S / 2, y: (9 - row) * S + S / 2 };
  }

  // ---------- Tablero pre-renderizado ----------
  const boardImg = document.createElement('canvas');
  boardImg.width = boardImg.height = cv.width;
  (() => {
    const g = boardImg.getContext('2d');
    for (let n = 1; n <= 100; n++) {
      const p = pos(n);
      const i = n - 1, row = Math.floor(i / 10);
      g.fillStyle = (row + (i % 10)) % 2 ? '#2a1d5c' : '#3a2a7a';
      g.fillRect(p.x - S / 2, p.y - S / 2, S, S);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.font = 'bold 13px system-ui'; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText(n, p.x - S / 2 + 5, p.y - S / 2 + 4);
    }
    const end = pos(100);
    g.font = '28px "Segoe UI Emoji","Apple Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('🏆', end.x, end.y + 6);
    // Escaleras
    for (const [a, b] of Object.entries(LADDERS)) {
      const p1 = pos(+a), p2 = pos(b);
      const dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.hypot(dx, dy);
      const nx = -dy / len * 10, ny = dx / len * 10;
      g.strokeStyle = '#d9a35f'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(p1.x + nx, p1.y + ny); g.lineTo(p2.x + nx, p2.y + ny); g.stroke();
      g.beginPath(); g.moveTo(p1.x - nx, p1.y - ny); g.lineTo(p2.x - nx, p2.y - ny); g.stroke();
      g.lineWidth = 4;
      const rungs = Math.floor(len / 22);
      for (let k = 1; k < rungs; k++) {
        const t = k / rungs, x = p1.x + dx * t, y = p1.y + dy * t;
        g.beginPath(); g.moveTo(x + nx, y + ny); g.lineTo(x - nx, y - ny); g.stroke();
      }
    }
    // Serpientes (curvas con cabeza)
    Object.entries(SNAKES).forEach(([a, b], k) => {
      const h = pos(+a), t = pos(b);
      const col = SNAKE_COLORS[k % SNAKE_COLORS.length];
      const mx = (h.x + t.x) / 2, my = (h.y + t.y) / 2;
      const off = (k % 2 ? 1 : -1) * 60;
      const c1 = { x: mx + off, y: my - 30 }, c2 = { x: mx - off, y: my + 30 };
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 16;
      g.beginPath(); g.moveTo(h.x, h.y + 3); g.bezierCurveTo(c1.x, c1.y + 3, c2.x, c2.y + 3, t.x, t.y + 3); g.stroke();
      g.strokeStyle = col; g.lineWidth = 13;
      g.beginPath(); g.moveTo(h.x, h.y); g.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, t.x, t.y); g.stroke();
      g.setLineDash([4, 10]); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(h.x, h.y); g.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, t.x, t.y); g.stroke();
      g.setLineDash([]);
      g.fillStyle = col; g.beginPath(); g.ellipse(h.x, h.y, 13, 10, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(h.x - 5, h.y - 3, 3.5, 0, Math.PI * 2); g.arc(h.x + 5, h.y - 3, 3.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#111';
      g.beginPath(); g.arc(h.x - 5, h.y - 3, 1.8, 0, Math.PI * 2); g.arc(h.x + 5, h.y - 3, 1.8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ff3c5a'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(h.x, h.y + 8); g.lineTo(h.x, h.y + 14); g.lineTo(h.x - 3, h.y + 17); g.moveTo(h.x, h.y + 14); g.lineTo(h.x + 3, h.y + 17); g.stroke();
    });
  })();

  function draw() {
    ctx.drawImage(boardImg, 0, 0);
    players.forEach((p, i) => {
      const off = [[-10, -10], [10, -10], [-10, 10], [10, 10]][i];
      const x = p.x + off[0] * (players.length > 1 ? 1 : 0), y = p.y + off[1];
      ctx.beginPath(); ctx.arc(x, y + 3, 11, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - p.hop, 11, 0, Math.PI * 2); ctx.fillStyle = p.color; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = i === turn && !over ? '#fff' : 'rgba(0,0,0,.4)'; ctx.stroke();
    });
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function moveTo(p, n, g) {
    const from = { x: p.x, y: p.y }, to = pos(n);
    for (let k = 1; k <= 8; k++) {
      if (g !== gen) return;
      const t = k / 8;
      p.x = from.x + (to.x - from.x) * t; p.y = from.y + (to.y - from.y) * t;
      p.hop = Math.sin(t * Math.PI) * 12;
      draw();
      await sleep(16);
    }
    p.hop = 0; p.sq = n;
  }
  async function slide(p, n, g) {
    const from = { x: p.x, y: p.y }, to = pos(n);
    for (let k = 1; k <= 30; k++) {
      if (g !== gen) return;
      const t = k / 30, e = t * t * (3 - 2 * t);
      p.x = from.x + (to.x - from.x) * e; p.y = from.y + (to.y - from.y) * e;
      draw();
      await sleep(16);
    }
    p.sq = n;
  }

  function showDie(v) {
    const map = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
    [...$('die').children].forEach((d, i) => d.classList.toggle('on', map[v].includes(i)));
  }

  async function roll() {
    if (busy || over) return;
    busy = true; ui();
    const g = gen;
    const p = players[turn];
    const die = $('die');
    die.classList.remove('roll'); void die.offsetWidth; die.classList.add('roll');
    for (let k = 0; k < 6; k++) { showDie(1 + Math.floor(Math.random() * 6)); Sfx.play('tick'); await sleep(70); }
    const v = 1 + Math.floor(Math.random() * 6);
    showDie(v);
    Sfx.play('click');
    if (g !== gen) return;
    // Avanzar casilla a casilla; si se pasa del 100, rebota
    let cur = p.sq, dir = 1;
    const path = [];
    for (let k = 0; k < v; k++) { if (cur === 100) dir = -1; cur += dir; path.push(cur); }
    for (const n of path) { await moveTo(p, n, g); Sfx.play('tick'); }
    if (g !== gen) return;
    let msg = `${p.name} saca un ${v}.`;
    if (LADDERS[p.sq]) {
      msg += ` ¡Escalera hasta el ${LADDERS[p.sq]}! 🪜`;
      Sfx.play('win');
      if (!p.bot) Fx.sparkle(cv.getBoundingClientRect().left + pos(p.sq).x * cv.clientWidth / cv.width, cv.getBoundingClientRect().top + pos(p.sq).y * cv.clientHeight / cv.height, 24, '#ffd23f');
      await slide(p, LADDERS[p.sq], g);
    } else if (SNAKES[p.sq]) {
      msg += ` ¡Serpiente! Baja al ${SNAKES[p.sq]} 🐍`;
      Sfx.play('lose');
      if (!p.bot) Fx.shake(0.6);
      await slide(p, SNAKES[p.sq], g);
    }
    if (g !== gen) return;
    $('status').textContent = msg;
    draw();
    if (p.sq === 100) return end(p);
    if (v !== 6) turn = (turn + 1) % players.length;
    else $('status').textContent += ' ¡Saca un 6: tira otra vez!';
    busy = false;
    ui();
    if (players[turn].bot) setTimeout(() => { if (g === gen) roll(); }, 650);
  }

  function end(p) {
    over = true; busy = false;
    if (!p.bot) {
      const t = 10 * (players.length - 1);
      Wallet.addTickets(t);
      $('status').textContent = `🎉 ¡Has ganado! +${t} 🎟️`;
      Sfx.play('big');
    } else {
      $('status').textContent = `🏆 Gana ${p.name}`;
      Sfx.play('lose');
    }
    Progress.round();
    ui(); draw();
  }

  function ui() {
    $('roll').disabled = busy || over || players[turn].bot;
    $('players').innerHTML = players.map((p, i) => `<div class="${i === turn && !over ? 'turn' : ''}"><span class="tok" style="background:${p.color}"></span>${p.name}<b>${p.sq || 'salida'}</b></div>`).join('');
  }

  function reset() {
    gen++;
    const start = pos(1);
    players = PLAYERS.slice(0, count).map(p => ({ ...p, sq: 0, x: start.x - S, y: start.y, hop: 0 }));
    turn = 0; busy = false; over = false;
    showDie(1);
    $('status').textContent = '¡Tira el dado para empezar!';
    ui(); draw();
  }

  $('roll').onclick = roll;
  $('new').onclick = reset;
  $('count').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    $('count').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    count = +b.dataset.v; reset();
  });
  window.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); if (!players[turn].bot) roll(); } });
  reset();
})();
