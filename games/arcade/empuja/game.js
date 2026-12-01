import { THREE, createStage, runLoop, fixedStepper, mat, neon, addBox, textTexture, canvasTexture } from '../../../js/core/three-kit.js?v=18';

UI.header('Empujamonedas 3D');

// Plataforma: x ∈ [-PX, PX], z ∈ [BACK, EDGE]; el borde delantero está en z = EDGE.
const PX = 1.0, BACK = -1.3, EDGE = 1.0, POCKET = 0.8;
const ZP_MIN = -1.0, ZP_MAX = -0.45;   // recorrido del empujador
const COIN_R = 0.1, COIN_T = 0.04;
const BONUS_EVERY = 25;
const TOKENS = {
  green: { r: 0.13, tickets: 5, color: 0x3ddc84, label: 'Ficha verde' },
  blue: { r: 0.13, tickets: 15, color: 0x3b8bff, label: 'Ficha azul' },
  gem: { r: 0.11, tickets: 50, color: 0xff3cac, label: 'Gema' }
};

const view = document.getElementById('view');
const stage = createStage(view, { background: 0x0b0820, fov: 40, fx: { env: 0.2 } });
const { renderer, scene, camera } = stage;
camera.position.set(0, 2.1, 2.7);
camera.lookAt(0, 0, -0.15);

scene.add(new THREE.HemisphereLight(0xd8ccff, 0x1a0f33, 0.9));
const spot = new THREE.SpotLight(0xfff2d6, 30, 8, Math.PI / 3.5, 0.6, 1.2);
spot.position.set(0, 2.6, 0.6); spot.target.position.set(0, 0, 0);
spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0004;
scene.add(spot, spot.target);
const pl1 = new THREE.PointLight(0xff3cac, 5, 5); pl1.position.set(-1.4, 1, 1.2); scene.add(pl1);
const pl2 = new THREE.PointLight(0x2de2e6, 5, 5); pl2.position.set(1.4, 1, 1.2); scene.add(pl2);

// ---------- Mueble ----------
const platformMat = mat(0x3a1d7a, { roughness: 0.35, metalness: 0.2 });
addBox(scene, PX * 2, 0.1, EDGE - BACK, platformMat, 0, -0.05, (EDGE + BACK) / 2, { receive: true });
// Bolsillos de la casa en las esquinas delanteras
const pocketMat = mat(0x07040f);
addBox(scene, PX - POCKET, 0.101, 0.12, pocketMat, -(PX + POCKET) / 2, -0.049, EDGE - 0.06);
addBox(scene, PX - POCKET, 0.101, 0.12, pocketMat, (PX + POCKET) / 2, -0.049, EDGE - 0.06);
const edgeBar = addBox(scene, POCKET * 2, 0.025, 0.025, neon(0xffd23f, 1.5), 0, 0.0, EDGE);
// Bandeja inferior
addBox(scene, PX * 2 + 0.2, 0.06, 0.6, mat(0x1d0f40), 0, -0.75, EDGE + 0.35, { receive: true });
addBox(scene, PX * 2 + 0.2, 0.18, 0.04, mat(0x2a1458), 0, -0.66, EDGE + 0.65);
addBox(scene, PX * 2 + 0.3, 0.7, 2.6, mat(0x1d0f40), 0, -0.45, -0.2 - 0.3, { receive: true });
// Paredes laterales de cristal y fondo
const glass = new THREE.MeshBasicMaterial({ color: 0xc8f4ff, transparent: true, opacity: 0.07, depthWrite: false });
for (const s of [-1, 1]) {
  addBox(scene, 0.03, 0.9, EDGE - BACK, glass, s * (PX + 0.015), 0.45, (EDGE + BACK) / 2);
  addBox(scene, 0.03, 0.03, EDGE - BACK, neon(s < 0 ? 0xff3cac : 0x2de2e6), s * (PX + 0.015), 0.9, (EDGE + BACK) / 2);
}
addBox(scene, PX * 2 + 0.3, 1.4, 0.06, mat(0x24124a), 0, 0.6, BACK - 0.4);
const sign = new THREE.Mesh(new THREE.PlaneGeometry(PX * 2, 0.3), new THREE.MeshBasicMaterial({ map: textTexture('EMPUJA MONEDAS', { glow: '#ffd23f' }) }));
sign.position.set(0, 1.12, BACK - 0.36); scene.add(sign);

