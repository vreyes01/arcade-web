import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { enhance, usesComposer } from '../../../js/core/three-kit.js?v=18';

UI.header('Máquina de Gancho 3D');

// =====================================================================
//  Dimensiones de la máquina (unidades ≈ metros)
// =====================================================================
const X0 = -1.6, X1 = 1.6, Z0 = -1.1, Z1 = 1.1;   // interior del foso
const CH_X = -0.85, CH_Z = 0.35;                   // conducto de premios: x < CH_X y z > CH_Z
const BAR_H = 0.75;                                // altura de la mampara del conducto
const TOP_Y = 2.75;                                // altura del puente/carro
const REST_Y = 2.25;                               // altura de reposo del cabezal
const TIP = 0.41;                                  // distancia del cabezal a la punta de las garras
const START = { x: (X0 + CH_X) / 2, z: (CH_Z + Z1) / 2 };
const COST = 20;
const PLAY_TIME = 25;

// =====================================================================
//  Escena, cámara y luces
// =====================================================================
const view = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ antialias: !usesComposer(), powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
view.prepend(renderer.domElement);
document.getElementById('loading').remove();
window.__clawReady = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0718);
scene.fog = new THREE.Fog(0x0a0718, 9, 18);

const camera = new THREE.PerspectiveCamera(42, 4 / 3, 0.1, 50);
const CAMS = [
  { pos: new THREE.Vector3(0, 2.2, 6.6), look: new THREE.Vector3(0, 1.05, 0) },
  { pos: new THREE.Vector3(6.2, 2.4, 0.6), look: new THREE.Vector3(0, 1.0, 0) }
];
let camIdx = 0;
const tmpCam = new THREE.Vector3(), tmpOff = new THREE.Vector3();
const camPos = CAMS[0].pos.clone(), camLook = CAMS[0].look.clone();
camera.position.copy(camPos);
camera.lookAt(camLook);

function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(view);
resize();
const stage = enhance(renderer, scene, camera, { env: 0.35 });

scene.add(new THREE.HemisphereLight(0xb9a8ff, 0x1a0f33, 0.9));
const spot = new THREE.SpotLight(0xffffff, 40, 8, Math.PI / 3.2, 0.5, 1.2);
spot.position.set(0, 3.4, 0.4);
spot.target.position.set(0, 0, 0);
spot.castShadow = true;
spot.shadow.mapSize.set(1024, 1024);
spot.shadow.bias = -0.0005;
scene.add(spot, spot.target);
const pinkLight = new THREE.PointLight(0xff3cac, 6, 6); pinkLight.position.set(-1.8, 2.2, 1.6); scene.add(pinkLight);
const cyanLight = new THREE.PointLight(0x2de2e6, 6, 6); cyanLight.position.set(1.8, 2.2, 1.6); scene.add(cyanLight);

// =====================================================================
//  Mueble
// =====================================================================
const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...opts });
function box(w, h, d, material, x, y, z, { cast = false, receive = false } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = receive;
  scene.add(m);
  return m;
}

// Suelo del foso (con hueco para el conducto)
const floorMat = mat(0x3b1f7a, { roughness: 0.95 });
box(X1 - CH_X, 0.1, Z1 - Z0, floorMat, (X1 + CH_X) / 2, -0.05, 0, { receive: true });
box(CH_X - X0, 0.1, CH_Z - Z0, floorMat, (X0 + CH_X) / 2, -0.05, (Z0 + CH_Z) / 2, { receive: true });
// Interior oscuro del conducto
box(CH_X - X0, 0.9, 0.02, mat(0x050308), (X0 + CH_X) / 2, -0.45, CH_Z, {});
box(0.02, 0.9, Z1 - CH_Z, mat(0x050308), CH_X, -0.45, (CH_Z + Z1) / 2, {});
box(CH_X - X0, 0.02, Z1 - CH_Z, mat(0x050308), (X0 + CH_X) / 2, -0.9, (CH_Z + Z1) / 2, {});

// Mampara transparente del conducto
const acrylic = new THREE.MeshStandardMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.2 });
box(0.04, BAR_H, Z1 - CH_Z, acrylic, CH_X, BAR_H / 2, (CH_Z + Z1) / 2);
box(CH_X - X0, BAR_H, 0.04, acrylic, (X0 + CH_X) / 2, BAR_H / 2, CH_Z);
const edgeMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffd23f, emissiveIntensity: 1.2 });
box(0.05, 0.03, Z1 - CH_Z, edgeMat, CH_X, BAR_H, (CH_Z + Z1) / 2);
box(CH_X - X0, 0.03, 0.05, edgeMat, (X0 + CH_X) / 2, BAR_H, CH_Z);

