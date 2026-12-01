import { THREE, createStage, runLoop, mat, canvasTexture, grain } from '../../../js/core/three-kit.js?v=18';

UI.header('Ruleta 3D');
const { rand, chipPicker, BetBoard } = Casino;
const $ = id => document.getElementById(id);

const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const colorOf = n => n === 0 ? 'green' : REDS.has(n) ? 'red' : 'black';
const HEX = { red: '#c81d3a', black: '#1a1a2e', green: '#16a34a' };
const N = 37, STEP = Math.PI * 2 / N;

// =====================================================================
//  Tapete de apuestas
// =====================================================================
const picker = chipPicker($('chips'), { initial: 10 });
const board = BetBoard(picker, { onChange: ui });
const table = $('table');
const cells = new Map();
function cell(key, label, cls, col, row, colSpan = 1, rowSpan = 1) {
  const el = document.createElement('div');
  el.className = `c ${cls}`;
  el.textContent = label;
  el.style.gridColumn = `${col} / span ${colSpan}`;
  el.style.gridRow = `${row} / span ${rowSpan}`;
  table.appendChild(el);
  board.spot(key, el);
  cells.set(key, el);
}
cell('n:0', '0', 'green', 1, 1, 1, 3);
for (let n = 1; n <= 36; n++) cell(`n:${n}`, n, colorOf(n), 2 + Math.floor((n - 1) / 3), 3 - ((n - 1) % 3));
cell('col:3', '2:1', 'out', 14, 1); cell('col:2', '2:1', 'out', 14, 2); cell('col:1', '2:1', 'out', 14, 3);
cell('doz:1', '1ª 12', 'out', 2, 4, 4); cell('doz:2', '2ª 12', 'out', 6, 4, 4); cell('doz:3', '3ª 12', 'out', 10, 4, 4);
cell('low', '1-18', 'out', 2, 5, 2); cell('even', 'PAR', 'out', 4, 5, 2);
cell('red', '◆', 'red', 6, 5, 2); cell('black', '◆', 'black', 8, 5, 2);
cell('odd', 'IMPAR', 'out', 10, 5, 2); cell('high', '19-36', 'out', 12, 5, 2);

// Multiplicador de retorno (incluye la apuesta) para un número ganador
function payout(key, n) {
  const [kind, arg] = key.split(':');
  if (kind === 'n') return +arg === n ? 36 : 0;
  if (n === 0) return 0;
  switch (kind) {
    case 'col': return (n % 3 === (+arg % 3)) ? 3 : 0;
    case 'doz': return Math.ceil(n / 12) === +arg ? 3 : 0;
    case 'low': return n <= 18 ? 2 : 0;
    case 'high': return n >= 19 ? 2 : 0;
    case 'even': return n % 2 === 0 ? 2 : 0;
    case 'odd': return n % 2 === 1 ? 2 : 0;
    case 'red': return REDS.has(n) ? 2 : 0;
    case 'black': return !REDS.has(n) ? 2 : 0;
  }
  return 0;
}

// =====================================================================
//  Escena 3D
// =====================================================================
const view = $('view');
const stage = createStage(view, { background: 0x0a2a1a, fov: 38, fx: { env: 0.3 } });
const { renderer, scene, camera } = stage;
camera.position.set(0, 4.3, 3.7);
camera.lookAt(0, 0, 0.15);

scene.add(new THREE.HemisphereLight(0xfff4e0, 0x0a2a1a, 0.9));
const spot = new THREE.SpotLight(0xfff2d6, 40, 12, Math.PI / 4.5, 0.5, 1.2);
spot.position.set(0.6, 5, 1.2); spot.target.position.set(0, 0, 0);
spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0004;
scene.add(spot, spot.target);

// Tapete
const feltTex = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = '#0f5a34'; g.fillRect(0, 0, w, h); grain(g, w, h, 0.09); });
feltTex.wrapS = feltTex.wrapT = THREE.RepeatWrapping; feltTex.repeat.set(10, 7);
const felt = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), mat(0xffffff, { map: feltTex, roughness: 1 }));
felt.rotation.x = -Math.PI / 2; felt.position.y = -0.25; felt.receiveShadow = true;
scene.add(felt);

// Cuenco de madera (perfil girado)
const wood = mat(0x6b3a1e, { roughness: 0.45, metalness: 0.1 });
const bowlProfile = [[1.70, 0.12], [1.95, 0.24], [2.12, 0.38], [2.22, 0.42], [2.36, 0.40], [2.42, 0.2], [2.42, -0.25]].map(([x, y]) => new THREE.Vector2(x, y));
const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 96), wood);
bowl.receiveShadow = true; bowl.castShadow = true;
scene.add(bowl);
// Pista de la bola (más clara)
const track = new THREE.Mesh(new THREE.LatheGeometry([[1.72, 0.125], [1.95, 0.245], [2.1, 0.37]].map(([x, y]) => new THREE.Vector2(x, y)), 96), mat(0xb5844f, { roughness: 0.3 }));
track.receiveShadow = true;
scene.add(track);
const gold = mat(0xd4a017, { metalness: 0.85, roughness: 0.25 });
const rim = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.03, 8, 96), gold);
rim.rotation.x = Math.PI / 2; rim.position.y = 0.42; scene.add(rim);

