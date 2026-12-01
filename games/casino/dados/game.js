import { THREE, createStage, runLoop, mat, addBox, canvasTexture, fixedStepper, grain } from '../../../js/core/three-kit.js?v=18';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

UI.header('Dados 3D');
const { rand, chipPicker, BetBoard } = Casino;
const $ = id => document.getElementById(id);

// =====================================================================
//  Apuestas y reglas
// =====================================================================
let point = null, rolling = false;
const picker = chipPicker($('chips'), { initial: 10 });
const board = BetBoard(picker, { onChange: ui });
const comeOut = () => point === null;
board.spot('pass', $('sPass'), { canBet: comeOut });
board.spot('dont', $('sDont'), { canBet: comeOut });
board.spot('field', $('sField'));
board.spot('seven', $('sSeven'));
board.spot('craps', $('sCraps'));
$('points').innerHTML = [4, 5, 6, 8, 9, 10].map(n => `<span data-n="${n}">${n}</span>`).join('');
const history = [];

function ui() {
  $('roll').disabled = rolling;
  $('clear').disabled = rolling;
  $('repeat').disabled = rolling || !board.hasLast || board.total() > 0;
  $('phase').textContent = point ? `Punto: ${point}` : 'Tirada de salida';
  document.querySelectorAll('#points span').forEach(s => s.classList.toggle('on', +s.dataset.n === point));
  $('sPass').classList.toggle('off', !!point && !board.amount('pass'));
  $('sDont').classList.toggle('off', !!point && !board.amount('dont'));
}

function resolve(d1, d2) {
  const s = d1 + d2;
  let ret = 0;
  const notes = [];
  // Apuestas de una tirada
  const field = board.take('field');
  if (field) {
    if ([2, 12].includes(s)) { ret += field * 3; notes.push('Campo x2'); }
    else if ([3, 4, 9, 10, 11].includes(s)) { ret += field * 2; notes.push('Campo'); }
  }
  const seven = board.take('seven');
  if (seven && s === 7) { ret += seven * 5; notes.push('Cualquier 7'); }
  const craps = board.take('craps');
  if (craps && [2, 3, 12].includes(s)) { ret += craps * 8; notes.push('Craps'); }

  // Pase / No pase
  let phaseMsg = '';
  if (point === null) {
    if (s === 7 || s === 11) {
      const p = board.take('pass'); if (p) { ret += p * 2; notes.push('Pase'); }
      board.take('dont');
      phaseMsg = `¡${s}! Natural`;
    } else if ([2, 3, 12].includes(s)) {
      board.take('pass');
      const d = board.take('dont');
      if (d) { if (s === 12) { ret += d; notes.push('No pase empata'); } else { ret += d * 2; notes.push('No pase'); } }
      phaseMsg = `Craps (${s})`;
    } else {
      point = s;
      phaseMsg = `El punto es ${s}`;
    }
  } else {
    if (s === point) {
      const p = board.take('pass'); if (p) { ret += p * 2; notes.push('Pase'); }
      board.take('dont');
      phaseMsg = `¡Punto ${s} conseguido!`;
      point = null;
    } else if (s === 7) {
      board.take('pass');
      const d = board.take('dont'); if (d) { ret += d * 2; notes.push('No pase'); }
      phaseMsg = 'Siete: se acaba la ronda';
      point = null;
    } else phaseMsg = `${s}. Sigue buscando el ${point}`;
  }
  if (ret) Wallet.addChips(ret);
  // Efectos 3D sobre los dados
  const mid = dice[0].pos.clone().add(dice[1].pos).multiplyScalar(0.5);
  stage.popText(String(s), mid.clone().setY(0.45), s === 7 ? '#ff5d73' : '#ffffff', { scale: 0.32, rise: 0.4, life: 1.6 });
  camHold = 2.2;
  if (ret) {
    stage.flash(ret >= 200 ? 2 : 1);
    stage.burst(mid.clone().setY(0.3), [0xffd23f, 0x3ddc84, 0xffffff], ret >= 200 ? 140 : 60, { speed: 2.2, up: 1.8, life: 1.1 });
    setTimeout(() => stage.popText(`+${UI.fmt(ret)}`, mid.clone().setY(0.75), '#ffd23f', { scale: 0.36 }), 250);
    if (ret >= 200) stage.shake(0.5);
  }
  $('msg').textContent = phaseMsg + (ret ? ` · Cobras ${UI.fmt(ret)} (${notes.join(', ')})` : '');
  Sfx.play(ret ? (ret >= 200 ? 'big' : 'win') : 'thud');
  history.unshift(s);
  if (history.length > 20) history.pop();
  $('hist').innerHTML = history.map(h => `<span style="background:${h === 7 ? '#e0193f' : [2, 3, 12].includes(h) ? '#7c3aed' : '#2563eb'}">${h}</span>`).join('');
  rolling = false;
  board.locked = false;
  ui();
}

