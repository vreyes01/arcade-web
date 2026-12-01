// Portada: barra lateral con vistas (inicio, categorías, favoritos, recientes y progreso).
(function () {
  UI.header('');
  const $ = id => document.getElementById(id);
  const view = $('view'), searchEl = $('search');
  const icon = UI.icon;
  const byId = Object.fromEntries(GAMES.map(g => [g.id, g]));
  const catOf = id => CATEGORIES.find(c => c.id === id);
  const CAT_ICON = { casino: 'casino', mesa: 'mesa', arcade: 'arcade' };

  // Juego destacado del día (cambia cada día)
  const readyGames = GAMES.filter(g => g.ready);
  const dayNum = Math.floor(Date.now() / 864e5);
  const featured = readyGames[dayNum % readyGames.length];

  // Color de portada estable por juego
  const hue = id => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

  function card(g, showCat) {
    const fav = Library.isFav(g.id);
    const plays = Progress.state.games[g.id] || 0;
    const tags = (g.id === featured.id ? '<b class="tag hot">HOY</b>' : '') + (g.d3 ? '<b class="tag d3">3D</b>' : '');
    const sub = showCat ? `${catOf(g.cat).name}${plays ? ` · ${plays} ${plays === 1 ? 'partida' : 'partidas'}` : ''}` : g.desc;
    return `
      <a class="gcard" href="${g.path}" title="${g.name}: ${g.desc}">
        <div class="cover" style="--h:${hue(g.id)}">
          <span class="tags">${tags}</span>
          <button class="favb ${fav ? 'on' : ''}" data-fav="${g.id}" aria-label="${fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}" aria-pressed="${fav}">${icon('star')}</button>
          <span class="emo">${g.icon}</span>
          <span class="play">Jugar</span>
        </div>
        <span class="name">${g.name}</span>
        <span class="sub">${sub}</span>
      </a>`;
  }
  const grid = (list, showCat) => `<div class="ggrid">${list.map(g => card(g, showCat)).join('')}</div>`;
  const head = (ic, title, extra = '') => `<div class="sec-head"><h2>${icon(ic)}${title}</h2>${extra}</div>`;
  const empty = (t, p, btn = '') => `<div class="empty"><b>${t}</b>${p}${btn}</div>`;

  // ---------------------------------------------------------------------
  //  Vistas
  // ---------------------------------------------------------------------
  function banners() {
    const st = Progress.state;
    const can = Progress.canDaily();
    const ms = Progress.missions();
    const done = ms.filter(m => m.done).length, claimable = ms.filter(m => m.done && !m.claimed).length;
    return `
      <div class="banners">
        <a class="bn main" href="${featured.path}">
          <small>🔥 Destacado de hoy</small>
          <h3>${featured.name}</h3>
          <p>${featured.desc}</p>
          <span class="btn">Jugar ahora</span>
          <span class="art">${featured.icon}</span>
        </a>
        <div class="bn streak">
          <small>${st.streak ? `Racha de ${st.streak} ${st.streak === 1 ? 'día' : 'días'}` : 'Bono diario'}</small>
          <h3>${can ? `+${UI.fmt(Progress.dailyAmount(Progress.nextStreak()))} 🪙` : 'Reclamado'}</h3>
          <p>${can ? `Día ${Progress.nextStreak()} de tu racha. Cada 7 días, +500 extra.` : 'Vuelve mañana para no perder la racha.'}</p>
          <button class="btn" data-act="daily" ${can ? '' : 'disabled'}>${can ? 'Reclamar bono' : 'Vuelve mañana'}</button>
          <span class="art">🎁</span>
        </div>
        <a class="bn missions" href="#progreso">
          <small>Misiones de hoy</small>
          <h3>${done} de ${ms.length}</h3>
          <p>${claimable ? `Tienes ${claimable} ${claimable === 1 ? 'recompensa' : 'recompensas'} por reclamar.` : done === ms.length ? 'Todas completadas. Mañana habrá más.' : 'Complétalas para ganar fichas y XP.'}</p>
          <span class="btn">${claimable ? 'Reclamar' : 'Ver misiones'}</span>
          <span class="art">🏆</span>
        </a>
      </div>`;
  }

  function vInicio() {
    const recent = Library.recent().map(id => byId[id]).filter(Boolean).slice(0, 8);
    const favs = Library.favs().map(id => byId[id]).filter(Boolean);
    let html = banners();
    if (recent.length) html += head('clock', 'Continuar jugando', '<a href="#recientes">Ver todos</a>') + grid(recent, true);
    if (favs.length) html += head('star', 'Tus favoritos', '<a href="#favoritos">Ver todos</a>') + grid(favs.slice(0, 8), true);
    for (const c of CATEGORIES) {
      const list = GAMES.filter(g => g.cat === c.id);
      html += head(CAT_ICON[c.id], c.name, `<a href="#${c.id}">${list.length} juegos</a>`) + grid(list);
    }
    return html;
  }

  function vCategory(id) {
    const c = catOf(id);
    return `<h1 class="page-title">${c.name}</h1><p class="page-sub">${c.desc} · ${GAMES.filter(g => g.cat === id).length} juegos</p>` +
      grid(GAMES.filter(g => g.cat === id));
  }
  function v3d() {
    return '<h1 class="page-title">Juegos en 3D</h1><p class="page-sub">Escenas en tiempo real con física. Necesitan conexión a internet para cargar el motor 3D.</p>' +
      grid(GAMES.filter(g => g.d3), true);
  }
  function vFavs() {
    const favs = Library.favs().map(id => byId[id]).filter(Boolean);
    return '<h1 class="page-title">Favoritos</h1><p class="page-sub">Tus juegos marcados con la estrella.</p>' +
      (favs.length ? grid(favs, true) : empty('Aún no tienes favoritos', 'Pulsa la estrella de cualquier juego para guardarlo aquí.', '<br><a class="btn" href="#inicio">Explorar juegos</a>'));
  }
  function vRecent() {
    const list = Library.recent().map(id => byId[id]).filter(Boolean);
    return '<h1 class="page-title">Recientes</h1><p class="page-sub">Los últimos juegos que has abierto.</p>' +
      (list.length ? grid(list, true) : empty('Todavía no has jugado', 'Los juegos que abras aparecerán aquí.', '<br><a class="btn" href="#inicio">Explorar juegos</a>'));
  }

  function levelBox() {
    const st = Progress.state, need = Progress.need(st.level), pct = (st.xp / need) * 100;
    return `
      <div class="pcard-box level-box">
        <div class="lvl-ring" style="--p:${pct}%"><span>${st.level}</span><small>NIVEL</small></div>
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px">
          <h3>Tu progreso</h3>
          <div class="meter" style="height:8px"><i style="width:${pct}%"></i></div>
          <small class="hint">${UI.fmt(st.xp)} / ${UI.fmt(need)} XP para el nivel ${st.level + 1}. Al subir ganas ${UI.fmt(100 + (st.level + 1) * 50)} 🪙.</small>
          <div class="mini-stats">
            <span><b>${UI.fmt(st.stats.rounds)}</b> rondas</span>
            <span><b>${Object.keys(st.games).length}</b> juegos probados</span>
            <span><b>${UI.fmt(st.stats.bigWin)}</b> mejor premio</span>
            <span><b>${st.streak}</b> días de racha</span>
          </div>
        </div>
      </div>`;
  }
  function missionsBox() {
    const ms = Progress.missions();
    const now = new Date(), mid = new Date(now); mid.setHours(24, 0, 0, 0);
    const left = mid - now;
    return `
      <div class="pcard-box">
        <div class="row"><h3>Misiones del día</h3><small class="hint">Nuevas en ${Math.floor(left / 3600e3)} h ${Math.floor(left % 3600e3 / 60e3)} min</small></div>
        <div>${ms.map((m, i) => `
          <div class="mission ${m.claimed ? 'claimed' : m.done ? 'done' : ''}">
            <div class="mtext"><span>${m.text}</span><small>${UI.fmt(m.progress)} / ${UI.fmt(m.target)}</small></div>
            <div class="meter"><i style="width:${(m.progress / m.target) * 100}%"></i></div>
            <button class="btn ${m.done && !m.claimed ? 'btn-primary' : ''}" data-mission="${i}" ${m.done && !m.claimed ? '' : 'disabled'}>
              ${m.claimed ? 'Reclamada' : `+${m.reward} 🪙`}</button>
          </div>`).join('')}</div>
      </div>`;
  }
  function achBox() {
    const st = Progress.state, got = Progress.ACH.filter(a => st.ach[a.id]).length;
    return `
      <div class="pcard-box">
        <div class="row"><h3>Logros</h3><small class="hint">${got} de ${Progress.ACH.length}</small></div>
        <div class="ach-grid">${Progress.ACH.map(a => `
          <div class="ach ${st.ach[a.id] ? 'on' : ''}" title="${a.name}: ${a.desc}${a.reward ? ` (+${a.reward} 🪙)` : ''}">
            <span>${a.icon}</span><small>${a.name}</small></div>`).join('')}</div>
      </div>`;
  }
  function colBox() {
    const counts = {};
    Wallet.items.forEach(it => { counts[it] = (counts[it] || 0) + 1; });
    const keys = Object.keys(counts);
    return `
      <div class="pcard-box">
        <div class="row"><h3>Colección</h3><small class="hint">${Wallet.items.length} premios · ${keys.length} distintos</small></div>
        <div class="collection">${keys.length
          ? keys.map(k => `<span class="col-item">${k}${counts[k] > 1 ? `<b>×${counts[k]}</b>` : ''}</span>`).join('')
          : '<small class="hint">Gana peluches en la Máquina de Gancho y premios en Encaja la Llave.</small>'}</div>
      </div>`;
  }
  const vProgress = () => '<h1 class="page-title">Nivel y misiones</h1><p class="page-sub">Juega para ganar XP, completa misiones y desbloquea logros.</p>' +
    `<div class="progress-wrap">${levelBox()}${missionsBox()}${achBox()}${colBox()}</div>`;
  const vAch = () => '<h1 class="page-title">Logros</h1><p class="page-sub">Cada logro desbloqueado da fichas de recompensa.</p>' + achBox();
  const vCol = () => '<h1 class="page-title">Colección</h1><p class="page-sub">Premios que has ganado en las recreativas.</p>' + colBox();

  function vSearch(q) {
    const list = GAMES.filter(g => (g.name + ' ' + g.desc + ' ' + catOf(g.cat).name + (g.d3 ? ' 3d' : '')).toLowerCase().includes(q));
    return `<h1 class="page-title">Resultados</h1><p class="page-sub">${list.length} ${list.length === 1 ? 'juego' : 'juegos'} para «${q.replace(/[<>&"]/g, '')}»</p>` +
      (list.length ? grid(list, true) : empty('Sin resultados', 'Prueba con otro nombre, por ejemplo «cartas» o «3D».'));
  }

  // ---------------------------------------------------------------------
  //  Mostrador de premios
  // ---------------------------------------------------------------------
  const fmtT = ms => { const m = Math.floor(ms / 60e3), sec = Math.floor(ms % 60e3 / 1000); return `${m}:${String(sec).padStart(2, '0')}`; };
  function shopItem(it) {
    const tix = Wallet.tickets, short = it.price > tix;
    const rc = Shop.RARITY[it.rarity].color;
    let art;
    if (it.slot === 'cardback') art = `<div class="art swatch"><i style="background:${it.swatch}"></i></div>`;
    else if (it.slot === 'felt') art = `<div class="art swatch"><i class="wide" style="background:${it.swatch}"></i></div>`;
    else if (it.slot === 'mallet') art = `<div class="art swatch"><i class="round" style="background:${it.swatch}"></i></div>`;
    else if (it.slot === 'frame') art = `<div class="art swatch"><i class="ring" style="background:${it.swatch}"></i></div>`;
    else art = `<div class="art"><span>${it.icon}</span></div>`;
    let cls = '', btn, note = it.note || '', badge = '';
    if (it.slot) {
      const owned = Shop.owns(it.id), eq = Shop.isEquipped(it.id);
      if (eq) { cls = 'owned equipped'; btn = `<button class="btn" data-equip="${it.id}">Quitar</button>`; }
      else if (owned) { cls = 'owned'; btn = `<button class="btn btn-primary" data-equip="${it.id}">Equipar</button>`; }
      else btn = `<button class="btn" data-buy="${it.id}">Comprar</button>`;
      if (owned) note = eq ? 'Equipado' : 'En tu inventario';
    } else if (it.boost) {
      const left = Shop.boostLeft(it.boost);
      if (left) { note = `Activa · quedan ${fmtT(left)}`; cls = 'equipped'; }
      btn = `<button class="btn" data-buy="${it.id}">${left ? 'Añadir tiempo' : 'Activar'}</button>`;
    } else {
      btn = `<button class="btn" data-buy="${it.id}">Canjear</button>`;
      if (it.sec === 'coleccion') {
        const n = Wallet.items.filter(x => x === it.icon).length;
        if (n) badge = `<span class="own-n">×${n}</span>`;
      }
    }
    const owned = it.slot && Shop.owns(it.id);
    return `
      <div class="sitem ${cls} ${it.rarity}" style="--rc:${rc}">
        ${badge}${art}
        <div><div class="nm">${it.name}</div><div class="rar">${Shop.RARITY[it.rarity].name}</div></div>
        ${note ? `<div class="note">${note}</div>` : ''}
        <div class="foot">
          <div>${owned ? '<span class="price">✓ Tuyo</span>' : `<span class="price ${short ? 'short' : ''}">${UI.fmt(it.price)} 🎟️</span>${short ? `<div class="need">Te faltan ${UI.fmt(it.price - tix)}</div>` : ''}`}</div>
          ${btn}
        </div>
      </div>`;
  }
  function vPremios() {
    const tix = Wallet.tickets;
    const goals = Shop.ITEMS.filter(i => i.price > tix && !(i.slot && Shop.owns(i.id)) && i.sec !== 'fichas' && !i.boost).sort((a, b) => a.price - b.price);
    const goal = goals[0];
    const boosts = [];
    if (Shop.boostLeft('xp')) boosts.push(`<span>⚡ XP doble <b>${fmtT(Shop.boostLeft('xp'))}</b></span>`);
    if (Shop.boostLeft('tix')) boosts.push(`<span>🎟️ Tickets +50 % <b>${fmtT(Shop.boostLeft('tix'))}</b></span>`);
    let html = `<h1 class="page-title">Mostrador de premios</h1><p class="page-sub">Cambia los tickets que ganas en las recreativas y los juegos de mesa por premios.</p>
      <div class="shop-top">
        <div class="bal"><small>Tus tickets</small><b data-shop-tix>${UI.fmt(tix)} 🎟️</b></div>
        <div class="goal">${goal
          ? `<span>Siguiente objetivo: <b>${goal.icon} ${goal.name}</b> · te faltan ${UI.fmt(goal.price - tix)} 🎟️</span><div class="meter"><i style="width:${(tix / goal.price) * 100}%"></i></div>`
          : '<span><b>¡Puedes canjear cualquier premio del mostrador!</b></span>'}</div>
        ${boosts.length ? `<div class="shop-chips">${boosts.join('')}</div>` : ''}
      </div>`;
    for (const sec of Shop.SECTIONS) {
      const items = Shop.ITEMS.filter(i => i.sec === sec.id);
      html += `<div class="sec-head"><h2>${sec.name}</h2><small>${sec.desc}</small></div>`;
      if (sec.id === 'estilo') {
        for (const slot of Object.keys(Shop.SLOT_NAMES)) {
          html += `<div class="slot-head">${Shop.SLOT_NAMES[slot]}</div><div class="sgrid">${items.filter(i => i.slot === slot).map(shopItem).join('')}</div>`;
        }
      } else html += `<div class="sgrid">${items.map(shopItem).join('')}</div>`;
    }
    return html;
  }
  view.addEventListener('click', e => {
    const b = e.target.closest('[data-buy]'), q = e.target.closest('[data-equip]');
    if (b) {
      const r = Shop.buy(b.dataset.buy);
      if (!r.ok) { Sfx.play('error'); UI.toast(r.reason, 'err'); return; }
      const it = r.item, rect = b.getBoundingClientRect(), o = { x: rect.left + rect.width / 2, y: rect.top };
      Sfx.play(it.rarity === 'legendario' || it.rarity === 'epico' ? 'big' : 'win');
      Fx.confetti(o.x, o.y, it.rarity === 'legendario' ? 160 : 60);
      if (it.chips) { Fx.fly('.wallet .chips', 12, '🪙', o); UI.toast(`+${UI.fmt(it.chips)} fichas`, 'win'); }
      else if (it.slot) UI.toast(`${it.name} equipado`, 'win');
      else if (it.boost) UI.toast(`${it.name.split(' · ')[0]} activada`, 'win');
      if (it.rarity === 'legendario') Fx.banner('¡PREMIO LEGENDARIO!', `${it.icon} ${it.name}`, 'gold');
      render(false);
    } else if (q) {
      const on = Shop.equip(q.dataset.equip);
      Sfx.play('click');
      UI.toast(on ? `${Shop.byId[q.dataset.equip].name} equipado` : 'Personalización quitada');
      if (window.Progress) Progress.checkAch();
      render(false);
    }
  });
  setInterval(() => { if (current === 'premios' && !query && (Shop.boostLeft('xp') || Shop.boostLeft('tix'))) render(false); }, 1000);

  const VIEWS = {
    inicio: vInicio, casino: () => vCategory('casino'), mesa: () => vCategory('mesa'), arcade: () => vCategory('arcade'),
    '3d': v3d, favoritos: vFavs, recientes: vRecent, premios: vPremios, progreso: vProgress, logros: vAch, coleccion: vCol
  };
  const LIVE = new Set(['inicio', 'progreso', 'logros', 'coleccion', 'favoritos', 'premios']);

  let current = 'inicio', query = '';
  function render(scroll) {
    const html = query ? vSearch(query) : VIEWS[current]();
    view.innerHTML = html;
    document.querySelectorAll('.sidebar .nav-i').forEach(a => a.classList.toggle('on', !query && a.dataset.view === current));
    if (scroll) scrollTo({ top: 0 });
  }
  function route() {
    const h = location.hash.slice(1);
    current = VIEWS[h] ? h : 'inicio';
    if (query) { query = ''; searchEl.value = ''; }
    render(true);
  }
  addEventListener('hashchange', route);
  searchEl.addEventListener('input', () => { query = searchEl.value.trim().toLowerCase(); render(false); });

  // ---------------------------------------------------------------------
  //  Acciones
  // ---------------------------------------------------------------------
  view.addEventListener('click', e => {
    const fb = e.target.closest('[data-fav]');
    if (fb) {
      e.preventDefault(); e.stopPropagation();
      const on = Library.toggleFav(fb.dataset.fav);
      Sfx.play('click');
      if (current === 'favoritos' || current === 'inicio') render(false);
      else { fb.classList.toggle('on', on); fb.setAttribute('aria-pressed', on); }
      return;
    }
    const act = e.target.closest('[data-act="daily"]');
    if (act) {
      if (Progress.claimDaily()) Sfx.play('coin');
      return;
    }
    const mb = e.target.closest('[data-mission]');
    if (mb && Progress.claimMission(+mb.dataset.mission)) { Sfx.play('win'); Fx.confetti(e.clientX, e.clientY, 60); }
  });
  Progress.onChange(() => { if (!query && LIVE.has(current)) render(false); });

  Wallet.onChange(() => { if (!query && current === 'premios') render(false); });

  route();
})();
