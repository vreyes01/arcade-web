# 🎪 Neón Arcade

Sitio web estático con **33 juegos**: casino (solo fichas virtuales), juegos de mesa y máquinas recreativas, 7 de ellos en **3D**. Está hecho con HTML, CSS y JavaScript puro y no necesita compilación, así que se puede publicar directamente en GitHub Pages.

## Juegos

### 🎰 Casino (fichas virtuales)
| Juego | Detalles |
|---|---|
| Tragamonedas Clásica | 3 rodillos, 5 líneas y jackpot de 500x |
| **Ruleta 3D** | Rueda europea animada y tapete completo (números, docenas, columnas y apuestas 1:1) |
| Blackjack 21 | 6 barajas; se puede doblar y dividir; el blackjack paga 3:2 |
| Video Póker | «Jotas o mejor» con escalera real 800x |
| **Dados 3D** | Pase / No pase, campo, cualquier 7 y craps, con dados de física real |
| Baccarat | Reglas clásicas de la tercera carta |
| Rueda de la Fortuna | 54 casillas, multiplicadores de 1 a 40 |
| Keno | 80 números, hasta 10 elegidos, tabla de premios equilibrada (~90 %) |
| Rasca y Gana | Se raspa con el ratón o el dedo |
| Hi-Lo | Mayor o menor con bote acumulado y botón de cobrar |

### ♟️ Juegos de mesa
| Juego | Detalles |
|---|---|
| Ajedrez | Reglas completas e IA alfa-beta con 3 niveles (generador validado con perft) |
| Damas | Captura obligatoria, saltos encadenados, coronación e IA con 3 niveles |
| Conecta 4 | IA minimax con 3 niveles o 2 jugadores |
| Tres en Raya | IA fácil o imposible |
| Reversi | IA posicional con 3 niveles |
| Dominó | 1 contra 1 (con montón para robar) o 4 jugadores; partida a 100 puntos |
| Memorama | 3 tamaños de tablero, rachas y récord |
| Serpientes y Escaleras | De 2 a 4 jugadores contra bots |
| Batalla Naval | IA que busca y persigue los barcos |
| Solitario | Robar 1 o 3, arrastrar o clic automático, deshacer, pista y autocompletar |

### 🕹️ Recreativas (premios en tickets)
| Juego | Detalles |
|---|---|
| **Máquina de Gancho 3D** | Garra en 2 ejes, física de peluches y cámara lateral |
| **Lanza Pelotas 3D** | Rampa, anillos de 10 a 50 y esquinas de 100 |
| **Torre Apilable 3D** | Recorte de bloques y combos perfectos |
| **Empujamonedas 3D** | Física 3D con monedas que se apilan, rasqueta sobre el empujador, fichas especiales y lluvia de bonus |
| **Canasta 3D** | Aro con física y aro móvil; puntos dobles al final |
| Corta la Cuerda | 8 niveles con física Verlet; todos se pueden superar con 3 estrellas |
| Encaja la Llave | 12 casilleros con precisión al píxel |
| Plinko | Hasta 8 fichas cayendo a la vez |
| Golpea al Topo | Topos dorados, erizos y rachas |
| Pinball | Flippers, bumpers, multiplicador y bola extra |
| Air Hockey | Contra la IA o 2 jugadores en pantalla táctil |
| Detén la Luz | Jackpot progresivo |
| Tiro al Blanco | Cargador, dianas, bombas y multiplicador |

## Sistemas comunes

- **Monedero:** las fichas 🪙 sirven para jugar y los tickets 🎟️ son premios. Hay una recarga automática cuando bajas de 50 fichas.
- **Mostrador de premios** ([`js/core/shop.js`](js/core/shop.js)): los tickets se canjean por:
  - Premios de colección de 4 rarezas (de 120 a 12.000 tickets).
  - Paquetes de fichas.
  - Personalización: dorsos de cartas, tapetes de casino, mazos de Air Hockey y marcos del nivel.
  - Ventajas temporales: XP doble y tickets +50 %.
