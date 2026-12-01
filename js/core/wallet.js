// Monedero global: fichas (para jugar) y tickets (premios). Solo moneda virtual, guardada en localStorage.
(function () {
  const KEY = 'neonArcade.wallet.v1';
  const DEFAULTS = { chips: 1000, tickets: 0, items: [], best: {}, lastBonus: '' };
  const subs = new Set();

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY));
      return Object.assign({}, DEFAULTS, data || {});
    } catch (e) {
      return Object.assign({}, DEFAULTS);
    }
  }
  let state = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* modo privado */ }
    emit();
  }
  function emit() { subs.forEach(fn => fn(state)); }

  window.addEventListener('storage', e => {
    if (e.key === KEY) { state = load(); emit(); }
  });

  const today = () => new Date().toISOString().slice(0, 10);

  window.Wallet = {
    get chips() { return state.chips; },
    get tickets() { return state.tickets; },
    get items() { return state.items.slice(); },

    spendChips(n) {
      if (n <= 0 || state.chips < n) return false;
      state.chips -= n; save(); return true;
    },
    addChips(n) { state.chips += Math.max(0, Math.round(n)); save(); },
    addTickets(n) { state.tickets += Math.max(0, Math.round(n)); save(); },
    spendTickets(n) {
      if (state.tickets < n) return false;
      state.tickets -= n; save(); return true;
    },
    addItem(item) { state.items.push(item); save(); },

    // Guarda la mejor puntuación de un juego; devuelve true si es récord.
    record(gameId, value) {
      if (state.best[gameId] == null || value > state.best[gameId]) {
        state.best[gameId] = value; save(); return true;
      }
      return false;
    },
    best(gameId) { return state.best[gameId] || 0; },

    // Recarga de emergencia para no quedarse sin jugar.
    canRefill() { return state.chips < 50; },
    refill() {
      if (!this.canRefill()) return 0;
      state.chips += 500; save(); return 500;
    },
    canDailyBonus() { return state.lastBonus !== today(); },
    dailyBonus() {
      if (!this.canDailyBonus()) return 0;
      state.lastBonus = today(); state.chips += 250; save(); return 250;
    },

    onChange(fn) { subs.add(fn); fn(state); return () => subs.delete(fn); },
    reset() { state = Object.assign({}, DEFAULTS, { items: [], best: {} }); save(); }
  };
})();