// Empujador
const pusher = new THREE.Group();
const pusherBody = addBox(pusher, PX * 2 - 0.02, 0.22, 1.2, mat(0xd8d6e8, { metalness: 0.85, roughness: 0.25 }), 0, 0.11, -0.6, { cast: true, receive: true });
addBox(pusher, PX * 2 - 0.02, 0.03, 0.02, neon(0xff3cac, 2), 0, 0.2, 0.0);
scene.add(pusher);

// Guía/ranura de caída: queda sobre el recorrido del empujador, así que las monedas
// caen unas veces encima del empujador y otras delante de él (como en las máquinas reales).
const DROP_Z = -0.7;
const guide = new THREE.Group();
addBox(guide, 0.3, 0.06, 0.12, mat(0x2a1458, { metalness: 0.5 }), 0, 0, 0);
addBox(guide, 0.24, 0.015, 0.02, neon(0xffd23f, 2), 0, -0.035, 0.05);
guide.position.set(0, 1.0, DROP_Z);
scene.add(guide);
let guideX = 0;
// Rasqueta fija sobre el empujador: barre hacia delante las monedas que viajan encima
const PUSH_H = 0.22, COMB_Z = -0.9;
addBox(scene, PX * 2 - 0.02, 0.07, 0.03, mat(0x24124a, { metalness: 0.4, roughness: 0.4 }), 0, PUSH_H + 0.075, COMB_Z - 0.015);
addBox(scene, PX * 2 - 0.02, 0.012, 0.012, neon(0x2de2e6, 1.6), 0, PUSH_H + 0.11, COMB_Z);

// =====================================================================
//  Piezas: monedas (instanciadas, 1 llamada de dibujo para todas), fichas y gemas
// =====================================================================
const MAX_COINS = 320;
const coinFaceTex = canvasTexture(128, 128, (g, w) => {
  const c = w / 2;
  const gr = g.createRadialGradient(c * 0.8, c * 0.7, 4, c, c, c);
  gr.addColorStop(0, '#fff1b8'); gr.addColorStop(0.55, '#ffc83a'); gr.addColorStop(1, '#b07a10');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
  g.strokeStyle = 'rgba(120,75,0,.55)'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c - 12, 0, Math.PI * 2); g.stroke();
  g.save(); g.translate(c, c); g.fillStyle = 'rgba(150,95,0,.5)'; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 13 : 30; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fill(); g.restore();
});
const coinSide = new THREE.MeshStandardMaterial({ color: 0xd9a42a, metalness: 0.9, roughness: 0.35 });
const coinFace = new THREE.MeshStandardMaterial({ map: coinFaceTex, metalness: 0.85, roughness: 0.3 });
const coinMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(COIN_R, COIN_R, COIN_T, 24), [coinSide, coinFace, coinFace], MAX_COINS);
coinMesh.castShadow = coinMesh.receiveShadow = true;
coinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
coinMesh.count = 0;
coinMesh.frustumCulled = false;
scene.add(coinMesh);
const tokenGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.05, 28);
const gemGeo = new THREE.OctahedronGeometry(0.11);
const items = [];

