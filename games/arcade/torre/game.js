import { THREE, createStage, runLoop } from '../../../js/core/three-kit.js?v=10';

UI.header('Torre Apilable 3D');

const COST = 10;
const H = 0.3;            // alto de cada bloque
const BASE = 2.4;         // tamaño inicial
const RANGE = 3.4;        // recorrido del bloque móvil
const PERFECT = 0.07;     // tolerancia para "perfecto"

const view = document.getElementById('view');
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
camera.userData.size = 9;
const stage = createStage(view, { camera, background: 0x1b1040, fx: { env: 0.12 } });
const { renderer, scene } = stage;

// Cielo estrellado que aparece al subir
const starGeo = new THREE.BufferGeometry();
const starPos = new Float32Array(600 * 3);
for (let i = 0; i < 600; i++) { starPos[i * 3] = (Math.random() - 0.5) * 30; starPos[i * 3 + 1] = Math.random() * 60 + 2; starPos[i * 3 + 2] = (Math.random() - 0.5) * 30 - 8; }
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

scene.add(new THREE.HemisphereLight(0xffffff, 0x302060, 0.9));
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(4, 10, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 40 });
scene.add(sun, sun.target);

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const colorFor = i => new THREE.Color().setHSL((0.72 + i * 0.03) % 1, 0.75, 0.55);

// Pedestal
const pedestal = new THREE.Mesh(unitBox, new THREE.MeshStandardMaterial({ color: 0x2a1d5c, roughness: 0.5 }));
pedestal.scale.set(BASE, 6, BASE);
pedestal.position.y = -3 - H / 2;
pedestal.receiveShadow = true;
scene.add(pedestal);
const trim = new THREE.Mesh(new THREE.BoxGeometry(BASE + 0.08, 0.06, BASE + 0.08), new THREE.MeshStandardMaterial({ color: 0x2de2e6, emissive: 0x2de2e6, emissiveIntensity: 2.2 }));
trim.position.y = -H / 2 - 0.05; scene.add(trim);
const pops = [];   // bloques recién colocados (rebote y destello)
function glow(b, k) { b.mesh.material.emissive.copy(b.mesh.material.color); b.glow = k; pops.push(b); b.popT = 0; }

let stack = [], falling = [], moving = null, flashes = [];
let state = 'ready', combo = 0, perfects = 0, dir = 1, camY = 0;

function makeBlock(x, z, w, d, i) {
  const mesh = new THREE.Mesh(unitBox, new THREE.MeshStandardMaterial({ color: colorFor(i), roughness: 0.45 }));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.scale.set(w, H, d);
  mesh.position.set(x, i * H, z);
  scene.add(mesh);
  return { x, z, w, d, mesh };
}

function reset() {
  for (const b of [...stack, ...falling.map(f => ({ mesh: f.mesh }))]) scene.remove(b.mesh);
  if (moving) scene.remove(moving.mesh);
  stack = []; falling = []; moving = null; combo = 0; perfects = 0;
  stack.push(makeBlock(0, 0, BASE, BASE, 0));
  updateHud();
}

function spawnMoving() {
  const top = stack[stack.length - 1];
  const i = stack.length;
  const axis = i % 2 ? 'x' : 'z';
  const b = makeBlock(top.x, top.z, top.w, top.d, i);
  b.axis = axis;
  b[axis] = top[axis] - RANGE;
  dir = 1;
  b.speed = Math.min(5.5, 2.6 + i * 0.06);
  b.mesh.position[axis] = b[axis];
  moving = b;
}

function addFalling(x, z, w, d, y, color) {
  const mesh = new THREE.Mesh(unitBox, new THREE.MeshStandardMaterial({ color, roughness: 0.45 }));
  mesh.scale.set(w, H, d);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  scene.add(mesh);
  falling.push({
    mesh, vy: 0,
    vx: (x - (stack.at(-1)?.x || 0)) * 1.2,
    vz: (z - (stack.at(-1)?.z || 0)) * 1.2,
    rx: (Math.random() - 0.5) * 3, rz: (Math.random() - 0.5) * 3
  });
}