// Pared trasera con degradado neón
const backTex = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 256);
  gr.addColorStop(0, '#3a0d6e'); gr.addColorStop(0.5, '#7a1a8c'); gr.addColorStop(1, '#16307a');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  g.globalAlpha = 0.25; g.fillStyle = '#fff';
  for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(Math.random() * 512, Math.random() * 256, Math.random() * 3 + 1, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
box(X1 - X0 + 0.2, TOP_Y + 0.3, 0.06, new THREE.MeshStandardMaterial({ map: backTex, emissive: 0xffffff, emissiveMap: backTex, emissiveIntensity: 0.35 }), 0, TOP_Y / 2, Z0 - 0.05, { receive: true });

// Cristales laterales y frontal
const glass = new THREE.MeshStandardMaterial({ color: 0xc8f4ff, transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0.5, depthWrite: false });
box(0.03, TOP_Y, Z1 - Z0, glass, X0 - 0.02, TOP_Y / 2, 0);
box(0.03, TOP_Y, Z1 - Z0, glass, X1 + 0.02, TOP_Y / 2, 0);
box(X1 - X0, TOP_Y, 0.03, glass, 0, TOP_Y / 2, Z1 + 0.02);

// Postes con tiras de neón
const postMat = mat(0x24124a, { metalness: 0.5, roughness: 0.4 });
const neonPink = new THREE.MeshStandardMaterial({ color: 0xff3cac, emissive: 0xff3cac, emissiveIntensity: 2 });
const neonCyan = new THREE.MeshStandardMaterial({ color: 0x2de2e6, emissive: 0x2de2e6, emissiveIntensity: 2 });
for (const [x, z, n] of [[X0 - 0.06, Z1 + 0.06, neonPink], [X1 + 0.06, Z1 + 0.06, neonCyan], [X0 - 0.06, Z0 - 0.06, neonPink], [X1 + 0.06, Z0 - 0.06, neonCyan]]) {
  box(0.12, TOP_Y + 0.35, 0.12, postMat, x, (TOP_Y + 0.35) / 2 - 0.05, z);
  box(0.03, TOP_Y + 0.2, 0.03, n, x + (x < 0 ? 0.065 : -0.065), (TOP_Y + 0.2) / 2, z + (z > 0 ? 0.065 : -0.065));
}

// Base inferior y puerta de premios
const baseMat = mat(0x2a1458, { roughness: 0.5 });
box(X1 - X0 + 0.3, 1.2, Z1 - Z0 + 0.3, baseMat, 0, -0.62, 0, { receive: true });
box(0.7, 0.42, 0.02, mat(0x0a0614), (X0 + CH_X) / 2, -0.55, Z1 + 0.16);
box(0.74, 0.04, 0.04, edgeMat, (X0 + CH_X) / 2, -0.32, Z1 + 0.16);
box(X1 - X0 + 0.3, 0.05, 0.05, neonPink, 0, -0.02, Z1 + 0.16);

// Techo con letrero
const signTex = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#12082a'; g.fillRect(0, 0, 1024, 160);
  g.font = '900 92px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = '#ff3cac'; g.shadowBlur = 30; g.fillStyle = '#ffe6f6';
  g.fillText('GARRA DE LA SUERTE', 512, 84);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
box(X1 - X0 + 0.3, 0.4, Z1 - Z0 + 0.3, baseMat, 0, TOP_Y + 0.35, 0);
const sign = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 0.2, 0.34), new THREE.MeshBasicMaterial({ map: signTex }));
sign.position.set(0, TOP_Y + 0.35, Z1 + 0.156);
scene.add(sign);

// Suelo exterior
const ground = new THREE.Mesh(new THREE.CircleGeometry(9, 48), mat(0x120a26, { roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -1.22; ground.receiveShadow = true;
scene.add(ground);

// =====================================================================
//  Garra: raíles, puente, carro, cable, cabezal y 3 garras articuladas
// =====================================================================
const chrome = new THREE.MeshStandardMaterial({ color: 0xdedcea, metalness: 0.95, roughness: 0.22 });
const darkMetal = new THREE.MeshStandardMaterial({ color: 0x55506a, metalness: 0.8, roughness: 0.35 });
box(X1 - X0, 0.05, 0.06, darkMetal, 0, TOP_Y + 0.08, Z0 + 0.05);
box(X1 - X0, 0.05, 0.06, darkMetal, 0, TOP_Y + 0.08, Z1 - 0.05);

const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, Z1 - Z0), darkMetal);
bridge.position.y = TOP_Y + 0.03;
scene.add(bridge);
const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.2), chrome);
carriage.castShadow = true;
scene.add(carriage);
const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), new THREE.MeshStandardMaterial({ color: 0x222222 }));
scene.add(cable);

const head = new THREE.Group();
scene.add(head);
const headBody = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.15, 20), chrome);
headBody.castShadow = true;
head.add(headBody);
const headCap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), chrome);
headCap.position.y = 0.07;
head.add(headCap);