// =====================================================================
//  Escena 3D
// =====================================================================
const view = $('view');
const stage = createStage(view, { background: 0x062614, fov: 40, fx: { env: 0.25 } });
const { renderer, scene, camera } = stage;
camera.position.set(0, 3.6, 3.4);
camera.lookAt(0, 0, -0.1);
scene.add(new THREE.HemisphereLight(0xfff4e0, 0x062614, 1.0));
const spot = new THREE.SpotLight(0xfff2d6, 35, 12, Math.PI / 4, 0.6, 1.2);
spot.position.set(-0.5, 5, 1.5); spot.target.position.set(0, 0, 0);
spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0005;
scene.add(spot, spot.target);

const AX = 2.6, AZ = 1.4;   // límites de la mesa
const feltTex = canvasTexture(1024, 560, (g, w, h) => {
  g.fillStyle = '#137a43'; g.fillRect(0, 0, w, h);
  grain(g, w, h, 0.07);
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 6;
  g.strokeRect(40, 40, w - 80, h - 80);
  g.font = '900 64px system-ui'; g.fillStyle = 'rgba(255,255,255,.18)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('NEÓN DADOS', w / 2, h / 2);
  g.font = '700 30px system-ui';
  g.fillText('PASE · NO PASE · CAMPO', w / 2, h / 2 + 64);
});
const felt = new THREE.Mesh(new THREE.PlaneGeometry(AX * 2, AZ * 2), new THREE.MeshStandardMaterial({ map: feltTex, roughness: 1 }));
felt.rotation.x = -Math.PI / 2; felt.receiveShadow = true;
scene.add(felt);
const rail = mat(0x5a2e14, { roughness: 0.4 });
addBox(scene, AX * 2 + 0.4, 0.3, 0.2, rail, 0, 0.15, AZ + 0.1, { cast: true });
addBox(scene, 0.2, 0.3, AZ * 2 + 0.4, rail, -AX - 0.1, 0.15, 0, { cast: true });
addBox(scene, 0.2, 0.3, AZ * 2 + 0.4, rail, AX + 0.1, 0.15, 0, { cast: true });
// Pared trasera con pirámides de goma
const diamondTex = canvasTexture(512, 64, (g, w, h) => {
  g.fillStyle = '#222'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = '#3a3a3a'; g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + 16, 0); g.lineTo(x + 32, h / 2); g.lineTo(x + 16, h); g.fill();
    g.fillStyle = '#555'; g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + 16, 0); g.lineTo(x + 16, h / 2); g.fill();
  }
});
diamondTex.wrapS = THREE.RepeatWrapping; diamondTex.repeat.set(3, 1);
addBox(scene, AX * 2 + 0.4, 0.45, 0.2, new THREE.MeshStandardMaterial({ map: diamondTex, roughness: 0.8 }), 0, 0.22, -AZ - 0.1, { cast: true });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), mat(0x041a0e, { roughness: 1 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.4; scene.add(floor);

// Dados con puntos dibujados
const S = 0.34, HALF = S / 2;
const PIPS = { 1: [[0.5, 0.5]], 2: [[0.25, 0.25], [0.75, 0.75]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], 4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]], 5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]], 6: [[0.25, 0.22], [0.75, 0.22], [0.25, 0.5], [0.75, 0.5], [0.25, 0.78], [0.75, 0.78]] };
const faceMat = v => { const tex = canvasTexture(128, 128, (g, w) => {
    g.fillStyle = '#fbf7ef'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#ddd5c5'; g.lineWidth = 8; g.strokeRect(0, 0, w, w);
    for (const [x, y] of PIPS[v]) {
      g.beginPath(); g.arc(x * w, y * w, v === 1 ? 16 : 11, 0, Math.PI * 2);
      g.fillStyle = v === 1 ? '#d81b3c' : '#1a1a2e'; g.fill();
    }
  });
  // Los puntos se ven hundidos gracias al mapa de relieve (oscuro = más bajo)
  return new THREE.MeshPhysicalMaterial({ map: tex, bumpMap: tex, bumpScale: 2.5, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.25 });
};
// Orden de caras de BoxGeometry: +x, -x, +y, -y, +z, -z (caras opuestas suman 7)
const FACE_VALUES = [1, 6, 2, 5, 3, 4];
const FACE_NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => new THREE.Vector3(...a));
const diceMats = FACE_VALUES.map(faceMat);
const diceGeo = new RoundedBoxGeometry(S, S, S, 4, 0.04);
const dice = [0, 1].map(i => {
  const m = new THREE.Mesh(diceGeo, diceMats);
  m.castShadow = true;
  m.position.set(-0.3 + i * 0.6, HALF, 0.3);
  scene.add(m);
  return { mesh: m, pos: m.position, vel: new THREE.Vector3(), ang: new THREE.Vector3(), state: 'rest', target: null, settleT: 0, from: null, still: 0, soundT: 0, onFloor: false, face: 1, contactPts: Array.from({ length: 8 }, () => new THREE.Vector3()) };
});

