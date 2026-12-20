/* =====================================================================
   Escritório 3D — modelado conforme a especificação (medidas em metros).
   Planta: origem no canto superior esquerdo da planta, x → direita, z → para baixo (porta).
   Piso acabado = y 0. Pé-direito 2,40.

   Perímetro em L (recuo da janela no canto superior esquerdo):
     (1.14,0) → (3.09,0)      parede da bancada principal (195)
     (3.09,0) → (3.09,2.90)   parede lateral direita (290)
     (3.09,2.90) → (0,2.90)   parede inferior: 215 de parede + 94 da porta (80 + batentes 7+7)
     (0,2.90) → (0,1.14)      parede de estudos (bancada de 170 ocupa z 1.14–2.84)
     (0,1.14) → (1.14,1.14)   segmento horizontal do recuo — janela (114)
     (1.14,1.14) → (1.14,0)   segmento perpendicular do recuo (114)
   ===================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

// Recursos reais (CC0) do Poly Haven — carregados do CDN e guardados no cache do navegador
const PH_TEX = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/';
const PH_HDRI = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/residential_garden_1k.hdr';

/* ---------- dimensões principais ---------- */
const H = 2.40;                 // pé-direito
const RW = 3.09, RD = 2.90;     // extensão total da planta
const NX = 1.14, NZ = 1.14;     // recuo da janela
const T = 0.12;                 // espessura das paredes
const MX0 = NX;                 // início da parede da bancada principal
const DESK_TOP = 0.74, DESK_UNDER = 0.71;

/* =====================================================================
   Utilidades
   ===================================================================== */
let _seed = 20261220;
const rand = () => (_seed = (_seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rand() * (b - a);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

/* =====================================================================
   Renderer, cena, câmeras, pós-processamento (sem bloom)
   ===================================================================== */
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;     // sombras só recalculam quando algo muda
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
document.body.appendChild(renderer.domElement);
const maxAniso = renderer.capabilities.getMaxAnisotropy();
let shadowsDirty = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb9c3c9);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.16;
RectAreaLightUniformsLib.init();

// Câmera em primeira pessoa: 24 mm equivalente (FOV vertical ≈ 53°)
const camera = new THREE.PerspectiveCamera(53, innerWidth / innerHeight, 0.03, 60);
camera.rotation.order = 'YXZ';
camera.layers.enable(1);
// Câmera ortográfica da vista superior (não enxerga o teto: camada 1)
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
ortho.position.set(RW / 2, 10, RD / 2);
ortho.up.set(0, 0, -1);
ortho.lookAt(RW / 2, 0, RD / 2);
ortho.layers.set(0); ortho.layers.enable(2);
function fitOrtho() {
  const a = innerWidth / innerHeight, m = 0.35;
  let w = RW + m * 2, h = RD + m * 2;
  if (w / h < a) w = h * a; else h = w / a;
  Object.assign(ortho, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
  ortho.updateProjectionMatrix();
}
fitOrtho();
let activeCam = camera;

const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 2 });
const composer = new EffectComposer(renderer, rt);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
let gtao = null;
try {
  gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1, scale: 1 });
  gtao.blendIntensity = 0.85;
  gtao.enabled = false;
  composer.addPass(gtao);
} catch (e) { console.warn('GTAO indisponível', e); gtao = null; }
composer.addPass(new OutputPass());
composer.setSize(innerWidth, innerHeight);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  fitOrtho();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

/* =====================================================================
   Carregamento (barra de progresso) e materiais PBR reais
   ===================================================================== */
const manager = new THREE.LoadingManager();
const loadBar = document.querySelector('#loading .bar i');
const loadTxt = document.querySelector('#loading .pct');
manager.onProgress = (_u, loaded, total) => {
  if (loadBar) loadBar.style.width = Math.round((loaded / total) * 100) + '%';
  if (loadTxt) loadTxt.textContent = `${loaded} / ${total} arquivos`;
};
const texLoader = new THREE.TextureLoader(manager);
function loadTex(url, srgb) {
  return new Promise((res, rej) => texLoader.load(url, (t) => {
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, maxAniso);
    res(t);
  }, undefined, rej));
}
async function pbrMaps(id) {
  const b = `${PH_TEX}${id}/${id}_`;
  const [map, nor, arm] = await Promise.all([loadTex(b + 'diff_1k.jpg', true), loadTex(b + 'nor_gl_1k.jpg'), loadTex(b + 'arm_1k.jpg')]);
  return { map, nor, arm };
}
const settled = async (p) => { try { return await p; } catch (e) { console.warn('Recurso não carregou:', e); return null; } };
// Material com UVs em metros: dim = tamanho real da textura (m); rot gira os veios.
// Ajusta a cor média de uma textura fotográfica para a cor da especificação, preservando os veios.
const matchCache = {};
function matchColor(tex, hex) {
  const key = tex.uuid + hex;
  if (matchCache[key]) return matchCache[key];
  const img = tex.image, c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height), px = d.data;
  // média em espaço linear
  const toLin = (v) => Math.pow(v / 255, 2.2), toS = (v) => Math.round(Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2) * 255);
  let r = 0, g = 0, b = 0; const n = px.length / 4;
  for (let i = 0; i < px.length; i += 16) { r += toLin(px[i]); g += toLin(px[i + 1]); b += toLin(px[i + 2]); }
  const s = n / 4; r /= s; g /= s; b /= s;
  const tgt = new THREE.Color(hex); // já em linear
  const kr = tgt.r / r, kg = tgt.g / g, kb = tgt.b / b;
  for (let i = 0; i < px.length; i += 4) { px[i] = toS(toLin(px[i]) * kr); px[i + 1] = toS(toLin(px[i + 1]) * kg); px[i + 2] = toS(toLin(px[i + 2]) * kb); }
  ctx.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, maxAniso);
  return (matchCache[key] = t);
}
function pbrMat(maps, dim, { color = 0xffffff, rot = 0, useMap = true, match = null, normalScale = 1, aoI = 0.7, roughness = 1 } = {}) {
  if (match !== null && useMap) maps = { ...maps, map: matchColor(maps.map, match) };
  const prepT = (t) => {
    const c = t.clone(); c.needsUpdate = true;
    c.repeat.set(1 / dim, 1 / dim);
    if (rot) { c.center.set(0.5, 0.5); c.rotation = rot; }
    return c;
  };
  const m = new THREE.MeshStandardMaterial({
    color, roughness,
    map: useMap ? prepT(maps.map) : null,
    normalMap: prepT(maps.nor), normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: prepT(maps.arm), aoMap: prepT(maps.arm), aoMapIntensity: aoI,
  });
  m.userData.worldUV = true;
  return m;
}
const [WOOD, PLASTER, CARPET] = await Promise.all([
  settled(pbrMaps('kitchen_wood')), settled(pbrMaps('painted_plaster_wall')), settled(pbrMaps('dirty_carpet')),
]);

/* =====================================================================
   Texturas procedurais (canvas)
   ===================================================================== */
function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = Math.min(8, maxAniso);
  return t;
}
function noise(ctx, w, h, amt) {
  const d = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) { const n = (rand() - 0.5) * amt; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
  ctx.putImageData(d, 0, 0);
}
// Porcelanato 45×45, rejunte 3 mm, bege #C9BBA9 com pequenas variações. 4×4 placas = 1,80 m.
const TILE = 0.45, TILE_SPAN = TILE * 4;
const tileTex = canvasTex(1440, 1440, (ctx, w, h) => {
  const s = w / 4, grout = Math.max(2, Math.round(0.003 / TILE_SPAN * w));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const l = rr(-3, 3);
    ctx.fillStyle = `rgb(${201 + l},${187 + l},${169 + l})`; ctx.fillRect(i * s, j * s, s, s);
    for (let k = 0; k < 60; k++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(110,90,70,0.035)';
      ctx.beginPath(); ctx.arc(i * s + rand() * s, j * s + rand() * s, rr(8, 50), 0, 7); ctx.fill();
    }
  }
  noise(ctx, w, h, 7);
  ctx.fillStyle = '#a69886';
  for (let i = 0; i <= 4; i++) { ctx.fillRect(i * s - grout / 2, 0, grout, h); ctx.fillRect(0, i * s - grout / 2, w, grout); }
}, { repeat: [1 / TILE_SPAN, 1 / TILE_SPAN] });
const tileRough = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#7a7a7a'; ctx.fillRect(0, 0, w, h); noise(ctx, w, h, 30);
}, { repeat: [1 / 0.6, 1 / 0.6], srgb: false });

const meshTex = canvasTex(128, 128, (ctx, w, h) => {
  ctx.fillStyle = '#141414'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#2d2d2f'; ctx.lineWidth = 3;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(i * 16, 0); ctx.lineTo(i * 16, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * 16); ctx.lineTo(w, i * 16); ctx.stroke();
  }
}, { repeat: [8, 9] });
// Pegboard: furos 6 mm a cada 25 mm → 8 furos por tile de 0,20 m
const pegTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#1b1b1b'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#050505';
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { ctx.beginPath(); ctx.arc(i * 32 + 16, j * 32 + 16, 7.7, 0, 7); ctx.fill(); }
}, { repeat: [0.90 / 0.2, 0.55 / 0.2] });
const keyboardTex = canvasTex(512, 200, (ctx, w, h) => {
  ctx.fillStyle = '#0e0e0f'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1f1f21';
  for (let r = 0; r < 6; r++) for (let c = 0; c < 15; c++) {
    if (r === 5 && c > 3 && c < 10) continue;
    ctx.fillRect(10 + c * 33, 12 + r * 30, 29, 26);
  }
  ctx.fillRect(10 + 4 * 33, 12 + 5 * 30, 6 * 33 - 4, 26);
  ctx.fillStyle = '#2b3550'; ctx.fillRect(w - 70, 14, 50, 8); // pequeno display OLED
});

/* ---------- telas ---------- */
const CODE = [
  "import { useEffect, useState } from 'react';", "import { fetchMetrics } from './api/metrics';", '',
  'export function Dashboard({ userId }) {', '  const [data, setData] = useState([]);', '  const [loading, setLoading] = useState(true);', '',
  '  useEffect(() => {', '    let active = true;', '    fetchMetrics(userId).then((res) => {', '      if (!active) return;',
  '      setData(res.items);', '      setLoading(false);', '    });', '    return () => { active = false; };', '  }, [userId]);', '',
  '  if (loading) return <Spinner size="lg" />;', '', '  const total = data.reduce((s, d) => s + d.value, 0);',
  '  const avg = total / Math.max(data.length, 1);', '', '  return (', '    <section className="panel">',
  '      <Header title="Desempenho" />', '      <Gauge value={avg} max={100} />', '    </section>', '  );', '}',
];
function drawCode(ctx, w, h) {
  ctx.fillStyle = '#1b1d23'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#24262e'; ctx.fillRect(0, 0, w, 30);
  ctx.fillStyle = '#16171c'; ctx.fillRect(0, 30, 44, h);
  ctx.fillStyle = '#20222a'; ctx.fillRect(44, 30, 200, h);
  ctx.fillStyle = '#2a2d36'; ctx.fillRect(244, 30, w, 32);
  ctx.fillStyle = '#1b1d23'; ctx.fillRect(250, 34, 150, 28);
  ctx.font = '14px Consolas, monospace'; ctx.fillStyle = '#c8ccd4'; ctx.fillText('Dashboard.jsx', 266, 53);
  const files = ['src', '  api', '    metrics.js', '  components', '    Gauge.jsx', '    Header.jsx', '  Dashboard.jsx', '  App.jsx', 'package.json'];
  ctx.font = '13px Segoe UI, sans-serif';
  files.forEach((f, i) => { ctx.fillStyle = i === 6 ? '#e5e9f0' : '#8e94a3'; ctx.fillText(f, 58, 62 + i * 22); });
  ctx.font = '15px Consolas, monospace';
  const kw = /\b(import|from|export|function|const|let|return|if|useEffect|useState)\b/;
  CODE.forEach((line, i) => {
    const y = 88 + i * 17;
    if (y > h - 30) return;
    ctx.fillStyle = '#4b5263'; ctx.fillText(String(i + 1).padStart(3, ' '), 254, y);
    let x = 300;
    line.split(/(\s+|[(){}[\];,.=<>/]|'[^']*'|"[^"]*")/).forEach((tok) => {
      if (!tok) return;
      if (kw.test(tok)) ctx.fillStyle = '#c678dd';
      else if (/^['"]/.test(tok)) ctx.fillStyle = '#98c379';
      else if (/^[A-Z]/.test(tok)) ctx.fillStyle = '#e5c07b';
      else if (/^[(){}[\];,.=<>/]$/.test(tok)) ctx.fillStyle = '#9aa1ad';
      else ctx.fillStyle = '#61afef';
      ctx.fillText(tok, x, y); x += ctx.measureText(tok).width;
    });
  });
  ctx.fillStyle = '#3e7bd6'; ctx.fillRect(0, h - 22, w, 22);
}
function drawLandscape(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, '#1c2752'); sky.addColorStop(0.4, '#4a4a85'); sky.addColorStop(0.7, '#b9707a'); sky.addColorStop(1, '#e9a46e');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  const sx = w * 0.6, sy = h * 0.68, glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, h * 0.6);
  glow.addColorStop(0, 'rgba(255,230,180,0.9)'); glow.addColorStop(1, 'rgba(255,150,90,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  [['#555b92', 0.6], ['#3d4579', 0.66], ['#2b3363', 0.74], ['#1c2348', 0.83], ['#121732', 0.93]].forEach(([col, base], li) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, h);
    let y = h * base;
    for (let x = 0; x <= w; x += 6) {
      y += (rand() - 0.5) * (8 + li * 2); y = Math.min(Math.max(y, h * (base - 0.12)), h * (base + 0.08));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h); ctx.fill();
  });
}
function drawDashboard(ctx, w, h) {
  ctx.fillStyle = '#0d1320'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#121a2b'; ctx.fillRect(0, 0, 170, h);
  ctx.font = 'bold 18px Segoe UI, sans-serif'; ctx.fillStyle = '#e8eefc'; ctx.fillText('Analytics', 24, 38);
  ['Visão geral', 'Usuários', 'Receita', 'Servidores', 'Relatórios'].forEach((t, i) => {
    ctx.fillStyle = i === 0 ? '#3cc8ff' : '#7f8aa3'; ctx.font = '14px Segoe UI, sans-serif'; ctx.fillText(t, 24, 84 + i * 32);
  });
  const panel = (x, y, pw, ph) => { ctx.fillStyle = '#151e31'; ctx.fillRect(x, y, pw, ph); };
  panel(190, 20, w - 210, 220);
  [['CPU', 0.62], ['Memória', 0.48], ['Rede', 0.81]].forEach(([lbl, v], i) => {
    const cx = 290 + i * 230, cy = 120, r = 58;
    ctx.lineWidth = 11; ctx.strokeStyle = '#22304a'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#3cc8ff'; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + v * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#e8eefc'; ctx.font = 'bold 24px Segoe UI, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(Math.round(v * 100) + '%', cx, cy + 8);
    ctx.font = '14px Segoe UI, sans-serif'; ctx.fillStyle = '#7f8aa3'; ctx.fillText(lbl, cx, cy + r + 30);
    ctx.textAlign = 'left';
  });
  const bx = 190, bw = w - 210, by = 258, bh0 = h - by - 20;
  panel(bx, by, bw, bh0);
  for (let i = 0; i < 34; i++) {
    const v = 0.25 + 0.6 * Math.abs(Math.sin(i * 0.37)) * rr(0.6, 1);
    const bh = v * (bh0 - 30);
    ctx.fillStyle = '#2f7fd8'; ctx.fillRect(bx + 16 + i * ((bw - 32) / 34), by + bh0 - 10 - bh, (bw - 32) / 34 - 4, bh);
  }
}
function drawLaptop(ctx, w, h) {
  ctx.fillStyle = '#f3f3f1'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#e3e3e0'; ctx.fillRect(0, 0, w, 34);
  ctx.fillStyle = '#2b2b2b'; ctx.font = 'bold 22px Segoe UI, sans-serif'; ctx.fillText('Resumo — Cálculo II', 70, 90);
  for (let i = 0; i < 16; i++) { ctx.fillStyle = '#9a9a9a'; ctx.fillRect(70, 120 + i * 22, rr(300, 820), 7); }
}
const texCode = canvasTex(1024, 576, drawCode);
const texLand = canvasTex(2048, 857, drawLandscape);
const texDash = canvasTex(1024, 576, drawDashboard);
const texLaptop = canvasTex(1024, 576, drawLaptop);

