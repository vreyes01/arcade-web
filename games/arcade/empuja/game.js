import { THREE, createStage, runLoop, fixedStepper, mat, neon, addBox, textTexture } from '../../../js/core/three-kit.js?v=11';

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
const glass = new THREE.MeshStandardMaterial({ color: 0xc8f4ff, transparent: true, opacity: 0.08, depthWrite: false });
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
let zp = ZP_MIN, pusherT = 0;

// Guía/ranura de caída
const guide = new THREE.Group();
addBox(guide, 0.3, 0.06, 0.12, mat(0x2a1458, { metalness: 0.5 }), 0, 0, 0);
addBox(guide, 0.24, 0.015, 0.02, neon(0xffd23f, 2), 0, -0.035, 0.05);
guide.position.set(0, 1.0, -0.25);
scene.add(guide);
let guideX = 0;

// ---------- Monedas ----------
const coinGeo = new THREE.CylinderGeometry(COIN_R, COIN_R, COIN_T, 28);
const coinMat = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.9, roughness: 0.28 });
const tokenGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.05, 32);
const gemGeo = new THREE.OctahedronGeometry(0.11);
const items = [];   // { mesh, x, z, y, vy, r, kind, state: 'drop'|'table'|'fall', rx, rz }

// Rejilla espacial: cada pieza solo se compara con las de su celda y las vecinas.
const CELL = 0.27, grid = new Map();
let nextId = 0;
function addItem(kind, x, z, y = COIN_T / 2, state = 'table') {
  let mesh, r;
  if (kind === 'coin') { mesh = new THREE.Mesh(coinGeo, coinMat); r = COIN_R; }
  else {
    const t = TOKENS[kind];
    const m = new THREE.MeshStandardMaterial({ color: t.color, metalness: 0.4, roughness: 0.3, emissive: t.color, emissiveIntensity: kind === 'gem' ? 1.2 : 0.5 });
    mesh = new THREE.Mesh(kind === 'gem' ? gemGeo : tokenGeo, m);
    r = t.r;
  }
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.rotation.y = Math.random() * Math.PI;
  scene.add(mesh);
  const it = { id: nextId++, mesh, kind, r, x, z, y, px: x, pz: z, vy: 0, vz: 0, state, rx: 0, rz: 0, tilt: 0, lift: Math.random() * 0.004 };
  items.push(it);
  return it;
}

// Llenado inicial
for (let i = 0; i < 62; i++) addItem('coin', (Math.random() * 2 - 1) * (PX - 0.12), ZP_MAX + 0.15 + Math.random() * (EDGE - ZP_MAX - 0.3));
addItem('green', -0.3, 0.55); addItem('blue', 0.35, 0.3); addItem('gem', 0.05, 0.1);
for (let i = 0; i < 200; i++) solve();
for (const it of items) { it.z = Math.min(it.z, EDGE - 0.03); it.px = it.x; it.pz = it.z; }   // nada cae gratis al cargar

// ---------- Simulación 2D sobre la plataforma ----------
function constrain(it) {
  if (it.z - it.r < zp) it.z = zp + it.r;
  if (it.x < -PX + it.r) it.x = -PX + it.r;
  if (it.x > PX - it.r) it.x = PX - it.r;
}
function solve() {
  const table = items.filter(i => i.state === 'table');
  for (const it of table) constrain(it);
  for (let iter = 0; iter < 4; iter++) {
    grid.clear();
    for (const it of table) {
      const key = ((it.x / CELL + 50) | 0) * 1000 + ((it.z / CELL + 50) | 0);
      let cell = grid.get(key);
      if (!cell) grid.set(key, cell = []);
      cell.push(it);
    }
    for (const a of table) {
      const cx = (a.x / CELL + 50) | 0, cz = (a.z / CELL + 50) | 0;
      for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iz = cz - 1; iz <= cz + 1; iz++) {
        const cell = grid.get(ix * 1000 + iz);
        if (!cell) continue;
        for (const b of cell) {
          if (b === a || b.id < a.id) continue;
          const dx = b.x - a.x, dz = b.z - a.z;
          const min = a.r + b.r;
          const d2 = dx * dx + dz * dz;
          if (d2 >= min * min) continue;
          const d = Math.sqrt(d2) || 1e-4;
          const push = (min - d) / 2;
          const nx = d2 ? dx / d : 1, nz = d2 ? dz / d : 0;
          a.x -= nx * push; a.z -= nz * push;
          b.x += nx * push; b.z += nz * push;
        }
      }
    }
    for (const it of table) constrain(it);
  }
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
  const it = addItem('coin', guideX + (Math.random() - 0.5) * 0.02, guide.position.z, guide.position.y - 0.05, 'drop');
  it.mesh.rotation.x = Math.PI / 2;
  it.rx = (Math.random() - 0.5) * 8;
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
      const it = addItem('coin', (Math.random() * 2 - 1) * 0.8, ZP_MAX + 0.2 + Math.random() * 0.8, 1 + Math.random() * 0.3, 'drop');
      it.rx = (Math.random() - 0.5) * 8;
    }, i * 90);
  }
  const r = Math.random();
  const kind = r < 0.12 ? 'gem' : r < 0.45 ? 'blue' : 'green';
  setTimeout(() => addItem(kind, (Math.random() * 2 - 1) * 0.6, ZP_MAX + 0.3, 1.2, 'drop'), 800);
}

