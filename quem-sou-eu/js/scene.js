// A mesa em 3D: fantoches, cartas na testa e efeitos.
import * as THREE from 'three';

const { Vector3, Color } = THREE;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, k) => a + (b - a) * k;

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const felt = canvasTexture(128, 128, (g) => {
  for (let i = 0; i < 5000; i++) {
    const v = 90 + Math.random() * 165;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2, 1);
  }
});
felt.wrapS = felt.wrapT = THREE.RepeatWrapping;
felt.repeat.set(3, 3);
felt.colorSpace = THREE.NoColorSpace;
const feltMat = (color) => new THREE.MeshPhysicalMaterial({
  color, roughness: 1, bumpMap: felt, bumpScale: .5, sheen: 1, sheenRoughness: .6, sheenColor: new Color(color).lerp(new Color('#fff'), .4),
});
const flat = (color, roughness = .6) => new THREE.MeshStandardMaterial({ color, roughness });

function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const ball = new THREE.SphereGeometry(1, 32, 24);
const lump = (mat, parent, x, y, z, sx, sy = sx, sz = sx) => {
  const m = mesh(ball, mat, parent, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};

function cardTexture(card) {
  return canvasTexture(320, 420, (g, w, h) => {
    g.fillStyle = '#fff4dc'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c63d2f'; g.lineWidth = 14; g.strokeRect(16, 16, w - 32, h - 32);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2b1c12';
    if (!card) { g.font = '800 250px Grandstander, sans-serif'; g.fillText('?', w / 2, h / 2 + 18); return; }
    if (card.e) { g.font = '165px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.fillText(card.e, w / 2, 155); }
    // Diminui a letra até o nome caber.
    for (let size = 58; size > 18; size -= 4) {
      g.font = `800 ${size}px Grandstander, sans-serif`;
      const rows = [''];
      for (const word of card.n.split(' ')) {
        const next = (rows[rows.length - 1] + ' ' + word).trim();
        if (rows[rows.length - 1] && g.measureText(next).width > w - 60) rows.push(word); else rows[rows.length - 1] = next;
      }
      if (rows.length > (card.e ? 3 : 5) || rows.some((r) => g.measureText(r).width > w - 60) || rows.length * size > (card.e ? 140 : 320)) if (size > 22) continue;
      rows.forEach((r, i) => g.fillText(r, w / 2, (card.e ? 318 : h / 2) + (i - (rows.length - 1) / 2) * size));
      break;
    }
  });
}

// ---------------- fantoche ----------------
class Puppet {
  constructor(look) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.talk = 0; this.level = 0; this.seed = Math.random() * 10; this.shake = 0;
    this.scale = 0; this.burst = null; this.hop = 0;
    const main = feltMat(look.color);
    const dark = feltMat(new Color(look.color).multiplyScalar(.62));
    const light = feltMat(new Color(look.color).lerp(new Color('#fff4dc'), .62));
    const white = flat('#fffdf5', .3), black = flat('#1c1412', .25);
    this.mats = [main, dark, light, white, black];

    mesh(new THREE.CapsuleGeometry(.4, .55, 8, 24), main, this.body, 0, .95, 0);
    lump(light, this.body, 0, .98, .2, .29, .42, .24);
    this.arms = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * .4, 1.2, .08);
      const a = mesh(new THREE.CapsuleGeometry(.11, .42, 6, 14), main, arm, s * .07, -.1, .24);
      a.rotation.x = 1.15;
      lump(light, arm, s * .07, -.19, .5, .14);
      this.body.add(arm);
      return arm;
    });

    const head = this.head = new THREE.Group();
    head.position.y = 1.78;
    this.body.add(head);
    lump(main, head, 0, 0, 0, .56, .5, .5);
    // focinho e boca
    const wide = { sapo: 1.45, pato: 0, monstro: 1.3 }[look.type] ?? 1;
    this.mouth = new THREE.Group();
    this.mouth.position.set(0, -.2, .4);
    head.add(this.mouth);
    if (wide) {
      lump(light, head, 0, -.17, .33, .3 * wide, .2, .22);
      this.jaw = lump(flat('#5a1720', .9), this.mouth, 0, 0, .1, .17 * wide, .02, .08);
      if (look.type !== 'sapo') lump(black, head, 0, -.05, .55, .075, .055, .05);
    } else {
      const beak = flat('#f08a3c', .7);
      lump(beak, head, 0, -.12, .5, .27, .06, .3);
      this.jaw = lump(beak, this.mouth, 0, -.02, .06, .22, .04, .22);
    }
    // olhos: a carta fica na testa, logo acima deles
    const eye = (x, y, z, r) => { lump(white, head, x, y, z, r); lump(black, head, x * .93, y - .01, z + r * .72, r * .5); };
    if (look.type === 'alien') { [-.25, 0, .25].forEach((x) => eye(x, .07, x ? .4 : .46, .1)); } else [-.18, .18].forEach((x) => eye(x, .06, .42, .125));

    const add = {
      urso: () => [-1, 1].forEach((s) => { lump(main, head, s * .43, .42, 0, .19); lump(light, head, s * .43, .42, .1, .11); }),
      coelho: () => [-1, 1].forEach((s) => {
        const e = lump(main, head, s * .33, .82, -.08, .13, .46, .09); e.rotation.z = -s * .22;
        const i = lump(light, head, s * .33, .82, -.01, .07, .35, .05); i.rotation.z = -s * .22;
      }),
      gato: () => [-1, 1].forEach((s) => {
        const e = mesh(new THREE.ConeGeometry(.2, .4, 20), main, head, s * .4, .5, 0); e.rotation.z = -s * .4;
        for (const k of [-1, 0, 1]) { const w = mesh(new THREE.CylinderGeometry(.008, .008, .34), black, head, s * .38, -.14 + k * .06, .4); w.rotation.z = Math.PI / 2 + s * k * .18; }
      }),
      sapo: () => [-1, 1].forEach((s) => lump(main, head, s * .36, .4, .05, .2)),
      monstro: () => {
        [-1, 1].forEach((s) => { const h = mesh(new THREE.ConeGeometry(.1, .42, 16), light, head, s * .4, .55, 0); h.rotation.z = -s * .5; });
        [-1, 1].forEach((s) => { const t = mesh(new THREE.ConeGeometry(.045, .12, 10), white, head, s * .15, -.24, .55); t.rotation.x = Math.PI; });
      },
      pato: () => [-1, 0, 1].forEach((s) => { const f = lump(main, head, s * .12, .6, -.12, .07, .2, .06); f.rotation.z = -s * .5; }),
      dino: () => [0, 1, 2, 3, 4].forEach((i) => {
        const a = i * .42 - .1, c = mesh(new THREE.ConeGeometry(.12, .28, 4), dark, head, 0, Math.cos(a) * .6, -Math.sin(a) * .56); c.rotation.x = -a;
      }),
      alien: () => [-1, 1].forEach((s) => {
        const p = mesh(new THREE.CylinderGeometry(.022, .022, .5), dark, head, s * .4, .6, -.05); p.rotation.z = -s * .45;
        lump(light, head, s * .51, .85, -.05, .1);
      }),
    }[look.type];
    add?.();

    this.card = mesh(new THREE.BoxGeometry(.66, .86, .02), [0, 0, 0, 0, 0, 0].map((_, i) => i === 4 ? new THREE.MeshBasicMaterial({ toneMapped: false }) : flat('#fff4dc')), head, 0, .63, .42);
    this.card.rotation.x = -.12;
    this.card.visible = false;
    this.crown = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: .65, roughness: .3 });
    mesh(new THREE.CylinderGeometry(.33, .3, .16, 24, 1, true), gold, this.crown).material.side = THREE.DoubleSide;
    for (let i = 0; i < 7; i++) mesh(new THREE.ConeGeometry(.08, .2, 8), gold, this.crown, Math.sin(i * .898) * .31, .15, Math.cos(i * .898) * .31);
    this.crown.position.y = .56;
    this.crown.visible = false;
    head.add(this.crown);
  }

  setCard(key, card) {
    if (this.cardKey === key) return;
    this.cardKey = key;
    this.card.visible = key !== null;
    this.card.material[4].map?.dispose();
    this.card.material[4].map = key === null ? null : cardTexture(card);
    this.card.material[4].needsUpdate = true;
  }

  dispose() {
    this.root.removeFromParent();
    this.setCard(null);
    this.root.traverse((o) => { if (o.geometry && o.geometry !== ball) o.geometry.dispose(); });
    [...this.mats, ...this.card.material].forEach((m) => m.dispose());
  }

  update(dt, t) {
    this.talk = lerp(this.talk, this.level, 1 - Math.exp(-dt * 22));
    const idle = calm ? 0 : 1;
    this.jaw.scale.y = (this.beak ? .04 : .02) + this.talk * .13;
    this.mouth.position.y = -.2 - this.talk * .06;
    this.head.rotation.z = Math.sin(t * .9 + this.seed) * .045 * idle + Math.sin(t * 34) * Math.min(1, this.shake) * .09;
    this.head.rotation.x = Math.sin(t * .7 + this.seed * 2) * .03 * idle - this.talk * .1;
    this.body.scale.y = 1 + Math.sin(t * 1.9 + this.seed) * .012 * idle;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.hop = Math.max(0, this.hop - dt);
    this.body.position.y = this.hop ? Math.abs(Math.sin(this.hop * 7)) * .3 : 0;
    this.arms.forEach((a) => { a.rotation.x = lerp(a.rotation.x, this.hop ? -1.9 : 0, .15); });
    let s = 1;
    if (this.burst !== null) {
      this.burst += dt;
      const b = this.burst;
      if (b < .95) s = 1 + b * .55 + Math.sin(b * 45) * .03;
      else if (b < 3.2) { s = 0; if (!this.popped) { this.popped = true; this.onPop?.(); } } else { this.burst = null; this.popped = false; this.scale = 0; s = 1; }
    }
    this.scale = this.burst !== null ? s : lerp(this.scale, 1, 1 - Math.exp(-dt * 8));
    this.root.scale.setScalar(Math.max(.0001, this.scale));
  }
}

