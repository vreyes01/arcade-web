// Mostrador de premios: se canjean tickets por premios de colección, fichas,
// personalización (dorsos, tapetes, mazos, marcos) y ventajas temporales.
(function () {
  const KEY = 'neonArcade.shop.v1';
  let s;
  try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
  s.owned = Array.isArray(s.owned) ? s.owned : [];
  s.equip = s.equip || {};
  s.boosts = s.boosts || {};
  s.count = s.count || 0;
  const subs = new Set();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} subs.forEach(f => f(s)); };

  // ---------- Catálogo ----------
  const RARITY = {
    comun: { name: 'Común', color: '#9aa3b5' },
    raro: { name: 'Raro', color: '#3d7bff' },
    epico: { name: 'Épico', color: '#a46bff' },
    legendario: { name: 'Legendario', color: '#ffc940' }
  };
  const SECTIONS = [
    { id: 'coleccion', name: 'Premios de colección', desc: 'Se guardan en tu colección. Puedes repetirlos.' },
    { id: 'fichas', name: 'Paquetes de fichas', desc: 'Convierte tickets en fichas para seguir jugando.' },
    { id: 'estilo', name: 'Personalización', desc: 'Se compran una vez y se equipan cuando quieras.' },
    { id: 'ventaja', name: 'Ventajas temporales', desc: 'Se activan al canjearlas. Si ya está activa, se suma el tiempo.' }
  ];
  const ITEMS = [
    // Colección
    { id: 'globo', sec: 'coleccion', icon: '🎈', name: 'Globo', price: 120, rarity: 'comun' },
    { id: 'piruleta', sec: 'coleccion', icon: '🍭', name: 'Piruleta', price: 150, rarity: 'comun' },
    { id: 'patito', sec: 'coleccion', icon: '🦆', name: 'Patito de goma', price: 220, rarity: 'comun' },
    { id: 'yoyo', sec: 'coleccion', icon: '🪀', name: 'Yoyó', price: 300, rarity: 'comun' },
    { id: 'unicornio', sec: 'coleccion', icon: '🦄', name: 'Unicornio', price: 900, rarity: 'raro' },
    { id: 'cohete', sec: 'coleccion', icon: '🚀', name: 'Cohete', price: 1000, rarity: 'raro' },
    { id: 'dragon', sec: 'coleccion', icon: '🐉', name: 'Dragón', price: 1200, rarity: 'raro' },
    { id: 'guitarra', sec: 'coleccion', icon: '🎸', name: 'Guitarra', price: 1500, rarity: 'raro' },
    { id: 'copa', sec: 'coleccion', icon: '🏆', name: 'Copa dorada', price: 3000, rarity: 'epico' },
    { id: 'corona', sec: 'coleccion', icon: '👑', name: 'Corona', price: 4000, rarity: 'epico' },
    { id: 'diamante', sec: 'coleccion', icon: '💎', name: 'Diamante', price: 5000, rarity: 'epico' },
    { id: 'galaxia', sec: 'coleccion', icon: '🌌', name: 'Galaxia embotellada', price: 12000, rarity: 'legendario' },
    // Fichas
    { id: 'f500', sec: 'fichas', icon: '🪙', name: '500 fichas', price: 100, chips: 500, rarity: 'comun' },
    { id: 'f2500', sec: 'fichas', icon: '💰', name: '2.500 fichas', price: 450, chips: 2500, rarity: 'raro', note: '10 % extra' },
    { id: 'f10000', sec: 'fichas', icon: '🏦', name: '10.000 fichas', price: 1600, chips: 10000, rarity: 'epico', note: '25 % extra' },
    // Personalización: dorsos de cartas
    { id: 'back-azul', sec: 'estilo', slot: 'cardback', value: 'azul', icon: '🂠', swatch: 'repeating-linear-gradient(45deg,#3d7bff 0 6px,#1d4fc4 6px 12px)', name: 'Dorso azul', price: 250, rarity: 'comun' },
    { id: 'back-verde', sec: 'estilo', slot: 'cardback', value: 'verde', icon: '🂠', swatch: 'repeating-linear-gradient(45deg,#19b37a 0 6px,#0d7a52 6px 12px)', name: 'Dorso esmeralda', price: 250, rarity: 'comun' },
    { id: 'back-negro', sec: 'estilo', slot: 'cardback', value: 'negro', icon: '🂠', swatch: 'repeating-linear-gradient(45deg,#2a2f3a 0 6px,#12151c 6px 12px)', name: 'Dorso medianoche', price: 600, rarity: 'raro' },
    { id: 'back-oro', sec: 'estilo', slot: 'cardback', value: 'oro', icon: '🂠', swatch: 'repeating-linear-gradient(45deg,#ffd666 0 6px,#c99412 6px 12px)', name: 'Dorso dorado', price: 2000, rarity: 'epico' },
    // Tapetes
    { id: 'felt-azul', sec: 'estilo', slot: 'felt', value: 'azul', icon: '🟦', swatch: 'radial-gradient(ellipse at 50% 25%,#2459b8,#102d63 75%)', name: 'Tapete azul', price: 400, rarity: 'comun' },
    { id: 'felt-rojo', sec: 'estilo', slot: 'felt', value: 'rojo', icon: '🟥', swatch: 'radial-gradient(ellipse at 50% 25%,#a8243a,#55101d 75%)', name: 'Tapete granate', price: 400, rarity: 'comun' },
    { id: 'felt-morado', sec: 'estilo', slot: 'felt', value: 'morado', icon: '🟪', swatch: 'radial-gradient(ellipse at 50% 25%,#6a2fb8,#2e1260 75%)', name: 'Tapete morado', price: 800, rarity: 'raro' },
    { id: 'felt-negro', sec: 'estilo', slot: 'felt', value: 'negro', icon: '⬛', swatch: 'radial-gradient(ellipse at 50% 25%,#2b313d,#0c0e13 75%)', name: 'Tapete ónix', price: 1500, rarity: 'epico' },
    // Mazos de Air Hockey
    { id: 'mallet-verde', sec: 'estilo', slot: 'mallet', value: '#3ddc84', icon: '🟢', swatch: '#3ddc84', name: 'Mazo lima', price: 200, rarity: 'comun' },
    { id: 'mallet-naranja', sec: 'estilo', slot: 'mallet', value: '#ff8c42', icon: '🟠', swatch: '#ff8c42', name: 'Mazo naranja', price: 200, rarity: 'comun' },
    { id: 'mallet-oro', sec: 'estilo', slot: 'mallet', value: '#ffc940', icon: '🟡', swatch: '#ffc940', name: 'Mazo dorado', price: 900, rarity: 'raro' },
    { id: 'mallet-blanco', sec: 'estilo', slot: 'mallet', value: '#f4f6ff', icon: '⚪', swatch: '#f4f6ff', name: 'Mazo de hielo', price: 900, rarity: 'raro' },
    // Marcos del nivel
    { id: 'frame-azul', sec: 'estilo', slot: 'frame', value: 'azul', icon: '🔷', swatch: 'linear-gradient(135deg,#3d7bff,#8bb4ff)', name: 'Marco zafiro', price: 700, rarity: 'raro' },
    { id: 'frame-oro', sec: 'estilo', slot: 'frame', value: 'oro', icon: '🔶', swatch: 'linear-gradient(135deg,#ffc940,#ff8c42)', name: 'Marco dorado', price: 2500, rarity: 'epico' },
    { id: 'frame-arcoiris', sec: 'estilo', slot: 'frame', value: 'arcoiris', icon: '🌈', swatch: 'linear-gradient(135deg,#ff3cac,#ffc940,#3ddc84,#2de2e6,#8b6bff)', name: 'Marco arcoíris', price: 8000, rarity: 'legendario' },
    // Ventajas
    { id: 'xp2', sec: 'ventaja', boost: 'xp', mins: 30, icon: '⚡', name: 'XP doble · 30 min', price: 400, rarity: 'raro', note: 'Todo lo que juegues da el doble de XP.' },
    { id: 'tix15', sec: 'ventaja', boost: 'tix', mins: 15, icon: '🎟️', name: 'Tickets +50 % · 15 min', price: 600, rarity: 'epico', note: 'Ganas un 50 % más de tickets en todos los juegos.' }
  ];
  const SLOT_NAMES = { cardback: 'Dorso de cartas', felt: 'Tapete de casino', mallet: 'Mazo de Air Hockey', frame: 'Marco del nivel' };
  const byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));

  // ---------- Ventajas ----------
  const boostLeft = b => Math.max(0, (s.boosts[b] || 0) - Date.now());
  const xpMult = () => boostLeft('xp') > 0 ? 2 : 1;
  const tixMult = () => boostLeft('tix') > 0 ? 1.5 : 1;

  // Los tickets ganados con la ventaja activa se multiplican (se envuelve la capa más externa).
  const _addTickets = Wallet.addTickets.bind(Wallet);
  Wallet.addTickets = function (n, opts) {
    const m = opts && opts.raw ? 1 : tixMult();
    return _addTickets(Math.round(n * m), opts);
  };

  // ---------- Compra ----------
  const owns = id => s.owned.includes(id);
  const equipped = slot => {
    const id = s.equip[slot];
    return id && byId[id] ? byId[id].value : null;
  };
  function applyLook() {
    const b = document.body;
    if (!b) return;
    for (const slot of ['cardback', 'felt', 'frame']) {
      const v = equipped(slot);
      if (v) b.dataset[slot] = v; else delete b.dataset[slot];
    }
  }
  function equip(id) {
    const it = byId[id];
    if (!it || !it.slot) return false;
    if (id !== null && !owns(id)) return false;
    s.equip[it.slot] = s.equip[it.slot] === id ? null : id;  // segundo clic = quitar
    save(); applyLook();
    return s.equip[it.slot] === id;
  }
  // Devuelve { ok, reason }
  function buy(id) {
    const it = byId[id];
    if (!it) return { ok: false, reason: 'No existe' };
    if (it.slot && owns(id)) return { ok: false, reason: 'Ya lo tienes' };
    if (!Wallet.spendTickets(it.price)) return { ok: false, reason: `Te faltan ${UI.fmt(it.price - Wallet.tickets)} tickets` };
    s.count++;
    if (it.sec === 'coleccion') Wallet.addItem(it.icon);
    else if (it.chips) Wallet.addChips(it.chips, { quiet: true });
    else if (it.slot) { s.owned.push(id); s.equip[it.slot] = id; applyLook(); }
    else if (it.boost) s.boosts[it.boost] = Math.max(Date.now(), s.boosts[it.boost] || 0) + it.mins * 60e3;
    save();
    if (window.Progress && Progress.checkAch) Progress.checkAch();
    return { ok: true, item: it };
  }

  // ---------- Indicador de ventajas en la cabecera ----------
  document.addEventListener('arcade:header', e => {
    const h = e.detail;
    const pill = document.createElement('span');
    pill.className = 'pill boost';
    pill.hidden = true;
    h.querySelector('.wallet').append(pill);
    const fmtT = ms => { const m = Math.floor(ms / 60e3), sec = Math.floor(ms % 60e3 / 1000); return `${m}:${String(sec).padStart(2, '0')}`; };
    const paint = () => {
      const parts = [];
      if (boostLeft('xp')) parts.push(`⚡ ${fmtT(boostLeft('xp'))}`);
      if (boostLeft('tix')) parts.push(`🎟️+ ${fmtT(boostLeft('tix'))}`);
      pill.hidden = !parts.length;
      pill.textContent = parts.join(' · ');
      pill.title = [boostLeft('xp') && 'XP doble activa', boostLeft('tix') && 'Tickets +50 % activos'].filter(Boolean).join(' · ');
    };
    paint();
    subs.add(paint);
    setInterval(paint, 1000);
  });

  if (document.body) applyLook(); else document.addEventListener('DOMContentLoaded', applyLook);

  window.Shop = {
    ITEMS, SECTIONS, RARITY, SLOT_NAMES, byId, buy, equip, owns, equipped, boostLeft, xpMult, tixMult,
    purchases: () => s.count,
    isEquipped: id => byId[id] && s.equip[byId[id].slot] === id,
    onChange(f) { subs.add(f); return () => subs.delete(f); }
  };
})();
