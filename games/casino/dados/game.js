import { THREE, createStage, runLoop, mat, addBox, canvasTexture, fixedStepper } from '../../../js/core/three-kit.js?v=10';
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
const faceMat = v => new THREE.MeshStandardMaterial({
  roughness: 0.3,
  map: canvasTexture(128, 128, (g, w) => {
    g.fillStyle = '#fbf7ef'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#ddd5c5'; g.lineWidth = 8; g.strokeRect(0, 0, w, w);
    for (const [x, y] of PIPS[v]) {
      g.beginPath(); g.arc(x * w, y * w, v === 1 ? 16 : 11, 0, Math.PI * 2);
      g.fillStyle = v === 1 ? '#d81b3c' : '#1a1a2e'; g.fill();
    }
  })
});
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
  return { mesh: m, pos: m.position, vel: new THREE.Vector3(), ang: new THREE.Vector3(), state: 'rest', target: null, settleT: 0, from: null };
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

let throwT = 0, results = null;
function roll() {
  if (rolling) return;
  if (board.total() <= 0) { UI.toast('Coloca una apuesta primero', 'err'); Sfx.play('error'); return; }
  board.remember(); board.locked = true;
  rolling = true; throwT = 0;
  results = [rand(6) + 1, rand(6) + 1];
  $('sum').textContent = '…';
  $('msg').textContent = '¡Dados en el aire!';
  dice.forEach((d, i) => {
    d.pos.set(-AX + 0.4, 0.8 + i * 0.15, AZ - 0.35 - i * 0.35);
    d.vel.set(4.2 + Math.random() * 1.4, 1.6 + Math.random(), -2.4 - Math.random() * 1.2);
    d.ang.set((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30);
    d.mesh.quaternion.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
    d.state = 'fly';
  });
  Sfx.play('coin');
  ui();
}

const tmpQ = new THREE.Quaternion();
function physics(dt) {
  if (!rolling) return;
  throwT += dt;
  for (const [i, d] of dice.entries()) {
    if (d.state === 'fly') {
      d.vel.y -= 9.8 * dt;
      d.pos.addScaledVector(d.vel, dt);
      if (d.pos.y < HALF) {
        d.pos.y = HALF;
        if (d.vel.y < -1) { Sfx.play('tick'); stage.burst(new THREE.Vector3(d.pos.x, 0.02, d.pos.z), 0x9fe0b8, 8, { speed: 0.7, up: 0.4, life: 0.45, size: 0.05 }); }
        d.vel.y = -d.vel.y * 0.35;
        d.vel.x *= 0.82; d.vel.z *= 0.82;
        d.ang.multiplyScalar(0.72);
      }
      if (d.pos.x > AX - HALF) { d.pos.x = AX - HALF; d.vel.x = -Math.abs(d.vel.x) * 0.5; d.ang.y += (Math.random() - 0.5) * 10; }
      if (d.pos.x < -AX + HALF) { d.pos.x = -AX + HALF; d.vel.x = Math.abs(d.vel.x) * 0.5; }
      if (d.pos.z < -AZ + HALF) { d.pos.z = -AZ + HALF; d.vel.z = Math.abs(d.vel.z) * 0.6; d.ang.x += (Math.random() - 0.5) * 12; Sfx.play('thud'); stage.shake(0.18); stage.burst(new THREE.Vector3(d.pos.x, d.pos.y, -AZ + 0.02), 0xffffff, 10, { speed: 1, up: 0.5, life: 0.4, size: 0.05 }); }
      if (d.pos.z > AZ - HALF) { d.pos.z = AZ - HALF; d.vel.z = -Math.abs(d.vel.z) * 0.5; }
      // Girar
      const w = d.ang.length();
      if (w > 0.001) {
        tmpQ.setFromAxisAngle(d.ang.clone().normalize(), w * dt);
        d.mesh.quaternion.premultiply(tmpQ);
      }
      const slow = d.vel.length() < 0.6 && d.pos.y < HALF + 0.02;
      if ((throwT > 1.1 && slow) || throwT > 2.6) {
        d.state = 'settle'; d.settleT = 0;
        d.from = d.mesh.quaternion.clone();
        d.target = targetQuat(results[i], d.from);
      }
    } else if (d.state === 'settle') {
      d.settleT += dt;
      const k = Math.min(1, d.settleT / 0.35);
      d.mesh.quaternion.slerpQuaternions(d.from, d.target, 1 - Math.pow(1 - k, 3));
      d.pos.y += (HALF - d.pos.y) * 0.3;
      d.pos.x += d.vel.x * dt * (1 - k); d.pos.z += d.vel.z * dt * (1 - k);
      if (k >= 1) d.state = 'rest';
    }
  }
  // Los dados no se atraviesan
  const a = dice[0].pos, b = dice[1].pos;
  const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz), min = S * 1.15;
  if (dist < min && dist > 0) {
    const push = (min - dist) / 2, nx = dx / dist, nz = dz / dist;
    a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
  }
  if (dice.every(d => d.state === 'rest')) {
    $('sum').textContent = `${results[0]} + ${results[1]} = ${results[0] + results[1]}`;
    resolve(results[0], results[1]);
  }
}

$('roll').onclick = roll;
$('clear').onclick = () => board.clear();
$('repeat').onclick = () => board.repeat();
window.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); roll(); } });
ui();

const step = fixedStepper(1 / 120);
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
