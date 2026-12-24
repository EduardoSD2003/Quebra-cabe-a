// Um fantoche: modelo 3D animado, carta na testa, coroa e reações.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { imageOf } from './cards.js';
import { cardTexture } from './cardface.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, k) => a + (b - a) * k;
const EYES = 1.72;   // altura dos olhos de todos, para as cartas ficarem alinhadas
const CARD_H = .86;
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

// O ninja traz uma lâmina na mão, no mesmo material do branco dos olhos.
function dropBlade(model) {
  model.traverse((o) => {
    if (o.material?.name !== 'Eye_White') return;
    const { index, attributes: { skinIndex, skinWeight } } = o.geometry;
    const head = o.skeleton.bones.findIndex((b) => b.name === 'Head');
    const onHead = (v) => [0, 1, 2, 3].some((k) => skinIndex.getComponent(v, k) === head && skinWeight.getComponent(v, k) > .5);
    const keep = [];
    for (let i = 0; i < index.count; i += 3) if (onHead(index.getX(i))) keep.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
    o.geometry.setIndex(keep);
  });
}

export class Puppet {
  constructor(look) {
    this.root = new THREE.Group();
    this.look = look;
    this.level = this.talk = this.shake = this.hop = this.scale = 0;
    this.burst = null;
    this.seed = Math.random() * 10;
    this.own = []; // materiais só deste fantoche

    this.card = new THREE.Mesh(new THREE.BoxGeometry(.66, CARD_H, .02), [0, 0, 0, 0, 0, 0].map((_, i) => i === 4
      ? new THREE.MeshBasicMaterial({ toneMapped: false }) : new THREE.MeshStandardMaterial({ color: '#fff4dc' })));
    this.card.castShadow = true;
    this.card.visible = false;
    this.crown = this.makeCrown();
    this.crown.visible = false;
    this.root.add(this.card, this.crown);
    load(look.type).then((g) => { if (!this.gone) this.build(g); }).catch((e) => console.warn('Fantoche não carregou', e));
  }

