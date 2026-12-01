(() => {
  UI.header('Conecta 4');

  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const COLS = 7, ROWS = 6, CELL = 90, TOP = 90;
  const W = cv.width, H = cv.height;
  const COLORS = { 1: ['#ff6b81', '#e0193f'], 2: ['#ffe066', '#f0a500'] };
  const REWARD = { facil: 5, normal: 15, dificil: 40 };
  const DEPTH = { facil: 2, normal: 4, dificil: 6 };
  const ORDER = [3, 2, 4, 1, 5, 0, 6]; // columnas centrales primero (mejor poda)

  let grid, turn, over, winCells, anim, thinking;
  let hoverCol = 3;
  let mode = 'ai', diff = 'normal', humanFirst = true;
  const score = { 1: 0, 2: 0 };

  const $ = id => document.getElementById(id);
  const statusEl = $('status');

  // ---------- Tablero con agujeros (pre-renderizado) ----------
  const boardImg = document.createElement('canvas');
  boardImg.width = W; boardImg.height = H;
  (function buildBoard() {
    const b = boardImg.getContext('2d');
    const g = b.createLinearGradient(0, TOP, 0, H);
    g.addColorStop(0, '#3b4cff'); g.addColorStop(1, '#2230b8');
    b.fillStyle = g;
    UI.roundRect(b, 4, TOP - 4, W - 8, H - TOP, 18);
    b.fill();
    b.globalCompositeOperation = 'destination-out';
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      b.beginPath(); b.arc(c * CELL + CELL / 2, TOP + r * CELL + CELL / 2, CELL * 0.38, 0, Math.PI * 2); b.fill();
    }
    b.globalCompositeOperation = 'source-over';
    b.strokeStyle = 'rgba(255,255,255,.18)'; b.lineWidth = 3;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      b.beginPath(); b.arc(c * CELL + CELL / 2, TOP + r * CELL + CELL / 2, CELL * 0.38 + 2, Math.PI * 0.9, Math.PI * 1.9); b.stroke();
    }
  })();

  // ---------- Reglas ----------
  const nextRow = (g, c) => { for (let r = ROWS - 1; r >= 0; r--) if (!g[r][c]) return r; return -1; };
  const validCols = g => ORDER.filter(c => g[0][c] === 0);
  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  function findWin(g, p) {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (g[r][c] !== p) continue;
      for (const [dr, dc] of DIRS) {
        const cells = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const rr = r + dr * k, cc = c + dc * k;
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || g[rr][cc] !== p) break;
          cells.push([rr, cc]);
        }
        if (cells.length === 4) return cells;
      }
    }
    return null;
  }

  // ---------- IA: minimax con poda alfa-beta ----------
  function scoreWindow(a, b, c, d, p) {
    const o = 3 - p;
    let pc = 0, oc = 0, e = 0;
    for (const v of [a, b, c, d]) { if (v === p) pc++; else if (v === o) oc++; else e++; }
    if (pc === 4) return 1000;
    if (pc === 3 && e === 1) return 6;
    if (pc === 2 && e === 2) return 2;
    if (oc === 3 && e === 1) return -8;
    if (oc === 2 && e === 2) return -1;
    return 0;
  }
  function heuristic(g, p) {
    let s = 0;
    for (let r = 0; r < ROWS; r++) if (g[r][3] === p) s += 4; else if (g[r][3] === 3 - p) s -= 4;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      for (const [dr, dc] of DIRS) {
        const r3 = r + dr * 3, c3 = c + dc * 3;
        if (r3 < 0 || r3 >= ROWS || c3 < 0 || c3 >= COLS) continue;
        s += scoreWindow(g[r][c], g[r + dr][c + dc], g[r + dr * 2][c + dc * 2], g[r3][c3], p);
      }
    }
    return s;
  }
  function minimax(g, depth, alpha, beta, maxi) {
    if (findWin(g, 2)) return [null, 100000 + depth];
    if (findWin(g, 1)) return [null, -100000 - depth];
    const cols = validCols(g);
    if (!cols.length) return [null, 0];
    if (depth === 0) return [null, heuristic(g, 2)];
    let bestCol = cols[0];
    if (maxi) {
      let best = -Infinity;
      for (const c of cols) {
        const r = nextRow(g, c); g[r][c] = 2;
        const v = minimax(g, depth - 1, alpha, beta, false)[1];
        g[r][c] = 0;
        if (v > best) { best = v; bestCol = c; }
        alpha = Math.max(alpha, v);
        if (alpha >= beta) break;
      }
      return [bestCol, best];
    }
    let best = Infinity;
    for (const c of cols) {
      const r = nextRow(g, c); g[r][c] = 1;
      const v = minimax(g, depth - 1, alpha, beta, true)[1];
      g[r][c] = 0;
      if (v < best) { best = v; bestCol = c; }
      beta = Math.min(beta, v);
      if (alpha >= beta) break;
    }
    return [bestCol, best];
  }

  function aiMove() {
    thinking = true;
    updateStatus();
    setTimeout(() => {
      const g = grid.map(r => r.slice());
      let col;
      if (diff === 'facil' && Math.random() < 0.35) {
        const cols = validCols(g);
        col = cols[Math.floor(Math.random() * cols.length)];
      } else {
        col = minimax(g, DEPTH[diff], -Infinity, Infinity, true)[0];
      }
      thinking = false;
      drop(col);
    }, 380);
  }

  // ---------- Flujo de juego ----------
  function reset() {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    over = false; winCells = null; anim = null; thinking = false;
    turn = (mode === 'ai' && !humanFirst) ? 2 : 1;
    updateStatus();
    if (isAiTurn()) aiMove();
  }
  const isAiTurn = () => mode === 'ai' && turn === 2 && !over;
  const canHumanPlay = () => !over && !anim && !thinking && !isAiTurn();

  function drop(col) {
    const row = nextRow(grid, col);
    if (row < 0 || anim) return;
    anim = { col, row, p: turn, y: TOP / 2, vy: 0, bounced: false };
    Sfx.play('click');
  }

  function finishDrop() {
    const { col, row, p } = anim;
    grid[row][col] = p;
    anim = null;
    const win = findWin(grid, p);
    if (win) {
      over = true; winCells = win; score[p]++;
      if (mode === 'ai' && p === 1) {
        const t = REWARD[diff];
        Wallet.addTickets(t);
        Sfx.play('big');
        UI.toast(`¡Victoria! +${t} 🎟️`, 'win');
      } else if (mode === 'ai') {
        Sfx.play('lose');
      } else {
        Sfx.play('win');
      }
    } else if (validCols(grid).length === 0) {
      over = true;
      Sfx.play('error');
    } else {
      turn = 3 - turn;
    }
    if (over) window.Progress && Progress.round();
    updateStatus();
    if (isAiTurn()) aiMove();
  }

  function updateStatus() {
    const name = p => mode === 'ai' ? (p === 1 ? 'Tú' : 'La IA') : `Jugador ${p}`;
    const dot = p => p === 1 ? '🔴' : '🟡';
    if (over && winCells) {
      const p = grid[winCells[0][0]][winCells[0][1]];
      statusEl.textContent = mode === 'ai' ? (p === 1 ? '🎉 ¡Has ganado!' : '🤖 Gana la IA') : `🎉 ¡Gana el ${name(p)}! ${dot(p)}`;
    } else if (over) {
      statusEl.textContent = '🤝 Empate: el tablero está lleno';
    } else if (thinking) {
      statusEl.textContent = '🤖 La IA está pensando…';
    } else {
      statusEl.textContent = `${dot(turn)} Turno: ${name(turn)}`;
    }
    $('s1').textContent = score[1];
    $('s2').textContent = score[2];
    $('lblP1').textContent = mode === 'ai' ? '🔴 Tú' : '🔴 Jugador 1';
    $('lblP2').textContent = mode === 'ai' ? '🟡 IA' : '🟡 Jugador 2';
  }

  // ---------- Controles ----------
  function bindSeg(id, onPick) {
    const el = $(id);
    el.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      Sfx.play('click');
      onPick(b.dataset.v);
    });
  }
  bindSeg('mode', v => {
    mode = v; score[1] = score[2] = 0;
    $('aiOpts').style.display = v === 'ai' ? 'flex' : 'none';
    reset();
  });
  bindSeg('diff', v => { diff = v; reset(); });
  bindSeg('first', v => { humanFirst = v === 'human'; reset(); });
  $('newGame').onclick = () => { Sfx.play('click'); reset(); };

  const colAt = e => Math.max(0, Math.min(COLS - 1, Math.floor(UI.canvasPoint(cv, e).x / CELL)));
  cv.addEventListener('pointermove', e => { hoverCol = colAt(e); });
  cv.addEventListener('pointerdown', e => {
    hoverCol = colAt(e);
    if (canHumanPlay()) drop(hoverCol);
  });
  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { hoverCol = Math.max(0, hoverCol - 1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { hoverCol = Math.min(COLS - 1, hoverCol + 1); e.preventDefault(); }
    else if ((e.key === 'Enter' || e.key === ' ') && canHumanPlay()) { e.preventDefault(); drop(hoverCol); }
  });

  // ---------- Dibujo ----------
  function piece(x, y, p, alpha = 1) {
    const [light, dark] = COLORS[p];
    const r = CELL * 0.4;
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, light); g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  let last = performance.now();
  function loop(now) {
    let frame = Math.min(0.25, (now - last) / 1000);
    last = now;
    // Subpasos fijos: la caída dura lo mismo aunque el navegador vaya a pocos FPS.
    while (frame > 0 && anim) {
      const dt = Math.min(1 / 120, frame);
      frame -= dt;
      stepAnim(dt);
    }
    draw(now);
    requestAnimationFrame(loop);
  }

  function stepAnim(dt) {
    {
      anim.vy += 3200 * dt;
      anim.y += anim.vy * dt;
      const target = TOP + anim.row * CELL + CELL / 2;
      if (anim.y >= target) {
        anim.y = target;
        if (!anim.bounced && anim.vy > 500) { anim.vy = -anim.vy * 0.25; anim.bounced = true; Sfx.play('drop'); }
        else finishDrop();
      }
    }
  }

  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1a1340'); bg.addColorStop(1, '#0e0a26');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Columna resaltada y ficha flotante
    if (canHumanPlay()) {
      ctx.fillStyle = 'rgba(255,255,255,.05)';
      ctx.fillRect(hoverCol * CELL, TOP, CELL, H - TOP);
      piece(hoverCol * CELL + CELL / 2, TOP / 2, turn, 0.9);
    }

    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (grid[r][c]) piece(c * CELL + CELL / 2, TOP + r * CELL + CELL / 2, grid[r][c]);
    }
    if (anim) piece(anim.col * CELL + CELL / 2, anim.y, anim.p);

    ctx.drawImage(boardImg, 0, 0);

    if (winCells) {
      const pulse = 0.6 + 0.4 * Math.sin(now / 150);
      ctx.strokeStyle = `rgba(255,255,255,${pulse})`;
      ctx.lineWidth = 6;
      ctx.shadowColor = '#fff'; ctx.shadowBlur = 18;
      for (const [r, c] of winCells) {
        ctx.beginPath(); ctx.arc(c * CELL + CELL / 2, TOP + r * CELL + CELL / 2, CELL * 0.4, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }
  }

  reset();
  requestAnimationFrame(loop);
})();
