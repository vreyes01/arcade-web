// Utilidades comunes para los juegos 3D (Three.js se carga mediante el importmap de cada página).
import * as THREE from 'three';
export { THREE };
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function createStage(view, { background = 0x0a0718, fog = null, fov = 45, camera = null, shadows = true, fx = {} } = {}) {
  // Con post-proceso el MSAA lo hace el render target, así que el lienzo no necesita antialias.
  const renderer = new THREE.WebGLRenderer({ antialias: !usesComposer(fx), powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  view.prepend(renderer.domElement);
  view.querySelector('.loading')?.remove();
  window.__threeReady = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  if (fog) scene.fog = new THREE.Fog(background, fog[0], fog[1]);

  const cam = camera || new THREE.PerspectiveCamera(fov, 4 / 3, 0.05, 100);
  function resize() {
    const w = view.clientWidth || 1, h = view.clientHeight || 1;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    if (cam.isOrthographicCamera) {
      const s = cam.userData.size || 10;
      cam.left = -s * aspect / 2; cam.right = s * aspect / 2;
      cam.top = s / 2; cam.bottom = -s / 2;
    } else {
      cam.aspect = aspect;
    }
    cam.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(view);
  resize();
  const kit = enhance(renderer, scene, cam, fx);
  return { renderer, scene, camera: cam, resize, ...kit };
}

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...o });
export const neon = (color, intensity = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity });

export function addBox(parent, w, h, d, material, x, y, z, { cast = false, receive = false } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = receive;
  parent.add(m);
  return m;
}