const L1 = 0.22, L2 = 0.2;
const prongs = [];
for (let i = 0; i < 3; i++) {
  const pivot = new THREE.Group();
  pivot.position.y = -0.07;
  pivot.rotation.y = (i / 3) * Math.PI * 2;
  head.add(pivot);
  const upper = new THREE.Group();
  upper.position.x = 0.09;
  pivot.add(upper);
  const um = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, L1, 8), chrome);
  um.position.y = -L1 / 2; um.castShadow = true;
  upper.add(um);
  const lower = new THREE.Group();
  lower.position.y = -L1;
  lower.rotation.z = -1.2;
  upper.add(lower);
  const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.01, L2, 8), chrome);
  lm.position.y = -L2 / 2; lm.castShadow = true;
  lower.add(lm);
  const tipBall = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), darkMetal);
  tipBall.position.y = -L2;
  lower.add(tipBall);
  prongs.push(upper);
}
const OPEN_A = 1.0, CLOSED_A = 0.42, HOLD_A = 0.68;

// =====================================================================
//  Peluches procedurales (diseños originales)
// =====================================================================
const PLUSH = [
  { id: 'pollito', name: 'Pollito', icon: '🐥', val: 10, grip: 0.95, r: 0.2, w: 18, color: 0xffd84a },
  { id: 'rana', name: 'Rana', icon: '🐸', val: 15, grip: 0.9, r: 0.21, w: 16, color: 0x5fd35a },
  { id: 'conejo', name: 'Conejo', icon: '🐰', val: 20, grip: 0.85, r: 0.21, w: 15, color: 0xf3eef8 },
  { id: 'oso', name: 'Oso', icon: '🧸', val: 25, grip: 0.8, r: 0.23, w: 14, color: 0xb87a4b },
  { id: 'gato', name: 'Gato', icon: '🐱', val: 30, grip: 0.75, r: 0.22, w: 12, color: 0xff9f43 },
  { id: 'cerdito', name: 'Cerdito', icon: '🐷', val: 35, grip: 0.7, r: 0.22, w: 10, color: 0xff9fc6 },
  { id: 'panda', name: 'Panda', icon: '🐼', val: 45, grip: 0.62, r: 0.24, w: 9, color: 0xf7f7f7 },
  { id: 'unicornio', name: 'Unicornio', icon: '🦄', val: 100, grip: 0.42, r: 0.23, w: 6, color: 0xfaf3ff }
];
const PLUSH_W = PLUSH.reduce((a, p) => a + p.w, 0);
const pickType = () => { let r = Math.random() * PLUSH_W; for (const t of PLUSH) if ((r -= t.w) < 0) return t; return PLUSH[0]; };

const fuzzy = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
const black = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3 });
const white = fuzzy(0xffffff);
const sphereGeo = new THREE.SphereGeometry(1, 18, 12);
const coneGeo = new THREE.ConeGeometry(1, 1, 12);
// Cada peluche se "hornea" en 1-2 mallas con colores por vértice: de ~15 llamadas de dibujo a 2.
const plushMatte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
const plushGloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.15 });
function bake(g) {
  const buckets = { matte: [], gloss: [] };
  g.updateMatrixWorld(true);
  g.traverse(m => {
    if (!m.isMesh) return;
    const geo = m.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    geo.applyMatrix4(m.matrixWorld);
    const c = m.material.color, n = geo.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (m.material.roughness < 0.6 ? buckets.gloss : buckets.matte).push(geo);
  });
  const out = new THREE.Group();
  for (const [k, list] of Object.entries(buckets)) {
    if (!list.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list), k === 'matte' ? plushMatte : plushGloss);
    mesh.castShadow = true; mesh.receiveShadow = k === 'matte';
    out.add(mesh);
    list.forEach(gm => gm.dispose());
  }
  return out;
}

