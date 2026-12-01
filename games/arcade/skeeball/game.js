import { THREE, createStage, runLoop, mat, neon, addBox, canvasTexture, textTexture } from '../../../js/core/three-kit.js?v=18';

UI.header('Lanza Pelotas 3D');

const COST = 25, BALLS = 9, AIM_K = 0.1;
const R = 0.065;                         // radio de la bola
const LANE_W = 1.0, START_Z = 1.6, RAMP_Z0 = -2.0, RAMP_Z1 = -2.6, RAMP_H = 0.3;
const LAUNCH = Math.atan2(RAMP_H, RAMP_Z0 - RAMP_Z1);
const TILT = THREE.MathUtils.degToRad(55);   // inclinación del tablero
const C = new THREE.Vector3(0, 0.62, -4.2);   // centro de los anillos
const N = new THREE.Vector3(0, Math.sin(TILT), Math.cos(TILT));   // normal del tablero
const U = new THREE.Vector3(1, 0, 0);                              // eje x del tablero
const V = new THREE.Vector3(0, Math.cos(TILT), -Math.sin(TILT));   // eje "arriba" del tablero
const RINGS = [{ r: 0.1, pts: 50 }, { r: 0.2, pts: 40 }, { r: 0.3, pts: 30 }, { r: 0.42, pts: 20 }];
const CORNERS = [{ x: -0.45, y: 0.47 }, { x: 0.45, y: 0.47 }];
const B = { x0: -0.6, x1: 0.6, y0: -0.78, y1: 0.66 };   // límites del tablero (coords locales)

const view = document.getElementById('view');
const stage = createStage(view, { background: 0x0b0820, fog: [9, 20], fov: 34, fx: {} });
const { renderer, scene, camera } = stage;
camera.position.set(0, 1.35, 3.2);
camera.lookAt(0, 0.4, -3.6);

scene.add(new THREE.HemisphereLight(0xc9b8ff, 0x1a0f33, 0.8));
const key = new THREE.SpotLight(0xffffff, 22, 14, Math.PI / 5, 0.5, 1.3);
key.position.set(0, 4, -1.5); key.target.position.set(0, 0.4, -3.8);
key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
scene.add(key, key.target);
const fill = new THREE.PointLight(0xff3cac, 8, 8); fill.position.set(-1.5, 1.5, 2); scene.add(fill);
const fill2 = new THREE.PointLight(0x2de2e6, 8, 8); fill2.position.set(1.5, 1.5, 0); scene.add(fill2);