const CELL = 0.27, grid = new Map();
let nextId = 0;
function addItem(kind, x, z, y, flip = 0) {
  const coin = kind === 'coin';
  if (coin && items.filter(i => i.kind === 'coin').length >= MAX_COINS) return null;
  const t = TOKENS[kind];
  let mesh = null;
  if (!coin) {
    const m = new THREE.MeshStandardMaterial({ color: t.color, metalness: 0.4, roughness: 0.3, emissive: t.color, emissiveIntensity: kind === 'gem' ? 1.2 : 0.5 });
    mesh = new THREE.Mesh(kind === 'gem' ? gemGeo : tokenGeo, m);
    mesh.castShadow = true;
    scene.add(mesh);
  }
  const T = coin ? COIN_T : kind === 'gem' ? 0.15 : 0.05;
  if (y === undefined) y = T / 2;
  const it = {
    id: nextId++, kind, mesh, r: coin ? COIN_R : t.r, T,
    x, y, z, ox: x, oy: y, oz: z, dx: 0, dz: 0,
    state: 'live', grounded: false, onPusher: false, sup: null, supDx: 0, supDz: 0,
    flip, flipV: 0, yaw: Math.random() * Math.PI * 2, tilt: 0, tiltX: 0, tiltZ: 0, landT: 0
  };
  items.push(it);
  return it;
}

// =====================================================================
//  Física 3D por posiciones (PBD): gravedad, apilamiento, rozamiento,
//  monedas que se montan unas sobre otras al apretarse y que vuelcan en el borde.
// =====================================================================
const G = 9.8, ITER = 5;
function cellKey(x, z) { return ((x / CELL + 50) | 0) * 1000 + ((z / CELL + 50) | 0); }

function groundOf(it) {
  // Encima del empujador (si la moneda está por encima de su tapa)
  if (it.z < zp && it.z > zp - 1.2 && it.y >= PUSH_H - 0.01) return PUSH_H + it.T / 2;
  // Sobre la plataforma (el centro aún no ha pasado el borde)
  if (it.z <= EDGE) return it.T / 2;
  return -Infinity;
}

function constrainWorld(it) {
  // Paredes laterales
  const lim = PX - it.r;
  if (it.x < -lim) it.x = -lim; else if (it.x > lim) it.x = lim;
  const low = it.y < PUSH_H + it.T / 2 - 0.004;
  // Cara frontal del empujador: empuja lo que está a su altura
  if (low && it.z - it.r < zp && it.z > zp - 1.25) it.z = zp + it.r;
  // Rasqueta: no deja pasar hacia atrás lo que va encima del empujador
  if (!low && it.y < PUSH_H + 0.16 && it.z - it.r < COMB_Z) it.z = COMB_Z + it.r;
  // Suelo / tapa del empujador
  const gnd = groundOf(it);
  if (it.y < gnd) {
    it.y = gnd;
    it.grounded = true;
    it.onPusher = gnd > PUSH_H;
  }
}

function collidePair(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const rs = a.r + b.r;
  const d2 = dx * dx + dz * dz;
  if (d2 >= rs * rs) return;
  const dy = b.y - a.y, tsum = (a.T + b.T) / 2;
  const ady = Math.abs(dy);
  if (ady >= tsum) return;
  const dh = Math.sqrt(d2) || 1e-5;
  const overlap = rs - dh;
  const upper = dy >= 0 ? b : a, lower = upper === b ? a : b;
  const nx = d2 ? dx / dh : 1, nz = d2 ? dz / dh : 0;
  if (ady > tsum * 0.35) {
    // Una encima de otra: separación vertical (la de abajo apenas se mueve)
    const sep = tsum - ady;
    upper.y += sep * 0.9; lower.y -= sep * 0.1;
    if (dh < lower.r * 0.85) {
      upper.grounded = true; upper.sup = lower;
    } else {
      // El centro queda fuera del borde de la de abajo: resbala hacia fuera
      const s = (upper === b ? 1 : -1) * Math.min(overlap, 0.004);
      upper.x += nx * s; upper.z += nz * s;
    }
  } else {
    // Misma altura: se empujan de lado...
    a.x -= nx * overlap * 0.5; a.z -= nz * overlap * 0.5;
    b.x += nx * overlap * 0.5; b.z += nz * overlap * 0.5;
    // ...y si están muy apretadas, la que viene empujada (más atrás) se monta encima
    if (overlap > Math.min(a.r, b.r) * 0.3 && a.grounded && b.grounded && a.kind === 'coin' && b.kind === 'coin') {
      const climber = a.z < b.z ? a : b, other = climber === a ? b : a;
      climber.y = Math.max(climber.y, other.y + tsum * 0.55);
    }
  }
}