/* =====================================================================
   Materiais (paleta da especificação)
   ===================================================================== */
const std = (o) => new THREE.MeshStandardMaterial(o);
const flat = (color, roughness, extra = {}) => std({ color, roughness, ...extra });
const M = {
  // Paredes: grafite #303234, pintura lisa fosca com textura fina
  wall: PLASTER ? pbrMat(PLASTER, 2.0, { color: 0x303234, useMap: false, normalScale: 0.18, roughness: 0.95, aoI: 0.3 }) : flat(0x303234, 0.95),
  hallWall: flat(0x5f5f5f, 0.95),
  ceiling: PLASTER ? pbrMat(PLASTER, 2.0, { color: 0xf2f2f2, useMap: false, normalScale: 0.1, roughness: 0.95, aoI: 0.2 }) : flat(0xf2f2f2, 0.95),
  floor: Object.assign(std({ map: tileTex, roughnessMap: tileRough, roughness: 0.62, envMapIntensity: 0.7 }), { userData: { worldUV: true } }),
  baseboard: flat(0xe9e1d3, 0.6),
  // Madeira mel #B88950 (veios longitudinais) e carvalho preto #242424 (veios verticais)
  honeyX: WOOD ? pbrMat(WOOD, 0.6, { match: 0xb88950, rot: Math.PI / 2, roughness: 0.7 }) : flat(0xb88950, 0.55),
  honeyZ: WOOD ? pbrMat(WOOD, 0.6, { match: 0xb88950, roughness: 0.7 }) : flat(0xb88950, 0.55),
  blackOak: WOOD ? pbrMat(WOOD, 0.6, { match: 0x262524, roughness: 0.75, aoI: 0.4 }) : flat(0x242424, 0.6),
  metal: flat(0x191919, 0.7, { metalness: 0.35 }),       // preto fosco, baixa reflexão
  plastic: flat(0x161617, 0.5),
  matte: flat(0x0e0e0f, 0.85),
  chairBlack: flat(0x202020, 0.8),
  mesh: std({ map: meshTex, roughness: 0.85, side: THREE.DoubleSide, transparent: true, opacity: 0.94 }),
  rug: CARPET ? pbrMat(CARPET, 0.4, { color: 0x686868, useMap: false, roughness: 1, normalScale: 0.8 }) : flat(0x686868, 1),
  door: flat(0x2c2a28, 0.55),
  slat: flat(0x171717, 0.6),
  frameAlu: flat(0x2a2a2b, 0.5, { metalness: 0.4 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.06 }),
  caseGlass: new THREE.MeshPhysicalMaterial({ color: 0x9aa4ad, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.22 }),
  soil: flat(0x2b1f17, 1),
  potBlack: flat(0x1c1c1c, 0.55),
  potGray: flat(0x4a4a4a, 0.8),
  leaf: std({ color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide }),
  stem: flat(0x4f6d2c, 0.7),
  paper: flat(0xefede8, 0.9),
  sticky: flat(0xe8d35a, 0.85),
  keyboard: std({ map: keyboardTex, roughness: 0.55 }),
  fanBlue: std({ color: 0x050a18, emissive: 0x2a5fd6, emissiveIntensity: 1.4 }),
  ledPanel: std({ color: 0xf5f2ec, emissive: 0xffe2c0, emissiveIntensity: 1.3, roughness: 0.6 }),
  bulb: std({ color: 0xffffff, emissive: 0xffe0bc, emissiveIntensity: 2.2 }),
  cable: flat(0x111111, 0.6),
};
const screenMat = (tex, k = 0.8) => std({ color: 0x030303, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: k, roughness: 0.15 });

/* =====================================================================
   Helpers de geometria
   ===================================================================== */
const V2 = (x, y) => new THREE.Vector2(x, y);
function worldUVBox(geo, w, h, d) {
  const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]); }
}
function prep(o, cast = true) { o.traverse((c) => { if (c.isMesh) { c.castShadow = cast; c.receiveShadow = true; } }); return o; }
function boxMM(x1, x2, y1, y2, z1, z2, mat, parent = scene, cast = true) {
  const geo = new THREE.BoxGeometry(x2 - x1, y2 - y1, z2 - z1);
  if (mat.userData && mat.userData.worldUV) worldUVBox(geo, x2 - x1, y2 - y1, z2 - z1);
  const m = new THREE.Mesh(geo, mat);
  m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  prep(m, cast); parent.add(m); return m;
}
function box(w, h, d, mat, x, y, z, parent = scene) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (mat.userData && mat.userData.worldUV) worldUVBox(geo, w, h, d);
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); prep(m); parent.add(m); return m;
}
function rbox(w, h, d, r, mat, x, y, z, parent = scene) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat); m.position.set(x, y, z); prep(m); parent.add(m); return m;
}
function cyl(a, b, r, mat, parent = scene, seg = 14, r2 = r) {
  const d = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, d.length(), seg), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  prep(m); parent.add(m); return m;
}
function bend(geo, R) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = x / R, r = R - z;
    p.setXYZ(i, r * Math.sin(a), p.getY(i), R - r * Math.cos(a));
  }
  geo.computeVertexNormals();
}
function onLayer(obj, layer) { obj.traverse((c) => c.layers.set(layer)); }
function tube(points, r, mat, parent = scene) {
  const c = new THREE.CatmullRomCurve3(points);
  const m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, r, 6), mat); prep(m); parent.add(m); return m;
}

/* =====================================================================
   Interações
   ===================================================================== */
const interactables = [];
function interactive(obj, label, action) { obj.userData.label = label; obj.userData.action = action; interactables.push(obj); }

/* ---------- objetos móveis (F pega/solta) e partes que abrem/fecham ---------- */
const movables = [];
let savedLayout = {}; try { savedLayout = JSON.parse(localStorage.getItem('office3d-layout') || '{}'); } catch {}
// agrupa objetos num grupo com origem no centro da base (para apoiar em superfícies)
function wrapAtBase(objs) {
  const arr = Array.isArray(objs) ? objs : [objs];
  scene.updateMatrixWorld(true);
  const b = new THREE.Box3(); arr.forEach((o) => b.expandByObject(o));
  const g = new THREE.Group(); g.position.set((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2);
  scene.add(g); g.updateMatrixWorld(true); arr.forEach((o) => g.attach(o));
  return g;
}
function movable(obj, id, kind = 'surface', r = 0.08) {
  obj.userData.movable = { id, kind, r, home: [obj.position.x, obj.position.y, obj.position.z, obj.rotation.y] };
  movables.push(obj);
  const sv = savedLayout[id];
  if (sv) { obj.position.set(sv[0], sv[1], sv[2]); obj.rotation.y = sv[3]; obj.userData.onMove?.(); }
  return obj;
}
const anims = [];
function toggler(o, key, openVal, label, host = o) {
  const st = { o, key, base: key === 'z' ? o.position.z : key === 'rx' ? o.rotation.x : o.rotation.y, openVal, open: false, cur: 0 };
  anims.push(st); interactive(host, label, () => { st.open = !st.open; });
  return st;
}
function stepAnims(dt) {
  for (const a of anims) {
    const t = a.open ? a.openVal : 0;
    if (Math.abs(t - a.cur) < 0.0005) continue;
    a.cur += (t - a.cur) * (1 - Math.exp(-7 * dt));
    if (a.key === 'z') a.o.position.z = a.base + a.cur; else if (a.key === 'rx') a.o.rotation.x = a.base + a.cur; else a.o.rotation.y = a.base + a.cur;
    shadowsDirty = true;
  }
}

/* =====================================================================
   Arquitetura: piso em L, paredes, teto, rodapés
   ===================================================================== */
// Piso (Shape em L; UV = coordenadas em metros)
const floorShape = new THREE.Shape();
[[NX, 0], [RW, 0], [RW, RD], [0, RD], [0, NZ], [NX, NZ]].forEach(([x, z], i) => (i ? floorShape.lineTo(x, -z) : floorShape.moveTo(x, -z)));
const floor = new THREE.Mesh(new THREE.ShapeGeometry(floorShape), M.floor);
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

// Paredes (o lado interno de cada caixa coincide com o perímetro)
const walls = [];
const W = (...a) => walls.push(boxMM(...a, M.wall));
W(NX - T, RW + T, 0, H, -T, 0);                 // parede da bancada principal
W(RW, RW + T, 0, H, -T, RD + T);                // lateral direita
W(-T, 2.15, 0, H, RD, RD + T);                  // inferior (215)
W(2.15, RW, 2.17, H, RD, RD + T);               // acima da porta
W(-T, 0, 0, H, NZ - T, RD + T);                 // parede de estudos
// segmento do recuo com a janela (114 × 100, peitoril 95)
// Vão da janela (98 de largura, peitoril 95, topo em arco até 195), recuado da quina para a parede lateral não invadir o vão
const WIN_X0 = 0.03, WIN_X1 = 1.01, WIN_Y1 = 0.95, WIN_YS = 1.80, WIN_Y2 = 1.95;
const WIN_CX = (WIN_X0 + WIN_X1) / 2, WIN_HW = (WIN_X1 - WIN_X0) / 2, WIN_S = WIN_Y2 - WIN_YS;
const WIN_R = (WIN_HW * WIN_HW + WIN_S * WIN_S) / (2 * WIN_S), WIN_CY = WIN_Y2 - WIN_R;
const WIN_A = Math.acos(WIN_HW / WIN_R);            // ângulo do arranque do arco
{
  const sh = new THREE.Shape([V2(-T, 0), V2(NX, 0), V2(NX, H), V2(-T, H)]);
  const hole = new THREE.Path();
  hole.moveTo(WIN_X0, WIN_Y1); hole.lineTo(WIN_X1, WIN_Y1); hole.lineTo(WIN_X1, WIN_YS);
  for (let k = 1; k <= 24; k++) { const a = WIN_A + (Math.PI - 2 * WIN_A) * k / 24; hole.lineTo(WIN_CX + WIN_R * Math.cos(a), WIN_CY + WIN_R * Math.sin(a)); }
  hole.lineTo(WIN_X0, WIN_Y1);
  sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 24 });
  const m = new THREE.Mesh(g, M.wall); m.position.z = NZ - T; prep(m); scene.add(m); walls.push(m);
}
W(NX - T, NX, 0, H, -T, NZ - T);                // segmento perpendicular do recuo (termina atrás da parede da janela)

// Teto branco #F2F2F2 (camada 1: escondido na vista superior)
const ceil1 = boxMM(NX - T, RW + T, H, H + 0.12, -T, NZ, M.ceiling);
const ceil2 = boxMM(-T, RW + T, H, H + 0.12, NZ, RD + T, M.ceiling);
onLayer(ceil1, 1); onLayer(ceil2, 1);

// Rodapés 7 cm × 1,5 cm
const BB = 0.07, BT = 0.015;
const bb = (x1, x2, z1, z2) => boxMM(x1, x2, 0, BB, z1, z2, M.baseboard, scene, false);
bb(NX, RW, 0, BT); bb(RW - BT, RW, 0, RD); bb(0, 2.15, RD - BT, RD); bb(0, BT, NZ, RD); bb(0, NX, NZ, NZ + BT); bb(NX, NX + BT, 0, NZ);