function addFlash(b) {
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(b.w + 0.05, H, b.d + 0.05));
  const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true }));
  line.position.copy(b.mesh.position);
  scene.add(line);
  flashes.push({ line, t: 0 });
}

function place() {
  if (state !== 'playing' || !moving) return;
  const top = stack[stack.length - 1];
  const m = moving;
  const a = m.axis;
  const sizeKey = a === 'x' ? 'w' : 'd';
  const delta = m[a] - top[a];
  const y = m.mesh.position.y;

  if (Math.abs(delta) <= PERFECT) {
    m[a] = top[a];
    combo++; perfects++;
    if (combo >= 3) m[sizeKey] = Math.min(BASE, m[sizeKey] + 0.15);
    addFlash(m);
    Sfx.play(combo >= 3 ? 'coin' : 'tick');
    const at = new THREE.Vector3(m.x, y + H / 2, m.z);
    const c = m.mesh.material.color.getHex();
    stage.burst(at, [c, 0xffffff, 0xffd23f], 30 + Math.min(combo, 8) * 10, { speed: 2 + combo * 0.2, up: 1, life: 0.8, size: 0.08 });
    stage.popText(combo > 1 ? `PERFECTO x${combo}` : 'PERFECTO', at.clone().setY(y + 0.9), combo >= 3 ? '#ffd23f' : '#ffffff', { scale: 0.7, rise: 1, life: 1 });
    stage.flash(combo >= 3 ? 1.2 : 0.6);
    if (combo >= 5) stage.shake(0.25);
    glow(m, 2.5);
    showCombo(combo >= 3 ? `¡Perfecto x${combo}! La torre crece` : `¡Perfecto${combo > 1 ? ' x' + combo : ''}!`);
  } else {
    const overlap = m[sizeKey] - Math.abs(delta);
    if (overlap <= 0) { // se cayó entero
      scene.remove(m.mesh);
      addFalling(m.x, m.z, m.w, m.d, y, m.mesh.material.color);
      moving = null;
      return gameOver();
    }
    combo = 0;
    const center = top[a] + delta / 2;
    const chunk = Math.abs(delta);
    const chunkCenter = center + Math.sign(delta) * (overlap / 2 + chunk / 2);
    if (a === 'x') addFalling(chunkCenter, m.z, chunk, m.d, y, m.mesh.material.color);
    else addFalling(m.x, chunkCenter, m.w, chunk, y, m.mesh.material.color);
    m[a] = center;
    m[sizeKey] = overlap;
    Sfx.play('drop');
    const cut = a === 'x' ? new THREE.Vector3(center + Math.sign(delta) * overlap / 2, y, m.z) : new THREE.Vector3(m.x, y, center + Math.sign(delta) * overlap / 2);
    stage.burst(cut, [m.mesh.material.color.getHex(), 0xffffff], 18, { speed: 1.4, up: 0.6, life: 0.6, size: 0.06 });
    stage.shake(0.12);
    glow(m, 0.6);
  }
  m.mesh.scale.set(m.w, H, m.d);
  m.mesh.position.set(m.x, y, m.z);
  stack.push(m);
  moving = null;
  updateHud();
  spawnMoving();
}

let comboTimer = 0;
function showCombo(text) {
  const el = document.getElementById('combo');
  el.textContent = text; el.style.visibility = 'visible';
  comboTimer = 1.2;
}

function updateHud() {
  const h = stack.length - 1;
  document.getElementById('height').textContent = `${h} pisos`;
  document.getElementById('sHeight').textContent = h;
  document.getElementById('sBest').textContent = Wallet.best('torre');
}

