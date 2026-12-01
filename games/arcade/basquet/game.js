import { THREE, createStage, runLoop, mat, neon, addBox, canvasTexture, textTexture } from '../../../js/core/three-kit.js?v=10';

UI.header('Canasta 3D');
const $ = id => document.getElementById(id);
const COST = 15, DURATION = 45, G = 9.8;
const BR = 0.12;                                   // radio del balón
const RIM_R = 0.24, RIM_TUBE = 0.018;
const BOARD_Z = -4.0;
const rim = new THREE.Vector3(0, 3.05, BOARD_Z + 0.34);
const START = new THREE.Vector3(0, 1.4, -0.5);

const view = $('view');
const stage = createStage(view, { background: 0x0b0820, fov: 50, fx: {} });
const { renderer, scene, camera } = stage;
camera.position.set(0, 1.75, 1.35);
camera.lookAt(0, 2.6, -3.6);

scene.add(new THREE.HemisphereLight(0xd8ccff, 0x1a0f33, 0.9));
const spot = new THREE.SpotLight(0xffffff, 40, 12, Math.PI / 5, 0.5, 1.2);
spot.position.set(0, 6, -1); spot.target.position.copy(rim);
spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024);
scene.add(spot, spot.target);
const pl = new THREE.PointLight(0xff3cac, 6, 8); pl.position.set(-2, 3, -2); scene.add(pl);
const pl2 = new THREE.PointLight(0x2de2e6, 6, 8); pl2.position.set(2, 3, -2); scene.add(pl2);

// ---------- Escenario ----------
const floorTex = canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#c98b4f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#b97a42' : '#d4975b'; g.fillRect(0, i * h / 16, w, h / 16); }
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, 0, 200, 0, Math.PI); g.stroke();
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 8), mat(0xffffff, { map: floorTex, roughness: 0.4 }));
floor.rotation.x = -Math.PI / 2; floor.position.z = -2.5; floor.receiveShadow = true; scene.add(floor);
// Jaula/red lateral del mueble
const cage = new THREE.MeshStandardMaterial({ color: 0x9b6bff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
for (const s of [-1, 1]) addBox(scene, 0.03, 4.5, 5, cage, s * 1.6, 2.25, -2.0);
addBox(scene, 3.4, 5, 0.1, mat(0x1d0f40), 0, 2.5, BOARD_Z - 0.3);
for (const s of [-1, 1]) addBox(scene, 0.05, 4.5, 0.05, neon(s < 0 ? 0xff3cac : 0x2de2e6), s * 1.6, 2.25, BOARD_Z - 0.2);
const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.42), new THREE.MeshBasicMaterial({ map: textTexture('NEÓN HOOPS', { glow: '#ff8c42' }) }));
sign.position.set(0, 4.55, BOARD_Z - 0.24); scene.add(sign);

// ---------- Canasta (tablero, aro y red) ----------
const hoop = new THREE.Group();
scene.add(hoop);
const boardTex = canvasTexture(512, 300, (g, w, h) => {
  g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e0193f'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
  g.strokeRect(w / 2 - 80, h / 2 - 10, 160, 120);
});
const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.05, 0.05), [mat(0xffffff), mat(0xffffff), mat(0xffffff), mat(0xffffff), mat(0xffffff, { map: boardTex, roughness: 0.2 }), mat(0xffffff)]);
board.position.set(0, 3.45, BOARD_Z); board.castShadow = true;
hoop.add(board);
const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(RIM_R, RIM_TUBE, 10, 40), mat(0xff5a1f, { metalness: 0.6, roughness: 0.3 }));
rimMesh.rotation.x = Math.PI / 2; rimMesh.position.copy(rim); rimMesh.castShadow = true;
hoop.add(rimMesh);
addBox(hoop, 0.06, 0.04, 0.3, mat(0xff5a1f), 0, rim.y, BOARD_Z + 0.17);
const net = new THREE.Mesh(new THREE.CylinderGeometry(RIM_R, RIM_R * 0.6, 0.4, 16, 4, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.8 }));
net.position.set(0, rim.y - 0.2, rim.z);
hoop.add(net);
let netKick = 0;

// ---------- Balones ----------
const ballTex = canvasTexture(256, 128, (g, w, h) => {
  g.fillStyle = '#e8701a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2a1405'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  for (const x of [w / 4, w * 3 / 4]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  g.beginPath(); g.ellipse(w / 2, h / 2, w / 6, h / 2, 0, 0, Math.PI * 2); g.stroke();
});
const ballGeo = new THREE.SphereGeometry(BR, 24, 16);
const ballMat = new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.7, emissive: 0xff4a10, emissiveIntensity: 0 });
const balls = [];
function newBall() {
  const m = new THREE.Mesh(ballGeo, ballMat);
  m.castShadow = true;
  scene.add(m);
  const b = { mesh: m, p: START.clone(), v: new THREE.Vector3(), state: 'ready', touched: false, scored: false, life: 0, spin: new THREE.Vector3() };
  m.position.copy(b.p);
  balls.push(b);
  return b;
}
let ready = newBall();