function part(geo, material, parent, x, y, z, sx, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function makePlush(t) {
  const g = new THREE.Group();
  const r = t.r;
  const bodyMat = fuzzy(t.color);
  part(sphereGeo, bodyMat, g, 0, 0, 0, r, r * 0.95, r);
  // Ojos
  const eyeY = t.id === 'rana' ? r * 0.85 : r * 0.18;
  const eyeZ = t.id === 'rana' ? r * 0.35 : r * 0.88;
  if (t.id === 'rana') {
    part(sphereGeo, bodyMat, g, -r * 0.38, r * 0.72, r * 0.3, r * 0.26);
    part(sphereGeo, bodyMat, g, r * 0.38, r * 0.72, r * 0.3, r * 0.26);
    part(sphereGeo, white, g, -r * 0.38, eyeY, eyeZ, r * 0.17);
    part(sphereGeo, white, g, r * 0.38, eyeY, eyeZ, r * 0.17);
  }
  if (t.id === 'panda') {
    part(sphereGeo, black, g, -r * 0.33, r * 0.15, r * 0.83, r * 0.17, r * 0.22, r * 0.1);
    part(sphereGeo, black, g, r * 0.33, r * 0.15, r * 0.83, r * 0.17, r * 0.22, r * 0.1);
  }
  const eo = t.id === 'rana' ? r * 0.14 : r * 0.05;
  part(sphereGeo, black, g, -r * 0.33, eyeY, eyeZ + eo, r * 0.09);
  part(sphereGeo, black, g, r * 0.33, eyeY, eyeZ + eo, r * 0.09);
  // Mejillas
  const cheek = fuzzy(0xff7aa8);
  if (t.id !== 'panda') {
    part(sphereGeo, cheek, g, -r * 0.55, -r * 0.08, r * 0.78, r * 0.11, r * 0.07, r * 0.05);
    part(sphereGeo, cheek, g, r * 0.55, -r * 0.08, r * 0.78, r * 0.11, r * 0.07, r * 0.05);
  }
  // Rasgos de cada especie
  switch (t.id) {
    case 'pollito': {
      const beak = part(coneGeo, fuzzy(0xff8c1a), g, 0, -r * 0.05, r * 1.0, r * 0.12, r * 0.22, r * 0.12);
      beak.rotation.x = Math.PI / 2;
      part(sphereGeo, bodyMat, g, 0, r * 1.0, 0, r * 0.12, r * 0.22, r * 0.08);
      break;
    }
    case 'rana':
      part(sphereGeo, fuzzy(0xd8336b), g, 0, -r * 0.2, r * 0.9, r * 0.25, r * 0.06, r * 0.06);
      break;
    case 'conejo': {
      const inner = fuzzy(0xffb6cf);
      for (const s of [-1, 1]) {
        const ear = part(sphereGeo, bodyMat, g, s * r * 0.32, r * 1.15, 0, r * 0.18, r * 0.5, r * 0.12);
        ear.rotation.z = -s * 0.15;
        part(sphereGeo, inner, g, s * r * 0.32, r * 1.15, r * 0.06, r * 0.1, r * 0.38, r * 0.08).rotation.z = -s * 0.15;
      }
      part(sphereGeo, fuzzy(0xff8fb3), g, 0, -r * 0.02, r * 0.97, r * 0.07);
      break;
    }
    case 'oso':
    case 'panda': {
      const earMat = t.id === 'panda' ? black : bodyMat;
      part(sphereGeo, earMat, g, -r * 0.62, r * 0.72, 0, r * 0.28, r * 0.28, r * 0.18);
      part(sphereGeo, earMat, g, r * 0.62, r * 0.72, 0, r * 0.28, r * 0.28, r * 0.18);
      part(sphereGeo, t.id === 'panda' ? white : fuzzy(0xe8c49a), g, 0, -r * 0.18, r * 0.82, r * 0.3, r * 0.22, r * 0.2);
      part(sphereGeo, black, g, 0, -r * 0.1, r * 1.0, r * 0.08, r * 0.06, r * 0.05);
      break;
    }
    case 'gato':
      for (const s of [-1, 1]) {
        const ear = part(coneGeo, bodyMat, g, s * r * 0.5, r * 0.88, 0, r * 0.25, r * 0.38, r * 0.15);
        ear.rotation.z = -s * 0.3;
      }
      part(sphereGeo, fuzzy(0xfff1e0), g, 0, -r * 0.2, r * 0.82, r * 0.32, r * 0.2, r * 0.2);
      part(sphereGeo, fuzzy(0xff6b8b), g, 0, -r * 0.06, r * 1.0, r * 0.06);
      break;
    case 'cerdito': {
      const snout = part(new THREE.CylinderGeometry(1, 1, 1, 20), fuzzy(0xff7fb0), g, 0, -r * 0.1, r * 0.95, r * 0.22, r * 0.12, r * 0.16);
      snout.rotation.x = Math.PI / 2;
      part(sphereGeo, black, g, -r * 0.07, -r * 0.1, r * 1.02, r * 0.04);
      part(sphereGeo, black, g, r * 0.07, -r * 0.1, r * 1.02, r * 0.04);
      for (const s of [-1, 1]) part(coneGeo, bodyMat, g, s * r * 0.5, r * 0.85, r * 0.1, r * 0.18, r * 0.25, r * 0.12).rotation.z = -s * 0.5;
      break;
    }
    case 'unicornio': {
      const horn = part(coneGeo, new THREE.MeshStandardMaterial({ color: 0xffd23f, metalness: 0.6, roughness: 0.3, emissive: 0x553300 }), g, 0, r * 1.1, r * 0.3, r * 0.12, r * 0.5, r * 0.12);
      horn.rotation.x = 0.35;
      const mane = [0xff6bcb, 0x9b6bff, 0x2de2e6];
      mane.forEach((c, i) => part(sphereGeo, fuzzy(c), g, 0, r * (0.75 - i * 0.28), -r * (0.55 + i * 0.12), r * 0.2));
      for (const s of [-1, 1]) part(coneGeo, bodyMat, g, s * r * 0.48, r * 0.85, 0, r * 0.14, r * 0.28, r * 0.1).rotation.z = -s * 0.35;
      break;
    }
  }
  return bake(g);
}

// =====================================================================
//  Física simple de esferas
// =====================================================================
const prizes = [];
const GRAV = -9.8;
const BARRIERS = [
  { min: new THREE.Vector3(CH_X - 0.03, -2, CH_Z), max: new THREE.Vector3(CH_X + 0.03, BAR_H, Z1) },
  { min: new THREE.Vector3(X0, -2, CH_Z - 0.03), max: new THREE.Vector3(CH_X + 0.03, BAR_H, CH_Z + 0.03) }
];
const inChute = p => p.pos.x < CH_X && p.pos.z > CH_Z;

function spawnPrize(x, y, z, type = pickType()) {
  const mesh = makePlush(type);
  scene.add(mesh);
  const p = {
    type, r: type.r, mesh,
    pos: new THREE.Vector3(x, y, z),
    v: new THREE.Vector3(),
    held: false, done: false, squash: 0, squashV: 0
  };
  // Mirando más o menos hacia el frente
  mesh.quaternion.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 0.6));
  prizes.push(p);
  return p;
}