// ---------- Pista ----------
const wood = canvasTexture(256, 1024, (g, w, h) => {
  g.fillStyle = '#c98b4f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) {
    g.fillStyle = i % 2 ? '#b97a42' : '#d4975b'; g.fillRect(i * w / 9, 0, w / 9, h);
    g.fillStyle = 'rgba(80,40,10,.25)'; g.fillRect(i * w / 9, 0, 2, h);
  }
  g.globalAlpha = 0.15;
  for (let i = 0; i < 300; i++) { g.fillStyle = '#6b3a12'; g.fillRect(Math.random() * w, Math.random() * h, 1, 30 + Math.random() * 60); }
});
addBox(scene, LANE_W, 0.1, START_Z - RAMP_Z0 + 0.6, mat(0xffffff, { map: wood, roughness: 0.35 }), 0, -0.05, (START_Z + 0.6 + RAMP_Z0) / 2, { receive: true });
const railMat = mat(0x2a1458, { roughness: 0.4 });
for (const s of [-1, 1]) {
  addBox(scene, 0.06, 0.16, START_Z - RAMP_Z1 + 0.6, railMat, s * (LANE_W / 2 + 0.03), 0.05, (START_Z + 0.6 + RAMP_Z1) / 2);
  addBox(scene, 0.02, 0.02, START_Z - RAMP_Z1 + 0.6, neon(s < 0 ? 0xff3cac : 0x2de2e6), s * (LANE_W / 2 + 0.03), 0.14, (START_Z + 0.6 + RAMP_Z1) / 2);
}
// Rampa
const rampLen = Math.hypot(RAMP_Z0 - RAMP_Z1, RAMP_H);
const ramp = addBox(scene, LANE_W, 0.04, rampLen, mat(0x8a5a33, { roughness: 0.4 }), 0, RAMP_H / 2 - 0.02, (RAMP_Z0 + RAMP_Z1) / 2, { receive: true });
ramp.rotation.x = LAUNCH;
// Base del mueble
addBox(scene, LANE_W + 0.4, 0.8, 9, mat(0x1d0f40), 0, -0.5, -0.3, { receive: true });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), mat(0x0d0820, { roughness: 1 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.9; scene.add(floor);

// ---------- Tablero ----------
const board = new THREE.Group();
board.position.copy(C);
board.rotation.x = -(Math.PI / 2 - TILT);
scene.add(board);
const boardTex = canvasTexture(600, 720, (g, w, h) => {
  const px = x => (x - B.x0) / (B.x1 - B.x0) * w;
  const py = y => (B.y1 - y) / (B.y1 - B.y0) * h;
  const s = w / (B.x1 - B.x0);
  g.fillStyle = '#1a0d3a'; g.fillRect(0, 0, w, h);
  // Franja de 10
  g.fillStyle = '#3a1d6e'; g.fillRect(0, py(-0.55), w, h - py(-0.55));
  const colors = ['#ff3cac', '#9b6bff', '#2de2e6', '#3ddc84'];
  for (let i = RINGS.length - 1; i >= 0; i--) {
    g.beginPath(); g.arc(px(0), py(0), RINGS[i].r * s, 0, Math.PI * 2);
    g.fillStyle = i === 0 ? '#ffd23f' : colors[i]; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
    g.lineWidth = 6; g.strokeStyle = '#0b0820'; g.stroke();
  }
  g.beginPath(); g.arc(px(0), py(0), 0.055 * s, 0, Math.PI * 2); g.fillStyle = '#05030a'; g.fill();
  g.fillStyle = '#fff'; g.font = '900 34px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('50', px(0), py(0.075));
  const mids = [0.15, 0.25, 0.36];
  [40, 30, 20].forEach((p, i) => g.fillText(String(p), px(0), py(mids[i])));
  g.fillText('10', px(0), py(-0.66));
  for (const c of CORNERS) {
    g.beginPath(); g.arc(px(c.x), py(c.y), 0.085 * s, 0, Math.PI * 2); g.fillStyle = '#ffd23f'; g.fill();
    g.beginPath(); g.arc(px(c.x), py(c.y), 0.055 * s, 0, Math.PI * 2); g.fillStyle = '#05030a'; g.fill();
    g.fillStyle = '#ffd23f'; g.font = '900 30px system-ui'; g.fillText('100', px(c.x), py(c.y - 0.13));
  }
});
const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(B.x1 - B.x0, B.y1 - B.y0), mat(0xffffff, { map: boardTex, roughness: 0.5 }));
boardMesh.position.y = (B.y0 + B.y1) / 2;
boardMesh.receiveShadow = true;
board.add(boardMesh);
// Anillos en relieve
const rimMat = mat(0xeeeeff, { metalness: 0.7, roughness: 0.25 });
for (const ring of RINGS) {
  const t = new THREE.Mesh(new THREE.TorusGeometry(ring.r, 0.012, 8, 48), rimMat);
  t.position.z = 0.012; t.castShadow = true; board.add(t);
}
for (const c of CORNERS) {
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 32), mat(0xffd23f, { metalness: 0.6, roughness: 0.3 }));
  t.position.set(c.x, c.y, 0.012); board.add(t);
}
// Jaula alrededor del tablero
const glass = new THREE.MeshStandardMaterial({ color: 0xc8f4ff, transparent: true, opacity: 0.08, depthWrite: false });
for (const s of [-1, 1]) addBox(scene, 0.03, 1.6, 2.2, glass, s * 0.64, 0.7, -3.9);
addBox(scene, 1.4, 1.9, 0.06, mat(0x1d0f40), 0, 0.8, -4.85);
const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.24), new THREE.MeshBasicMaterial({ map: textTexture('LANZA PELOTAS', { glow: '#2de2e6' }) }));
sign.position.set(0, 1.85, -4.8); scene.add(sign);