// Rotor (todo lo que gira)
const rotor = new THREE.Group();
scene.add(rotor);
const ringTex = canvasTexture(1024, 1024, (g, w) => {
  const c = w / 2, s = c / 1.72;
  for (let i = 0; i < N; i++) {
    const n = ORDER[i], col = HEX[colorOf(n)];
    const a0 = i * STEP, a1 = (i + 1) * STEP;
    // Bolsillo (interior) y franja de números (exterior)
    g.beginPath(); g.arc(c, c, 1.5 * s, a0, a1); g.arc(c, c, 1.2 * s, a1, a0, true); g.closePath();
    g.fillStyle = col; g.globalAlpha = 0.78; g.fill(); g.globalAlpha = 1;
    g.beginPath(); g.arc(c, c, 1.72 * s, a0, a1); g.arc(c, c, 1.5 * s, a1, a0, true); g.closePath();
    g.fillStyle = col; g.fill();
    g.strokeStyle = '#d4a017'; g.lineWidth = 3; g.stroke();
    g.save();
    g.translate(c, c); g.rotate((i + 0.5) * STEP);
    g.translate(1.61 * s, 0); g.rotate(Math.PI / 2);
    g.fillStyle = '#fff'; g.font = 'bold 30px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(n), 0, 0);
    g.restore();
  }
});
const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.72, 148, 1), new THREE.MeshStandardMaterial({ map: ringTex, roughness: 0.4 }));
ring.rotation.x = -Math.PI / 2; ring.position.y = 0.1; ring.receiveShadow = true;
rotor.add(ring);
// Separadores entre bolsillos
const fretGeo = new THREE.BoxGeometry(0.3, 0.07, 0.015);
for (let i = 0; i < N; i++) {
  const b = -(i * STEP);
  const f = new THREE.Mesh(fretGeo, gold);
  f.position.set(Math.cos(b) * 1.35, 0.135, -Math.sin(b) * 1.35);
  f.rotation.y = b;
  f.castShadow = false;   // los separadores son diminutos: no merecen sombra
  rotor.add(f);
}
// Cono central y torreta
const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.2, 0.22, 64), wood);
cone.position.y = 0.21; cone.castShadow = true; cone.receiveShadow = true;
rotor.add(cone);
const chrome = mat(0xe8e6f2, { metalness: 0.95, roughness: 0.2 });
const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.42, 24), chrome);
spindle.position.y = 0.5; rotor.add(spindle);
for (let k = 0; k < 4; k++) {
  const arm = new THREE.Group();
  arm.rotation.y = k * Math.PI / 2;
  arm.position.y = 0.62;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 12), chrome);
  bar.rotation.z = Math.PI / 2; bar.position.x = 0.25;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), chrome);
  knob.position.x = 0.5;
  arm.add(bar, knob);
  rotor.add(arm);
}

// Bola
const BALL_R = 0.055;
const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0.1 }));
ball.castShadow = true;
scene.add(ball);

// =====================================================================
//  Animación del giro
// =====================================================================
let wheelAngle = 0, omega = 0.35, spin = null;
let ballPhi = -0.5 * STEP, ballR = 1.36, ballY = 0.155;   // empieza reposando en el 0
const T = 6.5;
const history = [];

function startSpin() {
  if (spin) return;
  if (board.total() <= 0) { UI.toast('Coloca una apuesta primero', 'err'); Sfx.play('error'); return; }
  board.remember(); board.locked = true;
  cells.forEach(el => el.classList.remove('win'));
  const k = rand(N);
  spin = { t: 0, k, B: Math.PI * 2 * 5 + Math.random() * Math.PI, settled: false };
  omega = 1.7;
  $('msg').textContent = 'No va más…';
  $('res').textContent = '…'; $('res').style.background = '';
  Sfx.play('coin');
  ui();
}

