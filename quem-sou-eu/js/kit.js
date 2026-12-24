// Peças de montar das cenas 3D: materiais, formas, texturas e a carta.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { deckOf } from './theme.js';
import { drawArt } from './art.js';

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = (dt, speed) => 1 - Math.exp(-dt * speed);
export const round = (w, h, d, r = .05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
export const flat = (color, roughness = .6) => new THREE.MeshStandardMaterial({ color, roughness });

export function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Junta muitos objetos parados numa malha só: o cenário inteiro custa um desenho.
export class Props {
  constructor() { this.parts = []; }
  add(geo, color, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = [], scale = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.clearGroups();
    const s = Array.isArray(scale) ? new THREE.Vector3(...scale) : new THREE.Vector3(scale, scale, scale);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), s));
    const c = new THREE.Color(color), n = g.attributes.position.count, data = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(data, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(data, 3));
    this.parts.push(g);
    return this;
  }
  geometry() { const g = mergeGeometries(this.parts); this.parts.forEach((p) => p.dispose()); return g; }
  build(parent, roughness = .7) {
    return mesh(this.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness }), parent);
  }
}

// ---------- carta ----------
// Cantos redondos de verdade; grupos de material: 0 frente, 1 borda, 2 verso.
export function cardGeometry(w, h, t = .03, r = w * .11) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const front = new THREE.ShapeGeometry(s, 5).toNonIndexed();
  const p = front.attributes.position, uv = front.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  const back = front.clone().rotateY(Math.PI).translate(0, 0, -t / 2);
  front.translate(0, 0, t / 2);
  const solid = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -t / 2);
  const { start, count } = solid.groups[1], side = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) {
    const a = solid.attributes[k];
    side.setAttribute(k, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize));
  }
  return mergeGeometries([front, side, back], true);
}

const FONT = 'Grandstander, "Trebuchet MS", sans-serif';

export const cardBack = () => canvasTexture(320, 420, (g, w, h) => {
  g.fillStyle = '#ffc83d'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#12414f'; g.beginPath(); g.roundRect(18, 18, w - 36, h - 36, 26); g.fill();
  g.fillStyle = '#1c5564';
  for (let y = 0; y < 9; y++) for (let x = 0; x < 7; x++) { g.beginPath(); g.arc(46 + x * 38, 52 + y * 40, 7, 0, 7); g.fill(); }
  g.fillStyle = '#ffc83d'; g.beginPath(); g.arc(w / 2, h / 2, 92, 0, 7); g.fill();
  g.fillStyle = '#12414f'; g.font = `900 170px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h / 2 + 14);
});

// card nulo = a sua própria carta: só um "?".
export function cardTexture(card, picture) {
  return canvasTexture(320, 420, (g, w, h) => {
    const deck = card ? deckOf(card.p) : { color: '#ffc83d' };
    g.fillStyle = deck.color; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(15, 15, w - 30, h - 30, 24); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!card) {
      g.fillStyle = '#ee6352'; g.font = `900 290px ${FONT}`; g.fillText('?', w / 2, h / 2 + 24);
      return;
    }
    const art = card.e || card.i;
    if (card.e || picture) { g.save(); g.beginPath(); g.roundRect(26, 26, w - 52, 250, 16); g.clip(); drawArt(g, card, 26, 26, w - 52, 250, picture); g.restore(); }
    g.fillStyle = '#17323c';
    // Diminui a letra até o nome caber.
    for (let size = 62; size > 18; size -= 3) {
      g.font = `800 ${size}px ${FONT}`;
      const rows = [''];
      for (const word of card.n.split(' ')) {
        const next = (rows[rows.length - 1] + ' ' + word).trim();
        if (rows[rows.length - 1] && g.measureText(next).width > w - 50) rows.push(word); else rows[rows.length - 1] = next;
      }
      const fits = rows.length <= (art ? 3 : 5) && rows.length * size <= (art ? 120 : 330) && rows.every((r) => g.measureText(r).width <= w - 50);
      if (!fits && size > 21) continue;
      rows.forEach((r, i) => g.fillText(r, w / 2, (art ? 338 : h / 2) + 4 + (i - (rows.length - 1) / 2) * size));
      break;
    }
  });
}
