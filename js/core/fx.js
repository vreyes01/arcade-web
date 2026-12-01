// Efectos visuales globales: confeti, monedas que vuelan al monedero, banners, destellos y sacudidas.
// Se conecta solo al monedero, así que todos los juegos los obtienen sin cambios.
(function () {
  const EMOJI = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  const COLORS = ['#ff3cac', '#2de2e6', '#ffd23f', '#3ddc84', '#9b6bff', '#ff8c42'];
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Capa de partículas ----------
  const cv = document.createElement('canvas');
  cv.className = 'fx-layer';
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const mount = () => { document.body.appendChild(cv); resize(); };
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  addEventListener('resize', resize);

  const parts = [];
  let running = false, last = 0;
  function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.target) {
        // Primero sale disparada; luego vuela hacia el monedero
        const r = p.target.getBoundingClientRect();
        const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
        if (p.life > p.delay) {
          const k = Math.min(1, (p.life - p.delay) / 0.55);
          const e = k * k * (3 - 2 * k);
          p.x = p.sx + (tx - p.sx) * e + Math.sin(k * Math.PI) * p.curve;
          p.y = p.sy + (ty - p.sy) * e - Math.sin(k * Math.PI) * 60;
          p.size = p.base * (1 - k * 0.45);
          if (k >= 1) {
            parts.splice(i, 1);
            p.target.classList.remove('bump'); void p.target.offsetWidth; p.target.classList.add('bump');
            if (Math.random() < 0.6) Sfx.play('tick');
            continue;
          }
        } else {
          p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          p.sx = p.x; p.sy = p.y;
        }
      } else {
        p.vy += p.g * dt;
        p.vx *= p.drag; p.vy *= p.drag;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.life > p.max) { parts.splice(i, 1); continue; }
      }
      const fade = p.target ? 1 : Math.min(1, (p.max - p.life) * 2);
      ctx.globalAlpha = Math.max(0, fade);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      if (p.type === 'rect') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 * (0.4 + Math.abs(Math.sin(p.life * 10))));
      } else if (p.type === 'spark') {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(0, 0, p.size * (1 - p.life / p.max), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.font = `${p.size}px ${EMOJI}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff';
        ctx.fillText(p.text, 0, 0);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(loop);
    else { running = false; ctx.clearRect(0, 0, W, H); }
  }

  // ---------- Posición del último clic (origen de los efectos) ----------
  let lastPt = null;
  addEventListener('pointerdown', e => { lastPt = { x: e.clientX, y: e.clientY }; }, true);
  function origin() {
    if (lastPt) return lastPt;
    const stage = document.querySelector('.stage, .felt, .view3d');
    if (stage) { const r = stage.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    return { x: W / 2, y: H / 2 };
  }

  // ---------- API ----------
  function confetti(x, y, n = 90, power = 1) {
    if (reduced) n = Math.min(n, 20);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
      const s = (300 + Math.random() * 600) * power;
      parts.push({ type: 'rect', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 900, drag: 0.985, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, size: 8 + Math.random() * 8, color: COLORS[i % COLORS.length], life: 0, max: 1.6 + Math.random() * 1.2 });
    }
    kick();
  }
  function rain(n = 140) {
    for (let i = 0; i < n; i++) {
      parts.push({ type: Math.random() < 0.25 ? 'emoji' : 'rect', text: ['🪙', '⭐', '💎'][i % 3], x: Math.random() * W, y: -20 - Math.random() * H * 0.6, vx: (Math.random() - 0.5) * 80, vy: 100 + Math.random() * 200, g: 300, drag: 0.995, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8, size: 10 + Math.random() * 14, color: COLORS[i % COLORS.length], life: 0, max: 3 + Math.random() });
    }
    kick();
  }
  function sparkle(x, y, n = 24, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 260;
      parts.push({ type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 200, drag: 0.94, rot: 0, vr: 0, size: 3 + Math.random() * 4, color: color || COLORS[i % COLORS.length], life: 0, max: 0.6 + Math.random() * 0.5 });
    }
    kick();
  }
  function fly(targetSel, n = 8, emoji = '🪙', from) {
    const target = document.querySelector(targetSel);
    if (!target) return;
    const o = from || origin();
    const cnt = reduced ? Math.min(n, 3) : n;
    for (let i = 0; i < cnt; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, s = 200 + Math.random() * 300;
      parts.push({ text: emoji, target, x: o.x, y: o.y, sx: o.x, sy: o.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 26, base: 26, delay: 0.18 + i * 0.045, curve: (Math.random() - 0.5) * 160, life: 0, rot: 0 });
    }
    kick();
  }
  function floatText(text, color = '#ffd23f', at) {
    const o = at || origin();
    const el = document.createElement('div');
    el.className = 'fx-float';
    el.textContent = text;
    el.style.left = `${o.x}px`; el.style.top = `${o.y}px`; el.style.color = color;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }
  let bannerEl = null, bannerT = null, bannerBusy = false;
  const bannerQueue = [];
  function banner(title, sub = '', kind = 'gold', ms = 2300) {
    if (bannerBusy) { if (bannerQueue.length < 4) bannerQueue.push([title, sub, kind, ms]); return; }
    bannerBusy = true;
    if (!bannerEl) {
      bannerEl = document.createElement('div');
      bannerEl.className = 'fx-banner';
      bannerEl.innerHTML = '<div class="rays"></div><div class="box"><div class="t"></div><div class="s"></div></div>';
      document.body.appendChild(bannerEl);
      bannerEl.addEventListener('click', () => { clearTimeout(bannerT); bannerEl.classList.remove('show'); bannerBusy = false; if (bannerQueue.length) setTimeout(() => banner(...bannerQueue.shift()), 250); });
    }
    bannerEl.dataset.kind = kind;
    bannerEl.querySelector('.t').textContent = title;
    bannerEl.querySelector('.s').innerHTML = sub;
    bannerEl.classList.remove('show'); void bannerEl.offsetWidth;
    bannerEl.classList.add('show');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => {
      bannerEl.classList.remove('show');
      bannerBusy = false;
      if (bannerQueue.length) setTimeout(() => banner(...bannerQueue.shift()), 250);
    }, ms);
  }
  function shake(strength = 1) {
    if (reduced) return;
    const el = document.querySelector('.game-page') || document.body;
    el.style.setProperty('--shake', `${6 * strength}px`);
    el.classList.remove('fx-shake'); void el.offsetWidth; el.classList.add('fx-shake');
    setTimeout(() => el.classList.remove('fx-shake'), 500);
  }
  function flash(color = 'rgba(255,210,63,.35)') {
    const el = document.createElement('div');
    el.className = 'fx-flash';
    el.style.background = color;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 600);
  }

  // ---------- Conexión automática con el monedero ----------
  let lastBet = 0, lastBetAt = 0;
  const _spend = Wallet.spendChips.bind(Wallet);
  const _addChips = Wallet.addChips.bind(Wallet);
  const _addTickets = Wallet.addTickets.bind(Wallet);
  const _addItem = Wallet.addItem.bind(Wallet);

  Wallet.spendChips = function (n) {
    const ok = _spend(n);
    if (ok) {
      const now = performance.now();
      // Apuestas seguidas (varias fichas en la mesa) cuentan como una sola ronda
      lastBet = now - lastBetAt < 2500 ? lastBet + n : n;
      lastBetAt = now;
    }
    return ok;
  };
  Wallet.addChips = function (n, opts = {}) {
    _addChips(n);
    if (opts.quiet || n <= 0) return;
    const ratio = n / Math.max(1, lastBet || n);
    const o = origin();
    if (ratio >= 10 && n >= 100) {
      banner('¡GRAN PREMIO!', `+${UI.fmt(n)} 🪙`, 'gold');
      confetti(W / 2, H * 0.45, 160, 1.3); rain(80);
      shake(1.4); flash();
      fly('.wallet .chips', 16, '🪙', o);
    } else if (ratio >= 3) {
      confetti(o.x, o.y, 60, 0.8);
      floatText(`+${UI.fmt(n)}`, '#ffd23f', o);
      fly('.wallet .chips', 10, '🪙', o);
    } else {
      floatText(`+${UI.fmt(n)}`, '#ffd23f', o);
      fly('.wallet .chips', Math.max(3, Math.min(8, Math.round(ratio * 3))), '🪙', o);
    }
  };
  Wallet.addTickets = function (n, opts = {}) {
    _addTickets(n);
    if (opts.quiet || n <= 0) return;
    const o = origin();
    floatText(`+${UI.fmt(n)} 🎟️`, '#2de2e6', o);
    fly('.wallet .tickets', Math.max(3, Math.min(14, Math.round(n / 5))), '🎟️', o);
    if (n >= 100) { banner('¡LLUVIA DE TICKETS!', `+${UI.fmt(n)} 🎟️`, 'cyan'); confetti(W / 2, H * 0.45, 120); shake(1); }
    else if (n >= 25) confetti(o.x, o.y, 50, 0.7);
  };
  Wallet.addItem = function (item) {
    _addItem(item);
    banner('¡NUEVO PREMIO!', `<span style="font-size:3.2rem;font-family:${EMOJI}">${item}</span><br>Añadido a tu colección`, 'pink');
    sparkle(W / 2, H * 0.45, 40);
  };

  window.Fx = { confetti, rain, sparkle, fly, floatText, banner, shake, flash, origin };
})();
