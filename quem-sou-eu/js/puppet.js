// Um fantoche: modelo animado, olhos que olham e piscam, carta na testa e reações.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { imageOf } from './cards.js';
import { PROFILES } from './theme.js';
import { calm, cardGeometry, cardTexture, ease, lerp } from './kit.js';

const { Vector3, Color } = THREE;
const EYES = 1.72;   // altura dos olhos de todos, para as cartas ficarem alinhadas
const CARD_W = .68, CARD_H = .89;
const clamp = THREE.MathUtils.clamp;

// ---------- modelos ----------
const loader = new GLTFLoader();
const cache = new Map();
const load = (type) => {
  if (!cache.has(type)) {
    const job = loader.loadAsync(new URL(`../models/${type}.glb`, import.meta.url).href);
    if (type === 'ninja') job.then((g) => dropBlade(g.scene)).catch(() => {});
    job.catch(() => cache.delete(type)); // permite tentar de novo
    cache.set(type, job);
  }
  return cache.get(type);
};

// O ninja traz uma espada na mão esquerda: tira os triângulos presos a esse dedo.
function dropBlade(model) {
  model.traverse((o) => {
    if (!o.isSkinnedMesh || !/_Main|Gold|Birb/.test(o.material.name)) return;
    const { index, attributes: { skinIndex, skinWeight } } = o.geometry;
    const hand = o.skeleton.bones.findIndex((b) => b.name === 'Middle1L');
    const held = (v) => [0, 1, 2, 3].some((k) => skinIndex.getComponent(v, k) === hand && skinWeight.getComponent(v, k) > .5);
    const keep = [];
    for (let i = 0; i < index.count; i += 3) if (!held(index.getX(i))) keep.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
    o.geometry.setIndex(keep);
  });
}

// ---------- rosto ----------
// up/low: quanto cada pálpebra abre (soma ao repouso); tilt: bravo (+) ou triste (-); pupil: tamanho.
const FACES = {
  neutro: { up: 0, low: 0, tilt: 0, pupil: 1 },
  feliz: { up: -.15, low: -.62, tilt: -.1, pupil: 1.1 },
  sim: { up: -.2, low: -.4, tilt: 0, pupil: 1.1 },
  nao: { up: .32, low: -.2, tilt: .3, pupil: .9 },
  duvida: { up: .12, low: -.1, tilt: -.26, pupil: .92, look: [-.5, .5] },
  susto: { up: -.7, low: .3, tilt: 0, pupil: .62 },
  triste: { up: .34, low: 0, tilt: -.42, pupil: 1.1, look: [0, -.5] },
  bravo: { up: .4, low: -.35, tilt: .45, pupil: .85 },
};
const GESTURES = { feliz: 'Wave', sim: 'Yes', nao: 'No', susto: 'HitReact', triste: 'No', bravo: 'Punch' };

