// O seu suporte de cartas: degraus de madeira vistos de perto, na frente da mesa.
// Tem cena e câmera próprias, desenhadas por cima, para caber sempre na tela.
// Cada carta tem um <button> invisível no mesmo lugar (toque, teclado, leitor de tela).
import * as THREE from 'three';
import { imageOf } from './cards.js';
import { Props, calm, canvasTexture, cardBack, cardGeometry, cardTexture, ease, flat, mesh, round } from './kit.js';

const { Vector3 } = THREE;
const W = 1, H = 1.31, GAP = .13;          // carta
const RISE = .6, DEPTH = 1.52, BACK = .17; // degrau; BACK = folga atrás da carta em pé
const LEAN = -.2, FLAT = Math.PI / 2;      // em pé (um pouco para trás) e deitada
const PITCH = .58;                         // inclinação da câmera

export class Rack {
  constructor(board, env) {
    this.board = board;
    this.scene = new THREE.Scene();
    this.scene.environment = env; this.scene.environmentIntensity = .4;
    this.camera = new THREE.PerspectiveCamera(24, 1, .5, 80);
    this.scene.add(new THREE.HemisphereLight('#ffe9c7', '#5b3a28', 1.1));
    this.light = new THREE.DirectionalLight('#ffe2b5', 2.6);
    this.light.position.set(-4, 11, 5);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(1024, 1024);
    this.light.shadow.bias = -.001; this.light.shadow.normalBias = .02; this.light.shadow.radius = 4;
    Object.assign(this.light.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 26 });
    this.light.shadow.autoUpdate = false; // só quando uma carta se mexe
    this.scene.add(this.light);
    this.stand = new THREE.Group();
    this.scene.add(this.stand);
    const grain = canvasTexture(512, 128, (g) => {
      g.fillStyle = '#8a4f29'; g.fillRect(0, 0, 512, 128);
      for (let i = 0; i < 26; i++) { const y = Math.random() * 128; g.fillStyle = i % 3 ? 'rgba(60,24,6,.13)' : 'rgba(255,205,140,.09)'; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y - 8, 340, y + 8, 512, y); g.lineTo(512, y + 2.5); g.bezierCurveTo(340, y + 12, 170, y - 4, 0, y + 2); g.fill(); }
    });
    this.wood = new THREE.MeshStandardMaterial({ map: grain, roughness: .45 });
    this.brass = new THREE.MeshStandardMaterial({ color: '#e2ac4a', metalness: .75, roughness: .28 });
    this.details = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 });
    this.side = flat('#efe0c0', .8);
    this.back = new THREE.MeshStandardMaterial({ map: cardBack(), roughness: .6 });
    this.back.map.center.set(.5, .5); this.back.map.rotation = Math.PI; // cai de frente: o verso precisa ler direito
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .4 }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true;
    this.scene.add(this.floor);
    this.cardGeo = cardGeometry(W, H, .04).translate(0, H / 2, 0);
    this.cards = [];
    this.left = 0;
  }

  // Cartas novas a cada rodada: voam de cima da mesa, uma a uma.
  deal(cards, buttons, animate = true) {
    for (const c of this.cards) { c.mesh.removeFromParent(); c.gone = true; c.face.map?.dispose(); c.face.dispose(); }
    this.cards = cards.map((card, i) => {
      const face = new THREE.MeshBasicMaterial({ toneMapped: false });
      const c = { mesh: new THREE.Mesh(this.cardGeo, [face, this.side, this.back]), face, button: buttons[i], angle: LEAN, speed: 0, down: false, fly: animate && !calm ? 1 + i * .06 : 0, spot: new Vector3(), lift: 0 };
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
    this.box = null; this.left = -1;
  }

  state(down, mine, guessing) {
    this.guessing = guessing;
    this.cards.forEach((c, i) => {
      if (c.down !== down.has(i)) { c.down = down.has(i); c.moving = true; this.place(c); }
      c.face.color.set(mine === i ? '#ffe08a' : '#ffffff');
    });
    const left = this.cards.length - down.size;
    if (left !== this.left) { this.left = left; this.engrave(); }
  }

  // Letras gravadas na frente do suporte, com as cartas que ainda estão em pé.
  engrave() {
    if (!this.sign) return;
    const old = this.sign.material.map;
    this.sign.material.map = canvasTexture(1280, 128, (g, w, h) => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 62px Grandstander, sans-serif';
      const text = this.left === 1 ? 'Só sobrou uma. É você?' : `Você é uma destas cartas: ${this.left} em pé`;
      g.fillStyle = 'rgba(40,14,2,.6)'; g.fillText(text, w / 2, h / 2 + 3);
      g.fillStyle = '#ffdf9e'; g.fillText(text, w / 2, h / 2 + 7);
    });
    this.sign.material.needsUpdate = true; old?.dispose();
  }

  build(cols) {
    this.cols = cols;
    this.rows = Math.ceil(this.cards.length / cols);
    this.stand.traverse((m) => m.geometry?.dispose());
    this.stand.clear();
    const width = this.width = cols * (W + GAP) + .42, parts = new Props(), pins = new Props();
    for (let r = 0; r < this.rows; r++) {
      const h = (r + 1) * RISE, z = -r * DEPTH;
      mesh(round(width, h + .1, DEPTH + .1, .09), this.wood, this.stand, 0, h / 2 - .05, z);
      parts.add(round(width - .16, .035, .05, .015), '#ffd48a', [0, h + .005, z + DEPTH / 2 - .06]);
      for (const s of [-1, 1]) pins.add(new THREE.SphereGeometry(.05, 12, 10), '#fff', [s * (width / 2 - .13), h - .3, z + DEPTH / 2 + .04], [], [1, 1, .5]);
    }
    this.cards.forEach((c, i) => {
      const r = this.rows - 1 - Math.floor(i / cols);
      const inRow = Math.min(cols, this.cards.length - (this.rows - 1 - r) * cols);
      c.spot.set((i % cols - (inRow - 1) / 2) * (W + GAP), (r + 1) * RISE + .045, -r * DEPTH - DEPTH / 2 + BACK);
      const { x, y, z } = c.spot;
      // Berço rebaixado, canaleta e dobradiça de latão de cada carta.
      parts.add(round(W + .05, .012, H + .04, .005), '#5c3016', [x, y - .038, z + H / 2]);
      parts.add(round(W * .82, .05, .13, .02), '#4b2510', [x, y - .025, z]);
      for (const s of [-1, 1]) pins.add(new THREE.CylinderGeometry(.034, .034, .17, 12), '#fff', [x + s * W * .33, y + .005, z], [0, 0, Math.PI / 2]);
    });
    mesh(parts.geometry(), this.details, this.stand).castShadow = false;
    mesh(pins.geometry(), this.brass, this.stand).castShadow = false;
    this.sign = mesh(new THREE.PlaneGeometry(RISE * 10, RISE), new THREE.MeshBasicMaterial({ transparent: true }), this.stand, 0, RISE / 2 - .03, DEPTH / 2 + .06);
    this.sign.castShadow = this.sign.receiveShadow = false;
    this.engrave();
  }

  // Encaixa o suporte no espaço reservado para o tabuleiro na página.
  fit() {
    const b = this.board;
    let x = b.offsetLeft, y = b.offsetTop;
    for (let d = b.offsetParent; d && d !== document.body; d = d.offsetParent) { x += d.offsetLeft; y += d.offsetTop; }
    const box = [x, y, b.offsetWidth, b.offsetHeight];
    if (!box[2] || !box[3] || !this.cards.length) return false;
    if (this.box?.every((v, i) => v === box[i])) return true;
    this.box = box;
    const ratio = box[2] / box[3];
    this.build(ratio > 3.7 ? 12 : ratio < 1.6 ? 6 : 8);
    const cam = this.camera;
    cam.aspect = ratio; cam.updateProjectionMatrix();
    const topY = this.rows * RISE, backZ = -(this.rows - 1) * DEPTH - DEPTH / 2;
    const half = this.width / 2, corners = [];
    for (const s of [-half, half]) corners.push(new Vector3(s, 0, DEPTH / 2), new Vector3(s, topY + H, backZ), new Vector3(s, topY, backZ), new Vector3(s, RISE, DEPTH / 2));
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
    const a = c.down ? FLAT : LEAN, v = new Vector3(), p = c.spot;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const s of [-W / 2, W / 2]) for (const h of [0, H]) {
      v.set(p.x + s, p.y + h * Math.cos(a), p.z + h * Math.sin(a)).project(this.camera);
      const x = (v.x + 1) / 2 * this.box[2], y = (1 - v.y) / 2 * this.box[3];
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    Object.assign(c.button.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
  }

  render(renderer, dt, t, sceneHeight) {
    if (!this.fit()) return;
    let moved = false;
    for (const c of this.cards) {
      const over = !c.down && c.button.matches(':hover, :focus-visible');
      const lift = over ? .13 : 0;
      if (Math.abs(c.lift - lift) > .002) { c.lift += (lift - c.lift) * ease(dt, 18); moved = true; }
      if (c.moving) {
        moved = true;
        const goal = c.down ? FLAT : LEAN;
        if (calm) { c.angle = goal; c.moving = false; } else {
          // Tomba como uma peça de verdade: acelera, bate e quica um pouco.
          c.speed += (c.down ? 24 : -30) * dt;
          c.angle += c.speed * dt;
          if (c.down ? c.angle >= goal : c.angle <= goal) {
            c.angle = goal; c.speed *= -.24;
            if (Math.abs(c.speed) < .6) { c.speed = 0; c.moving = false; }
          }
        }
      }
      const m = c.mesh;
      m.position.copy(c.spot); m.rotation.set(c.angle, 0, 0);
      // Palpite: as cartas em pé dão uma balançada, pedindo para serem escolhidas.
      if (this.guessing && !c.down && !calm) { m.rotation.z = Math.sin(t * 5 + c.spot.x * 2) * .018; moved = true; }
      m.scale.setScalar(1 + c.lift * .55);
      m.translateY(c.lift);
      if (c.fly > 0) {
        c.fly = Math.max(0, c.fly - dt * 2.4); moved = true;
        const f = Math.min(1, c.fly) ** 2;
        m.position.x *= 1 - f * .9; m.position.y += f * 5 + Math.sin(f * Math.PI) * 1.2; m.position.z -= f * 4;
        m.rotation.set(LEAN - f * 1.6, f * 5, f * .7);
        m.visible = c.fly <= 1;
      }
    }
    if (moved) this.light.shadow.needsUpdate = true;
    const [x, y, w, h] = this.box;
    renderer.clearDepth();
    renderer.setViewport(x, sceneHeight - y - h, w, h);
    renderer.render(this.scene, this.camera);
  }
}
