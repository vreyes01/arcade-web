// Catálogo de juegos. "ready: true" = disponible; "d3: true" = juego en 3D.
window.CATEGORIES = [
  { id: 'casino', name: 'Casino', icon: '🎰', accent: 'var(--gold)', desc: 'Apuesta fichas virtuales' },
  { id: 'mesa', name: 'Juegos de mesa', icon: '♟️', accent: 'var(--cyan)', desc: 'Contra la IA o con un amigo' },
  { id: 'arcade', name: 'Recreativas', icon: '🕹️', accent: 'var(--pink)', desc: 'Gana tickets y premios' }
];

window.GAMES = [
  // ---------- Casino ----------
  { id: 'tragamonedas', cat: 'casino', icon: '🎰', name: 'Tragamonedas Clásica', desc: '3 rodillos, 5 líneas y un jackpot de 500x.', path: 'games/casino/tragamonedas/', ready: true },
  { id: 'ruleta', cat: 'casino', icon: '🎡', name: 'Ruleta', desc: 'Ruleta europea: número, color, par/impar y docenas.', path: 'games/casino/ruleta/', ready: true, d3: true },
  { id: 'blackjack', cat: 'casino', icon: '🃏', name: 'Blackjack 21', desc: 'Pide, plántate, dobla o divide contra el crupier.', path: 'games/casino/blackjack/', ready: true },
  { id: 'videopoker', cat: 'casino', icon: '♠️', name: 'Video Póker', desc: 'Cinco cartas, un descarte y la mejor mano gana.', path: 'games/casino/videopoker/', ready: true },
  { id: 'dados', cat: 'casino', icon: '🎲', name: 'Dados', desc: 'Lanza dos dados físicos: pase o no pase.', path: 'games/casino/dados/', ready: true, d3: true },
  { id: 'baccarat', cat: 'casino', icon: '💠', name: 'Baccarat', desc: 'Jugador, banca o empate.', path: 'games/casino/baccarat/', ready: true },
  { id: 'rueda', cat: 'casino', icon: '🎯', name: 'Rueda de la Fortuna', desc: 'Gira la rueda de multiplicadores.', path: 'games/casino/rueda/', ready: true },
  { id: 'keno', cat: 'casino', icon: '🔢', name: 'Keno', desc: 'Elige hasta 10 números de 80.', path: 'games/casino/keno/', ready: true },
  { id: 'rasca', cat: 'casino', icon: '🪙', name: 'Rasca y Gana', desc: 'Raspa la tarjeta y busca tres iguales.', path: 'games/casino/rasca/', ready: true },
  { id: 'hilo', cat: 'casino', icon: '⬆️', name: 'Hi-Lo', desc: '¿La siguiente carta es mayor o menor?', path: 'games/casino/hilo/', ready: true },

  // ---------- Mesa ----------
  { id: 'conecta4', cat: 'mesa', icon: '🔴', name: 'Conecta 4', desc: 'Alinea cuatro fichas antes que la IA.', path: 'games/mesa/conecta4/', ready: true },
  { id: 'ajedrez', cat: 'mesa', icon: '♟️', name: 'Ajedrez', desc: 'Reglas completas contra una IA.', path: 'games/mesa/ajedrez/', ready: true },
  { id: 'damas', cat: 'mesa', icon: '⚫', name: 'Damas', desc: 'Captura obligatoria y coronación.', path: 'games/mesa/damas/', ready: true },
  { id: 'tresenraya', cat: 'mesa', icon: '❌', name: 'Tres en Raya', desc: 'Modo fácil o IA imbatible.', path: 'games/mesa/tresenraya/', ready: true },
  { id: 'reversi', cat: 'mesa', icon: '⚪', name: 'Reversi', desc: 'Encierra y voltea las fichas rivales.', path: 'games/mesa/reversi/', ready: true },
  { id: 'domino', cat: 'mesa', icon: '🁫', name: 'Dominó', desc: 'Contra tres rivales de la IA.', path: 'games/mesa/domino/', ready: true },
  { id: 'memorama', cat: 'mesa', icon: '🧠', name: 'Memorama', desc: 'Encuentra todas las parejas.', path: 'games/mesa/memorama/', ready: true },
  { id: 'serpientes', cat: 'mesa', icon: '🐍', name: 'Serpientes y Escaleras', desc: 'De 2 a 4 jugadores con dado.', path: 'games/mesa/serpientes/', ready: true },
  { id: 'naval', cat: 'mesa', icon: '🚢', name: 'Batalla Naval', desc: 'Hunde la flota enemiga.', path: 'games/mesa/naval/', ready: true },
  { id: 'solitario', cat: 'mesa', icon: '🂡', name: 'Solitario', desc: 'El clásico de siete columnas.', path: 'games/mesa/solitario/', ready: true },

  // ---------- Recreativas ----------
  { id: 'gancho', cat: 'arcade', icon: '🧸', name: 'Máquina de Gancho', desc: 'Mueve la garra en 3D y atrapa peluches.', path: 'games/arcade/gancho/', ready: true, d3: true },
  { id: 'skeeball', cat: 'arcade', icon: '🎳', name: 'Lanza Pelotas', desc: 'Lanza por la rampa a los agujeros de 10 a 100.', path: 'games/arcade/skeeball/', ready: true, d3: true },
  { id: 'torre', cat: 'arcade', icon: '🏗️', name: 'Torre Apilable', desc: 'Detén cada bloque justo encima del anterior.', path: 'games/arcade/torre/', ready: true, d3: true },
  { id: 'cuerda', cat: 'arcade', icon: '✂️', name: 'Corta la Cuerda', desc: 'Corta en el orden correcto para que caiga el premio.', path: 'games/arcade/cuerda/', ready: true },
  { id: 'llave', cat: 'arcade', icon: '🔑', name: 'Encaja la Llave', desc: 'Suelta la llave justo frente a la cerradura.', path: 'games/arcade/llave/', ready: true },
  { id: 'empuja', cat: 'arcade', icon: '💰', name: 'Empujamonedas', desc: 'Haz caer las monedas por el borde.', path: 'games/arcade/empuja/', ready: true, d3: true },
  { id: 'plinko', cat: 'arcade', icon: '🔻', name: 'Plinko', desc: 'Suelta la ficha entre los clavos.', path: 'games/arcade/plinko/', ready: true },
  { id: 'topo', cat: 'arcade', icon: '🔨', name: 'Golpea al Topo', desc: 'Golpea todos los topos que puedas en 30 segundos.', path: 'games/arcade/topo/', ready: true },
  { id: 'pinball', cat: 'arcade', icon: '🪩', name: 'Pinball', desc: 'Flippers, bumpers y rampas.', path: 'games/arcade/pinball/', ready: true },
  { id: 'basquet', cat: 'arcade', icon: '🏀', name: 'Canasta', desc: 'Encesta contra reloj.', path: 'games/arcade/basquet/', ready: true, d3: true },
  { id: 'luz', cat: 'arcade', icon: '💡', name: 'Detén la Luz', desc: 'Para la luz giratoria en el jackpot.', path: 'games/arcade/luz/', ready: true },
  { id: 'hockey', cat: 'arcade', icon: '🏒', name: 'Air Hockey', desc: 'Contra la IA o 2 jugadores.', path: 'games/arcade/hockey/', ready: true },
  { id: 'tiro', cat: 'arcade', icon: '🎯', name: 'Tiro al Blanco', desc: 'Dianas móviles en la galería de tiro.', path: 'games/arcade/tiro/', ready: true }
];