// Cuaternión que deja la cara "value" hacia arriba, con el giro más cercano al actual
const UP = new THREE.Vector3(0, 1, 0);
function targetQuat(value, current) {
  const n = FACE_NORMALS[FACE_VALUES.indexOf(value)];
  const base = new THREE.Quaternion().setFromUnitVectors(n, UP);
  let best = null, bestDot = -1;
  for (let k = 0; k < 24; k++) {
    const q = new THREE.Quaternion().setFromAxisAngle(UP, (k / 24) * Math.PI * 2).multiply(base);
    const d = Math.abs(q.dot(current));
    if (d > bestDot) { bestDot = d; best = q; }
  }
  return best;
}

// =====================================================================
//  Física de sólido rígido: impulsos en los vértices de cada dado contra
//  el suelo, las bandas y el otro dado. El resultado es la cara que queda arriba.
// =====================================================================
const INV_M = 1, INV_I = 6 / (S * S);          // cubo de masa 1: I = m·s²/6 (isótropo)
const GRAVITY = 9.8, RESTITUTION = 0.38, MU = 0.5;
const CORNERS = [];
for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) CORNERS.push(new THREE.Vector3(x, y, z).multiplyScalar(HALF * 0.96));
const PLANES = [
  { n: new THREE.Vector3(0, 1, 0), d: 0, floor: true },
  { n: new THREE.Vector3(1, 0, 0), d: -AX }, { n: new THREE.Vector3(-1, 0, 0), d: -AX },
  { n: new THREE.Vector3(0, 0, 1), d: -AZ }, { n: new THREE.Vector3(0, 0, -1), d: -AZ }
];
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3(), _va = new THREE.Vector3(), _vb = new THREE.Vector3();
const _c = new THREE.Vector3(), _t = new THREE.Vector3(), _J = new THREE.Vector3(), _wp = new THREE.Vector3();
const _lp = new THREE.Vector3(), _n = new THREE.Vector3(), _ax = new THREE.Vector3();
const tmpQ = new THREE.Quaternion(), invQ = new THREE.Quaternion();