/* ---------- janela de ferro basculante com topo em arco (como nas fotos) ---------- */
const win = new THREE.Group(); scene.add(win);
const WZ = NZ - 0.05;                                 // plano do caixilho, dentro da espessura da parede
const winFrame = std({ color: 0xb8945e, roughness: 0.45, metalness: 0.35 });   // perfil pintado bege/dourado
const winBar = std({ color: 0x2d3a31, roughness: 0.5, metalness: 0.4 });       // barras internas escuras
const winClear = new THREE.MeshStandardMaterial({ color: 0xf4f8f8, roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false });
const winFrost = new THREE.MeshStandardMaterial({ color: 0xf2f5f4, roughness: 0.35, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
const P = 0.03, PD = 0.045;                           // perfil 3 cm, profundidade 4,5 cm
const fbar = (x1, x2, y1, y2, mat = winFrame, d = PD) => boxMM(x1, x2, y1, y2, WZ - d / 2, WZ + d / 2, mat, win);
const pane = (x1, x2, y1, y2, mat = winClear) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, y2 - y1), mat); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, WZ); m.receiveShadow = true; win.add(m); return m; };
// faixa em arco (concêntrica ao vão)
function archBand(r1, r2, a0, a1, mat, d = PD) {
  const sh = new THREE.Shape(), n = 24;
  for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; const p = V2(WIN_CX + r2 * Math.cos(a), WIN_CY + r2 * Math.sin(a)); k ? sh.lineTo(p.x, p.y) : sh.moveTo(p.x, p.y); }
  for (let k = n; k >= 0; k--) { const a = a0 + (a1 - a0) * k / n; sh.lineTo(WIN_CX + r1 * Math.cos(a), WIN_CY + r1 * Math.sin(a)); }
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }), mat);
  m.position.z = WZ - d / 2; prep(m); win.add(m); return m;
}
// requadro externo
fbar(WIN_X0, WIN_X0 + P, WIN_Y1, WIN_YS + 0.01);
fbar(WIN_X1 - P, WIN_X1, WIN_Y1, WIN_YS + 0.01);
fbar(WIN_X0, WIN_X1, WIN_Y1, WIN_Y1 + P);
archBand(WIN_R - P, WIN_R, WIN_A, Math.PI - WIN_A, winFrame);
// travessa do arranque do arco
const YT = WIN_YS - 0.005;
fbar(WIN_X0, WIN_X1, YT, YT + P);
// bandeira em arco: vidro jateado, arco interno escuro, montante central e raios
{
  const sh = new THREE.Shape(); sh.moveTo(WIN_X0, YT + P); sh.lineTo(WIN_X1, YT + P);
  for (let k = 0; k <= 24; k++) { const a = WIN_A + (Math.PI - 2 * WIN_A) * k / 24; sh.lineTo(WIN_CX + WIN_R * Math.cos(a), WIN_CY + WIN_R * Math.sin(a)); }
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), winFrost); m.position.z = WZ - 0.005; win.add(m);
  const ri = WIN_R - 0.085, ai = Math.asin((YT + P - WIN_CY) / (ri - 0.015));
  archBand(ri - 0.015, ri, ai, Math.PI - ai, winBar, 0.025);
  fbar(WIN_CX - 0.012, WIN_CX + 0.012, YT + P, WIN_Y2 - P + 0.005);
  for (const sg of [-1, 1]) {
    const a = Math.PI / 2 + sg * 0.33, r1 = ri - 0.015, r2 = WIN_R - P;
    const len = r2 - r1, rm = (r1 + r2) / 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.018, len + 0.01, 0.03), winBar);
    bar.position.set(WIN_CX + rm * Math.cos(a), WIN_CY + rm * Math.sin(a), WZ); bar.rotation.z = a - Math.PI / 2; prep(bar); win.add(bar);
  }
}
// colunas fixas (esquerda estreita, direita) e fiada inferior
const XL = WIN_X0 + 0.13, XR = WIN_X1 - 0.16, YB = WIN_Y1 + 0.15;
fbar(XL, XL + P, WIN_Y1, YT);
fbar(XR - P, XR, WIN_Y1, YT);
fbar(WIN_X0, WIN_X1, YB, YB + P);
pane(WIN_X0 + P, XL, WIN_Y1 + P, YB); pane(XL + P, XR - P, WIN_Y1 + P, YB); pane(XR, WIN_X1 - P, WIN_Y1 + P, YB);
pane(WIN_X0 + P, XL, YB + P, YT); pane(XR, WIN_X1 - P, YB + P, YT);
// basculante central: 3 vidros que giram no eixo horizontal
const BX1 = XL + P, BX2 = XR - P, BY1 = YB + P, BY2 = YT;
fbar(BX1, BX1 + 0.015, BY1, BY2, winBar, 0.03); fbar(BX2 - 0.015, BX2, BY1, BY2, winBar, 0.03);
const LH = (BY2 - BY1) / 3, LW = BX2 - BX1 - 0.034, louvers = [];
for (let k = 0; k < 3; k++) {
  const piv = new THREE.Group(); piv.position.set((BX1 + BX2) / 2, BY1 + LH * (k + 0.5), WZ); win.add(piv);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.02, LH - 0.025), winFrost); piv.add(g);
  const e = 0.012, hh = (LH - 0.012) / 2;
  for (const yy of [-hh, hh]) { const m = new THREE.Mesh(new THREE.BoxGeometry(LW, e, 0.012), winBar); m.position.y = yy; piv.add(prep(m)); }
  for (const xx of [-LW / 2, LW / 2]) { const m = new THREE.Mesh(new THREE.BoxGeometry(e, LH - 0.012, 0.012), winBar); m.position.x = xx; piv.add(prep(m)); }
  louvers.push(piv);
}
// haste de comando com alça (acompanha a abertura dos vidros)
const ROD_D = 0.07, rod = new THREE.Group(); win.add(rod);
const rodX = BX2 - 0.05, rodTop = BY1 + LH * 2.5 + ROD_D, rodBot = BY1 + LH * 0.5 + ROD_D - 0.16;
boxMM(rodX - 0.004, rodX + 0.004, rodBot, rodTop, WZ - 0.004, WZ + 0.004, winBar, rod);
const rodLoop = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 16), winBar);
rodLoop.position.set(rodX, rodBot - 0.016, WZ); rodLoop.rotation.y = Math.PI / 2; prep(rodLoop); rod.add(rodLoop);
for (const m of win.children) if (m.material === winClear || m.material === winFrost) m.castShadow = false;
win.traverse((c) => { if (c.isMesh && c.material === winFrost) c.castShadow = false; });
let winOpen = true, winTilt = 1.15;
interactive(win, 'Abrir/fechar janela', () => { winOpen = !winOpen; });
function setLouvers(t) {
  for (const p of louvers) p.rotation.x = t;
  rod.position.set(0, ROD_D * Math.cos(t) - ROD_D, ROD_D * Math.sin(t));
}
setLouvers(winTilt);

/* ---------- porta (80 × 210 × 3,5, batente 7, abre para dentro) ---------- */
const DOOR_X1 = 2.22, DOOR_X2 = 3.02, DOOR_H = 2.10;
// batentes escuros
boxMM(2.15, DOOR_X1, 0, DOOR_H + 0.07, RD - 0.01, RD + T, M.door);
boxMM(DOOR_X2, RW, 0, DOOR_H + 0.07, RD - 0.01, RD + T, M.door);
boxMM(2.15, RW, DOOR_H, DOOR_H + 0.07, RD - 0.01, RD + T, M.door);
// folha: dobradiça junto à parede direita, gira para dentro do quarto
const doorPivot = new THREE.Group(); doorPivot.position.set(DOOR_X2, 0, RD + 0.02); scene.add(doorPivot);
boxMM(-0.80, 0, 0.005, DOOR_H - 0.005, -0.0175, 0.0175, M.door, doorPivot);
for (const s of [-1, 1]) { // maçaneta preta discreta a 1,00 m
  cyl(V(-0.72, 1.0, s * 0.0175), V(-0.72, 1.0, s * 0.06), 0.009, M.metal, doorPivot);
  box(0.12, 0.014, 0.018, M.metal, -0.67, 1.0, s * 0.06, doorPivot);
}
let doorOpen = true, doorAngle = -1.45;
interactive(doorPivot, 'Abrir/fechar porta', () => { doorOpen = !doorOpen; });
// corredor do lado de fora (apenas para a porta aberta não mostrar o vazio)
boxMM(1.9, 3.5, -0.001, 0, RD + T, RD + 1.4, M.floor, scene, false);
boxMM(1.9, 3.5, 0, H, RD + 1.4, RD + 1.5, M.hallWall);
boxMM(1.8, 1.9, 0, H, RD + T, RD + 1.4, M.hallWall);
boxMM(3.5, 3.6, 0, H, RD + T, RD + 1.4, M.hallWall);
boxMM(1.8, 3.6, H, H + 0.1, RD + T, RD + 1.5, M.ceiling);
const hallLight = new THREE.PointLight(0xffe6cc, 1.2, 0, 2); hallLight.position.set(2.7, 2.2, RD + 0.8); scene.add(hallLight);

/* =====================================================================
   Bancada principal — 195 × 70 × 74 (tampo 3 cm, face inferior 71)
   ===================================================================== */
const MD_Z = 0.70;
boxMM(MX0, RW, DESK_UNDER, DESK_TOP, 0, MD_Z, M.honeyX);
// Estrutura em metalon 5×3 preto: 183 × 55, recuos 6 laterais, 3 frente, 12 trás. Rodízios 5 cm.
const FX1 = MX0 + 0.06, FX2 = RW - 0.06, FZ1 = 0.12, FZ2 = MD_Z - 0.03, CAST = 0.05;
const PC_X1 = RW - 0.06 - 0.40; // perna interna do suporte do gabinete
const legXs = [FX1, PC_X1, FX2 - 0.05];
for (const x of legXs) for (const z of [FZ1, FZ2 - 0.03]) boxMM(x, x + 0.05, CAST, DESK_UNDER, z, z + 0.03, M.metal);
boxMM(FX1, FX2, DESK_UNDER - 0.05, DESK_UNDER, FZ2 - 0.03, FZ2, M.metal);   // travessa frontal
boxMM(FX1, FX2, DESK_UNDER - 0.05, DESK_UNDER, FZ1, FZ1 + 0.03, M.metal);   // travessa traseira
for (const x of legXs) boxMM(x, x + 0.05, DESK_UNDER - 0.05, DESK_UNDER, FZ1, FZ2, M.metal); // laterais/intermediária
// reforços (cantoneiras) nas junções
for (const x of [FX1 + 0.05, FX2 - 0.05]) for (const z of [FZ1 + 0.015, FZ2 - 0.015]) {
  const g = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.008, 0.08), M.metal);
  g.position.set(x + (x < 2 ? 0.04 : -0.04), DESK_UNDER - 0.054, z + (z < 0.3 ? 0.04 : -0.04)); g.rotation.y = Math.PI / 4; prep(g); scene.add(g);
}
// suporte integrado do gabinete: base de madeira 3 cm (topo a 10 cm) sobre travessas inferiores — só nessa região
boxMM(PC_X1, FX2, 0.05, 0.07, FZ1, FZ1 + 0.03, M.metal);
boxMM(PC_X1, FX2, 0.05, 0.07, FZ2 - 0.03, FZ2, M.metal);
boxMM(PC_X1 + 0.05, FX2 - 0.05, 0.07, 0.10, FZ1, FZ2, M.honeyX);
// rodízios industriais (5 cm, roda Ø4 × 2,5, com trava)
function caster(x, z, h = CAST, wheelR = 0.02, parent = scene) {
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.025, 18), M.plastic);
  wheel.rotation.z = Math.PI / 2; wheel.position.y = wheelR; g.add(wheel);
  box(0.03, 0.008, 0.035, M.metal, 0, h - 0.004, 0, g);
  box(0.004, h - wheelR, 0.03, M.metal, 0.016, (h + wheelR) / 2 - 0.004, 0, g);
  box(0.004, h - wheelR, 0.03, M.metal, -0.016, (h + wheelR) / 2 - 0.004, 0, g);
  box(0.012, 0.006, 0.02, flat(0x8a1d1d, 0.6), 0, wheelR * 2 + 0.003, 0.02, g); // trava
  prep(g); return g;
}
for (const x of legXs) for (const z of [FZ1, FZ2 - 0.03]) caster(x + 0.025, z + 0.015);

// Gaveteiro independente 40 × 55 × 65 (corpo 60 + rodízios 5), carvalho preto, cavas 15 × 2,5
const drawers = new THREE.Group(); scene.add(drawers);
const GX1 = FX1 + 0.05 + 0.01, GX2 = GX1 + 0.40, GZ1 = 0.12, GZ2 = GZ1 + 0.55;
boxMM(GX1, GX2, CAST, CAST + 0.60, GZ1, GZ2 - 0.018, M.blackOak, drawers);
const drawerIn = flat(0x2b2926, 0.8);
for (let i = 0; i < 4; i++) {
  const y1 = CAST + 0.02 + i * 0.145, y2 = y1 + 0.14;
  const dr = new THREE.Group(); drawers.add(dr);
  boxMM(GX1 + 0.002, GX2 - 0.002, y1, y2, GZ2 - 0.018, GZ2, M.blackOak, dr);
  boxMM((GX1 + GX2) / 2 - 0.075, (GX1 + GX2) / 2 + 0.075, y2 - 0.028, y2 - 0.003, GZ2 - 0.006, GZ2 + 0.0005, M.matte, dr, false);
  // caixa interna da gaveta (aparece ao abrir)
  const tz2 = GZ2 - 0.018, tz1 = tz2 - 0.46;
  boxMM(GX1 + 0.02, GX2 - 0.02, y1 + 0.01, y1 + 0.022, tz1, tz2, drawerIn, dr);
  boxMM(GX1 + 0.02, GX1 + 0.032, y1 + 0.01, y2 - 0.03, tz1, tz2, drawerIn, dr);
  boxMM(GX2 - 0.032, GX2 - 0.02, y1 + 0.01, y2 - 0.03, tz1, tz2, drawerIn, dr);
  boxMM(GX1 + 0.02, GX2 - 0.02, y1 + 0.01, y2 - 0.03, tz1, tz1 + 0.012, drawerIn, dr);
  toggler(dr, 'z', 0.33, 'Abrir/fechar gaveta');
}
for (const x of [GX1 + 0.04, GX2 - 0.04]) for (const z of [GZ1 + 0.05, GZ2 - 0.05]) caster(x, z, CAST, 0.02, drawers);
movable(wrapAtBase(drawers), 'gaveteiro', 'floor', 0.27);