const tmp = new THREE.Vector3(), axis = new THREE.Vector3(), q = new THREE.Quaternion();
function sphereBox(p, b) {
  tmp.set(
    Math.max(b.min.x, Math.min(p.pos.x, b.max.x)),
    Math.max(b.min.y, Math.min(p.pos.y, b.max.y)),
    Math.max(b.min.z, Math.min(p.pos.z, b.max.z))
  );
  const dx = p.pos.x - tmp.x, dy = p.pos.y - tmp.y, dz = p.pos.z - tmp.z;
  const d2 = dx * dx + dy * dy + dz * dz;
  if (d2 >= p.r * p.r) return;
  const d = Math.sqrt(d2) || 1e-6;
  const nx = d2 ? dx / d : 0, ny = d2 ? dy / d : 1, nz = d2 ? dz / d : 0;
  const pen = p.r - d;
  p.pos.x += nx * pen; p.pos.y += ny * pen; p.pos.z += nz * pen;
  const vn = p.v.x * nx + p.v.y * ny + p.v.z * nz;
  if (vn < 0) { p.v.x -= 1.2 * vn * nx; p.v.y -= 1.2 * vn * ny; p.v.z -= 1.2 * vn * nz; }
}

function physStep(dt) {
  for (const p of prizes) {
    if (p.held) continue;
    p.v.y += GRAV * dt;
    p.pos.addScaledVector(p.v, dt);
    if (!inChute(p) && p.pos.y < p.r) {
      p.pos.y = p.r;
      if (p.v.y < -0.6) p.squashV -= p.v.y * 1.6;     // golpe: se aplasta como un peluche
      if (p.v.y < 0) p.v.y *= -0.12;
      p.v.x *= 0.9; p.v.z *= 0.9;
      p.support = true;
    }
    if (p.pos.x < X0 + p.r) { p.pos.x = X0 + p.r; p.v.x = Math.abs(p.v.x) * 0.3; }
    if (p.pos.x > X1 - p.r) { p.pos.x = X1 - p.r; p.v.x = -Math.abs(p.v.x) * 0.3; }
    if (p.pos.z < Z0 + p.r) { p.pos.z = Z0 + p.r; p.v.z = Math.abs(p.v.z) * 0.3; }
    if (p.pos.z > Z1 - p.r) { p.pos.z = Z1 - p.r; p.v.z = -Math.abs(p.v.z) * 0.3; }
    for (const b of BARRIERS) sphereBox(p, b);
  }
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < prizes.length; i++) {
      const a = prizes[i];
      for (let j = i + 1; j < prizes.length; j++) {
        const b = prizes[j];
        if (a.held && b.held) continue;
        const dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y, dz = b.pos.z - a.pos.z;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, ny = dy / d, nz = dz / d;
        const pen = min - d;
        const wa = a.held ? 0 : (b.held ? 1 : 0.5);
        const wb = b.held ? 0 : (a.held ? 1 : 0.5);
        a.pos.x -= nx * pen * wa; a.pos.y -= ny * pen * wa; a.pos.z -= nz * pen * wa;
        b.pos.x += nx * pen * wb; b.pos.y += ny * pen * wb; b.pos.z += nz * pen * wb;
        const vn = (b.v.x - a.v.x) * nx + (b.v.y - a.v.y) * ny + (b.v.z - a.v.z) * nz;
        if (vn < 0) {
          const imp = -1.1 * vn;
          a.v.x -= nx * imp * wa; a.v.y -= ny * imp * wa; a.v.z -= nz * imp * wa;
          b.v.x += nx * imp * wb; b.v.y += ny * imp * wb; b.v.z += nz * imp * wb;
          // Fricción entre peluches: igualan parte de su velocidad tangencial (montones más estables)
          const rx = b.v.x - a.v.x - nx * (vn + imp), ry = b.v.y - a.v.y - ny * (vn + imp), rz = b.v.z - a.v.z - nz * (vn + imp);
          const f = 0.18;
          a.v.x += rx * f * wa; a.v.y += ry * f * wa; a.v.z += rz * f * wa;
          b.v.x -= rx * f * wb; b.v.y -= ry * f * wb; b.v.z -= rz * f * wb;
          if (vn < -0.8) { a.squashV += -vn * 0.6 * wa; b.squashV += -vn * 0.6 * wb; }
          if (ny > 0.5) b.support = true; else if (ny < -0.5) a.support = true;
        }
      }
    }
  }
  for (const p of prizes) {
    // Muelle de aplastamiento (se recupera con un pequeño rebote)
    p.squashV += (-p.squash * 220 - p.squashV * 14) * dt;
    p.squash = Math.max(-0.12, Math.min(0.28, p.squash + p.squashV * dt));
    const sq = p.squash, k = p.type.scale || 1;
    p.mesh.scale.set(k * (1 + sq * 0.45), k * (1 - sq), k * (1 + sq * 0.45));
    if (p.held) continue;
    p.v.multiplyScalar(0.995);
    // Reposo: si apenas se mueve sobre un apoyo, se detiene (sin temblores)
    if (p.support && p.v.lengthSq() < 0.0009) p.v.set(0, 0, 0);
    p.support = false;
    // Rodar visualmente según la velocidad horizontal
    const sp = Math.hypot(p.v.x, p.v.z);
    if (sp > 0.08) {
      axis.set(p.v.z, 0, -p.v.x).normalize();
      q.setFromAxisAngle(axis, (sp * dt) / p.r * 0.6);
      p.mesh.quaternion.premultiply(q);
    }
    // Premio ganado: cayó por el conducto
    if (!p.done && p.pos.y < -0.55 && inChute(p)) {
      p.done = true;
      winPrize(p);
    }
  }
}