const step = fixedStepper(1 / 60);
function physics(dt) {
  // Empujador: vaivén suave
  pusherT += dt;
  zp = ZP_MIN + (ZP_MAX - ZP_MIN) * (0.5 - 0.5 * Math.cos(pusherT * 1.6));
  pusher.position.z = zp;

  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.state === 'drop') {
      it.vy -= 9.8 * dt;
      it.y += it.vy * dt;
      it.mesh.rotation.x += it.rx * dt;
      // Cae sobre el empujador si está encima de él
      const floorY = it.z < zp ? 0.22 + COIN_T / 2 : COIN_T / 2;
      if (it.y <= floorY) {
        if (it.vy < -1.2 && it.z >= zp) {
          // Rebote corto al caer sobre la plataforma
          it.y = floorY; it.vy *= -0.28; it.rx *= 0.4;
          Sfx.play('tick');
        } else {
          if (it.z < zp) { it.z = zp + it.r; }   // resbala hacia delante del empujador
          it.y = COIN_T / 2; it.state = 'table'; it.vy = 0;
          it.px = it.x - (Math.random() - 0.5) * 0.004; it.pz = it.z - 0.006;   // conserva algo de impulso
          it.mesh.rotation.x = 0;
        }
      }
    } else if (it.state === 'table') {
      // Inercia con rozamiento (integración de Verlet)
      const vx = (it.x - it.px) * 0.5, vz = (it.z - it.pz) * 0.5;
      it.px = it.x; it.pz = it.z;
      it.x += vx; it.z += vz;
      // Al asomar por el borde, la moneda empieza a bascular
      const over = (it.z - (EDGE - it.r)) / (2 * it.r);
      it.tilt = over > 0 ? Math.min(0.9, over * over * 1.4) : 0;
      if (it.z > EDGE) { it.state = 'fall'; it.vz = Math.max(0.35, vz * 60); it.vy = 0; it.rx = 2 + it.tilt * 4; it.mesh.rotation.x = it.tilt; }
    } else if (it.state === 'fall') {
      it.vy -= 9.8 * dt;
      it.y += it.vy * dt;
      it.z += it.vz * dt;
      it.rx += 9 * dt;                       // el par del peso la hace volcar cada vez más rápido
      it.mesh.rotation.x += it.rx * dt;
      if (it.y < -0.7) {
        collect(it);
        scene.remove(it.mesh);
        items.splice(i, 1);
      }
    }
  }
  solve();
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

  for (const it of items) {
    it.mesh.position.set(it.x, it.y + (it.state === 'table' ? it.lift - it.tilt * 0.03 : 0), it.z);
    if (it.state === 'table') it.mesh.rotation.x = it.tilt;
    if (it.kind === 'gem') { it.mesh.rotation.y += dt * 1.5; it.mesh.material.emissiveIntensity = 1 + Math.sin(t * 4) * 0.5; }
  }
  // Las monedas al borde del precipicio brillan para crear tensión
  const edgeHot = items.some(it => it.state === 'table' && it.z > EDGE - 0.12 && Math.abs(it.x) < POCKET);
  edgeBar.material.emissiveIntensity = edgeHot ? 2.5 + Math.sin(t * 14) * 1.2 : 1.5;
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').textContent = 'Haz clic para soltar monedas'; }
  stage.render(dt);
});