// Marcador luminoso del bolsillo ganador
const winMark = new THREE.Mesh(new THREE.RingGeometry(1.21, 1.5, 8, 1, 0, STEP), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
winMark.rotation.x = -Math.PI / 2; winMark.position.y = 0.112;
rotor.add(winMark);
let markT = 0, camHold = 0;

function settle(k) {
  const n = ORDER[k];
  let ret = 0;
  const staked = board.total();
  for (const [key] of board.entries()) {
    const m = payout(key, n);
    const amt = board.take(key);
    ret += amt * m;
  }
  if (ret) Wallet.addChips(ret);
  cells.get(`n:${n}`).classList.add('win');
  const net = ret - staked;
  $('lastWin').textContent = UI.fmt(ret);
  $('res').textContent = n;
  $('res').style.background = HEX[colorOf(n)];
  $('msg').textContent = `${n} ${colorOf(n) === 'red' ? 'rojo' : colorOf(n) === 'black' ? 'negro' : 'verde'} · ${net > 0 ? `¡Ganas ${UI.fmt(net)}!` : net === 0 ? 'Sin cambios' : `Pierdes ${UI.fmt(-net)}`}`;
  Sfx.play(net > 0 ? (ret >= staked * 10 ? 'big' : 'win') : 'lose');
  // Efectos 3D
  winMark.geometry.dispose();
  winMark.geometry = new THREE.RingGeometry(1.21, 1.5, 8, 1, -(k + 1) * STEP, STEP);
  markT = 3; camHold = 2.6;
  const at = ball.position.clone(); at.y += 0.05;
  const hue = colorOf(n) === 'red' ? 0xff3b4a : colorOf(n) === 'black' ? 0xbfc6d6 : 0x3ddc84;
  stage.burst(at, [hue, 0xffd23f, 0xffffff], net > 0 ? 70 : 18, { speed: net > 0 ? 2 : 0.8, life: 1 });
  if (net > 0) {
    stage.popText(`+${UI.fmt(ret)}`, at.clone().setY(0.6), '#ffd23f', { scale: 0.45 });
    stage.flash(ret >= staked * 10 ? 2 : 1);
    if (ret >= staked * 10) { stage.shake(0.6); setTimeout(() => stage.burst(new THREE.Vector3(0, 0.4, 0), [0xffd23f, 0xff3cac, 0x2de2e6], 160, { speed: 3.2, up: 2.5, life: 1.4 }), 200); }
  }
  history.unshift(n);
  if (history.length > 18) history.pop();
  $('hist').innerHTML = history.map(h => `<span style="background:${HEX[colorOf(h)]}">${h}</span>`).join('');
  board.locked = false;
  spin = null;
  ui();
}

function ui() {
  $('staked').textContent = UI.fmt(board.total());
  $('spin').disabled = !!spin;
  $('clear').disabled = !!spin;
  $('repeat').disabled = !!spin || !board.hasLast || board.total() > 0;
}
$('spin').onclick = startSpin;
$('clear').onclick = () => board.clear();
$('repeat').onclick = () => board.repeat();
window.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); startSpin(); } });
ui();

let tickAcc = 0, camZ = 0, camF = 0;
runLoop(dt => {
  // La rueda decelera suavemente pero nunca se para del todo
  omega += (0.35 - omega) * (1 - Math.exp(-dt / 5));
  wheelAngle += omega * dt;
  rotor.rotation.y = wheelAngle;

  if (spin) {
    spin.t += dt;
    const t = Math.min(spin.t, T);
    const target = -(spin.k + 0.5) * STEP;
    ballPhi = target + spin.B * Math.pow(1 - t / T, 3);
    const a = 0.5 * T, b = 0.8 * T;
    if (t < a) { ballR = 1.92; ballY = 0.31; }
    else if (t < b) {
      const s = (t - a) / (b - a);
      ballR = 1.92 + (1.36 - 1.92) * s;
      ballY = 0.31 + (0.155 - 0.31) * s + Math.abs(Math.sin(s * Math.PI * 4)) * (1 - s) * 0.12;
      tickAcc += dt;
      if (tickAcc > 0.12 && Math.random() < 0.5) { Sfx.play('tick'); tickAcc = 0; }
    } else { ballR = 1.36; ballY = 0.155; }
    if (spin.t >= T + 0.4 && !spin.settled) { spin.settled = true; settle(spin.k); }
  }
  const wa = wheelAngle + ballPhi;
  ball.position.set(Math.cos(wa) * ballR, ballY, -Math.sin(wa) * ballR);
  // Estela de la bola mientras gira rápido
  if (spin && spin.t < T * 0.8 && Math.random() < 0.7) stage.burst(ball.position, 0xfff2d6, 1, { speed: 0.05, up: 0, life: 0.35, size: 0.06 });
  // Cámara cinematográfica: se acerca durante el giro y vuelve tras el resultado
  camHold = Math.max(0, camHold - dt);
  const zoom = spin ? Math.min(1, spin.t / T * 1.4) : camHold > 0 ? 1 : 0;
  camZ += (zoom - camZ) * (1 - Math.exp(-dt * (spin ? 1.2 : 2)));
  const follow = spin ? Math.max(0, (spin.t - T * 0.5) / (T * 0.5)) : camHold > 0 ? 1 : 0;
  camF += (follow - camF) * (1 - Math.exp(-dt * 2));
  const bx = ball.position.x * camF, bz = ball.position.z * camF;
  camera.position.set(bx * 0.45, 4.3 - 1.1 * camZ, 3.7 - 0.9 * camZ + bz * 0.45);
  camera.lookAt(bx * 0.8, 0.1 * camF, (0.15 - 0.15 * camZ) * (1 - camF) + bz * 0.8);
  // Brillo del bolsillo ganador
  markT = Math.max(0, markT - dt);
  winMark.material.opacity = markT > 0 ? Math.min(1, markT) * (0.45 + Math.sin(performance.now() / 120) * 0.25) : 0;
  stage.render(dt);
});

// Interfaz de prueba
window.__ruleta = { payout, ORDER };