// Montón inicial
(function fillPit() {
  const n = 30;
  for (let i = 0; i < n; i++) {
    let x, z;
    do { x = X0 + 0.25 + Math.random() * (X1 - X0 - 0.5); z = Z0 + 0.25 + Math.random() * (Z1 - Z0 - 0.5); }
    while (x < CH_X + 0.3 && z > CH_Z - 0.3);
    spawnPrize(x, 0.3 + Math.random() * 2.2, z);
  }
  for (let i = 0; i < 900; i++) physStep(1 / 120);
  for (const p of prizes) p.v.set(0, 0, 0);
})();

// =====================================================================
//  Estado de la garra
// =====================================================================
const claw = {
  x: START.x, z: START.z, y: REST_Y,
  angle: OPEN_A, state: 'idle', timer: 0,
  swing: new THREE.Vector2(), swingV: new THREE.Vector2(),
  lastV: new THREE.Vector2(),
  grabbed: null, slipAt: null, travelled: 0, tripLen: 1,
  power: 1, wait: 0, motorT: 0
};
const keys = { left: false, right: false, up: false, down: false };
const $ = id => document.getElementById(id);
const msgEl = $('msg'), timerEl = $('timer');
const setMsg = t => { msgEl.textContent = t; };

function insertCoin() {
  if (claw.state !== 'idle') return;
  if (!Wallet.spendChips(COST)) {
    UI.toast('No tienes fichas suficientes', 'err'); Sfx.play('error'); return;
  }
  Sfx.play('coin');
  claw.state = 'move';
  claw.timer = PLAY_TIME;
  claw.power = 0.75 + Math.random() * 0.4;
  setMsg('¡Mueve la garra y bájala!');
  refreshButtons();
}

function startDrop() {
  if (claw.state !== 'move') return;
  claw.state = 'drop';
  Sfx.play('click');
  setMsg('Bajando…');
  refreshButtons();
}

const tipY = () => claw.y - TIP;

// Peluche más alto bajo la garra
function prizeUnderClaw() {
  let best = null, bestTop = -Infinity;
  for (const p of prizes) {
    if (p.held || p.done) continue;
    const d = Math.hypot(p.pos.x - claw.x, p.pos.z - claw.z);
    if (d < p.r * 1.05 && p.pos.y + p.r > bestTop) { best = p; bestTop = p.pos.y + p.r; }
  }
  return best;
}

function tryGrab() {
  let cand = null, bestD = Infinity;
  for (const p of prizes) {
    if (p.held || p.done) continue;
    const d = Math.hypot(p.pos.x - claw.x, p.pos.z - claw.z);
    if (d < p.r && Math.abs(p.pos.y - (tipY() + p.r * 0.3)) < p.r * 1.3 && d < bestD) { cand = p; bestD = d; }
  }
  if (!cand) { setMsg('Nada… ¡casi!'); return; }
  const centering = 1 - bestD / cand.r;
  const chance = Math.pow(centering, 0.7) * cand.type.grip * claw.power;
  const roll = Math.random();
  if (roll < chance) {
    claw.slipAt = null;
  } else if (centering > 0.2 && roll < chance + 0.45) {
    claw.slipAt = 0.08 + Math.random() * 0.85;   // lo atrapa pero se le resbalará
  } else {
    setMsg('¡Se escapó!');
    return;
  }
  cand.held = true;
  cand.v.set(0, 0, 0);
  claw.grabbed = cand;
  Sfx.play('grab');
  stage.burst(new THREE.Vector3(claw.x, tipY(), claw.z), [0xffffff, 0x2de2e6], 20, { speed: 0.8, up: 0.5, life: 0.5, size: 0.05 });
  setMsg(`¡Atrapaste un ${cand.type.name.toLowerCase()}!`);
}

function releaseGrabbed(vx = 0, vz = 0) {
  const p = claw.grabbed;
  if (!p) return;
  p.held = false;
  p.v.set(vx, 0, vz);
  claw.grabbed = null;
}