// Textura con un letrero de texto neón.
export function textTexture(text, { w = 1024, h = 160, font = '900 92px system-ui, sans-serif', color = '#ffe6f6', glow = '#ff3cac', bg = '#12082a' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = glow; g.shadowBlur = 30; g.fillStyle = color;
  g.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Ruido fino para dar textura a tapetes, madera o plástico (se mezcla sobre un color base).
export function grain(g, w, h, amount = 0.08, size = 1) {
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0; y < h; y += size) for (let x = 0; x < w; x += size) {
    const n = (Math.random() - 0.5) * 255 * amount;
    for (let yy = 0; yy < size && y + yy < h; yy++) for (let xx = 0; xx < size && x + xx < w; xx++) {
      const i = ((y + yy) * w + x + xx) * 4;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
  }
  g.putImageData(img, 0, 0);
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Bucle con dt limitado (en segundos) y tiempo total.
export function runLoop(fn) {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    fn(dt, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Integra fn en pasos fijos para que la física no dependa de los FPS.
export function fixedStepper(step = 1 / 120) {
  let acc = 0;
  return (dt, fn) => {
    acc += dt;
    while (acc >= step) { fn(step); acc -= step; }
  };
}

// =====================================================================
//  Mejoras visuales: reflejos, bloom neón, chispas 3D, textos flotantes y sacudida.
//  Añade ?low a la URL para desactivar el bloom.
// =====================================================================
const LOW = /[?&]low\b/.test(location.search);
export const usesComposer = (fx = {}) => !LOW && (fx.bloom ?? 0.45) > 0;

// ¿Debe brillar este objeto? Solo neones (emisivos), letreros, partículas y líneas.
function glows(o) {
  if (o.userData.noBloom) return false;
  if (o.userData.bloom || o.isPoints || o.isSprite || o.isLine) return true;
  const m = o.material;
  if (!m || Array.isArray(m)) return false;
  if (m.isMeshBasicMaterial) return !!m.map || m.blending === THREE.AdditiveBlending;
  if (m.emissive) return m.emissiveIntensity * Math.max(m.emissive.r, m.emissive.g, m.emissive.b) >= 0.6;
  return false;
}

export function enhance(renderer, scene, camera, { bloom = 0.45, threshold = 0.1, radius = 0.15, env = 0.3, exposure = 1.0 } = {}) {
  renderer.toneMappingExposure = exposure;
  // Mapa de entorno suave para que metales y plásticos tengan reflejos.
  if (env > 0) {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = env;
    pm.dispose();
  }

  // Post-proceso con bloom selectivo. Lo que brilla se marca en la capa 1 y el pase de bloom
  // dibuja SOLO esa capa (pocos objetos, sin luces ni sombras): casi no cuesta nada.
  let composer = null, bloomComposer = null, bloomPass = null, msaaRT = null;
  if (bloom > 0 && !LOW) {
    bloomComposer = new EffectComposer(renderer);
    bloomComposer.renderToScreen = false;
    bloomComposer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), bloom, radius, threshold);
    bloomComposer.addPass(bloomPass);
    // Render target con MSAA: el post-proceso no pierde el suavizado de bordes.
    msaaRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, msaaRT);
    composer.addPass(new RenderPass(scene, camera));
    const mix = new ShaderPass(new THREE.ShaderMaterial({
      uniforms: { baseTexture: { value: null }, bloomTexture: { value: bloomComposer.renderTarget2.texture } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // Suma el brillo y aplica una viñeta suave que centra la mirada en el juego.
      fragmentShader: `uniform sampler2D baseTexture; uniform sampler2D bloomTexture; varying vec2 vUv;
        void main() {
          vec4 c = texture2D(baseTexture, vUv) + texture2D(bloomTexture, vUv);
          vec2 d = vUv - 0.5;
          c.rgb *= mix(1.0, smoothstep(0.85, 0.25, length(d * vec2(1.15, 1.0))), 0.38);
          gl_FragColor = c;
        }`
    }), 'baseTexture');
    mix.needsSwap = true;
    composer.addPass(mix);
    composer.addPass(new OutputPass());
  }
  const BLOOM = 1;
  function tagGlow(o) { if (glows(o)) o.layers.enable(BLOOM); else o.layers.disable(BLOOM); }
  function renderBloom() {
    const bg = scene.background, fog = scene.fog, envMap = scene.environment, auto = renderer.shadowMap.autoUpdate;
    scene.traverseVisible(tagGlow);
    scene.background = null; scene.fog = null; scene.environment = null; renderer.shadowMap.autoUpdate = false;
    camera.layers.set(BLOOM);
    bloomComposer.render();
    camera.layers.set(0);
    scene.background = bg; scene.fog = fog; scene.environment = envMap; renderer.shadowMap.autoUpdate = auto;
  }

  // Superficies mates grandes (suelos, paredes, tapetes): Lambert da casi el mismo aspecto
  // que el material PBR y cuesta mucho menos por píxel.
  const lambertCache = new WeakMap();
  function cheapen(o) {
    if (!o.isMesh || o.userData.keepPBR) return;
    const m = o.material;
    if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return;
    if (m.metalness > 0.15 || m.roughness < 0.75 || m.transparent || m.normalMap || m.bumpMap) return;
    let l = lambertCache.get(m);
    if (!l) {
      l = new THREE.MeshLambertMaterial({ color: m.color, map: m.map, vertexColors: m.vertexColors, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity, emissiveMap: m.emissiveMap, side: m.side, fog: m.fog });
      lambertCache.set(m, l);
    }
    o.material = l;
  }
  let cheapT = 0;
  const size = new THREE.Vector2(), last = new THREE.Vector2();

  // ---- Calidad adaptativa: si va lento, primero quita el MSAA y luego baja un poco la resolución ----
  const maxPR = Math.min(window.devicePixelRatio || 1, composer ? 1.5 : 2), minPR = Math.min(0.85, maxPR);
  let pr = maxPR, lastPR = 0, frames = 0, winStart = performance.now(), slowT = 0, lastDrop = 0;
  renderer.setPixelRatio(pr);
  function adapt(now) {
    frames++;
    const span = (now - winStart) / 1000;
    if (span < 2) return;
    const fps = frames / span;
    frames = 0; winStart = now;
    // Coste real por fotograma: tiempo de GPU (consultas de tiempo de WebGL) o, si no hay, de CPU.
    // Así, si el navegador limita los FPS (pestaña en segundo plano, ahorro de batería, vista previa)
    // pero el equipo va sobrado, NO se baja la calidad.
    const gpu = gpuN ? gpuSum / gpuN : null, cpu = cpuN ? cpuSum / cpuN : 0;
    gpuSum = gpuN = cpuSum = cpuN = 0;
    if (document.hidden || span > 4) return;           // pestaña oculta o pausa larga: no cuenta
    if (++windows <= 2) return;                         // calentamiento: compilación de shaders, carga de texturas
    const cost = gpu ?? cpu;
    const heavy = gpu != null ? gpu > 12 : cpu > 10;
    const light = gpu != null ? gpu < 6 : cpu < 4;
    if (heavy && fps < 45) {
      if (msaaRT && msaaRT.samples) { msaaRT.samples = 0; msaaRT.dispose(); lastPR = -1; }
      else if (pr > minPR) pr = Math.max(minPR, pr - 0.15);
      lastDrop = now;
    } else if (light && pr < maxPR && now - lastDrop > 10000) pr = Math.min(maxPR, pr + 0.15);
    if (heavy && fps < 20 && pr <= minPR) slowT += span; else slowT = 0;
    if (slowT > 8 && composer) { composer = null; console.info('[three-kit] bloom desactivado por rendimiento'); }
    stats.fps = Math.round(fps); stats.ms = +cost.toFixed(2); stats.gpu = gpu != null;
  }

  // Medición del tiempo de GPU (EXT_disjoint_timer_query_webgl2, disponible en la mayoría de navegadores de escritorio)
  const gl = renderer.getContext();
  const tq = gl.getExtension && gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const queries = [], stats = { fps: 0, ms: 0, gpu: false };
  let gpuSum = 0, gpuN = 0, cpuSum = 0, cpuN = 0, windows = 0;
  function beginGPU() {
    if (!tq || queries.length > 3) return null;
    const q = gl.createQuery();
    gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
    return q;
  }
  function endGPU(q) { if (q) { gl.endQuery(tq.TIME_ELAPSED_EXT); queries.push(q); } }
  function pollGPU() {
    while (queries.length) {
      const q = queries[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) { gpuSum += gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gpuN++; }
      gl.deleteQuery(q); queries.shift();
    }
  }

  // ---- No dibujar si el lienzo no se ve (scroll fuera de pantalla) ----
  let onScreen = true;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(renderer.domElement);

  // ---- Chispas: un único THREE.Points con mezcla aditiva ----
  const MAX = 700;
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), base = new Float32Array(MAX * 3);
  const vel = new Float32Array(MAX * 3), life = new Float32Array(MAX), maxLife = new Float32Array(MAX);
  for (let i = 0; i < MAX; i++) pos[i * 3 + 1] = -999;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = canvasTexture(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    size: camera.isOrthographicCamera ? 7 : 0.08, map: dot, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false
  }));
  pts.frustumCulled = false; pts.renderOrder = 10;
  scene.add(pts);
  let cursor = 0, alive = 0, gravity = 4;
  const tmpC = new THREE.Color();

  function burst(at, color = 0xffd23f, n = 40, { speed = 2.2, up = 1.2, life: lf = 0.9, size } = {}) {
    if (size) pts.material.size = camera.isOrthographicCamera ? size * 90 : size;
    const colors = Array.isArray(color) ? color : [color];
    for (let k = 0; k < n; k++) {
      const i = cursor; cursor = (cursor + 1) % MAX;
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), s = speed * (0.35 + Math.random() * 0.65);
      pos[i * 3] = at.x; pos[i * 3 + 1] = at.y; pos[i * 3 + 2] = at.z;
      vel[i * 3] = Math.sin(ph) * Math.cos(th) * s;
      vel[i * 3 + 1] = Math.abs(Math.cos(ph)) * s * 0.8 + up * Math.random();
      vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * s;
      tmpC.set(colors[k % colors.length]);
      base[i * 3] = tmpC.r * 2.2; base[i * 3 + 1] = tmpC.g * 2.2; base[i * 3 + 2] = tmpC.b * 2.2;
      life[i] = maxLife[i] = lf * (0.6 + Math.random() * 0.6);
    }
    alive = MAX;
  }
  function stepParticles(dt) {
    if (!alive) return;
    let any = 0;
    for (let i = 0; i < MAX; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt; any++;
      const j = i * 3;
      if (life[i] <= 0) { pos[j + 1] = -999; col[j] = col[j + 1] = col[j + 2] = 0; continue; }
      vel[j + 1] -= gravity * dt;
      vel[j] *= 0.985; vel[j + 2] *= 0.985;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      const f = life[i] / maxLife[i];
      col[j] = base[j] * f; col[j + 1] = base[j + 1] * f; col[j + 2] = base[j + 2] * f;
    }
    alive = any;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  // ---- Textos flotantes en 3D (sprites) ----
  const pops = [];
  function popText(text, at, color = '#ffd23f', { scale = 0.4, rise = 0.8, life: lf = 1.3 } = {}) {
    const tex = canvasTexture(512, 128, (g, w, h) => {
      g.font = '900 76px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,0.65)'; g.strokeText(text, w / 2, h / 2);
      g.shadowColor = color; g.shadowBlur = 24; g.fillStyle = color; g.fillText(text, w / 2, h / 2);
    });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    sp.scale.set(scale * 4, scale, 1); sp.position.copy(at); sp.renderOrder = 20;
    scene.add(sp);
    pops.push({ sp, t: 0, lf, rise, y0: at.y, scale });
  }
  function stepPops(dt) {
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i]; p.t += dt;
      const k = p.t / p.lf;
      const s = k < 0.15 ? 0.6 + (k / 0.15) * 0.55 : 1.15 - Math.min(0.15, (k - 0.15) * 0.6);
      p.sp.scale.set(p.scale * 4 * s, p.scale * s, 1);
      p.sp.position.y = p.y0 + p.rise * (1 - Math.pow(1 - Math.min(1, k), 3));
      p.sp.material.opacity = k > 0.7 ? Math.max(0, 1 - (k - 0.7) / 0.3) : 1;
      if (k >= 1) { scene.remove(p.sp); p.sp.material.map.dispose(); p.sp.material.dispose(); pops.splice(i, 1); }
    }
  }

  // ---- Sacudida de cámara y pulso de brillo ----
  let trauma = 0, pulse = 0;
  const off = new THREE.Vector3();
  const shake = (a = 0.4) => { trauma = Math.min(1, trauma + a); };
  const flash = (a = 1) => { pulse = Math.min(2, pulse + a); };

  function render(dt = 1 / 60) {
    stepParticles(dt); stepPops(dt);
    trauma = Math.max(0, trauma - dt * 1.6);
    pulse = Math.max(0, pulse - dt * 2.5);
    const s = trauma * trauma * 0.12, t = performance.now() / 1000;
    off.set(Math.sin(t * 47) * s, Math.sin(t * 59 + 1.3) * s, Math.sin(t * 37 + 2.1) * s * 0.5);
    if (!onScreen) return;
    if ((cheapT -= dt) <= 0) { cheapT = 1; scene.traverse(cheapen); }
    adapt(performance.now());
    if (renderer.getPixelRatio() !== pr) renderer.setPixelRatio(pr);
    camera.position.add(off);
    if (tq) pollGPU();
    const q = beginGPU(), c0 = performance.now();
    if (composer) {
      renderer.getSize(size);
      if (!size.equals(last) || lastPR !== pr) {
        last.copy(size); lastPR = pr;
        composer.setPixelRatio(pr); composer.setSize(size.x, size.y);
        bloomComposer.setPixelRatio(pr * 0.5); bloomComposer.setSize(size.x, size.y);
      }
      bloomPass.strength = bloom + pulse * 0.6;
      renderBloom();
      composer.render(dt);
    } else renderer.render(scene, camera);
    endGPU(q);
    cpuSum += performance.now() - c0; cpuN++;
    camera.position.sub(off);
  }

  window.__three = { renderer, scene, camera, render, stats, get pr() { return pr; } };
  return { render, burst, popText, shake, flash, setGravity: g => { gravity = g; } };
}