// ---------- Estado de juego ----------
let state = 'idle', time = 0, score = 0, baskets = 0, power = 0, aimX = 0, drag = null, charging = false, chargeT = 0, streak = 0;
const ov = UI.overlay($('ov'));
function hud() {
  $('score').textContent = `${score} pts`;
  $('time').textContent = state === 'play' ? `${Math.ceil(Math.max(0, DURATION - time))}` : `${DURATION}`;
  $('time').style.color = state === 'play' && DURATION - time <= 10 ? '#ff5a5f' : '';
  $('baskets').textContent = baskets;
  $('best').textContent = Wallet.best('basquet');
  $('power').style.width = `${Math.round(power * 100)}%`;
}
function start() {
  if (!Wallet.spendChips(COST)) { UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return; }
  Sfx.play('coin'); ov.hide();
  state = 'play'; time = 0; score = 0; baskets = 0; streak = 0;
  hud();
}
function end() {
  state = 'over';
  const t = Math.floor(score / 2);
  if (t) Wallet.addTickets(t);
  const rec = Wallet.record('basquet', score);
  hud();
  Sfx.play('win');
  setTimeout(() => ov.show(rec && score ? '¡Nuevo récord!' : '¡Tiempo!', `<span class="result">${score} puntos · ${baskets} canastas</span><br>Ganaste <b>${t} 🎟️</b>`, `Otra partida (${COST} 🪙)`, start), 600);
}
ov.show('Canasta 3D', '45 segundos para encestar todo lo que puedas. ¡Desliza hacia arriba para lanzar!', `Jugar (${COST} 🪙)`, start);
hud();

// Velocidad ideal para llegar al aro y escalado por la fuerza del jugador
function shoot() {
  if (state !== 'play' || !ready || power < 0.05) { power = 0; hud(); return; }
  const b = ready;
  const target = hoopPos();
  const T = 0.95;
  const f = 0.85 + power * 0.3;          // 0,5 = tiro perfecto
  b.v.set((target.x - b.p.x) / T + aimX * 1.6, (target.y - b.p.y + 0.5 * G * T * T) / T, (target.z - b.p.z) / T).multiplyScalar(f);
  b.spin.set(-8, 0, 0);
  b.state = 'fly';
  ready = null;
  Sfx.play('drop');
  setTimeout(() => { if (state === 'play' || state === 'idle') ready = newBall(); }, 380);
  power = 0; hud();
}
function hoopPos() { return new THREE.Vector3(hoop.position.x + rim.x, rim.y, rim.z); }

// ---------- Controles ----------
view.addEventListener('pointerdown', e => {
  if (ov.visible || state !== 'play') return;
  drag = { x: e.clientX, y: e.clientY };
  view.setPointerCapture(e.pointerId);
});
view.addEventListener('pointermove', e => {
  if (!drag) return;
  const h = view.clientHeight;
  power = Math.max(0, Math.min(1, (drag.y - e.clientY) / (h * 0.5)));
  aimX = Math.max(-1, Math.min(1, (e.clientX - drag.x) / (h * 0.3)));
  hud();
});
view.addEventListener('pointerup', () => { if (drag) { drag = null; shoot(); } });
window.addEventListener('keydown', e => {
  if (e.code === 'Space') {
    e.preventDefault();
    if (e.repeat) return;
    if (ov.visible) { if (state !== 'play') start(); return; }
    charging = true; chargeT = 0; aimX = 0;
  }
});
window.addEventListener('keyup', e => { if (e.code === 'Space' && charging) { charging = false; shoot(); } });

