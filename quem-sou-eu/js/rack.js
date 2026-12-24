// O seu suporte de cartas: degraus de madeira vistos de perto, na frente da mesa.
// Tem cena e câmera próprias, desenhadas por cima, para caber sempre na tela.
// Cada carta tem um <button> invisível no mesmo lugar (toque, teclado, leitor de tela).
import * as THREE from 'three';
import { imageOf } from './cards.js';
import { canvasTexture, cardTexture, flat, mesh } from './cardface.js';

const { Vector3 } = THREE;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const W = 1, H = 1.3, GAP = .1;            // carta
const RISE = .6, DEPTH = 1.5, BACK = .17;  // degrau; BACK = folga atrás da carta em pé
const LEAN = -.2, FLAT = Math.PI / 2;      // em pé (um pouco para trás) e deitada
const PITCH = .58;                         // inclinação da câmera

export class Rack {
  constructor(board) {
    this.board = board;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(24, 1, .5, 80);
    this.scene.add(new THREE.HemisphereLight('#ffe9c7', '#5b3a28', 1.7));
    this.light = new THREE.DirectionalLight('#ffe2b5', 2.4);
    this.light.position.set(-4, 11, 5);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(1024, 1024);
    this.light.shadow.bias = -.001; this.light.shadow.normalBias = .02;
    Object.assign(this.light.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 26 });
    this.light.shadow.autoUpdate = false; // só quando uma carta se mexe
    this.scene.add(this.light);
    this.stand = new THREE.Group();
    this.scene.add(this.stand);
    this.wood = flat('#4a2918', .65); this.edge = flat('#f0dcb4', .7); this.side = flat('#e8cf9f', .8);
    this.back = new THREE.MeshStandardMaterial({ map: cardTexture(null, null, true), roughness: .8 });
    this.back.map.center.set(.5, .5); this.back.map.rotation = Math.PI; // cai de frente: o verso precisa ler direito
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .35 }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true;
    this.scene.add(this.floor);
    this.cardGeo = new THREE.BoxGeometry(W, H, .035).translate(0, H / 2, 0);
    this.cards = [];
  }

  // Cartas novas a cada rodada.
  deal(cards, buttons) {
    for (const c of this.cards) { c.mesh.removeFromParent(); c.gone = true; c.face.map?.dispose(); c.face.dispose(); }
    this.cards = cards.map((card, i) => {
      const face = new THREE.MeshBasicMaterial({ toneMapped: false });
      const c = { mesh: new THREE.Mesh(this.cardGeo, [this.side, this.side, this.side, this.side, face, this.back]), face, button: buttons[i], angle: LEAN, speed: 0, down: false };
      c.mesh.castShadow = c.mesh.receiveShadow = true;
      const paint = (picture) => { face.map?.dispose(); face.map = cardTexture(card, picture); face.needsUpdate = true; };
      paint();
      if (card.i) {
        const picture = new Image();
        picture.onload = () => { if (!c.gone) paint(picture); };
        picture.src = imageOf(card.i);
      }
      this.scene.add(c.mesh);
      return c;
    });
    this.box = null;
    this.sign?.map.dispose(); this.sign?.dispose(); this.sign = null; // refaz com a letra já carregada
  }

  // A letra pode chegar depois da primeira carta; quem chama refaz com deal().
  state(down, mine) {
    this.cards.forEach((c, i) => {
      if (c.down !== down.has(i)) { c.down = down.has(i); c.moving = true; this.place(c); }
      c.face.color.set(mine === i ? '#ffd970' : '#ffffff');
    });
  }

  // Letras gravadas na frente do suporte.
  engrave(text) {
    const map = canvasTexture(1280, 128, (g, w, h) => {
      g.font = '800 74px Grandstander, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#f0dcb4'; g.fillText(text, w / 2, h / 2 + 6);
    });
    return new THREE.MeshBasicMaterial({ map, transparent: true });
  }

  build(cols) {
    this.cols = cols;
    this.rows = Math.ceil(this.cards.length / cols);
    for (const m of [...this.stand.children]) { m.geometry.dispose(); m.removeFromParent(); }
    const width = cols * (W + GAP) + .35;
    for (let r = 0; r < this.rows; r++) {
      const h = (r + 1) * RISE, z = -r * DEPTH;
      mesh(new THREE.BoxGeometry(width, h, DEPTH), this.wood, this.stand, 0, h / 2, z);
      mesh(new THREE.BoxGeometry(width, .05, .07), this.edge, this.stand, 0, h, z + DEPTH / 2 - .02);
    }
    const sign = mesh(new THREE.PlaneGeometry(RISE * 10, RISE), this.sign ||= this.engrave('Você é uma destas cartas'), this.stand, 0, RISE / 2 - .02, DEPTH / 2 + .02);
    sign.castShadow = false;
    this.cards.forEach((c, i) => {
      const r = this.rows - 1 - Math.floor(i / cols);
      const inRow = Math.min(cols, this.cards.length - (this.rows - 1 - r) * cols);
      c.mesh.position.set((i % cols - (inRow - 1) / 2) * (W + GAP), (r + 1) * RISE + .03, -r * DEPTH - DEPTH / 2 + BACK);
    });
    this.width = width;
  }

  // Encaixa o suporte no espaço reservado para o tabuleiro na página.
  fit() {
    const b = this.board, d = b.offsetParent;
    const box = [b.offsetLeft + d.offsetLeft, b.offsetTop + d.offsetTop - this.top, b.offsetWidth, b.offsetHeight];
    if (!box[2] || !box[3] || !this.cards.length) return false;
    if (this.box?.every((v, i) => v === box[i])) return true;
    this.box = box;
    const ratio = box[2] / box[3];
    this.build(ratio > 3.7 ? 12 : ratio < 1.75 ? 6 : 8);
    const cam = this.camera;
    cam.aspect = ratio; cam.updateProjectionMatrix();
    const topY = this.rows * RISE, backZ = -(this.rows - 1) * DEPTH - DEPTH / 2;
    const x = this.width / 2, corners = [];
    for (const s of [-x, x]) corners.push(new Vector3(s, 0, DEPTH / 2), new Vector3(s, topY + H, backZ), new Vector3(s, topY, backZ), new Vector3(s, RISE, DEPTH / 2));
    const aim = new Vector3(0, topY / 2, backZ / 2), dir = new Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
    const v = new Vector3(), up = new Vector3(0, Math.cos(PITCH), -Math.sin(PITCH));
    let dist = 20;
    for (let k = 0; k < 14; k++) {
      cam.position.copy(aim).addScaledVector(dir, dist);
      cam.lookAt(aim); cam.updateMatrixWorld();
      let lo = 9, hi = -9, wide = 0;
      for (const c of corners) { v.copy(c).project(cam); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); wide = Math.max(wide, Math.abs(v.x)); }
      aim.addScaledVector(up, (lo + hi) / 2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
      dist *= Math.max(wide, (hi - lo) / 2) / .985;
    }
    for (const c of this.cards) this.place(c);
    this.light.shadow.needsUpdate = true;
    return true;
  }

  // Põe o botão invisível sobre a posição final da carta.
  place(c) {
    if (!this.box) return;
    const a = c.down ? FLAT : LEAN, v = new Vector3(), p = c.mesh.position;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const s of [-W / 2, W / 2]) for (const h of [0, H]) {
      v.set(p.x + s, p.y + h * Math.cos(a), p.z + h * Math.sin(a)).project(this.camera);
      const x = (v.x + 1) / 2 * this.box[2], y = (1 - v.y) / 2 * this.box[3];
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    Object.assign(c.button.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
  }

  render(renderer, dt, sceneHeight) {
    if (!this.fit()) return;
    let moved = false;
    for (const c of this.cards) {
      const lift = !c.down && c.button.matches(':hover, :focus-visible') ? .1 : 0;
      if (Math.abs((c.lift || 0) - lift) > .002) {
        const next = (c.lift || 0) + (lift - (c.lift || 0)) * (1 - Math.exp(-dt * 18));
        c.mesh.translateY(next - (c.lift || 0)); c.lift = next; moved = true;
      }
      if (!c.moving) continue;
      moved = true;
      const goal = c.down ? FLAT : LEAN;
      if (calm) { c.angle = goal; c.moving = false; } else {
        // Tomba como uma peça de verdade: acelera, bate e quica um pouco.
        c.speed += (c.down ? 26 : -30) * dt;
        c.angle += c.speed * dt;
        if (c.down ? c.angle >= goal : c.angle <= goal) {
          c.angle = goal; c.speed *= -.22;
          if (Math.abs(c.speed) < .6) { c.speed = 0; c.moving = false; }
        }
      }
    }
    for (const c of this.cards) c.mesh.rotation.x = c.angle;
    if (moved) this.light.shadow.needsUpdate = true;
    const [x, y, w, h] = this.box;
    renderer.clearDepth();
    renderer.setViewport(x, sceneHeight - y - h, w, h);
    renderer.render(this.scene, this.camera);
  }
}