function impulse(d, r, J, sign) {
  d.vel.addScaledVector(J, INV_M * sign);
  d.ang.addScaledVector(_c.crossVectors(r, J), INV_I * sign);
}
// Resuelve un contacto en el punto cp con normal n (de b hacia a). Devuelve la velocidad de impacto.
function resolveContact(a, cp, n, b) {
  _ra.subVectors(cp, a.pos);
  _va.crossVectors(a.ang, _ra).add(a.vel);
  if (b) { _rb.subVectors(cp, b.pos); _vb.crossVectors(b.ang, _rb).add(b.vel); _va.sub(_vb); }
  const vn = _va.dot(n);
  if (vn >= 0) return 0;
  let denom = INV_M + INV_I * _c.crossVectors(_ra, n).lengthSq();
  if (b) denom += INV_M + INV_I * _c.crossVectors(_rb, n).lengthSq();
  const e = vn < -0.6 ? RESTITUTION : 0;        // a poca velocidad no rebota: así se asienta
  const j = -(1 + e) * vn / denom;
  // Fricción de Coulomb en la dirección tangencial
  _t.copy(_va).addScaledVector(n, -vn);
  const vt = _t.length();
  _J.copy(n).multiplyScalar(j);
  if (vt > 1e-5) {
    _t.divideScalar(vt);
    let dt = INV_M + INV_I * _c.crossVectors(_ra, _t).lengthSq();
    if (b) dt += INV_M + INV_I * _c.crossVectors(_rb, _t).lengthSq();
    _J.addScaledVector(_t, -Math.min(MU * j, vt / dt));
  }
  impulse(a, _ra, _J, 1);
  if (b) impulse(b, _rb, _J, -1);
  return -vn;
}
function collidePlanes(d) {
  let floorHit = false;
  for (const pl of PLANES) {
    let deepest = 0, hits = 0;
    const pts = d.contactPts;
    for (const c of CORNERS) {
      _wp.copy(c).applyQuaternion(d.mesh.quaternion).add(d.pos);
      const dist = pl.n.dot(_wp) - pl.d;
      if (dist < 0) { pts[hits++].copy(_wp); deepest = Math.min(deepest, dist); }
    }
    if (!hits) continue;
    d.pos.addScaledVector(pl.n, -deepest);
    let impact = 0;
    for (let i = 0; i < hits; i++) impact = Math.max(impact, resolveContact(d, pts[i], pl.n, null));
    if (pl.floor) floorHit = true;
    if (impact > 1.1 && d.soundT <= 0) {
      d.soundT = 0.07;
      if (pl.floor) { Sfx.play('tick'); stage.burst(new THREE.Vector3(d.pos.x, 0.02, d.pos.z), 0x9fe0b8, 8, { speed: 0.7, up: 0.4, life: 0.45, size: 0.05 }); }
      else { Sfx.play('thud'); if (impact > 2.4) stage.shake(0.15); stage.burst(pts[0].clone(), 0xffffff, 8, { speed: 0.9, up: 0.4, life: 0.4, size: 0.05 }); }
    }
  }
  return floorHit;
}
// Vértices de un dado que se meten en el otro (en ambos sentidos).
function collideDice(a, b) {
  if (a.pos.distanceToSquared(b.pos) > (S * 1.75) ** 2) return;
  for (const [p, q] of [[a, b], [b, a]]) {
    invQ.copy(q.mesh.quaternion).invert();
    for (const c of CORNERS) {
      _wp.copy(c).applyQuaternion(p.mesh.quaternion).add(p.pos);
      _lp.copy(_wp).sub(q.pos).applyQuaternion(invQ);
      const ox = HALF - Math.abs(_lp.x), oy = HALF - Math.abs(_lp.y), oz = HALF - Math.abs(_lp.z);
      if (ox <= 0 || oy <= 0 || oz <= 0) continue;
      _n.set(0, 0, 0);
      let pen;
      if (ox < oy && ox < oz) { _n.x = Math.sign(_lp.x); pen = ox; }
      else if (oy < oz) { _n.y = Math.sign(_lp.y); pen = oy; }
      else { _n.z = Math.sign(_lp.z); pen = oz; }
      _n.applyQuaternion(q.mesh.quaternion);
      p.pos.addScaledVector(_n, pen * 0.5); q.pos.addScaledVector(_n, -pen * 0.5);
      if (resolveContact(p, _wp, _n, q) > 1 && p.soundT <= 0) { p.soundT = 0.08; Sfx.play('tick'); }
    }
  }
}
// Cara hacia arriba y lo bien alineada que está (1 = plana).
function topFace(d) {
  let best = 0, bestDot = -2;
  for (let i = 0; i < 6; i++) {
    const y = _n.copy(FACE_NORMALS[i]).applyQuaternion(d.mesh.quaternion).y;
    if (y > bestDot) { bestDot = y; best = i; }
  }
  return { value: FACE_VALUES[best], normal: FACE_NORMALS[best], dot: bestDot };
}

let throwT = 0, results = null;
function roll() {
  if (rolling) return;
  if (board.total() <= 0) { UI.toast('Coloca una apuesta primero', 'err'); Sfx.play('error'); return; }
  board.remember(); board.locked = true;
  rolling = true; throwT = 0; results = null;
  $('sum').textContent = '…';
  $('msg').textContent = '¡Dados en el aire!';
  dice.forEach((d, i) => {
    d.pos.set(-AX + 0.45, 0.55 + i * 0.12, AZ - 0.4 - i * 0.4);
    d.vel.set(4.6 + Math.random() * 1.6, 1.2 + Math.random() * 1.2, -2.2 - Math.random() * 1.4);
    d.ang.set((Math.random() - 0.5) * 36, (Math.random() - 0.5) * 36, (Math.random() - 0.5) * 36);
    // Orientación inicial uniforme (método de Shoemake): ninguna cara parte con ventaja
    const u1 = Math.random(), u2 = Math.random() * Math.PI * 2, u3 = Math.random() * Math.PI * 2;
    d.mesh.quaternion.set(Math.sqrt(1 - u1) * Math.sin(u2), Math.sqrt(1 - u1) * Math.cos(u2), Math.sqrt(u1) * Math.sin(u3), Math.sqrt(u1) * Math.cos(u3));
    d.state = 'fly'; d.still = 0; d.soundT = 0; d.onFloor = false;
  });
  Sfx.play('coin');
  ui();
}