const ov = UI.overlay(document.getElementById('ov'));
function gameOver() {
  stage.shake(0.5);
  state = 'over';
  const h = stack.length - 1;
  const tickets = Math.floor(h / 3) + perfects;
  if (tickets) Wallet.addTickets(tickets);
  const rec = Wallet.record('torre', h);
  updateHud();
  Sfx.play(h >= 10 ? 'win' : 'lose');
  setTimeout(() => ov.show(
    rec && h > 0 ? '¡Nuevo récord!' : 'Fin de la torre',
    `<span class="result">${h} pisos · ${perfects} perfectos</span><br>Ganaste <b>${tickets} 🎟️</b>`,
    `Otra vez (${COST} 🪙)`, start
  ), 900);
}

function start() {
  if (!Wallet.spendChips(COST)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
  Sfx.play('coin');
  ov.hide();
  reset();
  state = 'playing';
  spawnMoving();
}

ov.show('Torre Apilable', 'Apila bloques lo más alto que puedas. Alinéalos con precisión para que no se encojan.', `Jugar (${COST} 🪙)`, start);
reset();

// Controles
view.addEventListener('pointerdown', e => { if (!ov.visible) { e.preventDefault(); place(); } });
window.addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (e.repeat) return;
    if (ov.visible) { if (state !== 'playing') start(); } else place();
  }
});

const bgLow = new THREE.Color(0x1b1040), bgHigh = new THREE.Color(0x0b3b5c);
runLoop((dt, t) => {
  if (moving && state === 'playing') {
    const a = moving.axis;
    const top = stack[stack.length - 1];
    moving[a] += dir * moving.speed * dt;
    if (moving[a] > top[a] + RANGE) { moving[a] = top[a] + RANGE; dir = -1; }
    if (moving[a] < top[a] - RANGE) { moving[a] = top[a] - RANGE; dir = 1; }
    moving.mesh.position[a] = moving[a];
  }
  for (let i = falling.length - 1; i >= 0; i--) {
    const f = falling[i];
    f.vy -= 14 * dt;
    f.mesh.position.x += f.vx * dt;
    f.mesh.position.z += f.vz * dt;
    f.mesh.position.y += f.vy * dt;
    f.mesh.rotation.x += f.rx * dt;
    f.mesh.rotation.z += f.rz * dt;
    if (f.mesh.position.y < camY - 15) { scene.remove(f.mesh); falling.splice(i, 1); }
  }
  for (let i = pops.length - 1; i >= 0; i--) {
    const b = pops[i]; b.popT += dt;
    const k = b.popT / 0.35;
    b.mesh.scale.y = H * (1 + Math.sin(Math.min(1, k) * Math.PI) * 0.35 * (1 - Math.min(1, k)));
    b.mesh.material.emissiveIntensity = b.glow * Math.max(0, 1 - b.popT / 0.6);
    if (b.popT > 0.6) { b.mesh.scale.y = H; b.mesh.material.emissiveIntensity = 0; pops.splice(i, 1); }
  }
  for (let i = flashes.length - 1; i >= 0; i--) {
    const fl = flashes[i];
    fl.t += dt;
    const s = 1 + fl.t * 0.8;
    fl.line.scale.set(s, 1, s);
    fl.line.material.opacity = 1 - fl.t / 0.6;
    if (fl.t > 0.6) { scene.remove(fl.line); flashes.splice(i, 1); }
  }
  if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) document.getElementById('combo').style.visibility = 'hidden'; }

  // Cámara isométrica que sube con la torre
  const target = Math.max(0, (stack.length - 1) * H - 1.5);
  camY += (target - camY) * (1 - Math.pow(0.03, dt));
  camera.position.set(6, 6 + camY, 6);
  camera.lookAt(0, camY, 0);
  sun.position.set(4, 10 + camY, 6);
  sun.target.position.set(0, camY, 0);
  scene.background.copy(bgLow).lerp(bgHigh, Math.min(1, stack.length / 60));
  stars.position.y = camY * 0.6;
  starMat.opacity = Math.min(0.9, Math.max(0, (stack.length - 12) / 30));
  trim.material.emissiveIntensity = 1.8 + Math.sin(t * 3) * 0.5;

  stage.render(dt);
});