// ---------------- cena ----------------
export class Scene {
  constructor(canvas, labels) {
    this.canvas = canvas; this.labels = labels;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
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
    if (this.quality === 2) this.scene.traverse((o) => { if (o.isSpotLight) o.castShadow = false; });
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
    planks.wrapS = planks.wrapT = THREE.RepeatWrapping; planks.repeat.set(5, 3);
    const floor = mesh(new THREE.PlaneGeometry(30, 18), new THREE.MeshStandardMaterial({ map: planks, roughness: .8 }), s);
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
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(26, 8);
    mesh(new THREE.PlaneGeometry(26, 8), new THREE.MeshStandardMaterial({ map: tiles, roughness: .5 }), s, 0, 4, -5.6);
    const wood = flat('#5b321c', .7);
    mesh(new THREE.BoxGeometry(26, 1.3, .12), wood, s, 0, .65, -5.54);
    mesh(new THREE.BoxGeometry(26, .1, .24), flat('#7a4627', .6), s, 0, 1.33, -5.5);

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
    mesh(new THREE.CylinderGeometry(2.05, 2.05, .06, 64), [flat('#c63d2f', .95), clothMat, clothMat], s, 0, .98, 0);
    mesh(new THREE.CylinderGeometry(2.07, 2.2, .34, 64, 1, true), flat('#c24a3c', .95), s, 0, .82, 0);
    mesh(new THREE.CylinderGeometry(.3, .5, .9, 24), wood, s, 0, .4, 0);

    // tigela de pipoca e copos
    const bowl = mesh(new THREE.SphereGeometry(.4, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), flat('#3f7fae', .35), s, 0, 1.24, .75);
    bowl.scale.y = .6; bowl.material.side = THREE.DoubleSide;
    const corn = flat('#fff1c4', .9);
    for (let i = 0; i < 46; i++) { const a = Math.random() * 7, r = Math.sqrt(Math.random()) * .33; lump(corn, s, Math.cos(a) * r, 1.23 + (.33 - r) * .3, .75 + Math.sin(a) * r, .06 + Math.random() * .03); }
    [[-1.0, .55, '#e8912f'], [.95, .7, '#8fbf4d'], [1.0, -.65, '#c8453a'], [-.95, -.7, '#e8c13a']].forEach(([x, z, c]) => {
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
  // side: fração da largura coberta por um painel à esquerda; rise: idem, embaixo.
  set(people, { side = 0, rise = 0 } = {}) {
    this.side = side; this.rise = rise;
    const ids = new Set(people.map((p) => p.id));
    for (const [id, p] of this.puppets) if (!ids.has(id)) { p.dispose(); p.tag.remove(); p.bubble.remove(); this.puppets.delete(id); }
    const n = people.length;
    const spread = n < 2 ? 0 : Math.min(n > 7 ? 2.05 : 1.85, (n - 1) * .33);
    people.forEach((d, i) => {
      const key = d.look.type + d.look.color;
      let p = this.puppets.get(d.id);
      if (p && p.key !== key) { p.dispose(); p.tag.remove(); p.bubble.remove(); p = null; }
      if (!p) {
        p = new Puppet(d.look);
        p.key = key; p.beak = d.look.type === 'pato';
        p.angle = null;
        p.tag = document.createElement('button');
        p.tag.type = 'button'; p.tag.className = 'tag';
        p.tag.append(document.createElement('b'), document.createElement('span'));
        p.tag.onclick = () => this.onTag(d.id);
        p.bubble = document.createElement('div');
        this.labels.append(p.tag, p.bubble);
        p.onPop = () => this.stuffing(p, d.look.color);
        this.scene.add(p.root);
        this.puppets.set(d.id, p);
      }
      p.target = n < 2 ? 0 : -spread + (2 * spread * i) / (n - 1);
      if (p.angle === null) p.angle = p.target;
      p.tag.children[0].textContent = d.name;
      p.tag.children[1].textContent = d.sub || '';
      p.tag.title = d.title || '';
      p.tag.classList.toggle('turn', !!d.turn);
      p.tag.classList.toggle('off', !!d.off);
      p.tag.hidden = !!d.noTag;
      p.setCard(d.cardKey ?? null, d.card);
      p.crown.visible = !!d.crown;
      p.answer = d.bubble || null;
    });
    // Quanto da mesa precisa caber na largura.
    this.need = Math.max(1.7, Math.min(4.5, 1.2 + Math.sin(Math.min(spread, 1.57)) * 2.4 + Math.max(0, n - 5) * .3));
  }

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
    if (p) { p.emote = { text: e, cls: 'emote' }; p.emoteEnd = performance.now() + 2200; }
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
    const goal = focus ? focus.root.position.clone().multiplyScalar(.75).setY(2) : new Vector3(0, 1.85, -.5);
    this.look.lerp(goal, ease);
    const dist = focus ? 4.3 : 5.6;
    const pos = new Vector3(this.look.x * .35, 3, dist);
    cam.position.lerp(pos, this.started ? ease : 1);
    cam.lookAt(this.look);
    const usable = cam.aspect * (1 - (this.side || 0));
    const half = Math.max(.27, Math.atan((focus ? 1.15 : this.need || 1.7) / 5 / usable));
    const fov = THREE.MathUtils.radToDeg(half * 2) / (1 - (this.rise || 0) * .5);
    cam.fov = this.started ? lerp(cam.fov, fov, ease) : fov;
    cam.setViewOffset(this.w, this.h, -this.w * (this.side || 0) / 2, this.h * (this.rise || 0) / 2, this.w, this.h);
    this.started = true;

    const v = new Vector3();
    for (const [id, p] of this.puppets) {
      p.angle = lerp(p.angle, p.target, 1 - Math.exp(-dt * 5));
      p.root.position.set(Math.sin(p.angle) * 2.35, .3, -Math.cos(p.angle) * 2.35);
      p.root.rotation.y = Math.atan2(cam.position.x * .6 - p.root.position.x, 3.6 - p.root.position.z);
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
      put(p.tag, 1.12, .55, 0);
      put(p.bubble, 3, .4, .8);
    }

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
      if (p) p.shake = Math.max(p.shake, .8);
      o.onHit?.();
      o.m.removeFromParent();
      return false;
    });
    this.renderer.render(this.scene, cam);
  }
}