function winPrize(p) {
  scene.remove(p.mesh);
  prizes.splice(prizes.indexOf(p), 1);
  Wallet.addTickets(p.type.val);
  Wallet.addItem(p.type.icon);
  Sfx.play('big');
  const at = new THREE.Vector3(START.x, BAR_H + 0.2, START.z + 0.3);
  stage.burst(at, [0xffd23f, 0xff3cac, 0x2de2e6, 0xffffff], 140, { speed: 2.4, up: 2, life: 1.3 });
  stage.popText(`+${p.type.val} 🎟️`, at.clone().setY(BAR_H + 0.7), '#ffd23f', { scale: 0.35 });
  stage.flash(2); stage.shake(0.5);
  UI.toast(`¡Premio! ${p.type.icon} ${p.type.name}: +${p.type.val} 🎟️`, 'win');
  setMsg(`🎉 ¡Ganaste un ${p.type.name.toLowerCase()}!`);
  renderInventory();
  // Reponer un peluche nuevo en el foso
  setTimeout(() => {
    spawnPrize(CH_X + 0.4 + Math.random() * (X1 - CH_X - 0.7), 2.4, Z0 + 0.3 + Math.random() * (Z1 - Z0 - 0.6));
  }, 1800);
}

// Movimiento relativo a la cámara: así ◀▶ siempre van a izquierda/derecha de la pantalla.
const camRight = new THREE.Vector3(), camFwd = new THREE.Vector3();
function moveInput() {
  camera.getWorldDirection(camFwd); camFwd.y = 0; camFwd.normalize();
  camRight.set(-camFwd.z, 0, camFwd.x);
  const ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const iy = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  return { x: camRight.x * ix + camFwd.x * iy, z: camRight.z * ix + camFwd.z * iy };
}

function moveToward(tx, tz, speed, dt) {
  const dx = tx - claw.x, dz = tz - claw.z;
  const d = Math.hypot(dx, dz);
  const step = speed * dt;
  if (d <= step) { claw.x = tx; claw.z = tz; return { arrived: true, moved: d }; }
  claw.x += dx / d * step; claw.z += dz / d * step;
  return { arrived: false, moved: step };
}

function updateClaw(dt) {
  const px = claw.x, pz = claw.z;
  switch (claw.state) {
    case 'move': {
      const m = moveInput();
      const sp = 0.9;
      claw.x = Math.max(X0 + 0.2, Math.min(X1 - 0.2, claw.x + m.x * sp * dt));
      claw.z = Math.max(Z0 + 0.2, Math.min(Z1 - 0.2, claw.z + m.z * sp * dt));
      claw.timer -= dt;
      if (claw.timer <= 0) { claw.timer = 0; startDrop(); }
      break;
    }
    case 'drop': {
      claw.y -= 1.0 * dt;
      const cand = prizeUnderClaw();
      const stopTip = cand ? cand.pos.y + cand.r * 0.35 : 0.06;
      if (tipY() <= Math.max(0.06, stopTip)) { claw.state = 'close'; Sfx.play('motor'); }
      break;
    }
    case 'close':
      claw.angle -= dt * 1.6;
      if (claw.angle <= CLOSED_A) {
        claw.angle = CLOSED_A;
        tryGrab();
        claw.state = 'rise';
        claw.travelled = 0;
        claw.tripLen = (REST_Y - claw.y) + Math.hypot(START.x - claw.x, START.z - claw.z);
      }
      break;
    case 'rise': {
      const dy = Math.min(0.75 * dt, REST_Y - claw.y);
      claw.y += dy; claw.travelled += dy;
      if (claw.y >= REST_Y - 1e-4) { claw.y = REST_Y; claw.state = 'carry'; }
      break;
    }
    case 'carry': {
      const r = moveToward(START.x, START.z, 0.7, dt);
      claw.travelled += r.moved;
      if (r.arrived) { claw.state = 'release'; Sfx.play('motor'); }
      break;
    }
    case 'release':
      claw.angle += dt * 1.6;
      if (claw.angle >= OPEN_A - 0.25) releaseGrabbed();
      if (claw.angle >= OPEN_A) { claw.angle = OPEN_A; claw.state = 'wait'; claw.wait = 1.4; }
      break;
    case 'wait':
      claw.wait -= dt;
      if (claw.wait <= 0) {
        claw.state = 'idle';
        if (!/Ganaste/.test(msgEl.textContent)) setMsg('Inserta fichas para jugar');
        refreshButtons();
      }
      break;
  }

  // Al sujetar, las garras se quedan alrededor del peluche
  if (claw.grabbed && (claw.state === 'rise' || claw.state === 'carry')) claw.angle = HOLD_A;

  // Resbalón programado durante el viaje
  if (claw.grabbed && claw.slipAt != null && claw.travelled / claw.tripLen >= claw.slipAt) {
    const vx = (claw.x - px) / Math.max(dt, 1e-4), vz = (claw.z - pz) / Math.max(dt, 1e-4);
    releaseGrabbed(vx * 0.8, vz * 0.8);
    claw.slipAt = null;
    Sfx.play('lose');
    stage.shake(0.2);
    setMsg('¡Ay! Se resbaló…');
  }

  // Balanceo del cabezal (muelle amortiguado excitado por la aceleración del carro)
  const vx = (claw.x - px) / Math.max(dt, 1e-4), vz = (claw.z - pz) / Math.max(dt, 1e-4);
  const ax = (vx - claw.lastV.x), az = (vz - claw.lastV.y);
  claw.lastV.set(vx, vz);
  claw.swingV.x += (-claw.swing.x * 40 - claw.swingV.x * 4) * dt - ax * 0.6;
  claw.swingV.y += (-claw.swing.y * 40 - claw.swingV.y * 4) * dt - az * 0.6;
  claw.swing.x += claw.swingV.x * dt;
  claw.swing.y += claw.swingV.y * dt;
  claw.swing.clampLength(0, 0.12);

  // Sonido del motor
  if (Math.hypot(vx, vz) > 0.05 || claw.state === 'drop' || claw.state === 'rise') {
    claw.motorT -= dt;
    if (claw.motorT <= 0) { Sfx.play('motor'); claw.motorT = 0.16; }
  }
}