// Gabinete 24 × 48 × 50 sobre a base (topo da base a 10 cm), frente para a cadeira, vidro voltado ao centro
const pc = new THREE.Group(); scene.add(pc);
const PCX = (PC_X1 + 0.05 + FX2 - 0.05) / 2, PCZ1 = 0.15, PCZ2 = PCZ1 + 0.48, PCY1 = 0.10, PCY2 = 0.60;
const PC_W = 0.24;
boxMM(PCX - PC_W / 2 + 0.004, PCX + PC_W / 2, PCY1, PCY2, PCZ1, PCZ2, M.plastic, pc);
// interior visível pelo vidro: placa-mãe, GPU, cooler
boxMM(PCX + 0.07, PCX + 0.08, PCY1 + 0.05, PCY2 - 0.04, PCZ1 + 0.05, PCZ2 - 0.12, flat(0x1d2126, 0.6), pc);
boxMM(PCX - 0.05, PCX + 0.07, PCY1 + 0.2, PCY1 + 0.25, PCZ1 + 0.06, PCZ2 - 0.06, flat(0x26282b, 0.4, { metalness: 0.5 }), pc);
cyl(V(PCX + 0.07, PCY2 - 0.15, PCZ1 + 0.2), V(PCX + 0.0, PCY2 - 0.15, PCZ1 + 0.2), 0.045, flat(0x202225, 0.5, { metalness: 0.5 }), pc);
const caseGlass = boxMM(PCX - PC_W / 2, PCX - PC_W / 2 + 0.004, PCY1 + 0.01, PCY2 - 0.01, PCZ1 + 0.01, PCZ2 - 0.01, M.caseGlass, pc, false);
// três ventoinhas frontais de 12 cm, azul discreto
const fanGeo = new THREE.TorusGeometry(0.056, 0.004, 8, 40);
for (const y of [0.19, 0.335, 0.48]) {
  const ring = new THREE.Mesh(fanGeo, M.fanBlue); ring.position.set(PCX, y, PCZ2 + 0.002); pc.add(ring);
  const hub = new THREE.Mesh(new THREE.CircleGeometry(0.02, 20), M.matte); hub.position.set(PCX, y, PCZ2 + 0.003); pc.add(hub);
}
boxMM(PCX - PC_W / 2 + 0.004, PCX + PC_W / 2, PCY1, PCY2, PCZ2, PCZ2 + 0.001, std({ color: 0x0a0a0b, roughness: 0.35, transparent: true, opacity: 0.55 }), pc, false);
const pcLight = new THREE.PointLight(0x3a6fe0, 0.12, 0.8, 2); pcLight.position.set(PCX, 0.35, PCZ2 + 0.08); scene.add(pcLight);
let pcOn = true;
interactive(pc, 'Ligar/desligar PC', () => { pcOn = !pcOn; M.fanBlue.emissiveIntensity = pcOn ? 1.4 : 0; pcLight.visible = pcOn; });

/* ---------- armários superiores 160 × 35 × 30 (195–230), 4 portas ---------- */
const CAB_X1 = MX0 + 0.35, CAB_Y1 = 1.95, CAB_Y2 = 2.30, CAB_D = 0.30;
{
  const CT = 0.018, CD = CAB_D - 0.018, cabIn = flat(0x262422, 0.85);
  boxMM(CAB_X1, RW, CAB_Y1, CAB_Y1 + CT, 0, CD, M.blackOak);           // base
  boxMM(CAB_X1, RW, CAB_Y2 - CT, CAB_Y2, 0, CD, M.blackOak);           // tampo
  boxMM(CAB_X1, CAB_X1 + CT, CAB_Y1, CAB_Y2, 0, CD, M.blackOak);       // lateral
  boxMM(RW - CT, RW, CAB_Y1, CAB_Y2, 0, CD, M.blackOak);
  boxMM(CAB_X1, RW, CAB_Y1, CAB_Y2, 0, 0.01, cabIn);                   // fundo
  const mid = CAB_X1 + 0.80; boxMM(mid - CT / 2, mid + CT / 2, CAB_Y1, CAB_Y2, 0, CD, M.blackOak);
  boxMM(CAB_X1 + CT, RW - CT, (CAB_Y1 + CAB_Y2) / 2 - 0.009, (CAB_Y1 + CAB_Y2) / 2 + 0.009, 0.01, CD - 0.01, M.blackOak); // prateleira interna
}
for (let i = 0; i < 4; i++) {
  const x1 = CAB_X1 + i * 0.40 + 0.0015, x2 = x1 + 0.397;
  const hinge = i % 2 === 0 ? x1 : x2;                  // dobradiças nas laterais de cada par
  const pv = new THREE.Group(); pv.position.set(hinge, 0, CAB_D); scene.add(pv);
  boxMM(x1 - hinge, x2 - hinge, CAB_Y1 + 0.0015, CAB_Y2 - 0.0015, -0.018, 0, M.blackOak, pv);
  const hx = (i % 2 === 0 ? x2 - 0.09 : x1 + 0.09) - hinge; // puxadores perto das juntas centrais de cada par
  boxMM(hx - 0.06, hx + 0.06, CAB_Y1 + 0.03, CAB_Y1 + 0.04, 0, 0.02, M.metal, pv);
  // abre 80°: as portas do meio dividem a mesma lateral (puxadores frente a frente) e a última fica junto à parede
  toggler(pv, 'ry', (i % 2 === 0 ? -1 : 1) * 80 * DEG, 'Abrir/fechar armário');
}

/* ---------- nicho suspenso esquerdo 35 × 95 × 30 (135–230), 3 compartimentos ---------- */
const NI_X1 = MX0, NI_X2 = MX0 + 0.35, NI_Y1 = 1.35, NI_Y2 = 2.30, NI_D = 0.30;
boxMM(NI_X1, NI_X1 + 0.018, NI_Y1, NI_Y2, 0, NI_D, M.blackOak);
boxMM(NI_X2 - 0.018, NI_X2, NI_Y1, NI_Y2, 0, NI_D, M.blackOak);
const nicheShelves = [NI_Y1, NI_Y1 + 0.31, NI_Y1 + 0.62, NI_Y2 - 0.03];
for (const y of nicheShelves) boxMM(NI_X1 + 0.018, NI_X2 - 0.018, y, y + 0.03, 0, NI_D, M.honeyX);

/* ---------- prateleira principal 160 × 25 × 3 (topo a 138) ---------- */
boxMM(CAB_X1, RW, 1.35, 1.38, 0, 0.25, M.honeyX);

/* =====================================================================
   Monitores (Alienware AW3425DW QD-OLED curvo 1800R + 2× Dell U2724D a 42°) e braços ELG F80N
   ===================================================================== */
const monitors = [];
const MON_CY = 1.0608;
// Logotipos desenhados em canvas (traseira e moldura)
function logoTex(draw, w = 512, h = 256) {
  const t = canvasTex(w, h, (ctx) => { ctx.clearRect(0, 0, w, h); draw(ctx, w, h); });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function alienHead(ctx, cx, cy, s, col) {
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(cx, cy - s); ctx.bezierCurveTo(cx + s * 0.95, cy - s, cx + s * 0.85, cy + s * 0.15, cx, cy + s);
  ctx.bezierCurveTo(cx - s * 0.85, cy + s * 0.15, cx - s * 0.95, cy - s, cx, cy - s); ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  for (const sg of [-1, 1]) { ctx.save(); ctx.translate(cx + sg * s * 0.33, cy + s * 0.05); ctx.rotate(sg * 0.55); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.27, s * 0.12, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  ctx.globalCompositeOperation = 'source-over';
}
const texAW34 = logoTex((ctx, w, h) => {  // "34" + cabeça alien em relevo (sem iluminação AlienFX)
  ctx.fillStyle = '#3a3c41'; ctx.font = 'bold 200px Arial, sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText('34', 20, h / 2 + 8);
  alienHead(ctx, 400, h / 2, 90, '#3a3c41');
});
const texAWfront = logoTex((ctx, w, h) => alienHead(ctx, w / 2, h / 2, 100, '#55575c'));
const texDell = logoTex((ctx, w, h) => {
  ctx.strokeStyle = ctx.fillStyle = '#8b8e93'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 110, 0, Math.PI * 2); ctx.stroke();
  ctx.font = 'bold 74px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('DELL', w / 2, h / 2 + 3);
});
const texDellBack = logoTex((ctx, w, h) => {
  ctx.strokeStyle = ctx.fillStyle = '#7d8086'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 110, 0, Math.PI * 2); ctx.stroke();
  ctx.font = 'bold 74px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('DELL', w / 2, h / 2 + 3);
});
const decal = (tex) => std({ map: tex, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

/*
  Modelo genérico com medidas reais:
  w × h × depth (sem suporte), área ativa sw × sh, bordas (top/bottom), espessura da borda do chassi (shellD),
  corcunda traseira (hump) até a profundidade total, curvatura R (0 = plano)
*/
function makeMonitor({ w, h, depth, R = 0, tex, sw, sh, top, shellD, hump, frontMat, backMat, edgeMat = backMat, glossy = 0.15 }) {
  const g = new THREE.Group();
  const segs = R ? 96 : 1;
  const zAt = (x) => (R ? R - Math.sqrt(R * R - x * x) : 0);   // avanço da curva em x
  // As medidas do fabricante são retas (corda): converte em comprimento de arco antes de curvar,
  // e a profundidade total inclui a flecha da curva (bordas à frente do centro).
  // a largura máxima é a das quinas traseiras do chassi (raio R + shellD)
  const halfA = R ? Math.asin(w / 2 / (R + shellD)) : 0;
  const arc = (c) => (!R ? c : c === w ? 2 * R * halfA : 2 * R * Math.asin(c / (2 * R)));
  const sag = R ? R - R * Math.cos(halfA) : 0;
  const backZ = sag - depth + 0.003;                          // traseira da corcunda (a placa VESA de 3 mm completa a profundidade)
  // chassi fino: frente preta, laterais/traseira na cor do modelo
  const panelGeo = new THREE.BoxGeometry(arc(w), h, shellD, segs, 1, 1); panelGeo.translate(0, 0, -shellD / 2);
  if (R) bend(panelGeo, R);
  g.add(new THREE.Mesh(panelGeo, [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat]));
  // tela (área ativa real) deslocada conforme as bordas superior/inferior
  const scrY = h / 2 - top - sh / 2;
  const scrGeo = new THREE.PlaneGeometry(arc(sw), sh, segs, 1); scrGeo.translate(0, scrY, 0.0007);
  if (R) bend(scrGeo, R);
  const mat = screenMat(tex); mat.roughness = glossy;
  const scr = new THREE.Mesh(scrGeo, mat); g.add(scr);
  // corcunda traseira em dois degraus (afinando para as bordas) até a profundidade total
  const hd = -backZ - shellD;
  rbox(hump.w * 1.32, hump.h * 1.12, hd * 0.42, Math.min(0.02, hd * 0.2), backMat, 0, hump.y, -shellD - hd * 0.21, g);
  rbox(hump.w, hump.h, hd, Math.min(0.03, hd * 0.45), backMat, 0, hump.y, -shellD - hd / 2, g);
  // VESA 100 × 100 com 4 parafusos
  box(0.115, 0.115, 0.003, flat(0x202124, 0.6, { metalness: 0.5 }), 0, hump.y, backZ - 0.0015, g);
  g.userData.edgeZ = sag;
  for (const sx of [-0.05, 0.05]) for (const sy of [-0.05, 0.05]) cyl(V(sx, hump.y + sy, backZ - 0.003), V(sx, hump.y + sy, backZ - 0.006), 0.004, M.metal, g, 8);
  // conectores voltados para baixo na base da corcunda
  for (let i = 0; i < 5; i++) box(0.014, 0.004, 0.009, flat(0x0a0a0a, 0.6), -0.05 + i * 0.022, hump.y - hump.h / 2 - 0.002, -shellD - hd * 0.55, g);
  const light = new THREE.RectAreaLight(0xbfcfff, R ? 0.55 : 0.4, sw, sh);
  light.rotation.y = Math.PI; light.position.set(0, scrY, 0.03); g.add(light);
  prep(g); scr.castShadow = false;
  monitors.push({ group: g, mat, light });
  g.userData.backZ = backZ;
  return { g, zAt, scrY };
}
function addDecal(g, tex, w, h, x, y, z, back = false, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), decal(tex));
  m.position.set(x, y, z); m.rotation.y = (back ? Math.PI : 0) + ry; g.add(m); return m;
}