function solveContacts() {
  const live = items.filter(i => i.state === 'live');
  grid.clear();
  for (const it of live) {
    const k = cellKey(it.x, it.z);
    let c = grid.get(k);
    if (!c) grid.set(k, c = []);
    c.push(it);
  }
  for (const a of live) {
    const cx = (a.x / CELL + 50) | 0, cz = (a.z / CELL + 50) | 0;
    for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iz = cz - 1; iz <= cz + 1; iz++) {
      const c = grid.get(ix * 1000 + iz);
      if (!c) continue;
      for (const b of c) if (b.id > a.id) collidePair(a, b);
    }
  }
  for (const it of live) constrainWorld(it);
}

let zp = ZP_MIN, pusherT = 0;
function physics(h) {
  // Empujador: vaivén suave
  const zPrev = zp;
  pusherT += h;
  zp = ZP_MIN + (ZP_MAX - ZP_MIN) * (0.5 - 0.5 * Math.cos(pusherT * 1.6));
  pusher.position.z = zp;
  const dzp = zp - zPrev;

  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.state === 'fall') {
      // Caída libre volcando hacia delante
      it.vy -= G * h; it.y += it.vy * h; it.z += it.vz * h;
      it.flipV += 10 * h; it.flip += it.flipV * h;
      if (it.y < -0.7) { collect(it); removeItem(i); }
      continue;
    }
    // Verlet: velocidad implícita con rozamiento si está apoyada
    let vx = it.x - it.ox, vy = it.y - it.oy, vz = it.z - it.oz;
    if (it.grounded) { vx *= 0.8; vz *= 0.8; if (vy < 0) vy = 0; }
    else { vx *= 0.995; vz *= 0.995; }
    const wasHigh = vy < -0.012;          // cayendo deprisa (para el sonido y el rebote)
    it.ox = it.x; it.oy = it.y; it.oz = it.z;
    it.x += vx; it.y += vy - G * h * h; it.z += vz;
    // Lo que va encima de otra moneda o del empujador se mueve con ella (rozamiento estático)
    if (it.onPusher) it.z += dzp;
    else if (it.sup && it.sup.state === 'live') { it.x += it.sup.dx * 0.85; it.z += it.sup.dz * 0.85; }
    it.prevGrounded = it.grounded;
    it.grounded = false; it.sup = null; it.onPusher = false;
    it.fast = wasHigh;
  }
  for (let k = 0; k < ITER; k++) solveContacts();

  for (const it of items) {
    if (it.state !== 'live') continue;
    it.dx = it.x - it.ox; it.dz = it.z - it.oz;
    // Aterrizaje: sonido y aplanado de la moneda que caía de canto
    if (it.grounded && !it.prevGrounded && it.fast) {
      Sfx.play('tick');
      it.oy = it.y + (it.oy - it.y) * -0.15;   // pequeño rebote
    }
    if (it.grounded) {
      const target = Math.round(it.flip / Math.PI) * Math.PI;
      it.flip += (target - it.flip) * Math.min(1, h * 18);
      it.flipV = 0;
    } else if (it.y > 0.3) it.flip += it.flipV * h;
    // Inclinación visual: sobre una moneda descentrada o asomando por el borde
    let tx = 0, tz = 0;
    if (it.sup) {
      const ox = it.x - it.sup.x, oz = it.z - it.sup.z, d = Math.hypot(ox, oz);
      if (d > 0.01) { const a = Math.min(0.4, d / it.sup.r * 0.32); tx = oz / d * a; tz = -ox / d * a; }
    }
    const over = (it.z - (EDGE - it.r)) / (2 * it.r);
    if (over > 0 && !it.onPusher && it.y < 0.05) tx += Math.min(0.9, over * over * 1.4);
    it.tiltX += (tx - it.tiltX) * Math.min(1, h * 12);
    it.tiltZ += (tz - it.tiltZ) * Math.min(1, h * 12);
    // Sin apoyo y por debajo de la plataforma → empieza a caer al cajón
    if (it.y < -0.02 && it.z > EDGE - it.r) {
      it.state = 'fall'; it.vy = (it.y - it.oy) / h; it.vz = Math.max(0.35, it.dz / h);
      it.flip = it.tiltX; it.flipV = 2 + it.tiltX * 4;
    }
  }
}