function syncClawMeshes() {
  const hx = claw.x + claw.swing.x, hz = claw.z + claw.swing.y;
  bridge.position.x = claw.x;
  carriage.position.set(claw.x, TOP_Y - 0.02, claw.z);
  head.position.set(hx, claw.y, hz);
  // Cable entre el carro y el cabezal
  const top = new THREE.Vector3(claw.x, TOP_Y - 0.06, claw.z);
  const bot = new THREE.Vector3(hx, claw.y + 0.12, hz);
  const len = top.distanceTo(bot);
  cable.position.copy(top).add(bot).multiplyScalar(0.5);
  cable.scale.set(1, len, 1);
  cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.sub(bot).normalize());
  for (const pr of prongs) pr.rotation.z = claw.angle;
  if (claw.grabbed) {
    const p = claw.grabbed;
    p.pos.set(hx, claw.y - 0.3 - p.r * 0.35, hz);
  }
}

// =====================================================================
//  Controles
// =====================================================================
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
window.addEventListener('keydown', e => {
  if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); }
  else if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (e.repeat) return;
    if (claw.state === 'idle') insertCoin(); else startDrop();
  } else if (e.code === 'KeyC') toggleCam();
});
window.addEventListener('keyup', e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

document.querySelectorAll('#pad [data-dir]').forEach(b => {
  const dir = b.dataset.dir;
  const on = e => { e.preventDefault(); keys[dir] = true; b.setPointerCapture?.(e.pointerId); };
  const off = () => { keys[dir] = false; };
  b.addEventListener('pointerdown', on);
  b.addEventListener('pointerup', off);
  b.addEventListener('pointercancel', off);
  b.addEventListener('lostpointercapture', off);
});
$('coin').onclick = insertCoin;
$('dropBtn').onclick = startDrop;
$('cam').onclick = toggleCam;
function toggleCam() { camIdx = (camIdx + 1) % CAMS.length; Sfx.play('click'); }

function refreshButtons() {
  $('coin').disabled = claw.state !== 'idle';
  $('dropBtn').disabled = claw.state !== 'move';
}

$('prizeList').innerHTML = PLUSH.map(t => `<span>${t.icon} ${t.name} <b>${t.val}</b></span>`).join('');
function renderInventory() {
  const plushIcons = new Set(PLUSH.map(t => t.icon));
  $('inventory').textContent = Wallet.items.filter(i => plushIcons.has(i)).join(' ');
}
renderInventory();
refreshButtons();

// =====================================================================
//  Bucle principal
// =====================================================================
let last = performance.now();
let acc = 0;
const FIXED = 1 / 120;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= FIXED) {
    updateClaw(FIXED);
    syncClawMeshes();
    physStep(FIXED);
    acc -= FIXED;
  }
  for (const p of prizes) p.mesh.position.copy(p.pos);

  // Temporizador
  if (claw.state === 'move') {
    timerEl.textContent = Math.ceil(claw.timer);
    timerEl.classList.toggle('hot', claw.timer < 6);
  } else {
    timerEl.textContent = claw.state === 'idle' ? '--' : '⏳';
    timerEl.classList.remove('hot');
  }

  // Cámara suave
  camPos.lerp(tmpCam.copy(CAMS[camIdx].pos).add(tmpOff.set(claw.x * 0.18, 0, 0)), 1 - Math.pow(0.02, dt));
  camLook.lerp(tmpCam.copy(CAMS[camIdx].look).add(tmpOff.set(claw.x * 0.25, 0, claw.z * 0.1)), 1 - Math.pow(0.02, dt));
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  // Neón pulsante
  const t = now / 1000;
  neonPink.emissiveIntensity = 1.6 + Math.sin(t * 3) * 0.5;
  neonCyan.emissiveIntensity = 1.6 + Math.cos(t * 3) * 0.5;

  stage.render(dt);
  requestAnimationFrame(loop);
}
syncClawMeshes();
requestAnimationFrame(loop);