// Central: Alienware AW3425DW — 34" QD-OLED 3440×1440 240 Hz, curvatura 1800R
// sem suporte: 805,45 × 360,85 × 132,46 mm; área ativa ≈ 799,8 × 334,8 mm; bordas finas em 3 lados e "queixo" inferior
const C_W = 0.80545, C_H = 0.36085, C_D = 0.13246, C_R = 1.8, C_X = MX0 + 0.975;
let C_Z = 0.015; // ajustado logo abaixo: traseira (VESA) a 1,5 cm da parede
const AW_BACK = flat(0x1c1d21, 0.42, { metalness: 0.15 });   // "Dark Side of the Moon"
const aw = makeMonitor({ w: C_W, h: C_H, depth: C_D, R: C_R, tex: texLand, sw: 0.7998, sh: 0.3348, top: 0.0062,
  shellD: 0.016, hump: { w: 0.42, h: 0.25, y: -0.03 }, frontMat: flat(0x0b0b0c, 0.55), backMat: AW_BACK, glossy: 0.08 });
const mCenter = aw.g;
// "34" e cabeça alien em relevo na traseira (lado esquerdo superior), alien no queixo frontal
addDecal(mCenter, texAW34, 0.16, 0.08, 0.22, 0.095, -0.016 + aw.zAt(0.22) - 0.0008, true, Math.atan(0.22 / C_R));
addDecal(mCenter, texAWfront, 0.024, 0.012, 0.36, -C_H / 2 + 0.0105, aw.zAt(0.36) + 0.0009, false, -Math.atan(0.36 / C_R));
C_Z = 0.015 - (mCenter.userData.backZ - 0.003);
mCenter.position.set(C_X, MON_CY, C_Z); scene.add(mCenter);
const cEdgeX = C_W / 2, cEdgeZ = C_Z + mCenter.userData.edgeZ; // borda externa real (805,45 de largura)
// Laterais: Dell UltraSharp 27 U2724D — 2560×1440 IPS Black 120 Hz
// sem suporte: 612,24 × 352,51 × 50,12 mm; área ativa 596,74 × 335,66 mm; giradas 42° para dentro
const S_W = 0.61224, S_H = 0.35251, S_D = 0.05012, ROT = 42 * DEG, GAP = 0.012;
const DELL_SILVER = flat(0xc3c6ca, 0.38, { metalness: 0.55 });
function sideMonitor(sign, tex) { // sign -1 esquerda, +1 direita
  const { g: m } = makeMonitor({ w: S_W, h: S_H, depth: S_D, tex, sw: 0.59674, sh: 0.33566, top: 0.0075,
    shellD: 0.014, hump: { w: 0.40, h: 0.23, y: -0.02 }, frontMat: flat(0x101012, 0.5), backMat: DELL_SILVER, edgeMat: DELL_SILVER, glossy: 0.38 });
  addDecal(m, texDell, 0.026, 0.013, 0, -S_H / 2 + 0.0047, 0.0009);                 // logo Dell na borda inferior
  addDecal(m, texDellBack, 0.09, 0.045, 0, 0.13, -0.0145, true);                  // logo na traseira, acima da corcunda
  // joystick de menu atrás, canto inferior direito
  cyl(V(S_W / 2 - 0.06, -S_H / 2 + 0.03, -0.014), V(S_W / 2 - 0.06, -S_H / 2 + 0.03, -0.022), 0.005, flat(0x2a2a2a, 0.5), m, 10);
  const inner = V(C_X + sign * (cEdgeX + GAP), MON_CY, cEdgeZ);
  const theta = -sign * ROT;                       // esquerda gira +42° (olha para a direita/usuário)
  const ax = V(Math.cos(theta), 0, -Math.sin(theta)); // eixo local +x no mundo
  const center = inner.clone().addScaledVector(ax, sign * S_W / 2);
  m.position.copy(center); m.rotation.y = theta; scene.add(m);
  return m;
}
const mLeft = sideMonitor(-1, texCode);
const mRight = sideMonitor(1, texDash);
// webcam 9 × 4 × 4 no centro superior do monitor principal
rbox(0.09, 0.04, 0.04, 0.012, M.plastic, C_X, MON_CY + C_H / 2 + 0.02, C_Z - 0.01);
// braços articulados (morsas na borda traseira do tampo: 39, 97,5 e 156 cm)
function monitorArm(clampX, mon) {
  const back = mon.localToWorld(V(0, -0.02, mon.userData.backZ - 0.006));
  const base = V(clampX, DESK_TOP, 0.035);
  box(0.07, 0.012, 0.09, M.metal, clampX, DESK_TOP + 0.006, 0.045);           // morsa (topo)
  box(0.07, 0.06, 0.012, M.metal, clampX, DESK_TOP - 0.03, 0.006);              // morsa (atrás)
  box(0.07, 0.012, 0.07, M.metal, clampX, DESK_UNDER - 0.006, 0.04);          // morsa (baixo)
  const post = V(clampX, DESK_TOP + 0.10, 0.035);
  cyl(base, post, 0.018, M.metal);
  const elbow = V((clampX + back.x) / 2, back.y - 0.10, Math.max(0.04, (0.035 + back.z) / 2));
  cyl(post, elbow, 0.016, M.metal); cyl(elbow, back, 0.014, M.metal);
  for (const p of [post, elbow]) { const j = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), M.metal); j.position.copy(p); prep(j); scene.add(j); }
  // cabo descendo pela traseira até o gabinete
  tube([back.clone().add(V(0, -0.05, -0.01)), V(back.x, DESK_TOP + 0.02, 0.02), V(back.x, DESK_UNDER - 0.03, 0.03), V(PCX - 0.05, 0.4, 0.14)], 0.0035, M.cable);
}
scene.updateMatrixWorld(true);
monitorArm(MX0 + 0.39, mLeft);
monitorArm(C_X, mCenter);
monitorArm(MX0 + 1.56, mRight);
let monitorsOn = true;
const toggleMonitors = () => { monitorsOn = !monitorsOn; monitors.forEach((m) => { m.mat.emissiveIntensity = monitorsOn ? 0.8 : 0; m.light.visible = monitorsOn; }); };
monitors.forEach((m) => interactive(m.group, 'Ligar/desligar monitores', toggleMonitors));

/* ---------- periféricos ---------- */
const mousepad = boxMM(C_X - 0.45, C_X + 0.45, DESK_TOP, DESK_TOP + 0.004, MD_Z - 0.42, MD_Z - 0.02, M.matte, scene, false); // mousepad 90×40
const kb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.15), [M.plastic, M.plastic, M.keyboard, M.plastic, M.plastic, M.plastic]);
kb.position.set(C_X, DESK_TOP + 0.004 + 0.02, MD_Z - 0.16); kb.rotation.x = 0.05; prep(kb); scene.add(kb);
const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 14), M.plastic);
mouse.scale.set(0.07, 0.045, 0.13); mouse.position.set(C_X + 0.30, DESK_TOP + 0.004 + 0.0225, MD_Z - 0.16); prep(mouse); scene.add(mouse);
movable(wrapAtBase(mousepad), 'mousepad', 'surface', 0.2);
movable(wrapAtBase(kb), 'teclado', 'surface', 0.12);
movable(wrapAtBase(mouse), 'mouse', 'surface', 0.05);

/* =====================================================================
   Bancada de estudos — 170 × 55 × 74 na parede esquerda (z 1,14 a 2,84)
   ===================================================================== */
const SD_X2 = 0.55, SD_Z1 = NZ, SD_Z2 = NZ + 1.70;
boxMM(0, SD_X2, DESK_UNDER, DESK_TOP, SD_Z1, SD_Z2, M.honeyZ);
// estrutura 164 × 49, recuo 3: pés em quadro retangular nas extremidades, travessas superiores, sem barra inferior no vão das pernas
const SX1 = 0.03, SX2 = SD_X2 - 0.03, SZ1 = SD_Z1 + 0.03, SZ2 = SD_Z2 - 0.03;
for (const z of [SZ1, SZ2 - 0.05]) {
  for (const x of [SX1, SX2 - 0.03]) boxMM(x, x + 0.03, 0, DESK_UNDER, z, z + 0.05, M.metal);
  boxMM(SX1, SX2, 0, 0.03, z, z + 0.05, M.metal);                  // base do quadro (só na lateral)
  boxMM(SX1, SX2, DESK_UNDER - 0.03, DESK_UNDER, z, z + 0.05, M.metal);
}
boxMM(SX1, SX1 + 0.03, DESK_UNDER - 0.05, DESK_UNDER, SZ1, SZ2, M.metal);
boxMM(SX2 - 0.03, SX2, DESK_UNDER - 0.05, DESK_UNDER, SZ1, SZ2, M.metal);

/* ---------- nicho de canto em zigue-zague (4 níveis, 104–210) ---------- */
const ZZ = new THREE.Group(); scene.add(ZZ);
const ZZ_Y = [1.04, 1.30, 1.56, 1.82], ZZ_TOP = 2.10, ZT = 0.018;
// Uma "fita" contínua em Z: prateleira → painel vertical encostado numa parede → prateleira → painel na outra parede…
// Os compartimentos ficam abertos para o quarto; o último painel sobe até 2,10 (como no modelo de referência).
ZZ_Y.forEach((y, i) => {
  const onStudyWall = i % 2 === 0;               // painel acima desta prateleira: parede de estudos (x=0) ou parede inferior (z=RD)
  if (onStudyWall) boxMM(0, 0.25, y, y + ZT, RD - 0.30, RD, M.blackOak, ZZ);   // 30 ao longo da parede de estudos × 25
  else boxMM(0, 0.30, y, y + ZT, RD - 0.25, RD, M.blackOak, ZZ);               // 30 ao longo da parede inferior × 25
  const yTop = i < 3 ? ZZ_Y[i + 1] : ZZ_TOP;
  if (onStudyWall) boxMM(0, ZT, y + ZT, yTop, RD - 0.30, RD, M.blackOak, ZZ);
  else boxMM(0, 0.30, y + ZT, yTop, RD - ZT, RD, M.blackOak, ZZ);
});

/* ---------- pegboard 90 × 55 (104–159), 2 cm da parede ---------- */
const PB_Z1 = RD - 1.35, PB_Z2 = RD - 0.45, PB_Y1 = 1.04, PB_Y2 = 1.59, PB_X = 0.02;
const pegMat = std({ map: pegTex, roughness: 0.75, metalness: 0.2 });
boxMM(PB_X, PB_X + 0.018, PB_Y1, PB_Y2, PB_Z1, PB_Z2, [M.metal, M.metal, M.metal, M.metal, M.metal, M.metal].map((m, i) => (i === 0 ? pegMat : m)));
const PBF = PB_X + 0.018; // face frontal
// prateleira acoplada 40 × 12 × 2 (região superior)
boxMM(PBF, PBF + 0.12, 1.49, 1.51, PB_Z2 - 0.42, PB_Z2 - 0.02, M.metal);
// porta-canetas 8×8×10 (três)
function penCup(x, y, z, parent = scene, w = 0.08, h = 0.10) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  boxMM(-w / 2, w / 2, 0, h, -w / 2, w / 2, M.potBlack, g);
  const cols = [0x2b2b2b, 0x1f4fa8, 0xb03a2e, 0x3a3a3a, 0x888888];
  cols.forEach((c, i) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.15, 6), flat(c, 0.5));
    p.position.set(rr(-0.02, 0.02), h + 0.02, rr(-0.02, 0.02)); p.rotation.set(rr(-0.15, 0.15), 0, rr(-0.15, 0.15)); g.add(p);
  });
  prep(g); return g;
}
[PB_Z2 - 0.12, PB_Z2 - 0.22, PB_Z2 - 0.32].forEach((z, i) => movable(penCup(PBF + 0.045, 1.10, z), 'copo' + i, 'surface', 0.05));
// suporte de headset 5×8×5 + headset 19 × 9 × 21
const HS_Z = PB_Z1 + 0.33, HS_Y = 1.46;
boxMM(PBF, PBF + 0.08, HS_Y - 0.025, HS_Y + 0.025, HS_Z - 0.025, HS_Z + 0.025, M.metal);
const headset = new THREE.Group(); headset.position.set(PBF + 0.06, HS_Y - 0.07, HS_Z); headset.rotation.y = Math.PI / 2; scene.add(headset);
const band = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 10, 30, Math.PI), M.plastic); band.rotation.z = 0; headset.add(band);
for (const s of [-1, 1]) {
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.045, 24), M.plastic);
  cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.085, -0.09, 0); headset.add(cup);
  cyl(V(s * 0.085, 0, 0), V(s * 0.085, -0.07, 0), 0.006, M.metal, headset);
}
prep(headset);
movable(wrapAtBase(headset), 'headset', 'surface', 0.1);
// prancheta 23 × 32 × 1 e notas adesivas 7,5 × 7,5
const CLIP_Z = PB_Z1 + 0.14;
boxMM(PBF + 0.003, PBF + 0.013, 1.12, 1.44, CLIP_Z - 0.115, CLIP_Z + 0.115, flat(0x6b4a2d, 0.7));
boxMM(PBF + 0.013, PBF + 0.015, 1.13, 1.38, CLIP_Z - 0.1, CLIP_Z + 0.1, M.paper);
boxMM(PBF + 0.013, PBF + 0.025, 1.41, 1.44, CLIP_Z - 0.04, CLIP_Z + 0.04, M.metal);
for (const [z, y, r] of [[PB_Z2 - 0.2, 1.33, 0.04], [PB_Z2 - 0.3, 1.31, -0.06]]) {
  const n = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.075), M.sticky);
  n.rotation.set(0, Math.PI / 2, r); n.position.set(PBF + 0.001, y, z); scene.add(n);
}