function removeItem(i) {
  const it = items[i];
  if (it.mesh) { scene.remove(it.mesh); it.mesh.material.dispose(); }
  items.splice(i, 1);
}

// Llenado inicial: una capa de monedas, algunas montadas encima y las fichas especiales
for (let i = 0; i < 70; i++) addItem('coin', (Math.random() * 2 - 1) * (PX - 0.12), ZP_MAX + 0.15 + Math.random() * (EDGE - ZP_MAX - 0.3));
for (let i = 0; i < 18; i++) addItem('coin', (Math.random() * 2 - 1) * (PX - 0.15), ZP_MAX + 0.25 + Math.random() * (EDGE - ZP_MAX - 0.5), 0.07 + Math.random() * 0.05);
addItem('green', -0.3, 0.55); addItem('blue', 0.35, 0.3); addItem('gem', 0.05, 0.1, 0.12);
{
  const save = pusherT;
  for (let i = 0; i < 360; i++) {
    for (const it of items) { it.ox = it.x; it.oy = it.y + 0.0001; it.oz = it.z; }
    physics(1 / 120);
    pusherT = save;
    for (const it of items) if (it.z > EDGE - 0.03) { it.z = EDGE - 0.03; it.oz = it.z; }   // nada cae gratis al cargar
  }
  for (const it of items) { it.ox = it.x; it.oy = it.y; it.oz = it.z; it.dx = it.dz = 0; }
}

let wonCoins = 0, wonTickets = 0, dropped = 0;
const $ = id => document.getElementById(id);
function hud() {
  $('won').textContent = wonCoins;
  $('tix').textContent = wonTickets;
  $('bonus').textContent = `Bonus: ${dropped % BONUS_EVERY}/${BONUS_EVERY}`;
}
hud();

function collect(it) {
  const lost = Math.abs(it.x) > POCKET;
  if (lost) { Sfx.play('tick'); return; }
  const at = new THREE.Vector3(it.x, 0.05, EDGE + 0.05);
  if (it.kind === 'coin') {
    wonCoins++; Wallet.addChips(1); Sfx.play('coin');
    stage.burst(at, [0xffd23f, 0xfff2b0], 10, { speed: 0.9, up: 0.8, life: 0.55, size: 0.05 });
    stage.popText('+1', at.clone().setY(0.2), '#ffd23f', { scale: 0.18, rise: 0.35, life: 0.9 });
  } else {
    const t = TOKENS[it.kind];
    wonTickets += t.tickets; Wallet.addTickets(t.tickets);
    Sfx.play('big');
    stage.burst(at, [t.color, 0xffffff, 0xffd23f], it.kind === 'gem' ? 120 : 60, { speed: 2, up: 1.5, life: 1 });
    stage.popText(`+${t.tickets} 🎟️`, at.clone().setY(0.3), '#' + new THREE.Color(t.color).getHexString(), { scale: 0.3 });
    stage.flash(it.kind === 'gem' ? 2 : 1); stage.shake(it.kind === 'gem' ? 0.5 : 0.25);
    UI.toast(`${t.label}: +${t.tickets} 🎟️`, 'win');
  }
  hud();
}

let msgT = 0;
function msg(t) { $('msg').textContent = t; msgT = 2.5; }

function dropCoin() {
  if (!Wallet.spendChips(1)) { msg('No tienes fichas'); Sfx.play('error'); return false; }
  // Cae de canto desde la ranura y gira hasta quedar plana
  const it = addItem('coin', guideX + (Math.random() - 0.5) * 0.02, DROP_Z + (Math.random() - 0.5) * 0.04, guide.position.y - 0.08, Math.PI / 2);
  if (it) { it.flipV = (Math.random() - 0.5) * 10; it.oy = it.y + 0.004; }
  dropped++;
  Sfx.play('click');
  if (dropped % BONUS_EVERY === 0) bonusShower();
  hud();
  return true;
}

