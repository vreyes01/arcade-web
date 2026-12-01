// Efectos visuales globales: confeti de papel, monedas y tickets que vuelan al monedero,
// destellos, ondas, tarjetas de premio, sacudidas suaves y resplandores.
// Se conecta solo al monedero, así que todos los juegos los obtienen sin cambios.
(function () {
  const EMOJI = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  const PALETTE = ['#ffc940', '#ffffff', '#3d7bff', '#ff5fa8', '#2de2e6', '#8b6bff', '#ffe08a'];
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAX_PARTS = 900;

  // ---------- Capa de partículas ----------
  const cv = document.createElement('canvas');
  cv.className = 'fx-layer';
  const ctx = cv.getContext('2d');
  let W = innerWidth, H = innerHeight, dpr = 1;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const mount = () => { document.body.appendChild(cv); resize(); };
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  addEventListener('resize', resize);

  // ---------- Sprites pre-renderizados ----------
  function sprite(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w * 2; c.height = h * 2;
    const g = c.getContext('2d'); g.scale(2, 2); draw(g, w, h);
    return c;
  }
  function coinFace(dark) {
    return sprite(48, 48, (g, w) => {
      const r = w / 2;
      const gr = g.createRadialGradient(r * 0.7, r * 0.6, 2, r, r, r);
      if (dark) { gr.addColorStop(0, '#e0a92a'); gr.addColorStop(1, '#7a5208'); }
      else { gr.addColorStop(0, '#fff4c4'); gr.addColorStop(0.45, '#ffcd3c'); gr.addColorStop(1, '#a8740a'); }
      g.fillStyle = gr; g.beginPath(); g.arc(r, r, r - 1, 0, Math.PI * 2); g.fill();
      g.strokeStyle = dark ? 'rgba(80,50,0,.6)' : 'rgba(140,90,0,.55)'; g.lineWidth = 2;
      g.beginPath(); g.arc(r, r, r - 7, 0, Math.PI * 2); g.stroke();
      // Estrella grabada
      g.save(); g.translate(r, r); g.fillStyle = dark ? 'rgba(90,60,0,.55)' : 'rgba(160,105,0,.5)';
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 4.5 : 10; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); g.fill(); g.restore();
      if (!dark) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(r * 0.7, r * 0.55, r * 0.35, r * 0.16, -0.6, 0, Math.PI * 2); g.fill(); }
    });
  }
  const COIN = coinFace(false), COIN_BACK = coinFace(true);
  const TICKET = sprite(52, 30, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#7af3f5'); gr.addColorStop(1, '#2a8cff');
    g.fillStyle = gr;
    g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 5); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (const x of [1, w - 1]) { g.beginPath(); g.arc(x, h / 2, 5, 0, Math.PI * 2); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.setLineDash([2, 2]); g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(w * 0.68, 4); g.lineTo(w * 0.68, h - 4); g.stroke();
    g.setLineDash([]); g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '800 11px Inter, system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WIN', w * 0.36, h / 2 + 0.5);
  });
  const glintCache = new Map();
  function glintSprite(color) {
    if (glintCache.has(color)) return glintCache.get(color);
    const s = sprite(64, 64, (g, w) => {
      const c = w / 2;
      const gr = g.createRadialGradient(c, c, 0, c, c, c * 0.5);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(c, c, c * 0.5, 0, Math.PI * 2); g.fill();
      // Destello en cruz
      for (const [sx, sy] of [[1, 0.06], [0.06, 1]]) {
        const lg = g.createRadialGradient(c, c, 0, c, c, c);
        lg.addColorStop(0, 'rgba(255,255,255,.95)'); lg.addColorStop(0.4, color); lg.addColorStop(1, 'rgba(0,0,0,0)');
        g.save(); g.translate(c, c); g.scale(sx, sy); g.translate(-c, -c);
        g.fillStyle = lg; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill(); g.restore();
      }
    });
    glintCache.set(color, s);
    return s;
  }
  // Tono más oscuro para el reverso del confeti
  const shadeCache = new Map();
  function shade(hex) {
    if (shadeCache.has(hex)) return shadeCache.get(hex);
    const n = parseInt(hex.slice(1), 16);
    const f = v => Math.round(v * 0.62);
    const s = `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
    shadeCache.set(hex, s); return s;
  }

  // ---------- Motor ----------
  const parts = [];
  let running = false, last = 0;
  function add(p) { if (parts.length < MAX_PARTS) parts.push(p); }
  function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
  const easeInOut = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life < 0) continue;   // aún en espera
      if (step[p.type](p, dt) === false) { parts.splice(i, 1); continue; }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (parts.length) requestAnimationFrame(loop);
    else { running = false; ctx.clearRect(0, 0, W, H); }
  }

  const step = {
    // Papel de confeti: gira en 3D, se balancea y frena con el aire.
    paper(p, dt) {
      p.vy += 520 * dt;
      const drag = 1 - p.drag * dt;
      p.vx *= drag; p.vy *= drag;
      if (p.vy > p.term) p.vy += (p.term - p.vy) * Math.min(1, dt * 4);
      p.flip += p.vf * dt; p.rot += p.vr * dt; p.sway += dt * p.swayF;
      p.x += (p.vx + Math.sin(p.sway) * p.swayA) * dt; p.y += p.vy * dt;
      if (p.life > p.max || p.y > H + 40) return false;
      const c = Math.cos(p.flip);
      ctx.globalAlpha = Math.min(1, (p.max - p.life) * 1.5);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, c);
      ctx.fillStyle = c >= 0 ? p.color : shade(p.color);
      if (p.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2); ctx.fill(); }
      else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    },
    // Moneda o ticket que cae girando (lluvia de premios).
    drop(p, dt) {
      p.vy += 700 * dt; p.vy = Math.min(p.vy, p.term);
      p.x += p.vx * dt; p.y += p.vy * dt; p.spin += p.vs * dt; p.rot += p.vr * dt;
      if (p.y > H + 60) return false;
      drawToken(p.kind, p.x, p.y, p.size, p.spin, p.rot, Math.min(1, (p.max - p.life) * 2));
      if (p.life > p.max) return false;
    },
    // Ficha que vuela al monedero por una curva con estela.
    fly(p, dt) {
      const r = p.target.getBoundingClientRect();
      const tx = r.left + 18, ty = r.top + r.height / 2;
      const k = Math.min(1, p.life / p.dur), e = easeInOut(k);
      // Curva de Bézier cuadrática: origen → punto de control → monedero
      const cx = p.cx, cy = p.cy;
      const x = (1 - e) * (1 - e) * p.sx + 2 * (1 - e) * e * cx + e * e * tx;
      const y = (1 - e) * (1 - e) * p.sy + 2 * (1 - e) * e * cy + e * e * ty;
      p.trail.push(x, y); if (p.trail.length > 16) p.trail.splice(0, 2);
      p.spin += dt * 14;
      // Estela
      ctx.globalCompositeOperation = 'lighter';
      for (let j = 2; j < p.trail.length; j += 2) {
        const a = j / p.trail.length;
        ctx.globalAlpha = a * 0.35;
        ctx.strokeStyle = p.kind === 'ticket' ? '#4fd8ff' : '#ffcf4a';
        ctx.lineWidth = p.size * 0.35 * a; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.trail[j - 2], p.trail[j - 1]); ctx.lineTo(p.trail[j], p.trail[j + 1]); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      const s = p.size * (1 - e * 0.45) * (k < 0.12 ? 0.4 + k / 0.12 * 0.6 : 1);
      drawToken(p.kind, x, y, s, p.spin, 0, 1, p.text);
      if (k >= 1) {
        p.target.classList.remove('bump'); void p.target.offsetWidth; p.target.classList.add('bump');
        if (p.sound && window.Sfx) Sfx.play('tick');
        glint(tx, ty, p.kind === 'ticket' ? '#4fd8ff' : '#ffd666', 22, 0.35);
        return false;
      }
    },
    // Destello en forma de estrella.
    glint(p, dt) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; p.vy += p.g * dt;
      const k = p.life / p.max;
      if (k >= 1) return false;
      const s = p.size * Math.sin(Math.min(1, k * 1.15) * Math.PI);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + k * p.vr);
      ctx.drawImage(glintSprite(p.color), -s / 2, -s / 2, s, s);
      ctx.restore(); ctx.globalCompositeOperation = 'source-over';
    },
    // Onda expansiva.
    ring(p) {
      const k = p.life / p.max;
      if (k >= 1) return false;
      const e = 1 - Math.pow(1 - k, 3);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(0.5, p.width * (1 - k));
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * e, 0, Math.PI * 2); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    },
    // Emoji genérico (para premios que no son fichas ni tickets).
    emoji(p, dt) {
      p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.life > p.max || p.y > H + 40) return false;
      ctx.globalAlpha = Math.min(1, (p.max - p.life) * 2);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.font = `${p.size}px ${EMOJI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(p.text, 0, 0); ctx.restore();
    }
  };

  function drawToken(kind, x, y, size, spin, rot, alpha, text) {
    ctx.globalAlpha = alpha;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    if (kind === 'coin') {
      const c = Math.cos(spin);
      ctx.scale(Math.max(0.08, Math.abs(c)), 1);
      ctx.drawImage(c >= 0 ? COIN : COIN_BACK, -size / 2, -size / 2, size, size);
    } else if (kind === 'ticket') {
      ctx.rotate(Math.sin(spin * 0.5) * 0.35);
      ctx.scale(1, 0.75 + Math.abs(Math.cos(spin * 0.5)) * 0.25);
      ctx.drawImage(TICKET, -size * 0.6, -size * 0.35, size * 1.2, size * 0.7);
    } else {
      ctx.font = `${size}px ${EMOJI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text || '⭐', 0, 0);
    }
    ctx.restore();
  }
  const kindOf = e => e === '🪙' ? 'coin' : e === '🎟️' || e === '🎟' ? 'ticket' : 'emoji';

  // ---------- Posición del último clic (origen de los efectos) ----------
  let lastPt = null;
  addEventListener('pointerdown', e => { lastPt = { x: e.clientX, y: e.clientY }; }, true);
  function origin() {
    if (lastPt) return lastPt;
    const stage = document.querySelector('.stage, .felt, .view3d');
    if (stage) { const r = stage.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    return { x: W / 2, y: H / 2 };
  }

  // ---------- API de partículas ----------
  function paper(x, y, a, s, delay = 0) {
    const shape = Math.random();
    const streamer = shape > 0.85;
    add({
      type: 'paper', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: -delay,
      w: streamer ? 3 + Math.random() * 2 : 6 + Math.random() * 6, h: streamer ? 14 + Math.random() * 10 : 4 + Math.random() * 5,
      shape: shape < 0.15 ? 'circle' : 'rect', color: PALETTE[(Math.random() * PALETTE.length) | 0],
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 8, flip: Math.random() * 6.28, vf: 6 + Math.random() * 10,
      sway: Math.random() * 6.28, swayF: 3 + Math.random() * 3, swayA: 20 + Math.random() * 40,
      drag: 1.6 + Math.random() * 1.2, term: 90 + Math.random() * 90, max: 2.6 + Math.random() * 1.6
    });
  }
  // Explosión de confeti desde un punto.
  function confetti(x, y, n = 90, power = 1) {
    if (reduced) n = Math.min(n, 20);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15;
      paper(x, y, a, (260 + Math.random() * 520) * power);
    }
    ring(x, y, { color: '#ffd666', r1: 90 * power });
    kick();
  }
  // Dos cañones de confeti desde las esquinas inferiores.
  function cannons(n = 160) {
    if (reduced) n = 30;
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0;
      const a = left ? -Math.PI / 2 + 0.35 + Math.random() * 0.35 : -Math.PI / 2 - 0.35 - Math.random() * 0.35;
      paper(left ? -10 : W + 10, H + 10, a, 700 + Math.random() * 650, Math.random() * 0.25);
    }
    kick();
  }
  // Lluvia de monedas (y algo de confeti) desde arriba.
  function rain(n = 120, kind = 'coin') {
    if (reduced) n = Math.min(n, 24);
    for (let i = 0; i < n; i++) {
      if (i % 3 === 2) { paper(Math.random() * W, -20 - Math.random() * 120, Math.PI / 2, 60, Math.random() * 1.2); continue; }
      add({
        type: 'drop', kind, x: Math.random() * W, y: -40 - Math.random() * 80, vx: (Math.random() - 0.5) * 60, vy: 80 + Math.random() * 160,
        life: -Math.random() * 1.4, size: 22 + Math.random() * 14, spin: Math.random() * 6, vs: 6 + Math.random() * 8,
        rot: (Math.random() - 0.5) * 0.4, vr: (Math.random() - 0.5) * 1.2, term: 520 + Math.random() * 240, max: 4
      });
    }
    kick();
  }
  function glint(x, y, color = '#ffd666', size = 34, max = 0.55, vx = 0, vy = 0) {
    add({ type: 'glint', x, y, vx, vy, g: 0, color, size, max, life: 0, rot: Math.random() * 0.8, vr: (Math.random() - 0.5) * 1.5 });
    kick();
  }
  function sparkle(x, y, n = 24, color) {
    if (reduced) n = Math.min(n, 8);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 260;
      add({
        type: 'glint', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 60, life: -Math.random() * 0.15,
        color: color || ['#ffd666', '#ffffff', '#7fb3ff', '#ff8fc4'][i % 4],
        size: 14 + Math.random() * 26, max: 0.5 + Math.random() * 0.6, rot: Math.random(), vr: (Math.random() - 0.5) * 3
      });
    }
    kick();
  }
  function ring(x, y, { color = '#ffd666', r0 = 6, r1 = 110, width = 4, max = 0.6, delay = 0 } = {}) {
    if (reduced) return;
    add({ type: 'ring', x, y, color, r0, r1, width, max, life: -delay });
    kick();
  }
  function fly(targetSel, n = 8, emoji = '🪙', from) {
    const target = document.querySelector(targetSel);
    if (!target) return;
    const o = from || origin();
    const cnt = reduced ? Math.min(n, 3) : n;
    const kind = kindOf(emoji);
    const r = target.getBoundingClientRect();
    for (let i = 0; i < cnt; i++) {
      const sx = o.x + (Math.random() - 0.5) * 50, sy = o.y + (Math.random() - 0.5) * 30;
      const tx = r.left + 18, ty = r.top + r.height / 2;
      // Punto de control: arco hacia un lado para que no vayan en línea recta
      const mx = (sx + tx) / 2, my = (sy + ty) / 2, side = (Math.random() - 0.5) * 2;
      add({
        type: 'fly', kind, text: emoji, target, sx, sy,
        cx: mx + side * 180 - (ty - sy) * 0.15, cy: my - 120 - Math.random() * 120,
        life: -(0.05 + i * 0.06), dur: 0.7 + Math.random() * 0.25, size: kind === 'ticket' ? 26 : 24,
        spin: Math.random() * 6, trail: [], sound: i % 2 === 0
      });
    }
    kick();
  }

  // ---------- Texto flotante ----------
  function floatText(text, color = '#ffd23f', at) {
    const o = at || origin();
    const el = document.createElement('div');
    el.className = 'fx-float';
    el.textContent = text;
    el.style.left = `${o.x}px`; el.style.top = `${o.y}px`; el.style.setProperty('--c', color);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }

  // ---------- Tarjeta de premio ----------
  const KIND = { gold: '#ffc940', cyan: '#2de2e6', pink: '#ff5fa8', violet: '#8b6bff' };
  let bannerEl = null, bannerT = null, bannerBusy = false;
  const bannerQueue = [];
  function closeBanner() {
    clearTimeout(bannerT);
    bannerEl.classList.remove('show'); bannerEl.classList.add('hide');
    setTimeout(() => {
      bannerEl.classList.remove('hide');
      bannerBusy = false;
      if (bannerQueue.length) banner(...bannerQueue.shift());
    }, 380);
  }
  function countUp(el) {
    const to = +el.dataset.n, t0 = performance.now(), dur = Math.min(1100, 400 + to / 20);
    (function tick(now) {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = UI.fmt(Math.round(to * e));
      if (k < 1 && el.isConnected) requestAnimationFrame(tick);
    })(t0);
  }
  function banner(title, sub = '', kind = 'gold', ms = 2400) {
    if (bannerBusy) { if (bannerQueue.length < 4) bannerQueue.push([title, sub, kind, ms]); return; }
    bannerBusy = true;
    if (!bannerEl) {
      bannerEl = document.createElement('div');
      bannerEl.className = 'fx-banner';
      bannerEl.innerHTML = '<div class="halo"></div><div class="card"><i class="sweep"></i><div class="t"></div><div class="rule"></div><div class="s"></div><div class="hint">Toca para continuar</div></div>';
      document.body.appendChild(bannerEl);
      bannerEl.addEventListener('click', () => { if (bannerEl.classList.contains('show')) closeBanner(); });
    }
    bannerEl.style.setProperty('--kc', KIND[kind] || kind);
    bannerEl.querySelector('.t').textContent = title;
    // El primer "+número" de la línea secundaria se anima como contador.
    bannerEl.querySelector('.s').innerHTML = String(sub).replace(/\+([\d.]{1,12})(?![\d.])/, (m, n) => `+<span class="cnt" data-n="${n.replace(/\./g, '')}">0</span>`);
    bannerEl.classList.remove('show', 'hide'); void bannerEl.offsetWidth;
    bannerEl.classList.add('show');
    const cnt = bannerEl.querySelector('.cnt');
    if (cnt) setTimeout(() => countUp(cnt), 180);
    const card = bannerEl.querySelector('.card').getBoundingClientRect();
    setTimeout(() => {
      glint(card.left + 14, card.top + 12, KIND[kind] || '#fff', 46, 0.8);
      glint(card.right - 14, card.bottom - 12, '#ffffff', 38, 0.8);
    }, 250);
    clearTimeout(bannerT);
    bannerT = setTimeout(closeBanner, ms);
  }

  // ---------- Sacudida suave (amortiguada) ----------
  let trauma = 0, shakeEl = null, shaking = false;
  function shake(strength = 1) {
    if (reduced) return;
    shakeEl = document.querySelector('.game-page') || document.querySelector('main') || document.body;
    trauma = Math.min(1.2, trauma + strength * 0.6);
    if (shaking) return;
    shaking = true;
    let t0 = performance.now(), prev = t0;
    (function tick(now) {
      const dt = (now - prev) / 1000; prev = now;
      trauma = Math.max(0, trauma - dt * 1.8);
      const s = trauma * trauma * 9, t = (now - t0) / 1000;
      if (s < 0.05) { shakeEl.style.transform = ''; shaking = false; return; }
      const x = (Math.sin(t * 53) + Math.sin(t * 31.7) * 0.6) * s * 0.6;
      const y = (Math.sin(t * 47.3 + 1) + Math.sin(t * 27.1) * 0.6) * s * 0.45;
      const r = Math.sin(t * 41) * s * 0.04;
      shakeEl.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg)`;
      requestAnimationFrame(tick);
    })(t0);
  }

  // ---------- Resplandor radial desde el origen ----------
  function flash(color = 'rgba(255,201,64,.32)', at) {
    if (reduced) return;
    const o = at || origin();
    const el = document.createElement('div');
    el.className = 'fx-flash';
    el.style.background = `radial-gradient(circle at ${o.x}px ${o.y}px, ${color}, transparent 55%)`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 800);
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
      banner('GRAN PREMIO', `+${UI.fmt(n)} fichas`, 'gold', 2800);
      cannons(170); rain(60, 'coin');
      ring(o.x, o.y, { r1: 220, width: 6, max: 0.8 }); ring(o.x, o.y, { r1: 320, width: 3, max: 1, delay: 0.12 });
      sparkle(o.x, o.y, 30); shake(1.2); flash('rgba(255,201,64,.38)', o);
      fly('.wallet .chips', 16, '🪙', o);
    } else if (ratio >= 3) {
      confetti(o.x, o.y, 55, 0.8);
      sparkle(o.x, o.y, 14); flash('rgba(255,201,64,.22)', o);
      floatText(`+${UI.fmt(n)}`, '#ffc940', o);
      fly('.wallet .chips', 10, '🪙', o);
    } else {
      ring(o.x, o.y, { r1: 60, width: 2.5, max: 0.45 });
      glint(o.x, o.y, '#ffd666', 40, 0.5);
      floatText(`+${UI.fmt(n)}`, '#ffc940', o);
      fly('.wallet .chips', Math.max(3, Math.min(8, Math.round(ratio * 3))), '🪙', o);
    }
  };
  Wallet.addTickets = function (n, opts = {}) {
    _addTickets(n);
    if (opts.quiet || n <= 0) return;
    const o = origin();
    floatText(`+${UI.fmt(n)} tickets`, '#4fd8ff', o);
    fly('.wallet .tickets', Math.max(3, Math.min(14, Math.round(n / 5))), '🎟️', o);
    if (n >= 100) {
      banner('LLUVIA DE TICKETS', `+${UI.fmt(n)} tickets`, 'cyan');
      cannons(130); rain(40, 'ticket'); shake(0.9);
    } else if (n >= 25) { confetti(o.x, o.y, 45, 0.7); sparkle(o.x, o.y, 10, '#7fe9ff'); }
    else ring(o.x, o.y, { color: '#4fd8ff', r1: 60, width: 2.5, max: 0.45 });
  };
  Wallet.addItem = function (item) {
    _addItem(item);
    banner('NUEVO PREMIO', `<span class="big-emoji" style="font-family:${EMOJI}">${item}</span><br>Añadido a tu colección`, 'pink');
    sparkle(W / 2, H * 0.45, 36);
    ring(W / 2, H * 0.45, { color: '#ff8fc4', r1: 240, width: 4, max: 0.8 });
  };

  window.Fx = { confetti, cannons, rain, sparkle, glint, ring, fly, floatText, banner, shake, flash, origin };
})();