/* ---------- objetos da bancada de estudos ---------- */
// notebook 15,6" aberto (36 × 25 × 2), centralizado
const laptop = new THREE.Group(); laptop.position.set(0.29, DESK_TOP, 1.99); laptop.rotation.y = Math.PI / 2; scene.add(laptop);
rbox(0.36, 0.012, 0.25, 0.004, flat(0x2a2b2e, 0.4, { metalness: 0.5 }), 0, 0.006, 0, laptop);
boxMM(-0.15, 0.15, 0.012, 0.0125, -0.1, 0.02, flat(0x151517, 0.6), laptop, false);
const lid = new THREE.Group(); lid.position.set(0, 0.012, -0.125); lid.rotation.x = -0.32; laptop.add(lid);
rbox(0.36, 0.24, 0.008, 0.004, flat(0x2a2b2e, 0.4, { metalness: 0.5 }), 0, 0.12, 0, lid);
const lapScr = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.205), screenMat(texLaptop, 0.6)); lapScr.position.set(0, 0.125, 0.0045); lid.add(lapScr);
prep(laptop); lapScr.castShadow = false;
toggler(lid, 'rx', Math.PI / 2 - 0.03 + 0.32, 'Abrir/fechar notebook', laptop);
movable(wrapAtBase(laptop), 'notebook', 'surface', 0.18);
// caderno 21 × 30 × 2
{ const cad = boxMM(0.12, 0.42, DESK_TOP, DESK_TOP + 0.02, 1.48, 1.69, flat(0x1d1f22, 0.8)); cad.rotation.y = 0.06; movable(wrapAtBase(cad), 'caderno', 'surface', 0.15); }
// garrafa Ø8 × 26
const bottle = new THREE.Group(); bottle.position.set(0.12, DESK_TOP, 1.31); scene.add(bottle);
cyl(V(0, 0, 0), V(0, 0.22, 0), 0.04, flat(0x141414, 0.45, { metalness: 0.4 }), bottle, 24);
cyl(V(0, 0.22, 0), V(0, 0.26, 0), 0.03, M.plastic, bottle, 20);
movable(bottle, 'garrafa', 'surface', 0.04);
// porta-canetas de mesa Ø9 × 12
const dCup = new THREE.Group(); dCup.position.set(0.10, DESK_TOP, 2.40); scene.add(dCup);
cyl(V(0, 0, 0), V(0, 0.12, 0), 0.045, M.potBlack, dCup, 24);
[0x1f4fa8, 0x2b2b2b, 0xb03a2e, 0x555555].forEach((c, i) => {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.15, 6), flat(c, 0.5));
  const a = i * 1.6; p.position.set(Math.cos(a) * 0.015, 0.13, Math.sin(a) * 0.015); p.rotation.set(Math.sin(a) * 0.15, 0, Math.cos(a) * 0.15); dCup.add(p);
});
prep(dCup);
movable(dCup, 'portacanetas', 'surface', 0.05);

// luminária articulada preta (base Ø15, braços 25+25, cúpula Ø12, 3000 K) na região esquerda
const lamp = new THREE.Group(); lamp.position.set(0.12, DESK_TOP, 2.62); lamp.rotation.y = 0.5; scene.add(lamp);
cyl(V(0, 0, 0), V(0, 0.018, 0), 0.075, M.metal, lamp, 28);
const lp1 = V(0, 0.018, 0), lp2 = V(0.03, 0.018 + 0.248, 0), lp3 = V(0.28, 0.30, 0);
cyl(lp1, lp2, 0.007, M.metal, lamp); cyl(lp2, lp3, 0.007, M.metal, lamp);
const jnt = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 8), M.metal); jnt.position.copy(lp2); lamp.add(jnt);
const shadeDir = V(0.35, -1, 0).normalize();
const shade = new THREE.Group(); shade.position.copy(lp3); shade.quaternion.setFromUnitVectors(V(0, -1, 0), shadeDir); lamp.add(shade);
const shadeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.06, 0.11, 28, 1, true), Object.assign(M.metal.clone(), { side: THREE.DoubleSide }));
shadeMesh.position.y = -0.045; shade.add(shadeMesh);
const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 10), M.bulb); lampBulb.position.y = -0.06; shade.add(lampBulb);
prep(lamp); lampBulb.castShadow = false;
const lampLight = new THREE.SpotLight(0xffd7ae, 3.2, 3, 0.75, 0.75, 2);
lampLight.position.set(0, -0.075, 0); shade.add(lampLight);
const lampTarget = new THREE.Object3D(); lampTarget.position.set(0, -1, 0); shade.add(lampTarget); lampLight.target = lampTarget;
lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.0008; lampLight.shadow.camera.near = 0.03;
let lampOn = true;
movable(wrapAtBase(lamp), 'luminaria', 'surface', 0.1);
interactive(lamp, 'Acender/apagar luminária', () => { lampOn = !lampOn; lampLight.visible = lampOn; M.bulb.emissiveIntensity = lampOn ? 2.2 : 0; });

/* =====================================================================
   Decoração: livros, caixas e plantas (poucos objetos)
   ===================================================================== */
const bookCols = [0x1e1e1e, 0x2b2b2b, 0x6d6d6d, 0xdedbd6, 0x141414, 0x9a9a9a];
function books(x0, y, z, n, maxW, dir = 1, lean = false) {
  let x = x0; const out = [];
  for (let i = 0; i < n; i++) {
    const t = rr(0.02, 0.05), h = rr(0.22, 0.28), d = rr(0.15, 0.22);
    if ((x - x0) * dir + t > maxW) break;
    const b = box(t, h, d, flat(bookCols[Math.floor(rand() * bookCols.length)], rr(0.6, 0.85)), x + dir * t / 2, y + h / 2, z + d / 2);
    if (lean && i === n - 1) { b.rotation.z = -dir * 0.18; b.position.x += dir * 0.02; }
    x += dir * (t + 0.001); out.push(b);
  }
  return out;
}
let boxN = 0;
function storageBox(x, y, z) {
  const a = boxMM(x - 0.14, x + 0.14, y, y + 0.15, z - 0.10, z + 0.10, flat(0x1a1a1a, 0.7));
  const b = boxMM(x - 0.141, x + 0.141, y + 0.135, y + 0.15, z - 0.101, z + 0.101, flat(0x1f1f1f, 0.65));
  movable(wrapAtBase([a, b]), 'caixa' + boxN++, 'surface', 0.15);
}
// prateleira principal: livros, duas caixas e planta (vaso 20 × 18, total 35) — assimétrico
books(CAB_X1 + 0.02, 1.38, 0.02, 7, 0.26, 1, true).forEach((b, i) => movable(wrapAtBase(b), 'livro' + i, 'surface', 0.06));
storageBox(CAB_X1 + 0.52, 1.38, 0.13);
storageBox(RW - 0.20, 1.38, 0.13);
// nicho: livros no compartimento inferior
books(NI_X1 + 0.02, nicheShelves[0] + 0.03, 0.03, 6, 0.27, 1, true);

// planta procedural (folhas instanciadas) — usada para a pendente e as pequenas
function leafGeo(heart) {
  const s = new THREE.Shape(); s.moveTo(0, 0);
  if (heart) { s.bezierCurveTo(0.6, -0.05, 0.55, 0.6, 0, 1); s.bezierCurveTo(-0.55, 0.6, -0.6, -0.05, 0, 0); }
  else { s.quadraticCurveTo(0.42, 0.35, 0, 1); s.quadraticCurveTo(-0.42, 0.35, 0, 0); }
  const g = new THREE.ShapeGeometry(s, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -Math.abs(x) * 0.35 + y * y * 0.18); }
  g.computeVertexNormals(); return g;
}
const LEAF = leafGeo(false), HEART = leafGeo(true);
function makePlant({ potR, potH, potMat = M.potBlack, count = 30, size = 0.08, height = 0.12, spread = 1, trailing = 0, trailLen = 0.45, heart = false }) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(potR, potR * 0.82, potH, 28), potMat); pot.position.y = potH / 2; g.add(pot);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(potR * 0.92, 24), M.soil); soil.rotation.x = -Math.PI / 2; soil.position.y = potH - 0.012; g.add(soil);
  const per = Math.round(trailLen / 0.035), total = count + trailing * per;
  const inst = new THREE.InstancedMesh(heart ? HEART : LEAF, M.leaf, total);
  const d = new THREE.Object3D(); d.rotation.order = 'YXZ';
  const col = new THREE.Color(); let k = 0;
  const put = (pos, yaw, tilt, s) => {
    d.position.copy(pos); d.rotation.set(tilt, yaw, rr(-0.3, 0.3)); d.scale.setScalar(s); d.updateMatrix();
    inst.setMatrixAt(k, d.matrix); col.setHSL(rr(0.24, 0.31), rr(0.45, 0.6), rr(0.22, 0.36)); inst.setColorAt(k, col); k++;
  };
  for (let i = 0; i < count; i++) {
    const yaw = rand() * Math.PI * 2, t = Math.pow(rand(), 0.8), y = potH + t * height;
    const r = rand() * potR * 0.5 + t * height * 0.25 * spread;
    const p = V(Math.sin(yaw) * r, y - 0.02, Math.cos(yaw) * r);
    if (t > 0.1) cyl(V(Math.sin(yaw) * r * 0.2, potH - 0.01, Math.cos(yaw) * r * 0.2), p, 0.0025, M.stem, g, 4);
    put(p, yaw, rr(0.25, 1.3) * spread * (0.6 + t * 0.4), size * rr(0.65, 1.2));
  }
  for (let s = 0; s < trailing; s++) {
    // folhas pendentes concentradas para a frente (+z)
    const yaw = rr(-1.3, 1.3), dir = V(Math.sin(yaw), 0, Math.cos(yaw)), len = trailLen * rr(0.6, 1);
    const pts = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6, out = potR * 0.9 + Math.min(t, 0.2) * 0.18;
      pts.push(V(dir.x * out + rr(-0.015, 0.015), potH - t * len, dir.z * out + rr(-0.015, 0.015)));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.002, 4), M.stem));
    for (let j = 0; j < per; j++) { const t = (j + 0.5) / per; put(curve.getPoint(t), yaw + rr(-1.2, 1.2), rr(1.5, 2.5), size * rr(0.6, 1) * (1 - t * 0.35)); }
  }
  inst.count = k; inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  g.add(inst); prep(g); return g;
}
function place(obj, x, y, z, ry = 0) { obj.position.set(x, y, z); obj.rotation.y = ry; scene.add(obj); return obj; }
// planta pendente do nicho: vaso 18 × 16, folhas pendentes ~45 cm (compartimento superior)
movable(place(makePlant({ potR: 0.09, potH: 0.16, potMat: M.potGray, count: 26, size: 0.065, height: 0.05, spread: 1.2, trailing: 8, trailLen: 0.45, heart: true }),
  (NI_X1 + NI_X2) / 2, nicheShelves[2] + 0.03, 0.16), 'plantaPendente', 'surface', 0.1);
// planta pequena da bancada de estudos: vaso Ø12, total ~20–22
movable(place(makePlant({ potR: 0.06, potH: 0.12, count: 26, size: 0.07, height: 0.07 }), 0.11, DESK_TOP, 1.20), 'plantaEstudos', 'surface', 0.07);

/* ---------- modelos 3D reais do Poly Haven ---------- */
const phUrlMap = {};
manager.setURLModifier((url) => phUrlMap[url] || url);
const gltfLoader = new GLTFLoader(manager);
const modelCache = {};
async function fetchModel(id) {
  const files = await (await fetch('https://api.polyhaven.com/files/' + id)).json();
  const g = files.gltf['1k'].gltf, dir = g.url.slice(0, g.url.lastIndexOf('/') + 1);
  for (const [rel, info] of Object.entries(g.include)) phUrlMap[dir + rel] = info.url;
  return new Promise((res, rej) => gltfLoader.load(g.url, (gl) => res(gl.scene), undefined, rej));
}
const loadModel = (id) => (modelCache[id] ??= fetchModel(id)).then((m) => m.clone(true));
async function putModel(id, { x, y, z, height, rotY = 0 }) {
  const m = await loadModel(id);
  const b = new THREE.Box3().setFromObject(m), size = b.getSize(V(0, 0, 0));
  m.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  const wrap = new THREE.Group(); wrap.add(m); wrap.scale.setScalar(height / size.y);
  wrap.position.set(x, y, z); wrap.rotation.y = rotY;
  m.traverse((c) => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; } });
  scene.add(wrap); shadowsDirty = true; return wrap;
}
const modelJobs = [
  putModel('potted_plant_02', { x: CAB_X1 + 0.95, y: 1.38, z: 0.12, height: 0.35 }).then((w) => movable(w, 'plantaPrateleira', 'surface', 0.1)), // planta da prateleira (35)
  putModel('potted_plant_04', { x: (NI_X1 + NI_X2) / 2, y: nicheShelves[1] + 0.03, z: 0.15, height: 0.20 }).then((w) => movable(w, 'plantaNicho', 'surface', 0.07)), // planta pequena do nicho
].map((p) => p.catch((e) => console.warn('Modelo não carregou:', e)));

/* =====================================================================
   Cadeiras ergonômicas (pretas, encosto mesh)
   ===================================================================== */
