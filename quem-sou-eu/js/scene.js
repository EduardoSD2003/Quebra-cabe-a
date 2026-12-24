// A mesa em 3D: junta sala, fantoches, câmera e efeitos.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Puppet } from './puppet.js';
import { Rack } from './rack.js';
import { Particles } from './particles.js';
import { MAT_Z, TABLE_Y, buildRoom } from './room.js';
import { Props, calm, canvasTexture, cardBack, cardGeometry, ease, flat, lerp, mesh, round } from './kit.js';

const { Vector3 } = THREE;
const SEAT = .46;                    // altura do assento
const LEVELS = [2, 1.25, .8];        // nitidez máxima em cada nível: alta, média, leve
const CONFETTI = ['#ee6352', '#ffc83d', '#3fae8c', '#4a90d9', '#e0559a'];
// Enquadramento de cada tela. half: metade da altura visível (tangente do ângulo).
const SHOTS = {
  home: { look: [0, 2.5, .2], at: [0, 2.75, 5.7], half: .335, need: 1.35 },
  lobby: { look: [0, 1.95, -.6], at: [0, 2.9, 6], half: .29 },
  play: { look: [0, 2.06, -.5], at: [0, 3.25, 5.3], half: .222 },
  over: { look: [0, 2, -.6], at: [0, 2.7, 5.8], half: .29 },
};

