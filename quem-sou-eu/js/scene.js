// A mesa em 3D: fantoches, cartas na testa e efeitos.
import * as THREE from 'three';
import { Puppet } from './puppet.js';
import { Rack } from './rack.js';
import { canvasTexture, cardTexture, flat, mesh } from './cardface.js';

const { Vector3, Color } = THREE;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, k) => a + (b - a) * k;

const ball = new THREE.SphereGeometry(1, 32, 24);
const lump = (mat, parent, x, y, z, sx, sy = sx, sz = sx) => {
  const m = mesh(ball, mat, parent, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};

const SEAT = .46; // altura do banquinho

// ---------------- cena ----------------
export class Scene {
  constructor(canvas, labels, board) {
    this.canvas = canvas; this.labels = labels;
    if (board) this.rack = new Rack(board);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.scene = new THREE.Scene();
    this.scene.background = new Color('#17403b');
    this.camera = new THREE.PerspectiveCamera(40, 1, .1, 60);
    this.look = new Vector3(0, 1.6, -.5);
    this.puppets = new Map();
    this.bits = []; this.throws = []; this.focus = null; this.shift = 0;
    this.onTag = () => {};
    this.getLevels = () => ({});
    this.room();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    let last = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const dt = Math.min(.25, (now - last) / 1000);
      last = now;
      this.adapt(dt);
      this.frame(dt, now / 1000);
    });
  }

  // Computador ou celular lento: menos nitidez primeiro, depois sem sombras.
  adapt(dt) {
    if (document.hidden || this.quality === 2 || performance.now() < 5000) return;
    this.pace = lerp(this.pace ?? .016, dt, .04);
    if (this.pace < .04) return;
    this.pace = .016;
    this.quality = (this.quality || 0) + 1;
    if (this.quality === 2) for (const s of [this.scene, this.rack?.scene]) s?.traverse((o) => { if (o.isLight) o.castShadow = false; });
    this.resize();
  }

  room() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight('#ffe9c7', '#2c4a45', 1.15));
    const lamp = new THREE.SpotLight('#ffd9a0', 95, 16, 1.05, .6, 1.7);
    lamp.position.set(0, 6.2, .9);
    lamp.target.position.set(0, .8, -.4);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(2048, 2048);
    lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .03;
    s.add(lamp, lamp.target);
    const front = new THREE.DirectionalLight('#fff1dc', 1.25);
    front.position.set(1.5, 4, 8);
    s.add(front);

    const planks = canvasTexture(512, 512, (g) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = `hsl(${20 + Math.random() * 6} 45% ${22 + Math.random() * 6}%)`; g.fillRect(i * 64, 0, 62, 512);
        g.fillStyle = 'rgba(0,0,0,.1)';
        for (let k = 0; k < 14; k++) g.fillRect(i * 64 + Math.random() * 60, 0, 1.5, 512);
      }
    });
    planks.wrapS = planks.wrapT = THREE.RepeatWrapping; planks.repeat.set(8, 3);
    const floor = mesh(new THREE.PlaneGeometry(46, 18), new THREE.MeshStandardMaterial({ map: planks, roughness: .8 }), s);
    floor.rotation.x = -Math.PI / 2;

    // parede de azulejo e lambri
    const tiles = canvasTexture(256, 256, (g) => {
      g.fillStyle = '#25625a'; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#1d5049'; g.lineWidth = 5; g.strokeRect(0, 0, 256, 256);
      g.fillStyle = '#296a60';
      for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256]]) { g.beginPath(); g.arc(x, y, 80, 0, 7); g.fill(); }
      g.save(); g.translate(128, 128); g.fillStyle = '#a99350';
      for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.ellipse(0, -34, 13, 30, 0, 0, 7); g.fill(); }
      g.restore();
    });
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(46, 8);
    mesh(new THREE.PlaneGeometry(46, 8), new THREE.MeshStandardMaterial({ map: tiles, roughness: .5 }), s, 0, 4, -5.6);
    const wood = flat('#5b321c', .7);
    mesh(new THREE.BoxGeometry(46, 1.3, .12), wood, s, 0, .65, -5.54);
    mesh(new THREE.BoxGeometry(46, .1, .24), flat('#7a4627', .6), s, 0, 1.33, -5.5);

    // janela com noite estrelada
    const night = canvasTexture(256, 256, (g) => {
      const sky = g.createLinearGradient(0, 0, 0, 256);
      sky.addColorStop(0, '#101c3f'); sky.addColorStop(1, '#4b5a8c'); g.fillStyle = sky; g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#fff'; for (let i = 0; i < 60; i++) g.fillRect(Math.random() * 256, Math.random() * 180, 2, 2);
      g.fillStyle = '#ffeeb8'; g.beginPath(); g.arc(185, 65, 24, 0, 7); g.fill();
      g.fillStyle = '#142a26'; g.beginPath(); g.moveTo(0, 256); g.lineTo(0, 205); g.quadraticCurveTo(70, 160, 130, 210); g.quadraticCurveTo(200, 170, 256, 200); g.lineTo(256, 256); g.fill();
    });
    for (const x of [-3.6, 3.6]) {
      const w = new THREE.Group(); w.position.set(x, 3.4, -5.5); s.add(w);
      mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: night }), w, 0, 0, .02);
      for (const [a, b, c, d] of [[2.15, .13, 0, 1], [2.15, .13, 0, -1], [.13, 2.1, 1, 0], [.13, 2.1, -1, 0], [.07, 2, 0, 0], [2, .07, 0, 0]]) mesh(new THREE.BoxGeometry(a, b, .14), wood, w, c, d, .05);
    }

    // mesa com toalha xadrez
    const cloth = canvasTexture(1024, 1024, (g) => {
      g.fillStyle = '#fff4dc'; g.fillRect(0, 0, 1024, 1024);
      g.fillStyle = 'rgba(198,61,47,.55)';
      for (let i = 0; i < 16; i += 2) { g.fillRect(i * 64, 0, 64, 1024); g.fillRect(0, i * 64, 1024, 64); }
    });
    const clothMat = new THREE.MeshStandardMaterial({ map: cloth, roughness: .95 });
    // Mesa comprida: redonda do lado dos outros e chegando até você.
    const top = new THREE.Shape();
    top.moveTo(3.5, -8); top.lineTo(2.9, 0); top.absellipse(0, 0, 2.9, 2.05, 0, Math.PI, false); top.lineTo(-3.5, -8);
    const boards = canvasTexture(512, 512, (g) => {
      for (let i = 0; i < 4; i++) {
        g.fillStyle = `hsl(${19 + i} 42% ${25 + (i % 2) * 2}%)`; g.fillRect(0, i * 128, 512, 126);
        g.fillStyle = 'rgba(0,0,0,.09)';
        for (let k = 0; k < 16; k++) g.fillRect(0, i * 128 + Math.random() * 124, 512, 1 + Math.random() * 2);
      }
    });
    boards.wrapS = boards.wrapT = THREE.RepeatWrapping; boards.repeat.set(.4, .4);
    const table = mesh(new THREE.ExtrudeGeometry(top, { depth: .16, bevelSize: .04, bevelThickness: .04, bevelSegments: 3, curveSegments: 40 }),
      [new THREE.MeshStandardMaterial({ map: boards, roughness: .6 }), flat('#4a2918', .6)], s, 0, .8, 0);
    table.rotation.x = -Math.PI / 2;
    mesh(new THREE.CylinderGeometry(.4, .7, .8, 24), wood, s, 0, .4, 0);
    mesh(new THREE.CylinderGeometry(1.05, 1.05, .015, 64), clothMat, s, 0, 1.01, .25);

    // seta que aponta de quem é a vez
    const arrowShape = (k) => {
      const a = new THREE.Shape();
      [[-.17, -.5], [.17, -.5], [.17, 0], [.46, 0], [0, .56], [-.46, 0], [-.17, 0]].forEach(([x, y], i) => {
        const dx = Math.sign(x) * k, dy = y > 0 ? k * 1.6 : -k; i ? a.lineTo(x + dx, y + dy) : a.moveTo(x + dx, y + dy);
      });
      return new THREE.ExtrudeGeometry(a, { depth: .06, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }).rotateX(Math.PI / 2);
    };
    this.arrow = new THREE.Group(); this.arrow.position.set(0, 1.1, .25); this.arrow.scale.set(1.1, 1, 1.45);
    mesh(arrowShape(.07), flat('#fff4dc', .8), this.arrow);
    mesh(arrowShape(0), flat('#d33f30', .45), this.arrow, 0, .07);
    mesh(new THREE.CylinderGeometry(.1, .12, .06, 24), flat('#f2c14e', .3), this.arrow, 0, .11, -.05);
    s.add(this.arrow);

    // tigela de pipoca e copos
    const bowl = mesh(new THREE.SphereGeometry(.4, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), flat('#3f7fae', .35), s, 1.75, 1.24, .55);
    bowl.scale.y = .6; bowl.material.side = THREE.DoubleSide;
    const corn = flat('#fff1c4', .9);
    for (let i = 0; i < 46; i++) { const a = Math.random() * 7, r = Math.sqrt(Math.random()) * .33; lump(corn, s, 1.75 + Math.cos(a) * r, 1.23 + (.33 - r) * .3, .55 + Math.sin(a) * r, .06 + Math.random() * .03); }
    [[-1.7, .75, '#e8912f'], [1.3, -.1, '#8fbf4d'], [2.35, .35, '#c8453a'], [-1.35, .1, '#e8c13a']].forEach(([x, z, c]) => {
      const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: .15, transparent: true, opacity: .85 });
      mesh(new THREE.CylinderGeometry(.12, .09, .28, 20), m, s, x, 1.15, z);
    });

    // luminária
    const shade = mesh(new THREE.ConeGeometry(.85, .5, 40, 1, true), new THREE.MeshStandardMaterial({ color: '#d99a2b', side: THREE.DoubleSide, emissive: '#7a4a08', emissiveIntensity: .7 }), s, 0, 4.75, -.6);
    shade.castShadow = false;
    mesh(new THREE.CylinderGeometry(.015, .015, 4), wood, s, 0, 7, -.6).castShadow = false;
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, [2, 1, .75][this.quality || 0]));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
  }

  // people: [{ id, look, name, sub, cardKey, card, turn, off, crown, bubble }]
  // play: em jogo, com o seu suporte de cartas embaixo; turn: id de quem joga (ou 'me').
  // side: fração da largura coberta por um painel à esquerda; rise: idem, embaixo.
  set(people, { side = 0, rise = 0, play = false, turn = null } = {}) {
    this.side = side; this.rise = rise; this.play = play; this.turnId = turn;
    const ids = new Set(people.map((p) => p.id));
    for (const [id, p] of this.puppets) if (!ids.has(id)) { this.drop(p); this.puppets.delete(id); }
    const n = people.length;
    // Lugares igualmente espaçados na largura, para nenhuma carta cobrir a do vizinho.
    const wide = Math.min(3.25, (n - 1) * (play && this.w > 700 ? .85 : .62));
    const seat = (i) => {
      const x = n < 2 ? 0 : -wide + (2 * wide * i) / (n - 1);
      return { x, z: -2.55 * Math.sqrt(1 - Math.min(1, Math.abs(x) / 3.3) ** 2) };
    };
    people.forEach((d, i) => {
      const key = d.look.type + d.look.color;
      let p = this.puppets.get(d.id);
      if (p && p.key !== key) { this.drop(p); p = null; }
      if (!p) {
        p = new Puppet(d.look);
        p.key = key;
        p.tag = document.createElement('button');
        p.tag.type = 'button'; p.tag.className = 'tag';
        p.tag.append(document.createElement('b'), document.createElement('span'));
        p.tag.onclick = () => this.onTag(d.id);
        p.bubble = document.createElement('div');
        this.labels.append(p.tag, p.bubble);
        p.onPop = () => this.stuffing(p, d.look.color);
        this.scene.add(p.root);
        p.stool = mesh(this.stoolGeo ||= new THREE.CylinderGeometry(.42, .36, SEAT, 28), this.stoolMat ||= flat('#8a5230', .7), this.scene);
        p.rack = this.miniRack();
        this.puppets.set(d.id, p);
      }
      p.low = n > 4 && i % 2 === 1; // em tela estreita, nomes em duas alturas
      p.target = seat(i);
      p.at ||= { ...p.target };
      p.rack.visible = play && d.up !== undefined;
      p.rack.scale.setScalar(n > 5 ? .82 : 1);
      p.rack.userData.cards.forEach((c, k) => { c.visible = k < Math.ceil((d.up || 0) * 8); });
      p.tag.children[0].textContent = d.name;
      p.tag.children[1].textContent = d.sub || '';
      p.tag.title = d.title || '';
      p.tag.classList.toggle('turn', !!d.turn);
      p.tag.classList.toggle('off', !!d.off);
      p.tag.hidden = !!d.noTag;
      p.setCard(d.cardKey ?? null, d.card);
      p.crown.visible = !!d.crown;
      if (d.bubble && d.bubble.text !== p.answer?.text) p.gesture({ yes: 'Yes', no: 'No' }[d.bubble.cls]);
      p.answer = d.bubble || null;
    });
    // Quanto da mesa precisa caber na largura.
    this.need = Math.max(1.7, 5 * (wide + .85) / (5.6 - seat(n - 1).z));
  }

  // Suporte dos outros, visto por trás: quanto menos cartas em pé, mais perto de descobrir.
  miniRack() {
    const g = new THREE.Group(), k = this.mini ||= {
      wood: flat('#4a2918', .65), body: new THREE.BoxGeometry(1, .26, .1), step: new THREE.BoxGeometry(1, .14, .3), card: new THREE.BoxGeometry(.1, .15, .012),
      faces: [0, 1, 2, 3, 4, 5].map((i) => i === 4 ? new THREE.MeshStandardMaterial({ map: cardTexture(null, null, true), roughness: .8 }) : flat('#e8cf9f', .8)),
    };
    mesh(k.body, k.wood, g, 0, .13, 0);
    mesh(k.step, k.wood, g, 0, .07, -.2);
    g.userData.cards = Array.from({ length: 8 }, (_, i) => mesh(k.card, k.faces, g, (i - 3.5) * .118, .33, 0));
    this.scene.add(g);
    return g;
  }

  drop(p) { p.dispose(); p.stool.removeFromParent(); p.rack.removeFromParent(); p.tag.remove(); p.bubble.remove(); }

  setBubble(p) {
    const live = p.emote && performance.now() < p.emoteEnd ? p.emote : p.answer;
    const key = live ? live.text + live.cls : '';
    if (p.bubbleKey === key) return;
    p.bubbleKey = key;
    p.bubble.hidden = !live;
    if (live) { p.bubble.textContent = live.text; p.bubble.className = 'bubble ' + live.cls; }
  }

  emote(id, e) {
    const p = this.puppets.get(id);
    if (p) { p.gesture({ '👏': 'Wave', '😱': 'Duck' }[e]); p.emote = { text: e, cls: 'emote' }; p.emoteEnd = performance.now() + 2200; }
  }

  headPos(id) {
    const p = this.puppets.get(id);
    return p ? p.root.localToWorld(new Vector3(0, 2, .4)) : new Vector3(0, 1.9, 4.6); // quem não aparece é você
  }

  throwAt(from, to, onHit) {
    const paper = this.paper ||= flat('#fbf7ea', 1);
    const m = mesh(this.paperGeo ||= new THREE.IcosahedronGeometry(.13, 0), paper, this.scene);
    this.throws.push({ m, a: this.headPos(from), to, t: 0, onHit });
  }

  explode(at, make, n, speed) {
    if (calm) n = Math.ceil(n / 5);
    for (let i = 0; i < n; i++) {
      const m = make(i);
      m.position.copy(at);
      this.scene.add(m);
      const dir = new Vector3(Math.random() - .5, Math.random() * .8 - .1, Math.random() - .3).normalize();
      this.bits.push({ m, v: dir.multiplyScalar(speed * (.4 + Math.random())), life: 2.6 + Math.random(), spin: Math.random() * 6 });
    }
  }

  stuffing(p, color) {
    this.slow = 1.3; // câmera lenta logo depois do estouro
    const puff = this.puff ||= flat('#fffaf0', 1);
    const rag = flat(color, 1); rag.side = THREE.DoubleSide;
    const patch = this.patch ||= new THREE.CircleGeometry(.12, 5);
    this.explode(p.root.position.clone().add(new Vector3(0, 1.6, 0)), (i) => {
      const m = i % 4 ? new THREE.Mesh(ball, puff) : new THREE.Mesh(patch, rag);
      if (i % 4) m.scale.setScalar(.05 + Math.random() * .1);
      return m;
    }, 110, 4.2);
  }

  confetti(id) {
    const geo = this.confGeo ||= new THREE.PlaneGeometry(.09, .15);
    const mats = this.confMats ||= ['#c63d2f', '#f2c14e', '#3fa7a0', '#4f7fd1', '#e58bb0'].map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    this.explode(this.headPos(id).add(new Vector3(0, .9, 0)), (i) => new THREE.Mesh(geo, mats[i % 5]), 150, 4.6);
    const p = this.puppets.get(id);
    if (p) p.hop = 2.6;
  }

  pop(id) { const p = this.puppets.get(id); if (p) { p.burst = 0; p.popped = false; } }
  suspense(id) { const p = this.puppets.get(id); if (p) p.shake = 4; }

  frame(dt, t) {
    if (!this.w) return;
    this.slow = Math.max(0, (this.slow || 0) - dt);
    const levels = this.getLevels();

    // câmera
    const cam = this.camera, ease = 1 - Math.exp(-dt * 3.5);
    const focus = this.puppets.get(this.focus);
    const goal = focus ? focus.root.position.clone().multiplyScalar(.75).setY(2) : new Vector3(0, this.play ? 1.93 : 2.02, -.5);
    this.look.lerp(goal, ease);
    const dist = focus ? 4.3 : 5.6;
    const pos = new Vector3(this.look.x * .35, 3, dist);
    cam.position.lerp(pos, this.started ? ease : 1);
    cam.lookAt(this.look);
    if (this.play && this.rack?.box) this.rise = 1 - this.rack.box[1] / this.h;
    const usable = cam.aspect * (1 - (this.side || 0));
    const half = Math.max(.285, Math.atan((focus ? 1.15 : this.need || 1.7) / 5 / usable));
    const fov = THREE.MathUtils.radToDeg(this.play
      ? 2 * Math.atan(Math.max(.25 / (1 - this.rise), (focus ? 1.15 : this.need) / 5 / usable))
      : half * 2 / (1 - (this.rise || 0) * .5));
    cam.fov = this.started ? lerp(cam.fov, fov, ease) : fov;
    cam.setViewOffset(this.w, this.h, -this.w * (this.side || 0) / 2, this.h * (this.rise || 0) / 2, this.w, this.h);
    this.started = true;

    const v = new Vector3();
    for (const [id, p] of this.puppets) {
      for (const k of ['x', 'z']) p.at[k] = lerp(p.at[k], p.target[k], 1 - Math.exp(-dt * 5));
      p.root.position.set(p.at.x, SEAT, p.at.z);
      p.stool.position.set(p.root.position.x, SEAT / 2, p.root.position.z);
      p.root.rotation.y = Math.atan2(cam.position.x * .6 - p.root.position.x, 3.6 - p.root.position.z);
      p.rack.position.set(p.at.x * .78, 1.0, p.at.z * .66);
      p.rack.rotation.y = -p.at.x * .22;
      p.level = levels[id] || 0;
      p.update(dt, t);
      this.setBubble(p);
      const aside = this.focus && this.focus !== id;
      const put = (el, y, z, ay) => {
        el.style.visibility = aside ? 'hidden' : '';
        if (el.hidden || aside) return;
        v.set(0, y, z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.root.rotation.y).add(p.root.position).project(cam);
        const w = el.offsetWidth, h = el.offsetHeight;
        const x = Math.min(this.w - w - 4, Math.max(4, (v.x + 1) / 2 * this.w - w / 2));
        const yy = Math.min(this.h - h - 4, Math.max(4, (1 - v.y) / 2 * this.h - h * ay));
        el.style.transform = `translate(${x.toFixed(1)}px, ${yy.toFixed(1)}px)`;
      };
      put(p.tag, this.play ? 1.25 : 1, .55, p.low && (this.w < 700 || this.puppets.size > 5) ? -.95 : 0);
      put(p.bubble, 3, .4, p.low && this.w < 700 ? 1.9 : .8);
    }

    // A seta gira pelo caminho mais curto.
    this.arrow.visible = !!this.play;
    const to = this.puppets.get(this.turnId);
    const aimAt = to ? Math.atan2(to.at.x, to.at.z - .25) : 0;
    const turn = Math.atan2(Math.sin(aimAt - this.arrow.rotation.y), Math.cos(aimAt - this.arrow.rotation.y));
    if (this.turnId) this.arrow.rotation.y += turn * (1 - Math.exp(-dt * 6));

    const bitDt = this.slow ? dt * .3 : dt;
    this.bits = this.bits.filter((b) => {
      b.life -= bitDt;
      b.v.y -= 5 * bitDt; b.v.multiplyScalar(1 - 1.1 * bitDt);
      b.m.position.addScaledVector(b.v, bitDt);
      if (b.m.position.y < .04) { b.m.position.y = .04; b.v.set(0, 0, 0); } else { b.m.rotation.x += b.spin * bitDt; b.m.rotation.y += b.spin * bitDt; }
      if (b.life > 0) return true;
      b.m.removeFromParent();
      return false;
    });
    this.throws = this.throws.filter((o) => {
      o.t += dt / .65;
      const end = this.headPos(o.to);
      o.m.position.lerpVectors(o.a, end, Math.min(1, o.t));
      o.m.position.y += Math.sin(Math.min(1, o.t) * Math.PI) * .9;
      o.m.rotation.x += dt * 9;
      if (o.t < 1) return true;
      const p = this.puppets.get(o.to);
      if (p) p.gesture('HitReact');
      o.onHit?.();
      o.m.removeFromParent();
      return false;
    });
    this.renderer.setViewport(0, 0, this.w, this.h);
    this.renderer.clear();
    this.renderer.render(this.scene, cam);
    if (this.play && this.rack) {
      this.rack.top = this.canvas.parentElement.offsetTop;
      this.rack.render(this.renderer, dt, this.h);
    }
  }
}