function makeChair({ base, seatW, seatD, backW, backH, total, headrest }) {
  const g = new THREE.Group();
  const SEAT = 0.44, ST = 0.07, casterR = 0.03, legR = base / 2 - casterR;
  const hub = V(0, 0.1, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, end = V(Math.cos(a) * legR, 0.075, Math.sin(a) * legR);
    cyl(hub, end, 0.017, M.chairBlack, g, 8);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(casterR, casterR, 0.025, 16), M.plastic);
    c.rotation.z = Math.PI / 2; c.rotation.y = a; c.position.set(end.x, casterR, end.z); g.add(c);
    cyl(end, V(end.x, casterR + 0.012, end.z), 0.008, M.plastic, g, 6);
  }
  cyl(V(0, 0.07, 0), V(0, 0.13, 0), 0.045, M.chairBlack, g);
  cyl(V(0, 0.1, 0), V(0, SEAT - ST - 0.02, 0), 0.022, flat(0x2a2a2a, 0.35, { metalness: 0.6 }), g);
  cyl(V(0, 0.1, 0), V(0, 0.27, 0), 0.032, M.chairBlack, g);
  box(0.24, 0.05, 0.24, M.chairBlack, 0, SEAT - ST - 0.025, 0.02, g);
  rbox(seatW, ST, seatD, 0.03, M.chairBlack, 0, SEAT - ST / 2, 0, g);
  const backY1 = SEAT + 0.05, backTop = headrest ? total - 0.15 + 0.03 : total;
  const bh = Math.min(backH, backTop - backY1);
  cyl(V(0, SEAT - 0.05, seatD / 2 - 0.08), V(0, backY1 + 0.08, seatD / 2 + 0.03), 0.022, M.chairBlack, g);
  const back = new THREE.Group(); back.position.set(0, backY1 + bh / 2, seatD / 2 + 0.03); back.rotation.x = 0.1; g.add(back);
  rbox(backW, 0.035, 0.035, 0.012, M.chairBlack, 0, bh / 2, 0, back);
  rbox(backW - 0.04, 0.035, 0.035, 0.012, M.chairBlack, 0, -bh / 2, 0, back);
  rbox(0.035, bh, 0.035, 0.012, M.chairBlack, -backW / 2, 0, 0, back);
  rbox(0.035, bh, 0.035, 0.012, M.chairBlack, backW / 2, 0, 0, back);
  back.add(new THREE.Mesh(new THREE.PlaneGeometry(backW - 0.03, bh - 0.03), M.mesh));
  rbox(backW * 0.75, 0.06, 0.03, 0.01, M.chairBlack, 0, -bh * 0.2, -0.015, back); // apoio lombar
  if (headrest) {
    cyl(V(0, bh / 2, 0.005), V(0, bh / 2 + 0.06, 0.015), 0.012, M.chairBlack, back);
    rbox(0.28, 0.15, 0.04, 0.02, M.chairBlack, 0, bh / 2 + 0.06 + 0.075 - 0.03, 0.02, back);
  }
  for (const s of [-1, 1]) {
    const ax = s * (seatW / 2 + 0.01);
    cyl(V(s * 0.12, SEAT - ST - 0.03, 0.06), V(ax, SEAT - ST, 0.06), 0.016, M.chairBlack, g, 8);
    cyl(V(ax, SEAT - ST, 0.06), V(ax, 0.635, 0.04), 0.016, M.chairBlack, g, 8);
    rbox(0.075, 0.03, 0.25, 0.012, M.chairBlack, ax, 0.635, 0.0, g);
  }
  return prep(g);
}
const chairs = [];
function addChair(spec, x, z, ry, sitYaw) {
  const c = makeChair(spec); c.position.set(x, 0, z); c.rotation.y = ry; scene.add(c);
  const info = { obj: c, x, z, yaw: sitYaw, r: spec.base / 2 };
  chairs.push(info); interactive(c, 'Sentar', () => sitDown(info));
  c.userData.onMove = () => { info.x = c.position.x; info.z = c.position.z; info.yaw = c.rotation.y + (sitYaw - ry); };
  movable(c, 'cadeira' + (chairs.length - 1), 'floor', spec.base / 2);
  return c;
}
// principal: centralizada no ultrawide; olhos a ~65 cm da tela
addChair({ base: 0.68, seatW: 0.50, seatD: 0.46, backW: 0.48, backH: 0.55, total: 1.15, headrest: true }, C_X, 0.98, 0, 0);

/* ---------- tapete 150 × 120 × 0,8, cinza #686868, diante da bancada principal ---------- */
boxMM(C_X - 0.75, C_X + 0.75, 0, 0.008, 0.74, 1.94, M.rug, scene, false);

/* =====================================================================
   Iluminação
   ===================================================================== */
scene.add(new THREE.HemisphereLight(0xfff4e8, 0x4a443d, 0.45));

// Luz natural pela janela (norte), atravessando o caixilho
const sun = new THREE.DirectionalLight(0xfff0dc, 3.2);
const sunDir = V(0.28, -0.55, 1).normalize();
const sunAim = V(0.9, 0.5, 1.9);
sun.position.copy(sunAim).addScaledVector(sunDir, -10);
sun.target.position.copy(sunAim); scene.add(sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 2, far: 20 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.015;
sun.shadow.camera.layers.enableAll();

// Luminária central 30 × 30 × 4, 3000 K, difusão uniforme
const CL = V(1.72, H, 1.55);
const ceilLamp = new THREE.Group(); ceilLamp.position.copy(CL); scene.add(ceilLamp);
boxMM(-0.15, 0.15, -0.04, -0.005, -0.15, 0.15, M.baseboard, ceilLamp, false);
boxMM(-0.14, 0.14, -0.041, -0.039, -0.14, 0.14, M.ledPanel, ceilLamp, false);
onLayer(ceilLamp, 1);
const ceilArea = new THREE.RectAreaLight(0xffe0c0, 16, 0.28, 0.28);
ceilArea.position.set(CL.x, H - 0.045, CL.z); ceilArea.lookAt(CL.x, 0, CL.z); scene.add(ceilArea);
const ceilPoint = new THREE.PointLight(0xffe0c0, 6, 0, 2);
ceilPoint.position.set(CL.x, H - 0.25, CL.z); ceilPoint.castShadow = true;
ceilPoint.shadow.mapSize.set(1024, 1024); ceilPoint.shadow.bias = -0.003; ceilPoint.shadow.radius = 6;
ceilPoint.shadow.camera.layers.enableAll();
scene.add(ceilPoint);
let ceilOn = true;
interactive(ceilLamp, 'Acender/apagar luz do teto', () => {
  ceilOn = !ceilOn; ceilPoint.visible = ceilArea.visible = ceilOn; M.ledPanel.emissiveIntensity = ceilOn ? 1.3 : 0;
});
lampLight.shadow.camera.layers.enableAll();

/* ---------- HDRI: vista externa real pela janela ---------- */
const hdriJob = new Promise((res) => new RGBELoader(manager).load(PH_HDRI, (t) => {
  t.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = t; scene.backgroundBlurriness = 0.04; scene.backgroundIntensity = 1.0;
  scene.backgroundRotation.set(0, 0.6, 0);
  res();
}, undefined, () => res()));

/* =====================================================================
   Planta baixa: arco da porta e áreas das cadeiras (só na vista superior)
   ===================================================================== */
const planMarks = new THREE.Group(); scene.add(planMarks);
const lineMat = new THREE.LineBasicMaterial({ color: 0xf0d8b4 });
{
  const pts = []; for (let i = 0; i <= 32; i++) { const a = Math.PI + (i / 32) * (Math.PI / 2); pts.push(V(DOOR_X2 + Math.cos(a) * 0.8, 0.02, RD + Math.sin(a) * 0.8)); }
  pts.push(V(DOOR_X2, 0.02, RD));
  planMarks.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
}
const chairMarks = new THREE.Group(); planMarks.add(chairMarks);
const chairMarkMat = new THREE.LineDashedMaterial({ color: 0x8fd0ff, dashSize: 0.04, gapSize: 0.03 });
function rebuildChairMarks() {
  chairMarks.children.forEach((l) => l.geometry.dispose()); chairMarks.clear();
  for (const c of chairs) {
    const cp = []; for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; cp.push(V(c.x + Math.cos(a) * c.r, 0.02, c.z + Math.sin(a) * c.r)); }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(cp), chairMarkMat); l.computeLineDistances(); chairMarks.add(l);
  }
  onLayer(chairMarks, 2);
}
rebuildChairMarks();
onLayer(planMarks, 2);

/* =====================================================================
   Controles em primeira pessoa + vistas fixas
   ===================================================================== */
const EYE = 1.53, SEAT_EYE = 1.15, RADIUS = 0.2;
const player = { pos: V(2.62, 0, 2.62), vel: V(), yaw: 0, pitch: 0, eye: EYE, seated: null, bob: 0 };
const keys = {};
const obstacles = [
  [MX0, RW, 0, MD_Z], [0, SD_X2, SD_Z1, SD_Z2], [0, 0.32, RD - 0.32, RD],
];
const chairBox = (c) => [c.x - 0.3, c.x + 0.3, c.z - 0.3, c.z + 0.3];
function blocked(x, z) {
  const r = RADIUS;
  if (x < r || x > RW - r || z < r) return true;
  if (x < NX + r && z < NZ + r) return true;                // recuo da janela
  if (z > RD - r) {                                          // passagem pela porta
    const gap = x > DOOR_X1 + r * 0.5 && x < DOOR_X2 - r * 0.5 && doorAngle < -1.0;
    if (!gap) return true;
    if (z > RD + 1.3 || x < 1.9 + r || x > 3.5 - r) return true;
  }
  const boxes = obstacles.concat(movables.filter((m) => m.userData.movable.kind === 'floor' && m !== held).map((m) => {
    const r = m.userData.movable.r * 0.88; return [m.position.x - r, m.position.x + r, m.position.z - r, m.position.z + r];
  }));
  if (doorAngle < -0.2) { // folha aberta
    const ex = DOOR_X2 - Math.cos(-doorAngle) * 0.8, ez = RD - Math.sin(-doorAngle) * 0.8;
    boxes.push([Math.min(DOOR_X2, ex) - 0.03, Math.max(DOOR_X2, ex) + 0.03, Math.min(RD, ez) - 0.03, RD]);
  }
  for (const [x1, x2, z1, z2] of boxes) {
    const cx = Math.max(x1, Math.min(x, x2)), cz = Math.max(z1, Math.min(z, z2));
    if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true;
  }
  return false;
}
function sitDown(c) {
  if (player.seated === c) { standUp(); return; }
  setView(null);
  player.seated = c;
  player.pos.set(c.x - Math.sin(c.yaw) * 0.04, 0, c.z - Math.cos(c.yaw) * 0.04);
  player.yaw = c.yaw; player.pitch = -0.1; player.vel.set(0, 0, 0);
}
function standUp() {
  const c = player.seated; if (!c) return;
  player.seated = null;
  for (let d = 0.45; d < 1.3; d += 0.05) {
    const x = c.x + Math.sin(c.yaw) * d, z = c.z + Math.cos(c.yaw) * d;
    if (!blocked(x, z)) { player.pos.set(x, 0, z); return; }
  }
}
// Vistas da especificação (câmera a 150 cm, 24 mm)
function lookAtAngles(from, to) {
  const d = to.clone().sub(from);
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}
const VIEWS = {
  porta: { pos: V(2.62, 1.50, 2.80), look: V(1.25, 1.05, 0.65) },
  principal: { pos: V(C_X, 1.50, 2.84), look: V(C_X, 1.20, 0) },
  estudos: { pos: V(2.95, 1.50, (SD_Z1 + SD_Z2) / 2), look: V(0, 1.15, (SD_Z1 + SD_Z2) / 2) },
};
let fixedView = null;
const viewBtns = document.querySelectorAll('[data-view]');
function setView(name) {
  if (name) for (const k in keys) keys[k] = false;
  fixedView = name;
  viewBtns.forEach((b) => b.classList.toggle('on', b.dataset.view === (name || 'andar')));
  if (name === 'planta') { activeCam = ortho; }
  else {
    activeCam = camera;
    if (name && VIEWS[name]) {
      const v = VIEWS[name];
      player.seated = null; player.vel.set(0, 0, 0);
      player.pos.set(v.pos.x, 0, v.pos.z); player.eye = v.pos.y;
      const a = lookAtAngles(v.pos, v.look); player.yaw = a.yaw; player.pitch = a.pitch;
    }
  }
  renderPass.camera = activeCam; if (gtao) gtao.camera = activeCam;
  document.body.classList.toggle('plan', name === 'planta');
}
viewBtns.forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); setView(b.dataset.view === 'andar' ? null : b.dataset.view); startFromUI(); }));