export class Scene {
  constructor(canvas, labels, board) {
    this.canvas = canvas; this.labels = labels;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = .98;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0f2c36');
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
    this.scene.environmentIntensity = .2;
    pmrem.dispose();
    if (board) this.rack = new Rack(board, this.scene.environment);
    this.camera = new THREE.PerspectiveCamera(40, 1, .1, 60);
    this.look = new Vector3(0, 2, 0);
    this.puppets = new Map(); this.leaving = [];
    this.throws = []; this.focus = null; this.mode = 'home';
    this.box = { l: 0, r: 0, t: 0, b: 0 };
    this.spin = 0;
    this.onTag = () => {};
    this.getLevels = () => ({});
    this.room = buildRoom(this.scene);
    this.buildSpinner();
    this.confettiBits = new Particles(this.scene, new THREE.PlaneGeometry(.09, .15), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 320);
    this.fluff = new Particles(this.scene, new THREE.IcosahedronGeometry(1, 2), flat('#ffffff', 1), 200);
    this.dragToSpin();
    this.setQuality('auto');
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    canvas.addEventListener('webglcontextlost', () => { this.lost = setTimeout(() => this.onLost?.(), 4000); });
    canvas.addEventListener('webglcontextrestored', () => clearTimeout(this.lost));
    let last = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const dt = Math.min(.25, (now - last) / 1000);
      last = now;
      this.adapt(dt);
      this.frame(dt, now / 1000);
    });
  }

  // ---------- qualidade ----------
  setQuality(q) {
    this.auto = q === 'auto';
    this.applyQuality(this.auto ? 0 : { alta: 0, media: 1, leve: 2 }[q] ?? 0);
  }
  applyQuality(level) {
    this.quality = level;
    for (const s of [this.scene, this.rack?.scene]) s?.traverse((o) => { if (o.isSpotLight || o.isDirectionalLight) { o.userData.cast ??= o.castShadow; o.castShadow = o.userData.cast && level < 2; } });
    if (this.rack) this.rack.light.shadow.needsUpdate = true;
    this.resize();
  }
  // No automático, computador ou celular lento perde nitidez primeiro, depois as sombras.
  adapt(dt) {
    if (!this.auto || document.hidden || this.quality === 2 || performance.now() < 6000) return;
    this.pace = lerp(this.pace ?? .016, dt, .04);
    if (this.pace < .036) return;
    this.pace = .016;
    this.applyQuality(this.quality + 1);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, LEVELS[this.quality || 0]));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
  }

  // ---------- indicador de turno: ponteiro de latão embutido no tapete ----------
  buildSpinner() {
    const brass = new THREE.MeshStandardMaterial({ color: '#e9b44c', metalness: .75, roughness: .25 });
    const g = this.spinner = new THREE.Group();
    g.position.set(0, TABLE_Y + .02, MAT_Z);
    const hand = new THREE.Shape();
    hand.moveTo(-.055, -.2); hand.quadraticCurveTo(-.09, .2, -.028, .5); hand.lineTo(-.1, .5); hand.quadraticCurveTo(0, .58, 0, .74); hand.quadraticCurveTo(0, .58, .1, .5); hand.lineTo(.028, .5); hand.quadraticCurveTo(.09, .2, .055, -.2); hand.quadraticCurveTo(0, -.27, -.055, -.2);
    g.scale.setScalar(1.15);
    const needle = mesh(new THREE.ExtrudeGeometry(hand, { depth: .016, bevelSize: .008, bevelThickness: .008, bevelSegments: 2 }).rotateX(Math.PI / 2), brass, g, 0, .035);
    needle.receiveShadow = false;
    mesh(new THREE.CylinderGeometry(.085, .1, .05, 28), brass, g, 0, .03);
    mesh(new THREE.SphereGeometry(.04, 16, 10), flat('#ee6352', .3), g, 0, .06).scale.y = .6;
    // fatia de luz na direção de quem joga
    const ray = canvasTexture(256, 256, (c) => {
      const d = c.createRadialGradient(128, 128, 20, 128, 128, 126);
      d.addColorStop(0, 'rgba(255,214,120,0)'); d.addColorStop(.55, 'rgba(255,214,120,.5)'); d.addColorStop(1, 'rgba(255,214,120,.95)');
      c.fillStyle = d; c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 126, Math.PI / 2 - .36, Math.PI / 2 + .36); c.fill();
    });
    this.wedge = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ray, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.wedge.position.y = .004;
    g.add(this.wedge);
    this.scene.add(g);
    // facho sobre o fantoche da vez
    const fade = canvasTexture(8, 256, (c) => { const d = c.createLinearGradient(0, 0, 0, 256); d.addColorStop(0, '#fff'); d.addColorStop(1, '#000'); c.fillStyle = d; c.fillRect(0, 0, 8, 256); });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.12, .95, 4.6, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd98a', alphaMap: fade, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.spot = new THREE.SpotLight('#ffdf9a', 0, 9, .32, .8, 1.4);
    this.scene.add(this.beam, this.spot, this.spot.target);
  }

  // Na tela inicial, arrastar gira o fantoche.
  dragToSpin() {
    let x = null;
    this.canvas.addEventListener('pointerdown', (e) => { if (this.mode === 'home') { x = e.clientX; this.canvas.setPointerCapture(e.pointerId); } });
    this.canvas.addEventListener('pointermove', (e) => { if (x !== null) { this.spin += (e.clientX - x) * .012; x = e.clientX; } });
    for (const n of ['pointerup', 'pointercancel']) this.canvas.addEventListener(n, () => { x = null; });
  }

  // ---------- quem está na mesa ----------
  chair(color) {
    const k = this.chairKit ||= (() => {
      const p = new Props(), wood = '#9a5c2f', dark = '#7a4220';
      p.add(round(.98, .1, .86, .05), wood, [0, SEAT - .09, 0]);
      for (const x of [-.4, .4]) for (const z of [-.33, .33]) p.add(new THREE.CylinderGeometry(.045, .035, SEAT, 12), dark, [x, SEAT / 2 - .07, z]);
      for (const x of [-.44, .44]) p.add(new THREE.CylinderGeometry(.045, .05, 1.35, 14), dark, [x, SEAT + .58, -.42], [-.1, 0, 0]).add(new THREE.SphereGeometry(.075, 14, 10), wood, [x, SEAT + 1.28, -.49]);
      p.add(round(.94, .34, .07, .035), wood, [0, SEAT + 1.02, -.465], [-.1, 0, 0]).add(round(.94, .12, .06, .03), wood, [0, SEAT + .55, -.42], [-.1, 0, 0]);
      return { frame: p.geometry(), wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), pad: round(.86, .12, .74, .055) };
    })();
    const g = new THREE.Group();
    mesh(k.frame, k.wood, g);
    g.userData.pad = mesh(k.pad, flat(color, .95), g, 0, SEAT - .01, .02);
    this.scene.add(g);
    return g;
  }

  // Suporte dos outros, visto por trás: quanto menos cartas em pé, mais perto de descobrir.
  miniRack() {
    const k = this.mini ||= (() => {
      const p = new Props();
      p.add(round(1.04, .2, .13, .04), '#8a4f29', [0, .1, 0]).add(round(1.04, .09, .3, .03), '#7a4220', [0, .045, -.19]).add(round(.96, .02, .02, .008), '#ffd48a', [0, .2, .055]);
      const back = new THREE.MeshStandardMaterial({ map: cardBack(), roughness: .7 }), side = flat('#efe0c0', .8);
      return { body: p.geometry(), wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), card: cardGeometry(.108, .16, .012), mats: [back, side, back] };
    })();
    const g = new THREE.Group();
    mesh(k.body, k.wood, g);
    const cards = g.userData.cards = new THREE.InstancedMesh(k.card, k.mats, 8);
    for (let i = 0; i < 8; i++) cards.setMatrixAt(i, new THREE.Matrix4().makeTranslation((i - 3.5) * .121, .26, -.01));
    cards.frustumCulled = false; g.add(cards);
    this.scene.add(g);
    return g;
  }

  // people: [{ id, look, name, sub, cardKey, card, turn, off, crown, bubble, host, mic, up }]
  // cover: painel da página que tampa parte da cena; top: altura livre para a barra de cima.
  set(people, { mode = 'home', turn = null, cover = null, top = 0, foot = 0 } = {}) {
    if (mode !== this.mode && mode === 'home') this.spin = 0;
    this.mode = mode; this.turnId = turn; this.cover = cover; this.topRoom = top; this.foot = foot;
    const ids = new Set(people.map((p) => p.id));
    for (const [id, p] of this.puppets) if (!ids.has(id)) { this.drop(p, true); this.puppets.delete(id); }
    const n = people.length, play = mode === 'play';
    const wide = Math.min(3.2, (n - 1) * (this.w > 700 ? .86 : .62));
    const seat = (i) => {
      if (mode === 'home') return { x: 0, y: TABLE_Y + .02, z: MAT_Z };
      const x = n < 2 ? 0 : -wide + (2 * wide * i) / (n - 1);
      return { x, y: SEAT + .04, z: -2.62 * Math.sqrt(1 - Math.min(1, Math.abs(x) / 3.4) ** 2) };
    };
    people.forEach((d, i) => {
      const key = d.look.type + d.look.color;
      let p = this.puppets.get(d.id);
      if (p && p.key !== key) { this.drop(p); p = null; }
      if (!p) {
        p = new Puppet(d.look, mode === 'home' ? 0 : i * .07);
        p.key = key; p.id = d.id;
        p.tag = document.createElement('button');
        p.tag.type = 'button'; p.tag.className = 'tag';
        p.tag.append(document.createElement('b'), document.createElement('span'));
        p.tag.onclick = () => this.onTag(d.id);
        p.bubble = document.createElement('div');
        this.labels.append(p.tag, p.bubble);
        p.onPop = () => this.stuffing(p, d.look.color);
        this.scene.add(p.root);
        p.chair = this.chair(d.look.color);
        p.rack = this.miniRack();
        this.puppets.set(d.id, p);
      }
      p.low = n > 4 && i % 2 === 1; // mesa cheia: nomes em duas alturas
      p.target = seat(i);
      p.at ||= { ...p.target };
      p.chair.visible = mode !== 'home';
      p.chatty = !play;
      p.rack.visible = play && d.up !== undefined;
      p.rack.scale.setScalar(n > 5 ? .8 : 1);
      p.rack.userData.cards.count = Math.ceil((d.up || 0) * 8);
      p.tag.children[0].textContent = d.name;
      p.tag.children[1].textContent = d.sub || '';
      p.tag.title = d.title || '';
      for (const [c, on] of Object.entries({ turn: d.turn, off: d.off, gone: d.gone, host: d.host, mic: d.mic })) p.tag.classList.toggle(c, !!on);
      p.tag.hidden = !!d.noTag;
      p.setCard(d.cardKey ?? null, d.card); p.cardData = d.card;
      if (d.crown && !p.crown.visible) p.mood('feliz', 6);
      p.crown.visible = !!d.crown;
      if (d.bubble && d.bubble.text !== p.answer?.text) p.mood({ yes: 'sim', no: 'nao', maybe: 'duvida', dunno: 'duvida' }[d.bubble.cls] || 'neutro', 2.2);
      p.answer = d.bubble || null;
    });
    // Meia largura da mesa que precisa caber, medida a 5 unidades da câmera.
    this.need = Math.max(1.5, 5 * (wide + .8) / (5.6 - seat(n - 1).z));
    this.crowd = n;
  }

  drop(p, slow) {
    p.tag.remove(); p.bubble.remove(); p.rack.removeFromParent();
    const end = () => { p.dispose(); p.chair.userData.pad.material.dispose(); p.chair.removeFromParent(); };
    if (!slow || calm) return end();
    p.leaving = .35; p.end = end; this.leaving.push(p);
    this.puff(p.root.position);
  }
  // A letra do jogo chega depois da primeira imagem: redesenha as cartas da testa.
  refreshCards() { for (const p of this.puppets.values()) p.repaint(p.cardData); }

  setBubble(p) {
    const live = p.emote && performance.now() < p.emoteEnd ? p.emote : p.answer;
    const key = live ? live.text + live.cls : '';
    if (p.bubbleKey === key) return;
    p.bubbleKey = key;
    p.bubble.hidden = !live;
    if (live) { p.bubble.className = 'bubble ' + live.cls; p.bubble.replaceChildren(Object.assign(document.createElement('span'), { textContent: live.text })); }
  }

  // ---------- efeitos ----------
  emote(id, e) {
    const p = this.puppets.get(id);
    if (!p) return;
    p.mood({ '😂': 'feliz', '🤔': 'duvida', '👏': 'feliz', '😱': 'susto', '❤️': 'feliz' }[e] || 'feliz', 2.2, { '👏': 'Yes', '😱': 'Duck' }[e]);
    p.emote = { text: e, cls: 'emote' }; p.emoteEnd = performance.now() + 2200;
  }
  others(id, face, secs, gesture) { let i = 0; for (const [k, p] of this.puppets) if (k !== id) setTimeout(() => { if (!p.gone) p.mood(face, secs, gesture); }, 90 * i++); }

  headPos(id) {
    const p = this.puppets.get(id);
    return p ? p.root.position.clone().add(new Vector3(0, 1.9, .3)) : new Vector3(0, 2.1, 4.8); // quem não aparece é você
  }

  throwAt(from, to, onHit) {
    const m = mesh(this.paperGeo ||= new THREE.IcosahedronGeometry(.13, 0), this.paper ||= flat('#fbf7ea', 1), this.scene);
    this.puppets.get(from)?.gesture('Punch');
    this.throws.push({ m, a: this.headPos(from), to, t: 0, onHit });
  }

  explode(bits, at, n, speed, make) {
    if (calm) n = Math.ceil(n / 6);
    for (let i = 0; i < n; i++) {
      const v = new Vector3(Math.random() - .5, Math.random() * .8 - .1, Math.random() - .3).normalize().multiplyScalar(speed * (.4 + Math.random()));
      bits.spawn({ at, v, spin: Math.random() * 7, life: 2.2 + Math.random(), ...make(i) });
    }
  }
  puff(at) { this.explode(this.fluff, at.clone().add(new Vector3(0, 1, 0)), 16, 1.6, () => ({ size: .1 + Math.random() * .1, life: .7, fall: -.4, grow: 1.4 })); }

  stuffing(p, color) {
    this.slow = 1.2; // câmera lenta logo depois do estouro
    const at = p.root.position.clone().add(new Vector3(0, 1.5, 0));
    this.explode(this.fluff, at, 120, 4.2, (i) => ({ color: i % 5 ? '#fffaf0' : color, size: .05 + Math.random() * .1 }));
    this.others(p.id, 'susto', 1.8);
  }

  confetti(id, big) {
    const at = this.headPos(id).add(new Vector3(0, .9, 0));
    this.explode(this.confettiBits, at, big ? 200 : 130, big ? 5.4 : 4.4, (i) => ({ color: CONFETTI[i % 5], fall: 3.2, drag: 1.4, life: 2.6 + Math.random() * 1.4 }));
    const p = this.puppets.get(id);
    if (p) { p.hop = 2.6; p.mood('feliz', 4, null); }
    this.others(id, 'feliz', 2.4, big ? 'Wave' : 'Yes');
  }

  pop(id) { const p = this.puppets.get(id); if (p) { p.burst = 0; p.popped = false; p.mood('susto', 1); } }
  suspense(id) { const p = this.puppets.get(id); if (p) { p.shake = 4; p.mood('duvida', 3, null); } this.others(id, 'susto', 2.8, null); }

  // ---------- cada quadro ----------
  frame(dt, t) {
    if (!this.w) return;
    this.slow = Math.max(0, (this.slow || 0) - dt);
    const levels = this.getLevels(), play = this.mode === 'play';
    this.room.update(dt, t);

    // Parte da tela livre de painéis; a câmera enquadra só esse pedaço.
    const goalBox = { l: 0, r: 0, t: (this.topRoom || 0) / this.h, b: (this.foot || 0) / this.h };
    if (play && this.rack?.box) goalBox.b = 1 - this.rack.box[1] / this.h;
    else if (this.cover) {
      const c = this.cover.getBoundingClientRect();
      if (c.width > this.w * .7) goalBox.b = Math.min(.68, 1 - c.top / this.h); else goalBox.l = Math.min(.6, c.right / this.w);
    }
    const cam = this.camera, k = this.started ? ease(dt, calm ? 60 : 3.4) : 1;
    for (const s in goalBox) this.box[s] = lerp(this.box[s], goalBox[s], k);
    const { l, r, t: up, b } = this.box;

    const shot = SHOTS[this.mode], focus = this.mode !== 'home' && this.puppets.get(this.focus);
    const goal = new Vector3(...shot.look), at = new Vector3(...shot.at);
    let half = shot.half, need = shot.need || this.need;
    if (play && this.crowd < 4) half *= .92; // mesa pequena: chega mais perto
    if (focus) { goal.set(focus.at.x * .85, 2.05, focus.at.z * .85); at.set(focus.at.x * .3, 2.7, 4.1); half = .25; need = 1.15; }
    this.look.lerp(goal, k);
    // a câmera respira de leve, como quem está sentado
    if (!calm) at.add(new Vector3(Math.sin(t * .31) * .05, Math.sin(t * .43) * .035, 0));
    cam.position.lerp(at, k);
    cam.lookAt(this.look);
    const tan = Math.max(half / (1 - up - b), need / 5 / (cam.aspect * (1 - l - r)));
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(tan));
    cam.fov = lerp(cam.fov, fov, k);
    cam.setViewOffset(this.w, this.h, -this.w * (l - r) / 2, this.h * (b - up) / 2, this.w, this.h);
    this.started = true;

    // Todo mundo olha para quem está falando; em silêncio, para quem joga.
    const loud = Object.entries(levels).filter(([, v]) => v > .12).sort((x, y) => y[1] - x[1])[0]?.[0];
    if (loud) { this.speaker = loud; this.speakerEnd = t + 1.2; } else if (t > (this.speakerEnd || 0)) this.speaker = null;
    const star = this.focus || this.speaker || (play ? this.turnId : null);
    const eye = cam.position;

    const v = new Vector3();
    for (const [id, p] of this.puppets) {
      for (const a of ['x', 'y', 'z']) p.at[a] = lerp(p.at[a], p.target[a], ease(dt, 5));
      p.root.position.set(p.at.x, p.at.y, p.at.z);
      const face = this.mode === 'home' ? this.spin : Math.atan2(-p.at.x * .72, 3.4 - p.at.z);
      p.root.rotation.y = face;
      p.chair.position.set(p.at.x, 0, p.at.z); p.chair.rotation.y = face;
      p.rack.position.set(p.at.x * .8, TABLE_Y, p.at.z * .67); p.rack.rotation.y = -p.at.x * .2;
      p.level = levels[id] || 0;
      p.tag.classList.toggle('talking', p.level > .12);
      const target = star && star !== id ? this.puppets.get(star) : null;
      p.gazeAt = target ? this.headPos(star) : star === id && play && this.crowd > 1 && t % 7 > 4.5 ? this.headPos([...this.puppets.keys()].find((x) => x !== id)) : eye;
      p.update(dt, t);
      this.setBubble(p);
      const aside = focus && this.focus !== id;
      const put = (el, y, z, ay) => {
        el.style.visibility = aside ? 'hidden' : '';
        if (el.hidden || aside) return;
        v.set(0, y, z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, face).add(p.root.position).project(cam);
        const w = el.offsetWidth, h = el.offsetHeight;
        const x = Math.min(this.w - w - 4, Math.max(4, (v.x + 1) / 2 * this.w - w / 2));
        const yy = Math.min(this.h - h - 4, Math.max(4 + (this.topRoom || 0) * .8, (1 - v.y) / 2 * this.h - h * ay));
        el.style.transform = `translate(${x.toFixed(1)}px, ${yy.toFixed(1)}px)`;
      };
      const small = this.w < 700;
      put(p.tag, play ? 1.12 : .85, .5, p.low && (small || this.crowd > 6) ? -.75 : 0);
      // a resposta fica no peito, logo abaixo da boca, para não tampar a carta
      if (p.answer || p.emote) put(p.bubble, p.answer ? 1.52 : 2.98, .5, .75);
    }
    this.leaving = this.leaving.filter((p) => { p.update(dt, t); if (p.leaving > 0) return true; p.end(); return false; });

    // Ponteiro gira pelo caminho mais curto; o facho acompanha quem joga.
    this.spinner.visible = play;
    const turn = this.puppets.get(this.turnId);
    const aim = turn ? Math.atan2(turn.at.x, turn.at.z - MAT_Z) : 0;
    const now = this.spinner.rotation.y, delta = Math.atan2(Math.sin(aim - now), Math.cos(aim - now));
    if (this.turnId) this.spinner.rotation.y += delta * ease(dt, calm ? 60 : 5);
    this.wedge.material.opacity = calm ? .7 : .6 + Math.sin(t * 3) * .22;
    const on = play && turn ? 1 : 0;
    this.beam.material.opacity = lerp(this.beam.material.opacity, on * .24, ease(dt, 5));
    this.spot.intensity = lerp(this.spot.intensity, on * 34, ease(dt, 5));
    this.beam.visible = this.beam.material.opacity > .004;
    if (turn) { this.beam.position.set(turn.at.x, 3.1, turn.at.z); this.spot.position.set(turn.at.x * .8, 5.2, turn.at.z + 1.6); this.spot.target.position.set(turn.at.x, 1.4, turn.at.z); }

    const bitDt = this.slow ? dt * .3 : dt;
    this.confettiBits.update(bitDt); this.fluff.update(bitDt);
    this.throws = this.throws.filter((o) => {
      o.t += dt / .65;
      o.m.position.lerpVectors(o.a, this.headPos(o.to), Math.min(1, o.t));
      o.m.position.y += Math.sin(Math.min(1, o.t) * Math.PI) * .9;
      o.m.rotation.x += dt * 9;
      if (o.t < 1) return true;
      this.puppets.get(o.to)?.mood('susto', 1.2);
      o.onHit?.();
      o.m.removeFromParent();
      return false;
    });

    this.renderer.setViewport(0, 0, this.w, this.h);
    this.renderer.clear();
    this.renderer.render(this.scene, cam);
    if (play && this.rack) this.rack.render(this.renderer, dt, t, this.h);
  }
}