const unit = {
  ball: new THREE.SphereGeometry(1, 28, 20),
  iris: new THREE.SphereGeometry(1.012, 24, 8, 0, Math.PI * 2, 0, .72).rotateX(Math.PI / 2),
  pupil: new THREE.SphereGeometry(1.024, 24, 8, 0, Math.PI * 2, 0, .47).rotateX(Math.PI / 2),
  lid: new THREE.SphereGeometry(1.07, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  tape: new THREE.BoxGeometry(.24, .1, .012),
};
const shared = {
  white: new THREE.MeshStandardMaterial({ color: '#fffdf6', roughness: .18 }),
  black: new THREE.MeshStandardMaterial({ color: '#10161d', roughness: .12 }),
  shine: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
  tape: new THREE.MeshStandardMaterial({ color: '#ffd76a', roughness: .5, transparent: true, opacity: .93 }),
};
let cardGeo;

class Eye {
  constructor(r, skin, iris) {
    this.root = new THREE.Group();
    this.root.scale.setScalar(r);
    this.root.add(new THREE.Mesh(unit.ball, shared.white));
    this.gaze = new THREE.Group();
    this.pupil = new THREE.Group();
    this.pupil.add(new THREE.Mesh(unit.iris, iris), new THREE.Mesh(unit.pupil, shared.black));
    const shine = new THREE.Mesh(unit.ball, shared.shine);
    shine.scale.setScalar(.13); shine.position.set(.2, .26, .97);
    this.gaze.add(this.pupil, shine);
    this.up = new THREE.Group(); this.low = new THREE.Group();
    const a = new THREE.Mesh(unit.lid, skin), b = new THREE.Mesh(unit.lid, skin);
    b.rotation.z = Math.PI;
    this.up.add(a); this.low.add(b);
    this.root.add(this.gaze, this.up, this.low);
    this.root.traverse((o) => { o.frustumCulled = false; });
  }
}

export class Puppet {
  constructor(look, delay = 0) {
    this.root = new THREE.Group();
    this.look = look;
    this.who = PROFILES[look.type] || PROFILES.coelho;
    this.level = this.talk = this.shake = this.hop = this.scale = 0;
    this.grow = -delay;             // entrada: conta a partir daqui
    this.burst = null;
    this.gazeAt = null;             // ponto do mundo para onde olha
    this.yaw = this.pitch = 0;
    this.face = 'neutro'; this.faceUntil = 0;
    this.now = { ...FACES.neutro };
    this.nextBlink = 1 + Math.random() * 3; this.blink = 1;
    this.nextIdle = 6 + Math.random() * 10;
    this.glance = [0, 0]; this.nextGlance = 0;
    this.seed = Math.random() * 10;
    this.own = [];

    const side = new THREE.MeshStandardMaterial({ color: '#f3e3c2', roughness: .8 });
    this.front = new THREE.MeshBasicMaterial({ toneMapped: false, color: '#f6f2ea' });
    this.back = new THREE.MeshStandardMaterial({ color: '#12414f', roughness: .7 });
    this.own.push(side, this.front, this.back);
    // A carta gira em torno da base, onde as fitas a prendem na testa.
    this.card = new THREE.Group();
    this.paper = new THREE.Mesh(cardGeo ||= cardGeometry(CARD_W, CARD_H, .025), [this.front, side, this.back]);
    this.paper.position.y = CARD_H / 2;
    this.paper.castShadow = true;
    this.card.add(this.paper);
    for (const s of [-1, 1]) {
      const tape = new THREE.Mesh(unit.tape, shared.tape);
      tape.position.set(s * CARD_W * .43, .015, .018); tape.rotation.z = s * -.95;
      this.card.add(tape);
    }
    this.card.visible = false;
    this.crown = this.makeCrown();
    this.crown.visible = false;
    this.root.add(this.card, this.crown);
    load(look.type).then((g) => { if (!this.gone) this.build(g); }).catch((e) => console.warn('Fantoche não carregou', e));
  }

  makeCrown() {
    const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#ffc83d', metalness: .7, roughness: .22, side: THREE.DoubleSide });
    this.own.push(gold);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(.33, .3, .16, 28, 1, true), gold), new THREE.Mesh(new THREE.TorusGeometry(.305, .03, 8, 28).rotateX(Math.PI / 2).translate(0, -.08, 0), gold));
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 7, x = Math.sin(a) * .32, z = Math.cos(a) * .32;
      g.add(new THREE.Mesh(new THREE.ConeGeometry(.075, .22, 10).translate(x, .17, z), gold), new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8).translate(x, .3, z), gold));
    }
    return g;
  }

  build(gltf) {
    const model = this.model = clone(gltf.scene);
    this.root.add(model);
    const tint = new Color(this.look.color), painted = new Map(), meshes = [];
    model.traverse((o) => {
      if (/^(Orc_Weapon|Carrot|Mushroom)$/.test(o.name)) o.visible = false; // sem armas à mesa
      if (o.isMesh && /^(Wood|Straps|Metal)$/.test(o.material.name)) o.visible = false;
      if (!o.isMesh) return;
      meshes.push(o);
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      if (!painted.has(o.material)) {
        const src = o.material.name;
        // Corpo de pelúcia: um brilho suave nas bordas em vez de plástico.
        const m = new THREE.MeshPhysicalMaterial({ color: o.material.color, roughness: .82, sheen: .7, sheenRoughness: .45 });
        if (/_Main(\.\d+)?$/.test(src)) m.color.copy(tint);
        else if (/Eye_White|Teeth/.test(src)) { m.color.set('#fffdf5'); m.roughness = .3; m.sheen = 0; } else if (/Gold/.test(src)) { m.color.set('#ffc83d'); m.metalness = .6; m.roughness = .3; m.sheen = 0; } else if (!/Eye_Black/.test(src)) m.color.multiplyScalar(2.1); // o pacote é escuro para esta luz
        m.sheenColor.copy(m.color).lerp(new Color('#ffffff'), .45);
        painted.set(o.material, m);
        this.own.push(m);
      }
      o.material = painted.get(o.material);
    });
    this.mixer = new THREE.AnimationMixer(model);
    this.clips = Object.fromEntries(gltf.animations.map((a) => [a.name.replace(/.*\|/, ''), a]));
    this.idle = this.mixer.clipAction(this.clips.Idle);
    this.idle.play();
    this.mixer.update(0);
    this.head = model.getObjectByName('Head');
    this.torso = model.getObjectByName('Torso');
    // Braços menores e mãos maiores: proporção de brinquedo.
    for (const s of ['L', 'R']) model.getObjectByName('UpperArm' + s)?.scale.set(1.12, .8, 1.12);

    // ---- mede o modelo na pose parada ----
    const at = new THREE.Matrix4(), v = new Vector3(), spot = this.root.position.clone(), turn = this.root.rotation.y;
    this.root.scale.setScalar(1); this.root.position.set(0, 0, 0); this.root.rotation.y = 0;
    const each = (test, fn) => {
      this.root.updateMatrixWorld(true); // atualiza também a matriz de encaixe do esqueleto
      at.copy(this.root.matrixWorld).invert();
      for (const o of meshes) {
        if (!o.visible || o.parent?.visible === false || !test(o.material)) continue;
        o.skeleton?.update();
        for (const i of new Set(o.geometry.index.array)) fn(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(at));
      }
    };
    const mats = (name) => [...painted].filter(([src]) => src.name === name).map(([, m]) => m);
    // No sapo as cores do olho vêm trocadas.
    const [ballMat, pupilMat] = (this.look.type === 'sapo' ? ['Eye_Black', 'Eye_White'] : ['Eye_White', 'Eye_Black']).map(mats);
    const middle = (l) => l.sort((a, b) => a - b)[l.length >> 1];
    const ys = []; each((m) => pupilMat.includes(m), (p) => ys.push(p.y));
    const size = EYES / middle(ys);
    model.scale.multiplyScalar(size);
    // Só os dois globos: o branco também aparece em garras e dentes.
    const globes = [new THREE.Box3(), new THREE.Box3()];
    each((m) => ballMat.includes(m), (p) => { if (Math.abs(p.y - EYES) < (this.who.globe || .2) * size && Math.abs(p.x) < .75) globes[p.x > 0 ? 1 : 0].expandByPoint(p); });
    const skin = new THREE.MeshPhysicalMaterial({ color: tint.clone().multiplyScalar(.86), roughness: .8, sheen: .5, sheenRoughness: .5 });
    const iris = new THREE.MeshStandardMaterial({ color: this.who.iris, roughness: .2 });
    this.own.push(skin, iris);
    this.eyes = globes.filter((b) => !b.isEmpty()).map((b, i) => {
      const c = b.getCenter(new Vector3()), r = (b.max.y - b.min.y) / 2 * 1.13, eye = new Eye(r, skin, iris);
      eye.side = i ? 1 : -1; eye.root.position.copy(c);
      this.root.add(eye.root); this.root.updateMatrixWorld(true);
      this.head.attach(eye.root);
      return eye;
    });
    const r = this.eyes.length ? (globes[0].max.y - globes[0].min.y) / 2 * 1.13 : .16;
    const eyeZ = this.eyes.length ? globes[0].getCenter(v).z : 0, bottom = EYES + r + .035;
    let front = -9, top = 0;
    each(() => true, (p) => {
      if (Math.abs(p.x) < .3 && p.y > bottom - .05 && p.y < bottom + CARD_H * .7) front = Math.max(front, p.z);
      if (Math.abs(p.x) < .2) top = Math.max(top, p.y);
    });
    if (front < -5) front = eyeZ;
    this.card.position.set(0, bottom, front + .035);
    this.card.rotation.x = -.1;
    this.crown.position.set(0, top + .04, eyeZ - .35);
    this.root.updateMatrixWorld(true);
    this.head.attach(this.card);
    this.head.attach(this.crown);
    this.top = top;
    this.root.position.copy(spot); this.root.rotation.y = turn;
    this.root.scale.setScalar(.0001);
    this.mixer.setTime(this.seed); // cada um respira num ritmo
    this.idle.timeScale = this.who.tempo;
    this.ready = true;
    if (this.grow >= 0) this.grow = 0;
    this.hello = true;
  }

  // Toca um gesto uma vez e volta a respirar.
  gesture(name) {
    const clip = this.ready && this.clips[name];
    if (!clip || calm) return;
    const a = this.mixer.clipAction(clip);
    if (this.playing && this.playing !== a) this.playing.fadeOut(.15);
    a.reset().setLoop(THREE.LoopOnce).fadeIn(.15).play();
    this.idle.fadeOut(.15);
    this.playing = a;
    this.until = clip.duration - .25;
  }

  // Expressão do rosto por um tempo, com o gesto que combina.
  mood(face, secs = 2, gesture = GESTURES[face]) {
    this.face = face; this.faceUntil = secs;
    if (gesture) this.gesture(gesture);
  }

  setCard(key, card) {
    if (this.cardKey === key) return;
    const had = this.cardKey != null, wasHidden = this.hiddenFace;
    this.cardKey = key;
    this.hiddenFace = !card;
    const paint = (picture) => {
      const old = this.front.map;
      this.front.map = key === null ? null : cardTexture(card, picture);
      this.front.needsUpdate = true; old?.dispose();
    };
    const show = () => {
      if (this.cardKey !== key) return;
      paint();
      if (card?.i) {
        const picture = new Image();
        picture.onload = () => { if (this.cardKey === key) paint(picture); };
        picture.src = imageOf(card.i);
      }
    };
    this.card.visible = key !== null;
    if (key === null) { this.front.map?.dispose(); this.front.map = null; return; }
    if (had && wasHidden && card && !calm) { this.flip = 1; this.onFlip = show; return; } // vira e revela
    show();
    this.slap = 1; // a carta nova é colada com um tapinha
  }
  repaint(card) { const k = this.cardKey; if (k != null) { this.cardKey = undefined; this.setCard(k, card); this.slap = 0; } }

  dispose() {
    this.gone = true;
    this.mixer?.stopAllAction();
    this.root.removeFromParent();
    this.setCard(null);
    for (const m of this.own) m.dispose();
    this.crown.traverse((o) => o.geometry?.dispose());
  }

  updateFace(dt, t) {
    this.faceUntil -= dt;
    const face = FACES[this.faceUntil > 0 ? this.face : 'neutro'], k = ease(dt, 11);
    for (const f of ['up', 'low', 'tilt', 'pupil']) this.now[f] = lerp(this.now[f], face[f], k);
    if ((this.nextBlink -= dt) < 0) { this.nextBlink = this.who.blink * (.5 + Math.random()); this.blink = 0; }
    this.blink = Math.min(1, this.blink + dt * 6.5);
    const shut = calm ? 0 : Math.sin(this.blink * Math.PI);
    if ((this.nextGlance -= dt) < 0) { this.nextGlance = .7 + Math.random() * 2.4; this.glance = [(Math.random() - .5) * .22, (Math.random() - .5) * .14]; }

    // Para onde olhar, visto da cabeça.
    let yaw = 0, pitch = 0;
    if (this.gazeAt) {
      const to = this.root.worldToLocal(this.gazeAt.clone()).sub(new Vector3(0, EYES, .3));
      yaw = clamp(Math.atan2(to.x, Math.max(.2, to.z)), -1.15, 1.15);
      pitch = clamp(Math.atan2(to.y, Math.hypot(to.x, to.z)), -.5, .5);
    }
    this.yaw = lerp(this.yaw, clamp(yaw * .5, -.3, .3), ease(dt, 4)); // sem virar demais: a carta precisa ser lida
    this.pitch = lerp(this.pitch, pitch * .4, ease(dt, 4));
    this.head.rotation.y += this.yaw;
    this.head.rotation.x -= this.pitch;
    if (this.faceUntil > 0 && this.face === 'duvida') this.head.rotation.z += .2 * Math.min(1, this.faceUntil * 2);
    const look = this.faceUntil > 0 && face.look;
    const ex = look ? look[0] : clamp(yaw - this.yaw, -.6, .6) + this.glance[0], ey = look ? look[1] : clamp(pitch - this.pitch, -.45, .45) + this.glance[1];
    for (const e of this.eyes) {
      e.gaze.rotation.y = lerp(e.gaze.rotation.y, ex, ease(dt, 14));
      e.gaze.rotation.x = lerp(e.gaze.rotation.x, -ey, ease(dt, 14));
      e.pupil.scale.setScalar(1);
      const p = this.who.pupil * this.now.pupil;
      e.pupil.scale.set(p, p, 1);
      const up = this.who.lid + this.now.up;
      e.up.rotation.set(lerp(up, .62, shut), 0, e.side * this.now.tilt);
      e.low.rotation.x = lerp(1.02 + this.now.low, .4, shut);
    }
  }

  update(dt, t) {
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.grow += dt;
    if (this.ready) {
      if (this.hello && this.grow > .2) { this.hello = false; this.mood('feliz', 1.8); }
      if (this.hop > 0) { this.hop -= dt; if (!this.playing) this.gesture('Jump'); }
      if (this.playing && (this.until -= dt) <= 0) {
        this.playing.fadeOut(.25);
        this.idle.reset().fadeIn(.25).play();
        this.playing = null;
      }
      if (this.chatty && !this.playing && (this.nextIdle -= dt) < 0) {
        this.nextIdle = 9 + Math.random() * 12;
        this.gesture(this.who.idle[Math.floor(Math.random() * this.who.idle.length)]);
      }
      this.mixer.update(calm ? 0 : dt);
      // A animação reescreve a cabeça a cada quadro; voz, olhar e suspense somam por cima.
      this.talk = lerp(this.talk, this.level, ease(dt, 22));
      this.head.scale.set(1 + this.talk * .04, 1 + this.talk * .13, 1 + this.talk * .04);
      this.torso?.scale.setScalar(1 + (calm ? 0 : Math.sin(t * 1.8 * this.who.tempo + this.seed) * .012));
      this.head.rotation.x -= this.talk * .2;
      this.head.rotation.z += Math.sin(t * 34) * Math.min(1, this.shake) * .08;
      this.updateFace(dt, t);
    }
    if (this.flip > 0) {
      const before = this.flip;
      this.flip = Math.max(0, this.flip - dt * 1.7);
      if (before > .5 && this.flip <= .5) this.onFlip?.();
      this.paper.rotation.y = this.flip * Math.PI * 2;
    } else this.paper.rotation.y = 0;
    this.slap = calm ? 0 : Math.max(0, (this.slap || 0) - dt * 3);
    this.paper.scale.setScalar(1 + this.slap * .5); this.paper.position.z = this.slap * .7;
    this.paper.rotation.x = calm ? 0 : -Math.sin(t * 2.1 + this.seed) * .025 - this.talk * .1; // a ponta solta balança

    // Entrada com mola, estouro e volta.
    let s = 0;
    if (this.ready && this.grow > 0) { const g = Math.min(1, this.grow / .55); s = calm ? 1 : 1 + 2.4 * (g - 1) ** 3 + 1.4 * (g - 1) ** 2; }
    if (this.burst !== null) {
      const b = this.burst += dt;
      if (b < .95) s = 1 + b * .5 + Math.sin(b * 45) * .03;
      else if (b < 3.2) { s = 0; if (!this.popped) { this.popped = true; this.onPop?.(); } } else { this.burst = null; this.popped = false; this.grow = 0; s = 0; this.mood('triste', 3.5, null); }
    }
    if (this.leaving !== undefined) { this.leaving -= dt; s *= Math.max(0, this.leaving / .35); }
    this.scale = s;
    this.root.scale.setScalar(Math.max(.0001, s));
  }
}