// ---------- Bola ----------
const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), new THREE.MeshStandardMaterial({ color: 0xf2e6d0, roughness: 0.35 }));
ballMesh.castShadow = true;
scene.add(ballMesh);

// Flecha de puntería
const aimGroup = new THREE.Group();
const aimMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.8 });
const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.005, 1), aimMat);
shaft.position.z = -0.5;
const headM = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 12), aimMat);
headM.rotation.x = -Math.PI / 2; headM.position.z = -1.05;
aimGroup.add(shaft, headM);
aimGroup.position.y = 0.01;
scene.add(aimGroup);

// ---------- Estado ----------
const ball = { pos: new THREE.Vector3(0, R, START_Z), v: new THREE.Vector3(), phase: 'ready', t: 0, sink: null };
let state = 'idle', ballsLeft = BALLS, score = 0, aim = 0, power = 0, charging = false, chargeT = 0;
let drag = null;

const $ = id => document.getElementById(id);
function hud() {
  $('score').textContent = `${score} pts`;
  $('balls').textContent = '●'.repeat(ballsLeft) + '○'.repeat(BALLS - ballsLeft);
  $('best').textContent = Wallet.best('skeeball');
  $('power').style.width = `${Math.round(power * 100)}%`;
}

function resetBall() {
  ball.pos.set(0, R, START_Z); ball.v.set(0, 0, 0);
  ball.phase = 'ready'; ballMesh.visible = true; ballMesh.scale.setScalar(1);
  power = 0; hud();
}

function throwBall() {
  if (state !== 'playing' || ball.phase !== 'ready' || power < 0.05) { power = 0; hud(); return; }
  const s = 3.6 + power * 4.8;
  ball.speed = s;
  ball.v.set(aim * s * AIM_K, 0, -s);
  ball.phase = 'roll';
  ballsLeft--;
  Sfx.play('drop');
  hud();
}

function toLocal(p) {
  tmp.copy(p).sub(C);
  return { x: tmp.dot(U), y: tmp.dot(V) };
}
const tmp = new THREE.Vector3();

function scoreAt(lx, ly) {
  for (const c of CORNERS) if (Math.hypot(lx - c.x, ly - c.y) < 0.085) return { pts: 100, hole: c };
  const d = Math.hypot(lx, ly);
  if (lx < B.x0 || lx > B.x1 || ly > B.y1) return { pts: 0, hole: null };
  if (ly < B.y0) return { pts: 0, hole: null };
  const holeY = { 50: 0, 40: 0.15, 30: 0.25, 20: 0.36 };
  for (const r of RINGS) if (d < r.r) return { pts: r.pts, hole: { x: 0, y: holeY[r.pts] } };
  return { pts: 10, hole: { x: 0, y: -0.66 } };
}