function bonusShower() {
  msg('🎉 ¡LLUVIA DE BONUS!');
  Sfx.play('win');
  stage.flash(1.5);
  stage.popText('¡LLUVIA DE BONUS!', new THREE.Vector3(0, 0.9, 0), '#ffd23f', { scale: 0.32, life: 1.8 });
  stage.burst(new THREE.Vector3(0, 1.1, 0), [0xffd23f, 0xff3cac, 0x2de2e6], 90, { speed: 1.8, up: 1, life: 1.2 });
  for (let i = 0; i < 8; i++) {
    setTimeout(() => {
      const it = addItem('coin', (Math.random() * 2 - 1) * 0.8, ZP_MAX + 0.2 + Math.random() * 0.8, 1 + Math.random() * 0.3, Math.random() * 3);
      if (it) it.flipV = (Math.random() - 0.5) * 8;
    }, i * 90);
  }
  const r = Math.random();
  const kind = r < 0.12 ? 'gem' : r < 0.45 ? 'blue' : 'green';
  setTimeout(() => addItem(kind, (Math.random() * 2 - 1) * 0.6, ZP_MAX + 0.3, 1.2), 800);
}

const step = fixedStepper(1 / 120);

// Dibujo: matrices de las monedas instanciadas y mallas de fichas/gemas
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
function syncMeshes(dt, t) {
  let n = 0;
  for (const it of items) {
    _e.set(it.tiltX + it.flip, 0, it.tiltZ);
    _q.setFromEuler(_e);
    _qa.setFromAxisAngle(_p.set(0, 1, 0), it.yaw);
    _q.multiply(_qa);
    _p.set(it.x, it.y, it.z);
    if (it.kind === 'coin') {
      _m.compose(_p, _q, _s);
      coinMesh.setMatrixAt(n++, _m);
    } else {
      it.mesh.position.copy(_p);
      it.mesh.quaternion.copy(_q);
      if (it.kind === 'gem') { it.yaw += dt * 1.5; it.mesh.material.emissiveIntensity = 1 + Math.sin(t * 4) * 0.5; }
    }
  }
  coinMesh.count = n;
  coinMesh.instanceMatrix.needsUpdate = true;
}

// ---------- Controles ----------
const keys = {};
let holding = false, holdT = 0;
view.addEventListener('pointermove', e => {
  const r = view.getBoundingClientRect();
  guideX = Math.max(-0.85, Math.min(0.85, ((e.clientX - r.left) / r.width - 0.5) * 2.8));
});
view.addEventListener('pointerdown', e => {
  view.dispatchEvent(new PointerEvent('pointermove', e));
  holding = true; holdT = 0;
  dropCoin();
});
window.addEventListener('pointerup', () => { holding = false; });
window.addEventListener('keydown', e => {
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { keys[e.code] = true; e.preventDefault(); }
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { holding = true; holdT = 0; dropCoin(); } }
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'Space') holding = false;
});
$('dropBtn').addEventListener('click', dropCoin);

runLoop((dt, t) => {
  if (keys.ArrowLeft) guideX = Math.max(-0.85, guideX - dt * 1.2);
  if (keys.ArrowRight) guideX = Math.min(0.85, guideX + dt * 1.2);
  if (holding) { holdT += dt; if (holdT > 0.28) { holdT = 0; if (!dropCoin()) holding = false; } }
  guide.position.x += (guideX - guide.position.x) * Math.min(1, dt * 12);

  step(dt, physics);

  syncMeshes(dt, t);
  // Las monedas al borde del precipicio brillan para crear tensión
  const edgeHot = items.some(it => it.state === 'live' && it.y < 0.06 && it.z > EDGE - 0.12 && Math.abs(it.x) < POCKET);
  edgeBar.material.emissiveIntensity = edgeHot ? 2.5 + Math.sin(t * 14) * 1.2 : 1.5;
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').textContent = 'Haz clic para soltar monedas'; }
  stage.render(dt);
});
