// Progresión del jugador: nivel y XP, logros, racha diaria, cofre gratis y misiones del día.
(function () {
  const KEY = 'neonArcade.progress.v1';
  const DAY = d => d.toLocaleDateString('sv');      // AAAA-MM-DD en hora local
  const today = () => DAY(new Date());
  const yesterday = () => DAY(new Date(Date.now() - 864e5));
  const CHEST_EVERY = 3 * 3600e3;

  const DEFAULTS = () => ({
    xp: 0, level: 1, ach: {}, games: {}, streak: 0, lastDaily: '', chestAt: 0,
    missions: null, stats: { rounds: 0, bigWin: 0, ticketsEarned: 0, chipsWon: 0, missionsDone: 0 }
  });
  let s;
  try { s = Object.assign(DEFAULTS(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { s = DEFAULTS(); }
  s.stats = Object.assign(DEFAULTS().stats, s.stats);
  const subs = new Set();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* */ } subs.forEach(f => f(s)); };
  addEventListener('storage', e => { if (e.key === KEY) { try { s = Object.assign(DEFAULTS(), JSON.parse(e.newValue)); } catch (_) { /* */ } subs.forEach(f => f(s)); } });

  const m = location.pathname.match(/games\/(\w+)\/(\w+)/);
  const page = m ? { cat: m[1], id: m[2] } : null;

  // ---------- Nivel ----------
  const need = lvl => 100 + (lvl - 1) * 75;
  function addXP(n) {
    if (n <= 0) return;
    n *= window.Shop ? Shop.xpMult() : 1;
    s.xp += Math.round(n);
    mission('xp', Math.round(n));
    let up = false;
    while (s.xp >= need(s.level)) { s.xp -= need(s.level); s.level++; up = true; levelUp(s.level); }
    save();
    if (up) checkAch();
  }
  function levelUp(l) {
    const reward = 100 + l * 50;
    Wallet.addChips(reward, { quiet: true });
    if (window.Fx) { Fx.banner(`¡NIVEL ${l}!`, `+${UI.fmt(reward)} 🪙 de recompensa`, 'violet', 2600); Fx.confetti(innerWidth / 2, innerHeight * 0.4, 140); }
    Sfx.play('big');
  }

  // ---------- Logros ----------
  const ACH = [
    { id: 'primera', icon: '🎮', name: 'Primera partida', desc: 'Juega tu primera ronda', reward: 50, test: () => s.stats.rounds >= 1 },
    { id: 'explorador', icon: '🧭', name: 'Explorador', desc: 'Juega 5 juegos distintos', reward: 150, test: () => Object.keys(s.games).length >= 5 },
    { id: 'trotamundos', icon: '🌍', name: 'Trotamundos', desc: 'Juega 15 juegos distintos', reward: 400, test: () => Object.keys(s.games).length >= 15 },
    { id: 'veterano', icon: '🎖️', name: 'Veterano', desc: 'Juega 100 rondas', reward: 300, test: () => s.stats.rounds >= 100 },
    { id: 'leyenda', icon: '🐉', name: 'Leyenda', desc: 'Juega 1.000 rondas', reward: 1500, test: () => s.stats.rounds >= 1000 },
    { id: 'premio', icon: '💰', name: 'Gran premio', desc: 'Gana 500 fichas de una vez', reward: 200, test: () => s.stats.bigWin >= 500 },
    { id: 'jackpot', icon: '👑', name: 'Rey del jackpot', desc: 'Gana 5.000 fichas de una vez', reward: 1000, test: () => s.stats.bigWin >= 5000 },
    { id: 'banquero', icon: '🏦', name: 'Banquero', desc: 'Llega a 10.000 fichas', reward: 500, test: () => Wallet.chips >= 10000 },
    { id: 'ticketero', icon: '🎟️', name: 'Ticketero', desc: 'Gana 1.000 tickets en total', reward: 300, test: () => s.stats.ticketsEarned >= 1000 },
    { id: 'coleccion', icon: '🧸', name: 'Coleccionista', desc: 'Consigue 5 premios', reward: 200, test: () => Wallet.items.length >= 5 },
    { id: 'acaparador', icon: '🏆', name: 'Acaparador', desc: 'Consigue 20 premios', reward: 600, test: () => Wallet.items.length >= 20 },
    { id: 'nivel5', icon: '⭐', name: 'Nivel 5', desc: 'Alcanza el nivel 5', reward: 100, test: () => s.level >= 5 },
    { id: 'nivel10', icon: '🌟', name: 'Nivel 10', desc: 'Alcanza el nivel 10', reward: 300, test: () => s.level >= 10 },
    { id: 'nivel25', icon: '💫', name: 'Nivel 25', desc: 'Alcanza el nivel 25', reward: 1000, test: () => s.level >= 25 },
    { id: 'racha3', icon: '🔥', name: 'Constante', desc: 'Racha de 3 días seguidos', reward: 200, test: () => s.streak >= 3 },
    { id: 'racha7', icon: '☄️', name: 'Imparable', desc: 'Racha de 7 días seguidos', reward: 700, test: () => s.streak >= 7 },
    { id: 'cumplidor', icon: '📋', name: 'Cumplidor', desc: 'Completa 10 misiones', reward: 400, test: () => s.stats.missionsDone >= 10 },
    { id: 'compras', icon: '🛍️', name: 'De compras', desc: 'Canjea tu primer premio en el mostrador', reward: 100, test: () => !!window.Shop && Shop.purchases() >= 1 },
    { id: 'estilo', icon: '🎨', name: 'Con estilo', desc: 'Equipa una personalización', reward: 150, test: () => !!window.Shop && ['cardback', 'felt', 'mallet', 'frame'].some(k => Shop.equipped(k)) },
    { id: 'magnate', icon: '🌌', name: 'Magnate', desc: 'Canjea un premio legendario', reward: 1000, test: () => !!window.Shop && Wallet.items.includes('🌌') }
  ];
  let achQueue = [];
  function checkAch() {
    for (const a of ACH) {
      if (s.ach[a.id] || !a.test()) continue;
      s.ach[a.id] = today();
      achQueue.push(a);
    }
    save();
    flushAch();
  }
  let flushing = false;
  function flushAch() {
    if (flushing || !achQueue.length) return;
    flushing = true;
    const a = achQueue.shift();
    setTimeout(() => {
      if (a.reward) Wallet.addChips(a.reward, { quiet: true });
      if (window.Fx) { Fx.banner('🏆 ¡LOGRO!', `${a.icon} ${a.name}<br><small style="font-size:1rem;color:#a59cd3">${a.desc}${a.reward ? ` · +${a.reward} 🪙` : ''}</small>`, 'gold', 2600); Fx.sparkle(innerWidth / 2, innerHeight * 0.45, 40, '#ffd23f'); }
      Sfx.play('win');
      flushing = false;
      setTimeout(flushAch, 2700);
    }, 900);
  }

  // ---------- Misiones diarias ----------
  const TEMPLATES = [
    { type: 'play', cat: 'casino', target: 8, text: 'Juega 8 rondas de casino', reward: 150 },
    { type: 'play', cat: 'arcade', target: 5, text: 'Juega 5 partidas en recreativas', reward: 150 },
    { type: 'play', cat: 'mesa', target: 2, text: 'Juega 2 partidas de mesa', reward: 150 },
    { type: 'win', target: 500, text: 'Gana 500 fichas en premios', reward: 200 },
    { type: 'tickets', target: 60, text: 'Consigue 60 tickets', reward: 200 },
    { type: 'variety', target: 4, text: 'Juega 4 juegos distintos hoy', reward: 250 },
    { type: 'xp', target: 300, text: 'Gana 300 XP', reward: 150 }
  ];
  function seeded(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
  function ensureMissions() {
    if (s.missions && s.missions.date === today()) return;
    const r = seeded(today());
    const pool = TEMPLATES.slice();
    const list = [];
    while (list.length < 3) {
      const t = pool.splice(Math.floor(r() * pool.length), 1)[0];
      list.push({ ...t, progress: 0, done: false, claimed: false });
    }
    s.missions = { date: today(), list, played: [] };
    save();
  }
  function mission(type, amount, cat) {
    ensureMissions();
    let changed = false;
    for (const ms of s.missions.list) {
      if (ms.done || ms.type !== type || (ms.cat && ms.cat !== cat)) continue;
      ms.progress = Math.min(ms.target, ms.progress + amount);
      changed = true;
      if (ms.progress >= ms.target) {
        ms.done = true;
        UI.toast(`📋 Misión completada: ${ms.text}. ¡Reclámala en el inicio!`, 'win');
        Sfx.play('coin');
      }
    }
    if (changed) save();
  }

  // ---------- Rondas y ganancias ----------
  let lastRound = 0;
  function round(cat = page && page.cat, id = page && page.id) {
    if (!id) return;
    s.stats.rounds++;
    s.games[id] = (s.games[id] || 0) + 1;
    ensureMissions();
    mission('play', 1, cat);
    if (!s.missions.played.includes(id)) {
      s.missions.played.push(id);
      mission('variety', 1);
    }
    addXP(5);
    checkAch();
  }

  const _spend = Wallet.spendChips.bind(Wallet);
  const _addChips = Wallet.addChips.bind(Wallet);
  const _addTickets = Wallet.addTickets.bind(Wallet);
  const _addItem = Wallet.addItem.bind(Wallet);
  Wallet.spendChips = function (n) {
    const ok = _spend(n);
    if (ok && page) {
      const now = performance.now();
      if (now - lastRound > 2500) round();
      lastRound = now;
      addXP(Math.min(n, 500));
    }
    return ok;
  };
  Wallet.addChips = function (n, opts = {}) {
    _addChips(n, opts);
    if (opts.quiet || !page || n <= 0) return;
    s.stats.chipsWon += n;
    s.stats.bigWin = Math.max(s.stats.bigWin, n);
    mission('win', n);
    checkAch();
  };
  Wallet.addTickets = function (n, opts = {}) {
    _addTickets(n, opts);
    if (n <= 0) return;
    s.stats.ticketsEarned += n;
    mission('tickets', n);
    addXP(n);
    checkAch();
  };
  Wallet.addItem = function (item) { _addItem(item); addXP(50); checkAch(); };

  // ---------- Racha diaria y cofre ----------
  function canDaily() { return s.lastDaily !== today(); }
  function dailyAmount(streak) { return 150 + 50 * Math.min(streak, 7) + (streak > 0 && streak % 7 === 0 ? 500 : 0); }
  function nextStreak() { return s.lastDaily === yesterday() ? s.streak + 1 : 1; }
  function claimDaily() {
    if (!canDaily()) return 0;
    s.streak = nextStreak();
    s.lastDaily = today();
    const n = dailyAmount(s.streak);
    save();
    Wallet.addChips(n);
    if (window.Fx) Fx.banner(`🔥 DÍA ${s.streak}`, `Bono diario: +${UI.fmt(n)} 🪙`, 'pink');
    checkAch();
    return n;
  }
  const chestLeft = () => Math.max(0, s.chestAt + CHEST_EVERY - Date.now());
  function openChest() {
    if (chestLeft() > 0) return null;
    const r = Math.random();
    const chips = r < 0.4 ? 50 : r < 0.7 ? 100 : r < 0.88 ? 200 : r < 0.97 ? 500 : 1000;
    const tickets = Math.random() < 0.35 ? 10 + Math.floor(Math.random() * 30) : 0;
    s.chestAt = Date.now();
    save();
    Wallet.addChips(chips);
    if (tickets) setTimeout(() => Wallet.addTickets(tickets), 500);
    if (window.Fx && chips < 500) Fx.banner('📦 ¡COFRE ABIERTO!', `+${UI.fmt(chips)} 🪙${tickets ? ` · +${tickets} 🎟️` : ''}`, 'cyan');
    return { chips, tickets };
  }
  function claimMission(i) {
    ensureMissions();
    const ms = s.missions.list[i];
    if (!ms || !ms.done || ms.claimed) return 0;
    ms.claimed = true;
    s.stats.missionsDone++;
    save();
    Wallet.addChips(ms.reward);
    addXP(50);
    checkAch();
    return ms.reward;
  }
  const pending = () => { ensureMissions(); return canDaily() || chestLeft() === 0 || s.missions.list.some(x => x.done && !x.claimed); };

  // ---------- Insignia de nivel en la cabecera ----------
  document.addEventListener('arcade:header', e => {
    const h = e.detail;
    const root = document.body.dataset.root || './';
    const a = document.createElement('a');
    a.className = 'pill lvl';
    a.href = `${root}index.html#progreso`;
    a.title = 'Tu nivel: misiones, logros y bonos';
    a.innerHTML = 'Nv. <b data-lvl>1</b><span class="xpbar"><i data-xp></i></span><span class="dot" hidden></span>';
    h.querySelector('.wallet').append(a);
    const side = document.querySelector('.sidebar');
    const promo = side && side.querySelector('[data-promo]');
    const achC = side && side.querySelector('[data-ach-count]');
    const colC = side && side.querySelector('[data-col-count]');
    if (promo) {
      promo.hidden = false;
      promo.addEventListener('click', e => {
        if (!e.target.closest('[data-open-chest]')) return;
        const r = openChest();
        if (r) { Sfx.play('big'); if (window.Fx) Fx.confetti(e.clientX, e.clientY, 90); }
      });
    }
    let lastPromo = '';
    const paintPromo = () => {
      if (!promo) return;
      const left = chestLeft();
      let html;
      if (left <= 0) html = `<b>📦 Cofre listo</b>Ábrelo y gana hasta 1.000 fichas.<button class="btn btn-primary" data-open-chest>Abrir cofre</button>`;
      else {
        const hh = Math.floor(left / 3600e3), mm = Math.floor(left % 3600e3 / 60e3), ss = Math.floor(left % 60e3 / 1000);
        html = `<b>📦 Cofre gratis</b>Disponible en ${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
      }
      if (html !== lastPromo) { promo.innerHTML = html; lastPromo = html; }
      promo.classList.toggle('ready', left <= 0);
    };
    const paint = () => {
      a.querySelector('[data-lvl]').textContent = s.level;
      a.querySelector('[data-xp]').style.width = `${Math.round((s.xp / need(s.level)) * 100)}%`;
      a.querySelector('.dot').hidden = !pending();
      if (achC) achC.textContent = `${ACH.filter(x => s.ach[x.id]).length}/${ACH.length}`;
      if (colC && window.Wallet) colC.textContent = Wallet.items.length || '';
      paintPromo();
    };
    subs.add(paint);
    paint();
    setInterval(paintPromo, 1000);
  });

  ensureMissions();
  if (page) setTimeout(checkAch, 1500);

  window.Progress = {
    get state() { return s; }, ACH, need, addXP, round, page,
    checkAch, canDaily, claimDaily, dailyAmount, nextStreak, chestLeft, openChest, claimMission, pending,
    missions() { ensureMissions(); return s.missions.list; },
    onChange(f) { subs.add(f); f(s); return () => subs.delete(f); }
  };
})();