// ---------- Física ----------
const tmp = new THREE.Vector3();
function stepBall(b, dt) {
  if (b.state !== 'fly') return;
  b.life += dt;
  const prevY = b.p.y;
  // Integración exacta de la gravedad (no depende de los FPS)
  b.p.x += b.v.x * dt; b.p.y += b.v.y * dt - 0.5 * G * dt * dt; b.p.z += b.v.z * dt;
  b.v.y -= G * dt;
  const hp = hoopPos();
  // Tablero
  const bx = hoop.position.x;
  if (b.p.z - BR < BOARD_Z + 0.025 && b.p.z > BOARD_Z - 0.2 && Math.abs(b.p.x - bx) < 0.9 && b.p.y > 2.92 && b.p.y < 3.98) {
    b.p.z = BOARD_Z + 0.025 + BR;
    if (b.v.z < 0) { b.v.z = -b.v.z * 0.55; b.touched = true; Sfx.play('thud'); }
  }
  // Aro (toro): punto más cercano de la circunferencia
  tmp.set(b.p.x - hp.x, 0, b.p.z - hp.z);
  const dh = tmp.length();
  if (dh > 1e-5) {
    tmp.multiplyScalar(RIM_R / dh);
    const cx = hp.x + tmp.x, cz = hp.z + tmp.z;
    const dx = b.p.x - cx, dy = b.p.y - hp.y, dz = b.p.z - cz;
    const d = Math.hypot(dx, dy, dz), min = BR + RIM_TUBE;
    if (d < min && d > 0) {
      const nx = dx / d, ny = dy / d, nz = dz / d;
      b.p.x = cx + nx * min; b.p.y = hp.y + ny * min; b.p.z = cz + nz * min;
      const vn = b.v.x * nx + b.v.y * ny + b.v.z * nz;
      if (vn < 0) { b.v.x -= 1.55 * vn * nx; b.v.y -= 1.55 * vn * ny; b.v.z -= 1.55 * vn * nz; b.touched = true; if (Math.abs(vn) > 0.6) Sfx.play('tick'); }
    }
  }
  // ¿Canasta? Cruza el plano del aro hacia abajo por dentro
  if (!b.scored && prevY > hp.y && b.p.y <= hp.y && Math.hypot(b.p.x - hp.x, b.p.z - hp.z) < RIM_R - BR * 0.3) {
    b.scored = true;
    scoreBasket(b);
  }
  // Suelo
  if (b.p.y < BR) { b.p.y = BR; b.v.y = Math.abs(b.v.y) * 0.55; b.v.x *= 0.8; b.v.z *= 0.8; if (Math.abs(b.v.y) > 0.8) Sfx.play('thud'); }
  if (b.life > 4 || b.p.z > 1.5) b.state = 'gone';
  b.mesh.position.copy(b.p);
  b.mesh.rotation.x += b.spin.x * dt;
}
function scoreBasket(b) {
  if (state !== 'play') return;
  const clean = !b.touched;
  let pts = clean ? 3 : 2;
  if (DURATION - time <= 10) pts *= 2;
  streak++;
  score += pts; baskets++;
  netKick = 1;
  Sfx.play(clean ? 'coin' : 'win');
  // Efectos 3D en el aro
  const at = hoopPos();
  const fire = streak >= 3;
  stage.burst(at.clone().setY(at.y - 0.15), fire ? [0xff5a1f, 0xffd23f, 0xff3cac] : clean ? [0xffd23f, 0xffffff] : [0x3ddc84, 0xffffff], clean || fire ? 60 : 30, { speed: 1.8, up: 1.2, life: 0.9 });
  stage.popText(`${clean ? '¡LIMPIA! ' : ''}+${pts}`, at.clone().add(new THREE.Vector3(0, 0.45, 0.2)), clean ? '#ffd23f' : '#3ddc84', { scale: 0.42 });
  stage.flash(fire ? 1.4 : clean ? 0.9 : 0.5);
  if (streak === 3) stage.popText('🔥 ¡EN RACHA!', at.clone().add(new THREE.Vector3(0, 0.9, 0.2)), '#ff8c42', { scale: 0.45, life: 1.6 });
  if (streak > 0 && streak % 5 === 0) { stage.popText(`🔥 ¡${streak} seguidas!`, at.clone().add(new THREE.Vector3(0, 0.9, 0.2)), '#ff3cac', { scale: 0.45, life: 1.6 }); stage.shake(0.45); }
  hud();
}

runLoop((dt, t) => {
  if (state === 'play') {
    time += dt;
    if (time >= 20) hoop.position.x = Math.sin((time - 20) * 1.4) * 0.55;
    if (time >= DURATION) { hoop.position.x = 0; end(); }
    if (Math.floor(time * 10) % 5 === 0) hud();
  }
  if (charging) { chargeT += dt; power = 0.5 - 0.5 * Math.cos(chargeT * 3); hud(); }
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    if (b.state === 'fly') {
      const n = 4;
      for (let k = 0; k < n; k++) stepBall(b, dt / n);
      // Si fallaba y se aleja, la racha se rompe
      if (b.state === 'gone' && !b.scored) streak = 0;
    }
    if (b.state === 'gone') { scene.remove(b.mesh); balls.splice(i, 1); }
  }
  if (ready) { ready.mesh.position.set(START.x + aimX * 0.1, START.y + Math.sin(t * 3) * 0.015 - power * 0.12, START.z + power * 0.1); }
  // Racha: balón en llamas y aro brillante
  const fire = state === 'play' && streak >= 3;
  ballMat.emissive.setHex(0xff4a10); ballMat.emissiveIntensity += ((fire ? 0.9 : 0) - ballMat.emissiveIntensity) * Math.min(1, dt * 4);
  rimMesh.material.emissive.setHex(0xff5a1f); rimMesh.material.emissiveIntensity = fire ? 1.5 + Math.sin(t * 10) * 0.6 : 0;
  if (fire) for (const b of balls) if (b.state === 'fly' || b === ready) stage.burst(b.p, [0xff5a1f, 0xffd23f], 2, { speed: 0.25, up: 0.6, life: 0.4, size: 0.07 });
  // Últimos 10 s (puntos dobles): las luces laterales laten
  const hurry = state === 'play' && DURATION - time <= 10;
  pl.intensity = hurry ? 6 + Math.sin(t * 12) * 5 : 6; pl2.intensity = pl.intensity;
  netKick = Math.max(0, netKick - dt * 3);
  net.scale.set(1 - netKick * 0.25, 1 + netKick * 0.35, 1 - netKick * 0.25);
  net.position.y = rim.y - 0.2 - netKick * 0.06;
  stage.render(dt);
});