function land() {
  const l = toLocal(ball.pos);
  const res = scoreAt(l.x, l.y);
  score += res.pts;
  $('last').textContent = res.pts;
  if (res.pts >= 100) { Sfx.play('big'); UI.toast('¡100 PUNTOS!', 'win'); }
  else if (res.pts >= 40) Sfx.play('win');
  else if (res.pts > 0) Sfx.play('coin');
  else Sfx.play('lose');
  // Efectos 3D en el agujero
  const holeAt = res.hole ? C.clone().addScaledVector(U, res.hole.x).addScaledVector(V, res.hole.y).addScaledVector(N, 0.06) : ball.pos.clone();
  const pc = res.pts >= 100 ? '#ffd23f' : res.pts >= 40 ? '#ff3cac' : res.pts > 0 ? '#2de2e6' : '#9aa3b5';
  if (res.pts > 0) {
    setTimeout(() => {
      stage.burst(holeAt, [new THREE.Color(pc).getHex(), 0xffffff], res.pts >= 100 ? 120 : res.pts >= 40 ? 60 : 28, { speed: res.pts >= 100 ? 2.4 : 1.4, up: 1, life: 0.9 });
      stage.popText(`+${res.pts}`, holeAt.clone().add(new THREE.Vector3(0, 0.25, 0.1)), pc, { scale: res.pts >= 100 ? 0.4 : 0.28 });
      stage.flash(res.pts >= 100 ? 2 : res.pts >= 40 ? 1 : 0.4);
      if (res.pts >= 100) stage.shake(0.55);
    }, 300);
  }
  if (res.hole) {
    ball.phase = 'sink';
    ball.sink = { from: { x: l.x, y: l.y }, to: res.hole, t: 0 };
  } else {
    ball.phase = 'miss';
    ball.v.set(ball.v.x * 0.3, 1.2, 1.5);
  }
  hud();
}

function nextBall() {
  if (ballsLeft > 0) { resetBall(); return; }
  state = 'over';
  ballMesh.visible = false;
  const tickets = Math.floor(score / 20);
  if (tickets) Wallet.addTickets(tickets);
  const rec = Wallet.record('skeeball', score);
  hud();
  ov.show(rec && score > 0 ? '¡Nuevo récord!' : 'Fin de la partida',
    `<span class="result">${score} puntos</span><br>Ganaste <b>${tickets} 🎟️</b>`,
    `Otra partida (${COST} 🪙)`, start);
}

const ov = UI.overlay($('ov'));
function start() {
  if (!Wallet.spendChips(COST)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
  Sfx.play('coin');
  ov.hide();
  state = 'playing'; ballsLeft = BALLS; score = 0; aim = 0;
  $('last').textContent = '–';
  resetBall();
}
ov.show('Lanza Pelotas', `9 bolas por partida. Apunta a los anillos del centro y a las esquinas de 100.`, `Jugar (${COST} 🪙)`, start);
hud();

// ---------- Controles ----------
view.addEventListener('pointerdown', e => {
  if (ov.visible || ball.phase !== 'ready' || state !== 'playing') return;
  drag = { x: e.clientX, y: e.clientY };
  view.setPointerCapture(e.pointerId);
});
view.addEventListener('pointermove', e => {
  if (!drag) return;
  const h = view.clientHeight;
  power = Math.max(0, Math.min(1, (drag.y - e.clientY) / (h * 0.55)));
  aim = Math.max(-1, Math.min(1, (e.clientX - drag.x) / (h * 0.35)));
  hud();
});
const endDrag = () => { if (drag) { drag = null; throwBall(); } };
view.addEventListener('pointerup', endDrag);
view.addEventListener('pointercancel', () => { drag = null; power = 0; hud(); });

const keys = {};
window.addEventListener('keydown', e => {
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { keys[e.code] = true; e.preventDefault(); }
  if (e.code === 'Space') {
    e.preventDefault();
    if (e.repeat) return;
    if (ov.visible) { if (state !== 'playing') start(); return; }
    if (ball.phase === 'ready') { charging = true; chargeT = 0; }
  }
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'Space' && charging) { charging = false; throwBall(); }
});

