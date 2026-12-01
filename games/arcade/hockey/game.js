(() => {
  UI.header('Air Hockey');
  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, M = 24;          // margen de la mesa
  const GOAL = 150, PR = 18, MR = 32, MAXV = 1500, WIN = 7, COST = 10;
  const REWARD = { 0.7: 15, 1: 30, 1.35: 50 };
  let mode = 'ai', skill = 1, state = 'idle', stuckT = 0, score = [0, 0], serveT = 0, flash = 0, flashColor = '#fff';
  const puck = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
  const me = { x: W / 2, y: H - 120, vx: 0, vy: 0, tx: W / 2, ty: H - 120 };
  const op = { x: W / 2, y: 120, vx: 0, vy: 0, tx: W / 2, ty: 120 };
  const trail = [];
  const ov = UI.overlay($('ov'));

  function resetPuck(towards) {
    puck.x = W / 2; puck.y = H / 2 + (towards === 0 ? 60 : -60);
    puck.vx = 0; puck.vy = 0;
    serveT = 0.8;
  }
  function start() {
    if (!Wallet.spendChips(COST)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
    Sfx.play('coin');
    ov.hide();
    score = [0, 0]; hud();
    state = 'play';
    resetPuck(Math.random() < 0.5 ? 0 : 1);
  }
  function hud() { $('s1').textContent = score[0]; $('s2').textContent = score[1]; }

  function goal(who) {
    score[who]++;
    hud();
    flash = 1; flashColor = who === 0 ? '#2de2e6' : '#ff3cac';
    Sfx.play(who === 0 ? 'win' : 'lose');
    if (who === 0) { Fx.shake(0.8); if (mode === 'ai') Wallet.addTickets(1); }
    if (score[who] >= WIN) return end(who);
    resetPuck(who === 0 ? 1 : 0);
  }
  function end(who) {
    state = 'over';
    let msg;
    if (mode === 'ai') {
      if (who === 0) { const t = REWARD[skill]; Wallet.addTickets(t); msg = `¡Ganaste ${score[0]}-${score[1]}! +${t} 🎟️`; Sfx.play('big'); }
      else msg = `La IA gana ${score[1]}-${score[0]}`;
    } else msg = `¡Gana el jugador ${who === 0 ? 'de abajo' : 'de arriba'}!`;
    Progress.round();
    setTimeout(() => ov.show(who === 0 || mode === 'pvp' ? '¡Victoria!' : 'Derrota', msg, `Revancha (${COST} 🪙)`, start), 600);
  }

  // ---------- Entrada (multitáctil) ----------
  const owners = new Map();
  function setTarget(pid, x, y, forceSide) {
    const side = forceSide ?? owners.get(pid);
    if (side === 0) { me.tx = x; me.ty = Math.max(H / 2 + MR, y); }
    else if (side === 1 && mode === 'pvp') { op.tx = x; op.ty = Math.min(H / 2 - MR, y); }
  }
  cv.addEventListener('pointerdown', e => {
    const p = UI.canvasPoint(cv, e);
    const side = mode === 'pvp' && p.y < H / 2 ? 1 : 0;
    owners.set(e.pointerId, side);
    cv.setPointerCapture(e.pointerId);
    setTarget(e.pointerId, p.x, p.y);
  });
  cv.addEventListener('pointermove', e => {
    const p = UI.canvasPoint(cv, e);
    if (!owners.has(e.pointerId) && e.pointerType === 'mouse') { setTarget(e.pointerId, p.x, p.y, 0); return; }
    setTarget(e.pointerId, p.x, p.y);
  });
  const release = e => owners.delete(e.pointerId);
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);

  // ---------- Física ----------
  function moveMallet(m, dt, maxSpeed) {
    const dx = m.tx - m.x, dy = m.ty - m.y;
    const d = Math.hypot(dx, dy);
    const step = Math.min(d, maxSpeed * dt);
    const nx = d ? m.x + dx / d * step : m.x, ny = d ? m.y + dy / d * step : m.y;
    m.vx = (nx - m.x) / dt; m.vy = (ny - m.y) / dt;
    m.x = Math.max(M + MR, Math.min(W - M - MR, nx));
    m.y = Math.max(M + MR, Math.min(H - M - MR, ny));
  }
  function aiThink() {
    const s = skill;
    const defendY = 110;
    if (puck.y < H / 2 && (puck.vy < 200 || puck.y < op.y)) {
      // Atacar: colocarse DETRÁS del disco (respecto a la portería rival) y empujar
      const gx = W / 2, gy = H + 40;
      let dx = gx - puck.x, dy = gy - puck.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const behind = PR + MR - 6;
      let tx = puck.x - dx * behind, ty = puck.y - dy * behind;
      const minY = M + MR, minX = M + MR, maxX = W - M - MR;
      if (ty < minY || tx < minX || tx > maxX) {
        // El disco está pegado a la pared: entrar desde el lado de la mesa para sacarlo
        tx = puck.x + (puck.x < W / 2 ? 1 : -1) * 6;
        ty = puck.y + PR + MR - 4;
      }
      op.tx = tx; op.ty = ty;
    } else {
      // Defender: colocarse entre el disco y la portería
      const t = puck.vy < 0 ? (puck.y - defendY) / -puck.vy : 0;
      const predX = puck.vy < 0 ? puck.x + puck.vx * Math.min(t, 0.6) : puck.x;
      op.tx = W / 2 + (predX - W / 2) * 0.75 * s;
      op.ty = defendY;
    }
    op.tx += Math.sin(performance.now() / 300) * 20 / s;
    op.ty = Math.min(H / 2 - MR, op.ty);
  }
  // Mantiene el disco dentro de la mesa (paredes rectas + esquinas redondeadas)
  const CR = 30;
  function confine(sound) {
    let hit = false;
    const inGoal = Math.abs(puck.x - W / 2) < GOAL / 2 - PR * 0.3;
    if (puck.x < M + PR) { puck.x = M + PR; puck.vx = Math.abs(puck.vx) * 0.9; hit = true; }
    if (puck.x > W - M - PR) { puck.x = W - M - PR; puck.vx = -Math.abs(puck.vx) * 0.9; hit = true; }
    if (!inGoal) {
      if (puck.y < M + PR) { puck.y = M + PR; puck.vy = Math.abs(puck.vy) * 0.9; hit = true; }
      if (puck.y > H - M - PR) { puck.y = H - M - PR; puck.vy = -Math.abs(puck.vy) * 0.9; hit = true; }
    }
    // Esquinas redondeadas
    const cx = puck.x < M + CR ? M + CR : puck.x > W - M - CR ? W - M - CR : null;
    const cy = puck.y < M + CR ? M + CR : puck.y > H - M - CR ? H - M - CR : null;
    if (cx !== null && cy !== null) {
      const dx = puck.x - cx, dy = puck.y - cy, d = Math.hypot(dx, dy), lim = CR - PR;
      if (d > lim) {
        const nx = dx / d, ny = dy / d;
        puck.x = cx + nx * lim; puck.y = cy + ny * lim;
        const vn = puck.vx * nx + puck.vy * ny;
        if (vn > 0) { puck.vx -= 1.9 * vn * nx; puck.vy -= 1.9 * vn * ny; }
        hit = true;
      }
    }
    if (hit && sound) Sfx.play('tick');
    return hit;
  }
  function collide(m) {
    const dx = puck.x - m.x, dy = puck.y - m.y;
    const d = Math.hypot(dx, dy), min = PR + MR;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d;
    puck.x = m.x + nx * min; puck.y = m.y + ny * min;
    const rvx = puck.vx - m.vx, rvy = puck.vy - m.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      puck.vx -= 1.9 * vn * nx; puck.vy -= 1.9 * vn * ny;
      const sp = Math.hypot(puck.vx, puck.vy);
      if (sp > MAXV) { puck.vx *= MAXV / sp; puck.vy *= MAXV / sp; }
      Sfx.play(sp > 700 ? 'thud' : 'tick');
    }
  }
  function step(dt) {
    if (state !== 'play') return;
    moveMallet(me, dt, 2600);
    if (mode === 'ai') aiThink();
    moveMallet(op, dt, mode === 'ai' ? 520 * skill : 2600);
    if (serveT > 0) { serveT -= dt; return; }
    puck.x += puck.vx * dt; puck.y += puck.vy * dt;
    puck.vx *= 0.997; puck.vy *= 0.997;
    // Paredes y porterías
    const inGoal = Math.abs(puck.x - W / 2) < GOAL / 2 - PR * 0.3;
    if (inGoal && puck.y < -PR) return goal(0);
    if (inGoal && puck.y > H + PR) return goal(1);
    confine(true);
    collide(me); collide(op);
    // Si un mazo empujó el disco contra la pared, el disco manda: se recoloca y se aparta el mazo
    if (confine(false)) { unpin(me); unpin(op); }
    // Anti-atasco: disco casi quieto pegado a una esquina
    const sp = Math.hypot(puck.vx, puck.vy);
    const nearWall = puck.x < M + PR + 4 || puck.x > W - M - PR - 4 || puck.y < M + PR + 4 || puck.y > H - M - PR - 4;
    stuckT = sp < 60 && nearWall ? stuckT + dt : 0;
    if (stuckT > 1.5) {
      stuckT = 0;
      const dx = W / 2 - puck.x, dy = H / 2 - puck.y, d = Math.hypot(dx, dy) || 1;
      puck.vx = dx / d * 260; puck.vy = dy / d * 260;
    }
  }
  function unpin(m) {
    const dx = m.x - puck.x, dy = m.y - puck.y, d = Math.hypot(dx, dy), min = PR + MR;
    if (d >= min) return;
    const nx = d ? dx / d : 0, ny = d ? dy / d : 1;
    m.x = Math.max(M + MR, Math.min(W - M - MR, puck.x + nx * min));
    m.y = Math.max(M + MR, Math.min(H - M - MR, puck.y + ny * min));
  }

  // ---------- Dibujo ----------
  function mallet(m, color) {
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = 25;
    ctx.beginPath(); ctx.arc(m.x, m.y, MR, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(m.x, m.y, MR * 0.62, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
    ctx.beginPath(); ctx.arc(m.x, m.y, MR * 0.4, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
    ctx.restore();
  }
  function draw() {
    ctx.fillStyle = '#0a0a1f'; ctx.fillRect(0, 0, W, H);
    // Mesa
    ctx.fillStyle = '#10163a';
    UI.roundRect(ctx, M, M, W - 2 * M, H - 2 * M, 30); ctx.fill();
    ctx.strokeStyle = '#9b6bff'; ctx.lineWidth = 6; ctx.shadowColor = '#9b6bff'; ctx.shadowBlur = 16;
    UI.roundRect(ctx, M, M, W - 2 * M, H - 2 * M, 30); ctx.stroke();
    ctx.shadowBlur = 0;
    // Agujeros de aire
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    for (let y = M + 20; y < H - M; y += 24) for (let x = M + 20; x < W - M; x += 24) ctx.fillRect(x, y, 2, 2);
    // Líneas
    ctx.strokeStyle = 'rgba(255,60,172,.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(M, H / 2); ctx.lineTo(W - M, H / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 60, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(45,226,230,.4)';
    ctx.beginPath(); ctx.arc(W / 2, M, 90, 0, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(W / 2, H - M, 90, Math.PI, Math.PI * 2); ctx.stroke();
    // Porterías
    ctx.fillStyle = '#05030a';
    ctx.fillRect(W / 2 - GOAL / 2, 0, GOAL, M + 2);
    ctx.fillRect(W / 2 - GOAL / 2, H - M - 2, GOAL, M + 2);
    ctx.fillStyle = '#ff3cac'; ctx.fillRect(W / 2 - GOAL / 2, M - 3, GOAL, 3);
    ctx.fillStyle = '#2de2e6'; ctx.fillRect(W / 2 - GOAL / 2, H - M, GOAL, 3);
    // Marcador grande en el centro
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#fff'; ctx.font = '900 90px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(score[1], W / 2, H / 2 - 110); ctx.fillText(score[0], W / 2, H / 2 + 110);
    ctx.globalAlpha = 1;
    // Estela del disco
    trail.forEach((t, i) => { ctx.globalAlpha = i / trail.length * 0.35; ctx.beginPath(); ctx.arc(t.x, t.y, PR * (i / trail.length), 0, Math.PI * 2); ctx.fillStyle = '#ffd23f'; ctx.fill(); });
    ctx.globalAlpha = 1;
    // Disco
    ctx.save();
    ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.arc(puck.x, puck.y, PR, 0, Math.PI * 2); ctx.fillStyle = serveT > 0 && Math.floor(serveT * 10) % 2 ? '#fff6c2' : '#ffd23f'; ctx.fill();
    ctx.restore();
    mallet(op, '#ff3cac');
    mallet(me, (window.Shop && Shop.equipped('mallet')) || '#2de2e6');
    if (flash > 0) { ctx.globalAlpha = flash * 0.4; ctx.fillStyle = flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const n = 4;
    for (let i = 0; i < n; i++) step(dt / n);
    trail.push({ x: puck.x, y: puck.y });
    if (trail.length > 10) trail.shift();
    flash = Math.max(0, flash - dt * 2);
    draw();
    requestAnimationFrame(loop);
  }

  function seg(id, fn) {
    $(id).addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      fn(b.dataset.v);
    });
  }
  seg('mode', v => { mode = v; });
  seg('diff', v => { skill = +v; });
  ov.show('Air Hockey', 'El primero que llegue a 7 goles gana. ¡Mete el disco en la portería rosa!', `Jugar (${COST} 🪙)`, start);
  requestAnimationFrame(loop);
})();