  makeCrown() {
    const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: .65, roughness: .3, side: THREE.DoubleSide });
    this.own.push(gold);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(.33, .3, .16, 24, 1, true), gold));
    for (let i = 0; i < 7; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(.08, .2, 8), gold);
      spike.position.set(Math.sin(i * .898) * .31, .15, Math.cos(i * .898) * .31);
      g.add(spike);
    }
    return g;
  }

  build(gltf) {
    const model = this.model = clone(gltf.scene);
    this.root.add(model);
    const tint = new THREE.Color(this.look.color), painted = new Map();
    const meshes = [];
    model.traverse((o) => {
      if (/^(Orc_Weapon|Carrot|Mushroom)$/.test(o.name)) o.visible = false; // sem armas à mesa
      if (!o.isMesh) return;
      meshes.push(o);
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      if (!painted.has(o.material)) {
        const m = o.material.clone();
        m.roughness = .75; m.metalness = 0;
        if (/_Main(\.\d+)?$/.test(o.material.name)) m.color.copy(tint);
        else if (/Eye_White|Teeth/.test(o.material.name)) m.color.set('#fffdf5');
        else if (!/Eye_Black/.test(o.material.name)) m.color.multiplyScalar(2.1); // o pacote é escuro para esta luz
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

    // Mede o modelo na pose parada: olhos na mesma altura, carta logo acima deles.
    const at = this.root.matrixWorld.clone().invert(), v = new THREE.Vector3();
    const each = (test, fn) => {
      this.root.updateMatrixWorld(true); // atualiza também a matriz de encaixe do esqueleto
      at.copy(this.root.matrixWorld).invert();
      for (const o of meshes) {
        if (!o.visible || o.parent?.visible === false || !test(o.material)) continue;
        o.skeleton?.update();
        const n = o.geometry.attributes.position.count;
        for (let i = 0; i < n; i++) fn(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(at));
      }
    };
    // A pupila é igual em todos os modelos (o branco também aparece em garras e armas).
    const pupil = [...painted].filter(([src]) => src.name === (this.look.type === 'sapo' ? 'Eye_White' : 'Eye_Black')).map(([, m]) => m);
    const eye = () => { const ys = [], zs = []; each((m) => pupil.includes(m), (q) => { ys.push(q.y); zs.push(q.z); }); return [ys, zs].map((l) => l.sort((m, n) => m - n)[l.length >> 1]); };
    this.root.scale.setScalar(1);
    const size = EYES / eye()[0];
    model.scale.multiplyScalar(size);
    const [eyeY, eyeZ] = eye(), bottom = eyeY + .19 * size;
    let front = -9, top = 0;
    each(() => true, (p) => {
      if (Math.abs(p.x) < .3 && p.y > bottom - .05 && p.y < bottom + CARD_H * .7) front = Math.max(front, p.z);
      if (Math.abs(p.x) < .2) top = Math.max(top, p.y);
    });
    if (front < -5) front = eyeZ;
    this.card.position.set(0, bottom + CARD_H / 2, front + .04);
    this.card.rotation.x = -.08;
    this.crown.position.set(0, top, eyeZ - .35);
    this.head.attach(this.card);
    this.head.attach(this.crown);
    this.root.scale.setScalar(Math.max(.0001, this.scale));
    this.mixer.setTime(this.seed); // cada um respira num ritmo
    this.ready = true;
    this.gesture('Wave');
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

  setCard(key, card) {
    if (this.cardKey === key) return;
    this.cardKey = key;
    this.card.visible = key !== null;
    const paint = (picture) => {
      const face = this.card.material[4];
      face.map?.dispose();
      face.map = key === null ? null : cardTexture(card, picture);
      face.needsUpdate = true;
    };
    paint();
    if (card?.i) {
      const picture = new Image();
      picture.onload = () => { if (this.cardKey === key) paint(picture); };
      picture.src = imageOf(card.i);
    }
  }

  dispose() {
    this.gone = true;
    this.mixer?.stopAllAction();
    this.root.removeFromParent();
    this.setCard(null);
    for (const m of [...this.own, ...this.card.material]) m.dispose();
    this.card.geometry.dispose();
    this.crown.traverse((o) => o.geometry?.dispose());
  }

  update(dt, t) {
    this.shake = Math.max(0, this.shake - dt * 1.6);
    if (this.ready) {
      if (this.hop > 0) { this.hop -= dt; if (!this.playing) this.gesture('Jump'); }
      if (this.playing && (this.until -= dt) <= 0) {
        this.playing.fadeOut(.25);
        this.idle.reset().fadeIn(.25).play();
        this.playing = null;
      }
      this.mixer.update(calm ? 0 : dt);
      // A animação reescreve a cabeça a cada quadro; a voz e o suspense somam por cima.
      this.talk = lerp(this.talk, this.level, 1 - Math.exp(-dt * 22));
      this.head.scale.set(1 + this.talk * .04, 1 + this.talk * .12, 1 + this.talk * .04);
      this.head.rotation.x -= this.talk * .22;
      this.head.rotation.z += Math.sin(t * 34) * Math.min(1, this.shake) * .09;
    }
    let s = 1;
    if (this.burst !== null) {
      this.burst += dt;
      const b = this.burst;
      if (b < .95) s = 1 + b * .55 + Math.sin(b * 45) * .03;
      else if (b < 3.2) { s = 0; if (!this.popped) { this.popped = true; this.onPop?.(); } } else { this.burst = null; this.popped = false; this.scale = 0; s = 1; }
    }
    this.scale = this.burst !== null ? s : this.ready ? lerp(this.scale, 1, 1 - Math.exp(-dt * 8)) : 0;
    this.root.scale.setScalar(Math.max(.0001, this.scale));
  }
}