- **Favoritos y recientes:** se guardan en el navegador y aparecen en la barra lateral y en la portada.
- **Progresión** ([`js/core/progress.js`](js/core/progress.js)):
  - Nivel y XP: ganas XP al jugar y recibes fichas al subir de nivel.
  - 20 logros con recompensa.
  - Racha diaria con un bono que crece cada día seguido.
  - Cofre gratis cada 3 horas.
  - 3 misiones diarias que cambian cada día.
  - Juego destacado del día en la portada.
- **Efectos** ([`js/core/fx.js`](js/core/fx.js)):
  - Confeti y destellos.
  - Monedas y tickets que vuelan al monedero, con contador animado.
  - Banners de gran premio, nivel o logro, que se ponen en cola si coinciden.
  - Sacudidas de pantalla y destellos.
  - Se conectan solos a cada ganancia. Si el sistema tiene activado «reducir movimiento», los efectos se reducen.
- **Sonido:** se sintetiza con WebAudio, sin archivos de audio.
- Todo se guarda en el `localStorage` del navegador. No hay servidor ni dinero real.

## Ejecutar en local

Los juegos 3D usan módulos ES, así que hay que abrir el sitio con un servidor local, no con doble clic:

```bash
python -m http.server 8000
# luego abre http://localhost:8000
```

Los juegos 3D cargan Three.js desde jsDelivr, así que necesitan conexión a internet. Tienen brillo neón (bloom selectivo), suavizado MSAA, reflejos, chispas y textos flotantes en 3D, sacudida de cámara y cámaras que siguen la acción. Los dados usan física real de sólido rígido (el resultado es la cara que queda arriba). La calidad solo baja si la GPU de verdad no da abasto (se mide su tiempo real por fotograma, no los FPS, así que una pestaña limitada por el navegador no pierde calidad) y, si aun así va lento, el brillo se desactiva; también se puede quitar añadiendo `?low` a la URL.

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub y sube el contenido de esta carpeta:
   ```bash
   git init
   git add .
   git commit -m "Neón Arcade"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/neon-arcade.git
   git push -u origin main
   ```
2. En el repositorio ve a **Settings → Pages**.
3. En **Source** elige **Deploy from a branch**, luego la rama `main` y la carpeta `/ (root)`.
4. Espera un minuto. Tu sitio quedará en `https://TU_USUARIO.github.io/neon-arcade/`.

## Estructura

```
index.html                Portada: catálogo, progreso, misiones, logros y colección
css/style.css             Estilos comunes
js/core/wallet.js         Monedero (fichas, tickets, premios y récords)
js/core/sound.js          Efectos de sonido WebAudio
js/core/ui.js             Cabecera, avisos y utilidades
js/core/fx.js             Efectos visuales globales
js/core/progress.js       Niveles, logros, misiones, racha y cofre
js/core/shop.js           Mostrador de premios (canjes, personalización y ventajas)
js/core/casino.js         Barajas, cartas animadas, fichas y mesa de apuestas
js/core/three-kit.js      Base común para los juegos 3D
js/games-data.js          Catálogo de juegos
js/portal.js              Lógica de la portada
games/<categoría>/<juego>/index.html + game.js
```

## Añadir un juego nuevo

1. Crea `games/<categoría>/<id>/index.html` copiando la cabecera y los `<script>` de otro juego (con `data-root="../../../"`).
2. Escribe `game.js` usando `Wallet`, `Sfx`, `UI`, `Fx` y `Progress`. Si el juego no cobra fichas, llama a `Progress.round()` al terminar cada partida.
3. En `js/games-data.js`, marca el juego con `ready: true` y su `path`.

## Créditos

- Juegos, gráficos y sonidos originales, generados por código.
- Motor 3D: [Three.js](https://threejs.org/) (licencia MIT).