const canvas = renderer.domElement;
const overlay = document.getElementById('overlay');
const hintEl = document.getElementById('hint');
const crossEl = document.getElementById('crosshair');
let locked = false, freeMode = false, started = false, dragging = false, dragMoved = 0;
function startFromUI() { if (!started) { started = true; enterFree(); } }
overlay.addEventListener('click', async () => {
  started = true;
  try { await canvas.requestPointerLock(); } catch { enterFree(); }
});
function enterFree() { freeMode = true; overlay.classList.add('hidden'); }
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (locked) { freeMode = false; overlay.classList.add('hidden'); }
  else if (!freeMode) overlay.classList.remove('hidden');
});
document.addEventListener('pointerlockerror', enterFree);
function look(dx, dy, k = 0.0022) {
  if (activeCam === ortho) return;
  player.yaw -= dx * k; player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - dy * k));
}
document.addEventListener('mousemove', (e) => {
  if (locked) look(e.movementX, e.movementY);
  else if (freeMode && dragging) { look(e.movementX, e.movementY, 0.004); dragMoved += Math.abs(e.movementX) + Math.abs(e.movementY); }
});
canvas.addEventListener('mousedown', () => { if (locked) { interact(); return; } if (freeMode) { dragging = true; dragMoved = 0; } });
addEventListener('mouseup', () => { if (dragging && dragMoved < 4) interact(); dragging = false; });
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyF' && started && activeCam === camera) { if (held) dropHeld(); else grab(findTarget().mov); }
  if (held && (e.code === 'KeyQ' || e.code === 'KeyR')) rotateHeld(e.code === 'KeyQ' ? Math.PI / 12 : -Math.PI / 12);
  const vk = { Digit4: 'porta', Digit5: 'principal', Digit6: 'estudos', Digit7: 'planta', Digit0: null };
  if (e.code in vk) { setView(vk[e.code]); startFromUI(); }
  if (freeMode && e.code === 'Escape' && document.getElementById('wallPanel').classList.contains('hidden')) { freeMode = false; overlay.classList.remove('hidden'); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

const raycaster = new THREE.Raycaster(); raycaster.far = 2.6; raycaster.layers.enableAll();
let focused = null;
function findTarget() {
  if (activeCam !== camera) return {};
  raycaster.setFromCamera({ x: 0, y: 0 }, camera);
  const h = raycaster.intersectObjects(interactables.concat(movables), true)[0];
  if (!h) return {};
  let act = null, mov = null;
  for (let o = h.object; o; o = o.parent) { if (!act && o.userData.action) act = o; if (!mov && o.userData.movable) mov = o; }
  return { act, mov };
}
function interact() {
  if (!started) return;
  if (held) { dropHeld(); return; }
  const t = findTarget().act; shadowsDirty = true;
  if (t) t.userData.action(); else if (player.seated) standUp();
}

/* ---------- pegar, carregar, girar e soltar objetos ---------- */
let held = null, heldRot = 0, supports = [];
const placeRay = new THREE.Raycaster(); placeRay.far = 3; placeRay.layers.enableAll();
const downRay = new THREE.Raycaster(); downRay.layers.enableAll();
const nrm = V();
const isUnder = (o, root) => { for (; o; o = o.parent) if (o === root) return true; return false; };
function buildSupports(skip) {
  supports = [];
  scene.traverse((o) => {
    if (!o.isMesh || isUnder(o, skip) || isUnder(o, planMarks)) return;
    const m = o.material;
    if (m && !Array.isArray(m) && m.transparent && m.opacity < 0.6) return;
    supports.push(o);
  });
}
const upHit = (h) => h.face && nrm.copy(h.face.normal).transformDirection(h.object.matrixWorld).y > 0.7;
function grab(o) {
  if (!o) return;
  if (player.seated) standUp();
  held = o; heldRot = o.rotation.y - player.yaw;
  buildSupports(o);
}
function dropHeld() {
  held = null; saveLayout(); rebuildChairMarks(); shadowsDirty = true;
}
function rotateHeld(step) {
  if (!held) return;
  if (held.userData.movable.kind === 'floor') heldRot += step; else held.rotation.y += step;
  held.userData.onMove?.(); shadowsDirty = true;
}
function floorFree(x, z, r, self) {
  if (x < r || x > RW - r || z < r || z > RD - r) return false;
  if (x < NX + r && z < NZ + r) return false;
  for (const m of movables) {
    const mv = m.userData.movable;
    if (m !== self && mv.kind === 'floor' && Math.hypot(m.position.x - x, m.position.z - z) < mv.r + r - 0.06) return false;
  }
  return Math.hypot(player.pos.x - x, player.pos.z - z) > r + RADIUS;
}
function updateHeld() {
  if (activeCam !== camera) { dropHeld(); return; }
  const mv = held.userData.movable;
  if (mv.kind === 'floor') {
    // arrastar: o objeto vai à frente do jogador e desliza quando encosta em algo
    const d = 0.45 + mv.r;
    const x = player.pos.x - Math.sin(player.yaw) * d, z = player.pos.z - Math.cos(player.yaw) * d;
    if (floorFree(x, z, mv.r, held)) held.position.set(x, 0, z);
    else if (floorFree(x, held.position.z, mv.r, held)) held.position.x = x;
    else if (floorFree(held.position.x, z, mv.r, held)) held.position.z = z;
    held.rotation.y = player.yaw + heldRot;
  } else {
    // apoiar na superfície para onde a mira aponta (mesa, prateleira, chão…)
    placeRay.setFromCamera({ x: 0, y: 0 }, camera);
    let target = null;
    for (const h of placeRay.intersectObjects(supports, false)) {
      if (upHit(h)) { target = h.point; break; }
      // bateu numa parede/lateral: recua um pouco e procura o apoio logo abaixo
      const q = h.point.clone().addScaledVector(placeRay.ray.direction, -(mv.r + 0.02));
      downRay.set(q, V(0, -1, 0));
      const d = downRay.intersectObjects(supports, false).find(upHit);
      if (d) target = d.point;
      break;
    }
    if (target) held.position.set(target.x, target.y + 0.001, target.z);
  }
  held.userData.onMove?.(); shadowsDirty = true;
}
function saveLayout() {
  const o = {};
  for (const m of movables) {
    const { id, home } = m.userData.movable, p = m.position;
    if (Math.abs(p.x - home[0]) + Math.abs(p.y - home[1]) + Math.abs(p.z - home[2]) + Math.abs(m.rotation.y - home[3]) > 1e-4) o[id] = [p.x, p.y, p.z, m.rotation.y];
  }
  try { localStorage.setItem('office3d-layout', JSON.stringify(o)); } catch {}
}
function resetLayout() {
  held = null;
  for (const m of movables) { const h = m.userData.movable.home; m.position.set(h[0], h[1], h[2]); m.rotation.y = h[3]; m.userData.onMove?.(); }
  try { localStorage.removeItem('office3d-layout'); } catch {}
  rebuildChairMarks(); shadowsDirty = true;
}
document.getElementById('resetBtn').addEventListener('click', (e) => { e.stopPropagation(); resetLayout(); startFromUI(); });
addEventListener('wheel', (e) => { if (held) rotateHeld(e.deltaY > 0 ? -Math.PI / 24 : Math.PI / 24); }, { passive: true });

/* =====================================================================
   Loop, qualidade gráfica (1/2/3) e inicialização
   ===================================================================== */
const clock = new THREE.Clock();
const fwd = V(), right = V(), wish = V();
let frameNo = 0;
function update(dt) {
  const active = locked || freeMode;
  let ix = 0, iz = 0;
  if (active) {
    if (keys.KeyW || keys.ArrowUp) iz += 1;
    if (keys.KeyS || keys.ArrowDown) iz -= 1;
    if (keys.KeyD || keys.ArrowRight) ix += 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1;
  }
  const moving = Math.abs(ix) + Math.abs(iz) > 0;
  if (moving && fixedView) setView(null);
  if (player.seated && moving) standUp();
  fwd.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)); right.set(-fwd.z, 0, fwd.x);
  wish.set(0, 0, 0).addScaledVector(fwd, iz).addScaledVector(right, ix);
  if (wish.lengthSq() > 1) wish.normalize();
  if (player.seated) wish.set(0, 0, 0);
  const speed = keys.ShiftLeft || keys.ShiftRight ? 2.4 : 1.3;
  player.vel.lerp(wish.multiplyScalar(speed), 1 - Math.exp(-10 * dt));
  const nx = player.pos.x + player.vel.x * dt; if (!blocked(nx, player.pos.z)) player.pos.x = nx; else player.vel.x = 0;
  const nz = player.pos.z + player.vel.z * dt; if (!blocked(player.pos.x, nz)) player.pos.z = nz; else player.vel.z = 0;
  const sp = Math.hypot(player.vel.x, player.vel.z);
  player.bob += dt * sp * 5.5;
  if (!fixedView) player.eye += ((player.seated ? SEAT_EYE : EYE) - player.eye) * (1 - Math.exp(-8 * dt));
  camera.position.set(player.pos.x, player.eye + Math.sin(player.bob) * 0.012 * Math.min(sp / 1.3, 1), player.pos.z);
  camera.rotation.set(player.pitch, player.yaw, 0);

  const targetDoor = doorOpen ? -1.45 : 0;
  doorAngle += (targetDoor - doorAngle) * (1 - Math.exp(-5 * dt));
  doorPivot.rotation.y = doorAngle;
  const targetTilt = winOpen ? 1.15 : 0;
  if (Math.abs(targetTilt - winTilt) > 0.002) { winTilt += (targetTilt - winTilt) * (1 - Math.exp(-5 * dt)); setLouvers(winTilt); shadowsDirty = true; }
  if (Math.abs(targetDoor - doorAngle) > 0.002) shadowsDirty = true;
  stepAnims(dt);
  if (held) updateHeld();

  if (active && (frameNo++ % 3 === 0)) {
    let lbl = '';
    if (held) lbl = 'F ou clique — soltar  ·  Q / R ou roda — girar';
    else {
      const t = findTarget(); focused = t.act;
      const parts = [];
      if (t.act) parts.push('E — ' + (t.act.userData.label === 'Sentar' && player.seated ? 'Levantar' : t.act.userData.label));
      if (t.mov) parts.push('F — ' + (t.mov.userData.movable.kind === 'floor' ? 'Arrastar' : 'Pegar'));
      lbl = parts.join('   ·   ');
    }
    hintEl.textContent = lbl;
    hintEl.classList.toggle('show', !!lbl); crossEl.classList.toggle('active', !!lbl);
  }
}

const QUALITY = {
  1: { name: 'Baixa', pr: 0.75, msaa: 0, ao: false, sun: 1024, extra: false },
  2: { name: 'Média', pr: 1, msaa: 2, ao: false, sun: 2048, extra: true },
  3: { name: 'Alta', pr: Math.min(devicePixelRatio, 2), msaa: 4, ao: true, sun: 4096, extra: true },
};
const qEl = document.getElementById('quality');
let quality = 2;
function setQuality(q) {
  const Q = QUALITY[q]; if (!Q) return;
  quality = q;
  renderer.setPixelRatio(Q.pr); composer.setPixelRatio(Q.pr);
  for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.samples = Q.msaa; t.dispose(); }
  composer.setSize(innerWidth, innerHeight);
  if (gtao) gtao.enabled = Q.ao;
  if (sun.shadow.mapSize.x !== Q.sun) { sun.shadow.mapSize.set(Q.sun, Q.sun); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  ceilPoint.castShadow = Q.extra; lampLight.castShadow = Q.extra;
  shadowsDirty = true;
  try { localStorage.setItem('office3d-quality', q); } catch {}
}
addEventListener('keydown', (e) => { if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) setQuality(+e.code.slice(5)); });
setQuality(+(localStorage.getItem('office3d-quality') || 2));

let fpsFrames = 0, fpsTime = 0;
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  // (na vista superior o teto fica oculto; sombras só são recalculadas na vista normal)
  if (shadowsDirty && activeCam === camera) { renderer.shadowMap.needsUpdate = true; shadowsDirty = false; }
  composer.render();
  fpsFrames++; fpsTime += dt;
  if (fpsTime > 0.5 && qEl) { qEl.textContent = `Qualidade: ${QUALITY[quality].name} (1 · 2 · 3) — ${Math.round(fpsFrames / fpsTime)} fps`; fpsFrames = 0; fpsTime = 0; }
  requestAnimationFrame(loop);
}
await Promise.all([hdriJob, ...modelJobs]);
// Na planta, tudo acima de 1,30 m (armários, prateleiras, nichos, teto) fica oculto para mostrar as bancadas
{
  const bb3 = new THREE.Box3();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || walls.includes(o) || planMarks.children.includes(o)) return;
    bb3.setFromObject(o);
    if (bb3.min.y > 1.3 && bb3.max.z < RD + 0.05) o.layers.set(1);
  });
}
setView('porta');
update(0);
renderer.shadowMap.needsUpdate = true;
composer.render();
document.getElementById('loading').remove();
overlay.classList.remove('hidden');
loop();

/* =====================================================================
   Cor da parede (painel + tecla C), salva no navegador
   ===================================================================== */
const WALL_COLORS = [
  ['Grafite urbano (projeto)', '#303234'], ['Preto fosco', '#1c1c1d'], ['Cinza chumbo', '#4a4d51'],
  ['Cinza concreto', '#8a8c8e'], ['Branco gelo', '#e9e7e2'], ['Off-white', '#ddd5c8'],
  ['Areia', '#c9b79c'], ['Fendi', '#a8998a'], ['Terracota', '#a5603f'], ['Verde sálvia', '#7f8f7a'],
  ['Verde musgo', '#4f5a43'], ['Azul petróleo', '#1f3a44'], ['Azul marinho', '#1e2a3e'], ['Azul acinzentado', '#6e7f8d'], ['Vinho', '#5a2a30'],
];
const wallPanel = document.getElementById('wallPanel');
const swatchBox = document.getElementById('swatches');
const wallCustom = document.getElementById('wallCustom');
const wallName = document.getElementById('wallName');
function setWallColor(hex, name) {
  M.wall.color.set(hex);
  wallCustom.value = hex;
  const known = WALL_COLORS.find(([, c]) => c.toLowerCase() === hex.toLowerCase());
  wallName.textContent = name || (known ? known[0] : 'Personalizada') + ' · ' + hex.toUpperCase();
  if (name) wallName.textContent = name + ' · ' + hex.toUpperCase();
  swatchBox.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.c.toLowerCase() === hex.toLowerCase()));
  try { localStorage.setItem('office3d-wall', hex); } catch {}
}
for (const [name, c] of WALL_COLORS) {
  const b = document.createElement('button');
  b.style.background = c; b.title = name; b.dataset.c = c;
  b.addEventListener('click', () => setWallColor(c, name));
  swatchBox.appendChild(b);
}
wallCustom.addEventListener('input', () => setWallColor(wallCustom.value));
function toggleWallPanel(show = wallPanel.classList.contains('hidden')) {
  wallPanel.classList.toggle('hidden', !show);
  document.getElementById('wallBtn').classList.toggle('on', show);
  if (show && locked) { freeMode = true; document.exitPointerLock(); } // libera o mouse para clicar nas cores
  if (show) startFromUI();
}
document.getElementById('wallBtn').addEventListener('click', (e) => { e.stopPropagation(); toggleWallPanel(); });
document.getElementById('wallClose').addEventListener('click', () => toggleWallPanel(false));
addEventListener('keydown', (e) => {
  if (e.code === 'KeyC' && document.activeElement !== wallCustom) toggleWallPanel();
  if (e.code === 'Escape' && !wallPanel.classList.contains('hidden')) toggleWallPanel(false);
});
setWallColor(localStorage.getItem('office3d-wall') || '#303234');

window.__office = { scene, camera, player, renderer, setView, setWallColor, movables, anims, get held() { return held; } };
