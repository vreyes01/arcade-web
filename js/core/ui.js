// Cabecera común (monedero + sonido) y avisos emergentes.
(function () {
  const fmt = n => Number(n).toLocaleString('es');

  // ---------- Iconos (trazos simples, heredan el color) ----------
  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    casino: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
    mesa: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    arcade: '<path d="M5 21h14v-3a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z"/><path d="M12 16V9"/><circle cx="12" cy="6" r="3"/>',
    cube: '<path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z"/><path d="m3.5 7 8.5 4.5L20.5 7M12 11.5v10"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13"/><path d="M12 8c-1.5-3-5-4.5-5.5-2.5S9 8 12 8zM12 8c1.5-3 5-4.5 5.5-2.5S15 8 12 8z"/>',
    box: '<path d="M3 9h18v11H3z"/><path d="m3 9 2-5h14l2 5M10 13h4"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    vol: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    mute: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 6M21 9l-5 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    fire: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.5 1 2.5 2 3 0-3-1-5.5 1-8.5z"/>',
    ticket: '<path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z"/><path d="M14 6v2M14 11v2M14 16v2"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m4 6 1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>'
  };
  const icon = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  // ---------- Biblioteca: favoritos y jugados recientemente ----------
  const LIB_KEY = 'neonArcade.library.v1';
  let lib;
  try { lib = JSON.parse(localStorage.getItem(LIB_KEY)) || {}; } catch (e) { lib = {}; }
  lib.fav = Array.isArray(lib.fav) ? lib.fav : [];
  lib.recent = Array.isArray(lib.recent) ? lib.recent : [];
  const libSubs = new Set();
  const libSave = () => { try { localStorage.setItem(LIB_KEY, JSON.stringify(lib)); } catch (e) {} libSubs.forEach(f => f(lib)); };
  const Library = {
    favs: () => lib.fav.slice(),
    recent: () => lib.recent.slice(),
    isFav: id => lib.fav.includes(id),
    toggleFav(id) {
      const i = lib.fav.indexOf(id);
      if (i >= 0) lib.fav.splice(i, 1); else lib.fav.unshift(id);
      libSave();
      return i < 0;
    },
    touch(id) { lib.recent = [id, ...lib.recent.filter(x => x !== id)].slice(0, 12); libSave(); },
    onChange(f) { libSubs.add(f); return () => libSubs.delete(f); }
  };

  // Juego actual (si estamos en games/<categoría>/<id>/)
  const m = location.pathname.match(/games\/([^/]+)\/([^/]+)\/?/);
  const here = m ? { cat: m[1], id: m[2] } : null;
  const CAT_NAMES = { casino: 'Casino', mesa: 'Juegos de mesa', arcade: 'Recreativas' };

  function sidebar(root) {
    const games = window.GAMES || [];
    const count = f => games.length ? `<em>${games.filter(f).length}</em>` : '';
    const href = v => here ? `${root}index.html#${v}` : `#${v}`;
    const cur = c => here && here.cat === c ? 'on' : '';
    const a = document.createElement('aside');
    a.className = 'sidebar';
    a.setAttribute('aria-label', 'Navegación');
    a.innerHTML = `
      <a class="brand" href="${root}index.html"><i>N</i><span>Neón Arcade</span></a>
      <a class="nav-i" data-view="inicio" href="${href('inicio')}">${icon('home')}Inicio</a>
      <a class="nav-i" data-view="favoritos" href="${href('favoritos')}">${icon('star')}Favoritos<em data-fav-count></em></a>
      <a class="nav-i" data-view="recientes" href="${href('recientes')}">${icon('clock')}Recientes</a>
      <a class="nav-i" data-view="premios" href="${href('premios')}">${icon('ticket')}Premios<em data-tix-count></em></a>
      <div class="side-sep">Categorías</div>
      <a class="nav-i ${cur('casino')}" data-view="casino" href="${href('casino')}">${icon('casino')}Casino${count(g => g.cat === 'casino')}</a>
      <a class="nav-i ${cur('mesa')}" data-view="mesa" href="${href('mesa')}">${icon('mesa')}Juegos de mesa${count(g => g.cat === 'mesa')}</a>
      <a class="nav-i ${cur('arcade')}" data-view="arcade" href="${href('arcade')}">${icon('arcade')}Recreativas${count(g => g.cat === 'arcade')}</a>
      <a class="nav-i" data-view="3d" href="${href('3d')}">${icon('cube')}En 3D${count(g => g.d3)}</a>
      <div class="side-sep">Tu cuenta</div>
      <a class="nav-i" data-view="progreso" href="${href('progreso')}">${icon('target')}Nivel y misiones</a>
      <a class="nav-i" data-view="logros" href="${href('logros')}">${icon('trophy')}Logros<em data-ach-count></em></a>
      <a class="nav-i" data-view="coleccion" href="${href('coleccion')}">${icon('gift')}Colección<em data-col-count></em></a>
      <div class="promo" data-promo hidden></div>`;
    const favCount = a.querySelector('[data-fav-count]');
    const paintFav = () => { favCount.textContent = lib.fav.length || ''; };
    paintFav(); Library.onChange(paintFav);
    const tixCount = a.querySelector('[data-tix-count]');
    Wallet.onChange(st => { tixCount.textContent = fmt(st.tickets); });
    a.addEventListener('click', e => { if (e.target.closest('a')) document.body.classList.remove('side-open'); });
    return a;
  }

  function header(title) {
    const root = document.body.dataset.root || './';
    const h = document.createElement('header');
    h.className = 'topbar';
    const crumbs = here && title
      ? `<nav class="crumbs" aria-label="Ruta"><a href="${root}index.html#${here.cat}">${CAT_NAMES[here.cat] || 'Juegos'}</a><span>/</span><h1 class="game-title">${title}</h1></nav>`
      : '';
    const search = here ? '' : `<label class="search-box">${icon('search')}<input class="search" id="search" type="search" placeholder="Buscar juego…" aria-label="Buscar juego" autocomplete="off"></label>`;
    h.innerHTML = `
      <button class="icon-btn menu-btn" data-menu aria-label="Abrir menú">${icon('menu')}</button>
      <a class="brand" href="${root}index.html" title="Volver al inicio"><i>N</i><span>Neón Arcade</span></a>
      ${crumbs}${search}
      ${here ? `<button class="icon-btn" data-fav aria-label="Favorito">${icon('star')}</button>` : ''}
      <div class="wallet">
        <span class="pill chips" title="Fichas: se usan para jugar">🪙 <b data-chips>0</b></span>
        <span class="pill tickets" title="Tickets: se ganan en las recreativas">🎟️ <b data-tickets>0</b></span>
      </div>
      <button class="icon-btn" data-mute aria-label="Sonido"></button>`;
    document.body.prepend(h);
    const side = sidebar(root);
    const scrim = document.createElement('div');
    scrim.className = 'scrim';
    document.body.prepend(scrim);
    document.body.prepend(side);
    if (!here) document.body.classList.add('home', 'pinned');
    h.querySelector('[data-menu]').addEventListener('click', () => document.body.classList.toggle('side-open'));
    scrim.addEventListener('click', () => document.body.classList.remove('side-open'));
    addEventListener('keydown', e => { if (e.key === 'Escape') document.body.classList.remove('side-open'); });

    if (here) {
      Library.touch(here.id);
      const fb = h.querySelector('[data-fav]');
      const paintFav = () => {
        const on = Library.isFav(here.id);
        fb.classList.toggle('on', on);
        fb.title = on ? 'Quitar de favoritos' : 'Añadir a favoritos';
        fb.setAttribute('aria-pressed', on);
      };
      paintFav();
      fb.addEventListener('click', () => {
        const on = Library.toggleFav(here.id);
        paintFav(); Sfx.play('click');
        toast(on ? 'Añadido a favoritos' : 'Quitado de favoritos');
      });
    }

    const chipsPill = h.querySelector('.chips');
    const chipsEl = h.querySelector('[data-chips]'), tixEl = h.querySelector('[data-tickets]');
    Wallet.onChange(s => {
      countTo(chipsEl, s.chips);
      countTo(tixEl, s.tickets);
      const low = Wallet.canRefill();
      chipsPill.classList.toggle('low', low);
      chipsPill.title = low ? 'Pocas fichas: haz clic para recargar 500' : 'Fichas: se usan para jugar';
    });
    chipsPill.addEventListener('click', () => {
      const n = Wallet.refill();
      if (n) { Sfx.play('coin'); toast(`+${n} fichas de recarga`, 'win'); }
    });

    const mute = h.querySelector('[data-mute]');
    const paint = () => { mute.innerHTML = icon(Sfx.muted ? 'mute' : 'vol'); mute.title = Sfx.muted ? 'Activar sonido' : 'Silenciar'; };
    paint();
    mute.addEventListener('click', () => { Sfx.toggle(); paint(); Sfx.play('click'); });
    document.dispatchEvent(new CustomEvent('arcade:header', { detail: h }));
    return h;
  }

  // Animación de contador: los números suben o bajan rodando
  function countTo(el, to) {
    const from = el._val == null ? to : el._val;
    el._val = to;
    cancelAnimationFrame(el._raf);
    if (from === to) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = Math.min(900, 250 + Math.abs(to - from) * 2);
    const step = now => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(from + (to - from) * e));
      if (k < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }

  let wrap;
  function toast(msg, type = '') {
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toasts';
      document.body.appendChild(wrap);
    }
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = msg;
    wrap.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2200);
    setTimeout(() => t.remove(), 2600);
  }

  // Convierte coordenadas de puntero a coordenadas internas del canvas.
  function canvasPoint(canvas, e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height)
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Muestra un aviso si el motor 3D no carga (sin internet, navegador sin WebGL…).
  function threeFallback(ms = 8000) {
    setTimeout(() => {
      const l = document.querySelector('.loading');
      if (l && l.isConnected && !window.__threeReady && !window.__clawReady) {
        l.textContent = 'No se pudo cargar el motor 3D. Revisa tu conexión a internet y recarga la página.';
      }
    }, ms);
  }

  // Superposición de inicio/fin: show(title, html, buttonText, onClick)
  function overlay(el) {
    const h2 = el.querySelector('h2'), p = el.querySelector('p'), btn = el.querySelector('button');
    let handler = null;
    btn.addEventListener('click', () => handler && handler());
    return {
      show(title, html, label, onClick) {
        h2.textContent = title; p.innerHTML = html; btn.textContent = label; handler = onClick;
        el.hidden = false;
      },
      hide() { el.hidden = true; },
      get visible() { return !el.hidden; }
    };
  }

  window.UI = { header, toast, fmt, canvasPoint, roundRect, threeFallback, overlay, countTo, icon, here };
  window.Library = Library;
})();