function physics(h) {
  if (!rolling) return;
  throwT += h;
  for (const d of dice) {
    if (d.state !== 'fly') continue;
    d.soundT -= h;
    d.vel.y -= GRAVITY * h;
    d.pos.addScaledVector(d.vel, h);
    const w = d.ang.length();
    if (w > 1e-6) { tmpQ.setFromAxisAngle(_ax.copy(d.ang).divideScalar(w), w * h); d.mesh.quaternion.premultiply(tmpQ).normalize(); }
    d.onFloor = false;
  }
  // Contactos: dos pasadas para que los apoyos múltiples se estabilicen
  for (let it = 0; it < 2; it++) {
    for (const d of dice) if (d.state === 'fly' && collidePlanes(d)) d.onFloor = true;
    collideDice(dice[0], dice[1]);
  }
  for (const d of dice) {
    if (d.state === 'fly') {
      // Rozamiento de rodadura sobre el tapete
      if (d.onFloor) { d.ang.multiplyScalar(1 - 1.5 * h); d.vel.x *= 1 - 0.8 * h; d.vel.z *= 1 - 0.8 * h; }
      const calm = d.onFloor && d.vel.lengthSq() < 0.015 && d.ang.lengthSq() < 0.6;
      d.still = calm ? d.still + h : 0;
      if (d.still > 0.2 || throwT > 7) {
        const f = topFace(d);
        if (f.dot > 0.9 || throwT > 7) {
          // Asentado: pequeño ajuste final para que quede perfectamente plano
          d.state = 'settle'; d.settleT = 0; d.face = f.value;
          d.from = d.mesh.quaternion.clone();
          const wn = _n.copy(f.normal).applyQuaternion(d.from).normalize();
          d.target = new THREE.Quaternion().setFromUnitVectors(wn, UP).multiply(d.from);
          d.vel.set(0, 0, 0); d.ang.set(0, 0, 0);
        } else {
          // Quedó montado sobre una arista: un empujoncito
          d.vel.y += 1.2; d.ang.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
          d.still = 0;
        }
      }
    } else if (d.state === 'settle') {
      d.settleT += h;
      const k = Math.min(1, d.settleT / 0.18);
      d.mesh.quaternion.slerpQuaternions(d.from, d.target, k * k * (3 - 2 * k));
      d.pos.y += (HALF - d.pos.y) * Math.min(1, h * 20);
      if (k >= 1) { d.state = 'rest'; d.pos.y = HALF; }
    }
  }
  if (!results && dice.every(d => d.state === 'rest')) {
    results = dice.map(d => d.face);
    $('sum').textContent = `${results[0]} + ${results[1]} = ${results[0] + results[1]}`;
    resolve(results[0], results[1]);
  }
}

$('roll').onclick = roll;
$('clear').onclick = () => board.clear();
$('repeat').onclick = () => board.repeat();
window.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); roll(); } });
ui();

const step = fixedStepper(1 / 240);
let camHold = 0, camK = 0;
const camLook = new THREE.Vector3(0, 0, -0.1), lookTo = new THREE.Vector3();
runLoop(dt => {
  step(dt, physics);
  // La cámara sigue a los dados y se acerca al resultado
  camHold = Math.max(0, camHold - dt);
  const mid = lookTo.copy(dice[0].pos).add(dice[1].pos).multiplyScalar(0.5);
  const want = rolling || camHold > 0 ? 1 : 0;
  camK += (want - camK) * (1 - Math.exp(-dt * 2.2));
  mid.y = 0; mid.lerp(new THREE.Vector3(0, 0, -0.1), 1 - camK);
  camLook.lerp(mid, 1 - Math.exp(-dt * 4));
  camera.position.set(camLook.x * 0.6, 3.6 - camK * 1.1, 3.4 - camK * 0.9 + camLook.z * 0.5);
  camera.lookAt(camLook);
  stage.render(dt);
});