// ---------- Bucle ----------
const rollAxis = new THREE.Vector3();
let camK = 0;
runLoop((dt) => {
  if (keys.ArrowLeft) aim = Math.max(-1, aim - dt * 1.2);
  if (keys.ArrowRight) aim = Math.min(1, aim + dt * 1.2);
  if (charging) { chargeT += dt; power = 0.5 - 0.5 * Math.cos(chargeT * 3.2); hud(); }

  // Física por subpasos
  let rem = dt;
  while (rem > 0) {
    const h = Math.min(1 / 240, rem); rem -= h;
    stepBall(h);
  }

  aimGroup.visible = state === 'playing' && ball.phase === 'ready';
  if (aimGroup.visible) {
    aimGroup.position.set(ball.pos.x, 0.01, ball.pos.z - 0.1);
    aimGroup.rotation.y = -Math.atan(aim * AIM_K);
    aimGroup.scale.set(1, 1, 0.4 + power * 1.6);
  }
  ballMesh.position.copy(ball.pos);
  if (ball.phase === 'fly' && Math.random() < 0.8) stage.burst(ball.pos, 0xffd9a8, 1, { speed: 0.05, up: 0, life: 0.3, size: 0.05 });
  // La cámara acompaña a la bola hacia el tablero
  const follow = ball.phase === 'fly' || ball.phase === 'sink' ? 1 : ball.phase === 'roll' ? 0.4 : 0;
  camK += (follow - camK) * (1 - Math.exp(-dt * (follow ? 2.2 : 1.6)));
  camera.position.set(ball.pos.x * 0.3 * camK, 1.35 + 0.15 * camK, 3.2 - 2.3 * camK);
  camera.lookAt(ball.pos.x * 0.2 * camK, 0.4 + 0.2 * camK, -3.6);
  stage.render(dt);
});

function stepBall(h) {
  const p = ball.pos, v = ball.v;
  switch (ball.phase) {
    case 'roll': {
      p.x += v.x * h; p.z += v.z * h;
      const lim = LANE_W / 2 - R;
      if (p.x < -lim) { p.x = -lim; v.x = Math.abs(v.x) * 0.6; Sfx.play('tick'); }
      if (p.x > lim) { p.x = lim; v.x = -Math.abs(v.x) * 0.6; Sfx.play('tick'); }
      p.y = R + (p.z < RAMP_Z0 ? (RAMP_Z0 - p.z) / (RAMP_Z0 - RAMP_Z1) * RAMP_H : 0);
      rollAxis.set(1, 0, 0);
      ballMesh.rotateOnWorldAxis(rollAxis, -(ball.speed * h) / R);
      if (p.z <= RAMP_Z1) {
        if (power < 0.08) { ball.phase = 'miss'; v.set(0, 0, 2); break; }
        ball.phase = 'fly';
        v.set(v.x, ball.speed * Math.sin(LAUNCH), -ball.speed * Math.cos(LAUNCH));
      }
      break;
    }
    case 'fly': {
      v.y -= 9.8 * h;
      p.addScaledVector(v, h);
      tmp.copy(p).sub(C);
      if (tmp.dot(N) <= R) land();
      else if (p.y < -0.2) {   // cayó en el hueco antes del tablero
        ball.phase = 'miss';
        $('last').textContent = 0;
        Sfx.play('lose');
      }
      break;
    }
    case 'sink': {
      const s = ball.sink;
      s.t += h;
      const k = Math.min(1, s.t / 0.45);
      const e = 1 - Math.pow(1 - k, 2);
      const lx = s.from.x + (s.to.x - s.from.x) * e;
      const ly = s.from.y + (s.to.y - s.from.y) * e;
      const depth = k < 1 ? R : R - (s.t - 0.45) * 0.6;
      p.copy(C).addScaledVector(U, lx).addScaledVector(V, ly).addScaledVector(N, depth);
      if (s.t > 0.45) ballMesh.scale.setScalar(Math.max(0.01, 1 - (s.t - 0.45) * 4));
      if (s.t > 0.75) { ball.phase = 'done'; ballMesh.visible = false; setTimeout(nextBall, 400); }
      break;
    }
    case 'miss': {
      v.y -= 9.8 * h;
      p.addScaledVector(v, h);
      if (p.y < R && p.z > RAMP_Z0) { p.y = R; v.y = 0; v.z = Math.max(v.z, 1.5); }
      if (p.y < -1 || p.z > START_Z + 0.3) { ball.phase = 'done'; ballMesh.visible = false; setTimeout(nextBall, 300); }
      break;
    }
  }
}
