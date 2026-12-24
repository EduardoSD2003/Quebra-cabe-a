// A sala: noite de jogos em casa. Tudo que fica parado vira uma malha só (Props).
import * as THREE from 'three';
import { Props, calm, canvasTexture, flat, mesh, round } from './kit.js';

const { Vector3 } = THREE;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const tube = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
const ball = new THREE.SphereGeometry(1, 20, 14);
export const TABLE_Y = 1.02;
export const MAT_Z = .25; // centro do tapete de jogo

function repeat(t, x, y) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; }

function walls(s) {
  const paper = repeat(canvasTexture(256, 256, (g) => {
    g.fillStyle = '#1d5563'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#205a68';
    for (const [x, y] of [[64, 64], [192, 192]]) { g.beginPath(); g.ellipse(x, y, 30, 46, 0, 0, 7); g.fill(); }
    g.fillStyle = '#184a57';
    for (const [x, y] of [[192, 64], [64, 192]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
  }), 30, 6);
  mesh(new THREE.PlaneGeometry(46, 9), new THREE.MeshStandardMaterial({ map: paper, roughness: .9 }), s, 0, 4.5, -5.6).castShadow = false;
  const planks = repeat(canvasTexture(512, 512, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `hsl(${24 + (i % 3) * 2} 44% ${27 + (i * 5) % 7}%)`; g.fillRect(i * 64, 0, 62, 512);
      g.fillStyle = 'rgba(30,10,0,.12)';
      for (let k = 0; k < 9; k++) g.fillRect(i * 64 + Math.random() * 60, 0, 1.5, 512);
    }
  }), 9, 3);
  const floor = mesh(new THREE.PlaneGeometry(46, 20), new THREE.MeshStandardMaterial({ map: planks, roughness: .75 }), s);
  floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  const rug = canvasTexture(512, 512, (g) => {
    ['#c94f45', '#f3d9a8', '#c94f45', '#e8a13a', '#2a6b78', '#f3d9a8', '#2a6b78'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(256, 256, 256 - [0, 14, 24, 74, 92, 150, 164][i], 0, 7); g.fill(); });
  });
  const r = mesh(new THREE.CylinderGeometry(4.6, 4.6, .03, 64), [flat('#a83e37', 1), new THREE.MeshStandardMaterial({ map: rug, roughness: 1 }), flat('#a83e37')], s, 0, .015, -.4);
  r.castShadow = false;
}

function nightWindow(s, k) {
  const sky = canvasTexture(512, 420, (g, w, h) => {
    const d = g.createLinearGradient(0, 0, 0, h);
    d.addColorStop(0, '#0d1b45'); d.addColorStop(.7, '#3a4a8f'); d.addColorStop(1, '#7a6aa8');
    g.fillStyle = d; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,240,200,.16)'; g.beginPath(); g.arc(390, 96, 66, 0, 7); g.fill();
    g.fillStyle = '#fff1c9'; g.beginPath(); g.arc(390, 96, 42, 0, 7); g.fill();
    g.fillStyle = '#efdcaa'; for (const [x, y, q] of [[378, 86, 8], [402, 108, 6], [396, 80, 4]]) { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }
    g.fillStyle = '#223a63'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 330); g.quadraticCurveTo(130, 250, 260, 330); g.quadraticCurveTo(390, 270, w, 320); g.lineTo(w, h); g.fill();
    g.fillStyle = '#152848'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 380); g.quadraticCurveTo(200, 320, w, 385); g.lineTo(w, h); g.fill();
    // casinhas acesas ao longe
    for (const [x, y] of [[70, 358], [150, 345], [300, 352], [440, 368]]) { g.fillStyle = '#0f1f3a'; g.fillRect(x, y, 34, 26); g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 17, y - 17); g.lineTo(x + 39, y); g.fill(); g.fillStyle = '#ffcf6b'; g.fillRect(x + 7, y + 8, 8, 9); g.fillRect(x + 20, y + 8, 8, 9); }
  });
  mesh(new THREE.PlaneGeometry(3.7, 2.7), new THREE.MeshBasicMaterial({ map: sky }), s, 0, 3.15, -5.56).castShadow = false;
  const frame = '#f1dfbd';
  for (const [w, h, x, y] of [[4, .16, 0, 4.55], [4.3, .2, 0, 1.76], [.16, 2.8, -1.92, 3.15], [.16, 2.8, 1.92, 3.15], [.08, 2.7, 0, 3.15], [3.8, .08, 0, 3.3]]) k.add(round(w, h, .2, .05), frame, [x, y, -5.45]);
  // cortinas de pano, em gomos
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) k.add(tube(.13, .15 + (i % 2) * .03, 3.5, 12), i % 2 ? '#d2564b' : '#c44a41', [side * (2.05 + i * .17), 3.02, -5.3 + (i % 2) * .06]);
    k.add(ball, '#ffc83d', [side * 3.3, 4.86, -5.3], [], .11);
  }
  k.add(tube(.04, .04, 6.5, 10), '#8a5a2e', [0, 4.86, -5.3], [0, 0, Math.PI / 2]);
}

function bookcase(k) {
  const x = -5.2, z = -5.2, wood = '#8d5529', dark = '#5f3519';
  k.add(box(2.6, 3.5, .06), dark, [x, 1.75, z - .28]);
  for (const s of [-1.3, 1.3]) k.add(round(.12, 3.6, .62, .03), wood, [x + s, 1.8, z]);
  for (let i = 0; i < 5; i++) k.add(round(2.7, .1, .64, .03), wood, [x, .08 + i * .87, z]);
  const colors = ['#ee6352', '#ffc83d', '#3fae8c', '#4a90d9', '#f3e3c2', '#8a5cd0', '#e98a3a'];
  let c = 0;
  for (let row = 0; row < 4; row++) {
    let px = -1.12;
    while (px < 1) {
      const y = .13 + row * .87;
      if ((row === 1 && px > .1) || (row === 2 && px < -.4)) { // caixas de jogos deitadas
        for (let b = 0; b < 3; b++) k.add(round(.95 - b * .08, .17, .46, .02), colors[(c++ * 3) % 7], [x + px + .47, y + .09 + b * .175, z + .02], [0, (b - 1) * .06, 0]);
        px += 1.05;
      } else {
        const w = .08 + ((c * 7) % 5) * .016, h = .5 + ((c * 11) % 6) * .035;
        k.add(round(w, h, .38, .015), colors[c++ % 7], [x + px + w / 2, y + h / 2, z + .04], [0, 0, c % 9 === 0 ? -.12 : 0]);
        px += w + .012;
      }
    }
  }
  // vaso em cima
  k.add(tube(.22, .15, .3), '#e98a3a', [x - .75, 3.75, z]);
  for (let i = 0; i < 9; i++) { const a = i * .7; k.add(ball, i % 2 ? '#4f9d5d' : '#3b8450', [x - .75 + Math.cos(a) * .22, 4.08 + (i % 3) * .11, z + Math.sin(a) * .18], [Math.sin(a) * .7, 0, -Math.cos(a) * .7], [.09, .27, .05]); }
}

function fireplace(s, k) {
  const x = 5.1, z = -5.15;
  for (let r = 0; r < 7; r++) for (let i = 0; i < 6; i++) {
    const bx = -1.2 + i * .48 + (r % 2) * .12;
    if (Math.abs(bx) < .74 && r < 5) continue;
    k.add(round(.46, .27, .7, .04), ['#b5654a', '#a65a41', '#c27155'][(r * 5 + i) % 3], [x + bx, .16 + r * .29, z]);
  }
  k.add(box(1.7, 1.5, .1), '#26130d', [x, .75, z - .25]);
  k.add(round(3.2, .16, .95, .05), '#8d5529', [x, 2.2, z + .05]);
  for (const [a, y] of [[-.2, .16], [.2, .16], [0, .32]]) k.add(tube(.09, .09, 1, 10), '#6b3d1f', [x + a * .4, y + .02, z + .1 + a * .4], [0, a * 1.5, Math.PI / 2]);
  // porta-retratos, vela e relógio
  k.add(round(.55, .7, .06, .03), '#f1dfbd', [x - 1, 2.65, z + .1], [-.12, .2, 0]); k.add(box(.4, .54, .02), '#3fae8c', [x - .99, 2.65, z + .14], [-.12, .2, 0]);
  k.add(tube(.05, .05, .3, 12), '#fff3dc', [x + 1.25, 2.43, z + .1]);
  k.add(tube(.55, .55, .1, 32), '#ffc83d', [x, 3.9, -5.5], [Math.PI / 2, 0, 0]); k.add(tube(.46, .46, .12, 32), '#fff3dc', [x, 3.9, -5.49], [Math.PI / 2, 0, 0]);
  k.add(box(.05, .3, .03), '#17323c', [x, 4.02, -5.4]); k.add(box(.05, .22, .03), '#17323c', [x + .08, 3.86, -5.4], [0, 0, 1.1]);
  const fire = new THREE.Group(); fire.position.set(x, .3, z + .1); s.add(fire);
  const mats = ['#ff7a2e', '#ffb52e', '#fff0a0'].map((c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
  const drop = new THREE.LatheGeometry([[0, 0], [.2, .1], [.24, .26], [.13, .52], [0, .85]].map((p) => new THREE.Vector2(...p)), 14);
  for (const [dx, m, q] of [[-.24, 0, .8], [.24, 0, .85], [0, 0, 1.15], [-.1, 1, .75], [.13, 1, .7], [0, 2, .5]]) { const f = mesh(drop, mats[m], fire, dx, 0, m * .1); f.scale.setScalar(q); f.userData.q = q; f.castShadow = f.receiveShadow = false; }
  const glow = new THREE.PointLight('#ff8a3a', 14, 8, 1.8); glow.position.set(x, .9, z + 1); s.add(glow);
  return { fire, glow };
}

function catOn(s, x, y, z) {
  const k = new Props(), fur = '#e39a4c', light = '#fbe3bd';
  k.add(ball, fur, [0, .2, 0], [], [.42, .21, .25]).add(ball, light, [.05, .13, .12], [], [.3, .13, .16]);
  k.add(ball, fur, [-.38, .27, .1], [], [.19, .17, .17]).add(ball, light, [-.42, .22, .23], [], [.09, .06, .05]);
  for (const e of [-.1, .1]) { k.add(new THREE.ConeGeometry(.07, .15, 4), fur, [-.38 + e, .45, .1]); k.add(box(.07, .012, .01), '#5a3517', [-.4 + e * .8, .3, .268]); }
  for (let i = 0; i < 3; i++) k.add(new THREE.TorusGeometry(.215, .018, 6, 20, Math.PI), '#c07a30', [.08 + i * .12, .2, 0], [0, Math.PI / 2, 0], [1.15, 1, 1]);
  const cat = new THREE.Group(); cat.position.set(x, y, z); s.add(cat);
  k.build(cat, .95);
  const tail = new THREE.Group(); tail.position.set(.38, .16, .05); cat.add(tail);
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [.2, -.05, .1], [.3, -.3, .14], [.22, -.52, .16]].map((p) => new Vector3(...p)));
  mesh(new THREE.TubeGeometry(curve, 14, .05, 8), flat(fur, .95), tail);
  return { cat, tail };
}

function stringLights(s) {
  const pts = [];
  for (let span = 0; span < 5; span++) for (let i = 0; i < 9; i++) { const u = i / 9, x = -9 + (span + u) * 3.6; pts.push(new Vector3(x, 5.15 - Math.sin(u * Math.PI) * .42, -5.05)); }
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, .014, 5), flat('#17323c'));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 12, 10), new THREE.MeshBasicMaterial({ toneMapped: false }), pts.length);
  const m = new THREE.Matrix4();
  pts.forEach((p, i) => { bulbs.setMatrixAt(i, m.makeTranslation(p.x, p.y - .1, p.z)); bulbs.setColorAt(i, new THREE.Color('#ffd98a')); });
  s.add(wire, bulbs);
  return bulbs;
}

function table(s) {
  // Redonda do lado dos outros e comprida até chegar em você.
  const top = new THREE.Shape();
  top.moveTo(3.5, -8); top.lineTo(2.9, 0); top.absellipse(0, 0, 2.9, 2.05, 0, Math.PI, false); top.lineTo(-3.5, -8);
  const boards = repeat(canvasTexture(512, 512, (g) => {
    for (let i = 0; i < 4; i++) {
      g.fillStyle = `hsl(${27 + (i % 2) * 2} 50% ${37 + (i * 3) % 5}%)`; g.fillRect(0, i * 128, 512, 126);
      g.fillStyle = 'rgba(70,28,4,.1)';
      for (let k = 0; k < 7; k++) { const y = i * 128 + 10 + Math.random() * 106; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y - 9, 340, y + 9, 512, y); g.lineTo(512, y + 2.5); g.bezierCurveTo(340, y + 13, 170, y - 5, 0, y + 2); g.fill(); }
    }
  }), .36, .36);
  const t = mesh(new THREE.ExtrudeGeometry(top, { depth: .13, bevelSize: .06, bevelThickness: .055, bevelSegments: 5, curveSegments: 48 }),
    [new THREE.MeshStandardMaterial({ map: boards, roughness: .62 }), flat('#7a4220', .5)], s, 0, .825, 0);
  t.rotation.x = -Math.PI / 2;
  // tapete de jogo, com uma trilha de casas
  const play = canvasTexture(1024, 1024, (g) => {
    const c = 512, disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); };
    disc(512, '#fff3dc'); disc(494, '#12414f');
    const cs = ['#ee6352', '#ffc83d', '#3fae8c', '#fff3dc', '#4a90d9'];
    for (let i = 0; i < 25; i++) { g.save(); g.translate(c, c); g.rotate(i / 25 * Math.PI * 2); g.fillStyle = cs[i % 5]; g.beginPath(); g.roundRect(-46, -476, 92, 92, 20); g.fill(); g.restore(); }
    disc(352, '#1c5564'); disc(338, '#174b59');
    g.strokeStyle = '#2a6b78'; g.lineWidth = 6; g.setLineDash([20, 22]); g.beginPath(); g.arc(c, c, 300, 0, 7); g.stroke();
  });
  mesh(new THREE.CylinderGeometry(1.12, 1.14, .025, 64), [flat('#fff3dc', .9), new THREE.MeshStandardMaterial({ map: play, roughness: .85 }), flat('#12414f')], s, 0, TABLE_Y - .005, MAT_Z).castShadow = false;
}

function tableThings(s, k) {
  // pipoca
  const bowl = new THREE.LatheGeometry([[0, 0], [.2, 0], [.24, .03], [.4, .2], [.43, .32], [.4, .32], [.36, .2]].map((p) => new THREE.Vector2(...p)), 32);
  k.add(bowl, '#ee6352', [1.95, TABLE_Y, .45]); k.add(new THREE.TorusGeometry(.415, .022, 8, 32), '#fff3dc', [1.95, TABLE_Y + .32, .45], [Math.PI / 2, 0, 0]);
  const corn = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), flat('#fff0c8', .95), 70), d = new THREE.Object3D();
  for (let i = 0; i < 70; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 66) * .36, loose = i > 65;
    d.position.set(1.95 + Math.cos(a) * (loose ? .62 : r), loose ? TABLE_Y + .05 : TABLE_Y + .28 + (.36 - r) * .34, .45 + Math.sin(a) * (loose ? .55 : r));
    d.scale.setScalar(.055 + (i % 4) * .009); d.rotation.set(i, i * 2, 0); d.updateMatrix(); corn.setMatrixAt(i, d.matrix);
  }
  corn.castShadow = corn.receiveShadow = true; s.add(corn);
  // canecas
  for (const [x, z, c, r] of [[-1.8, .75, '#4a90d9', 2.4], [2.55, .2, '#ffc83d', .4], [-2.3, .1, '#3fae8c', 2.9]]) {
    k.add(new THREE.LatheGeometry([[0, 0], [.13, 0], [.16, .03], [.16, .32], [.135, .32], [.13, .27], [0, .27]].map((p) => new THREE.Vector2(...p)), 24), c, [x, TABLE_Y, z]);
    k.add(new THREE.TorusGeometry(.085, .025, 8, 16), c, [x + Math.cos(r) * .18, TABLE_Y + .16, z + Math.sin(r) * .18], [0, -r, 0]);
    k.add(tube(.13, .13, .01), '#6b3d1f', [x, TABLE_Y + .28, z]);
  }
  // dados e peões
  for (const [x, z, c, r] of [[-1.42, .95, '#fff3dc', .5], [-1.24, 1.12, '#ee6352', 1.1]]) {
    k.add(round(.17, .17, .17, .035), c, [x, TABLE_Y + .085, z], [0, r, 0]);
    for (const q of [-.04, .04]) k.add(tube(.016, .016, .01, 10), '#17323c', [x + q, TABLE_Y + .172, z + q]);
  }
  for (const [x, z, c] of [[1.42, 1.02, '#3fae8c'], [1.6, 1.2, '#ffc83d']]) { k.add(new THREE.ConeGeometry(.08, .22, 18), c, [x, TABLE_Y + .11, z]); k.add(ball, c, [x, TABLE_Y + .24, z], [], .06); }
}

// Sombras de contato: escurecem os encontros (móvel com chão, copo com mesa) sem custo de cálculo.
function contacts(s) {
  const soft = canvasTexture(128, 128, (g) => { const d = g.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, 'rgba(30,10,8,1)'); d.addColorStop(.55, 'rgba(30,10,8,.55)'); d.addColorStop(1, 'rgba(30,10,8,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); });
  const edge = canvasTexture(8, 128, (g) => { const d = g.createLinearGradient(0, 0, 0, 128); d.addColorStop(0, 'rgba(20,8,10,1)'); d.addColorStop(1, 'rgba(20,8,10,0)'); g.fillStyle = d; g.fillRect(0, 0, 8, 128); });
  const lay = (map, x, y, z, w, d, opacity) => { const m = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false }), s, x, y, z); m.castShadow = m.receiveShadow = false; m.rotation.x = -Math.PI / 2; return m; };
  lay(edge, 0, .004, -4.7, 46, 1.8, .6);
  lay(edge, 0, 8.2, -5.57, 46, 2.6, .5).rotation.x = 0; // canto do teto
  lay(soft, -4.6, .006, -4.8, 4.2, 2, .6); lay(soft, 5.1, .006, -4.7, 4.4, 2, .5);
  lay(soft, 0, .034, 0, 8.4, 6.6, .55);
  for (const [x, z, r, o] of [[1.95, .45, .5, .6], [-1.8, .75, .36, .6], [2.55, .2, .36, .6], [-2.3, .1, .36, .6], [-1.42, .95, .24, .6], [-1.24, 1.12, .24, .6], [1.42, 1.02, .2, .6], [1.6, 1.2, .2, .6]]) lay(soft, x, TABLE_Y + .002, z, r * 2, r * 2, o);
}

export function buildRoom(s) {
  contacts(s);
  s.add(new THREE.HemisphereLight('#ffeed2', '#27424c', .95));
  const lamp = new THREE.SpotLight('#ffdcaa', 105, 17, 1.02, .75, 1.7);
  lamp.position.set(0, 6.4, 1.1); lamp.target.position.set(0, .8, -.5);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -.0005; lamp.shadow.normalBias = .03; lamp.shadow.radius = 5;
  s.add(lamp, lamp.target);
  const front = new THREE.DirectionalLight('#fff0dd', .85); front.position.set(1.8, 4, 8); s.add(front);
  // contraluz azulada: separa os fantoches do fundo
  const rim = new THREE.DirectionalLight('#8fc4ff', 1.2); rim.position.set(-3, 5, -7); s.add(rim);

  walls(s);
  const k = new Props();
  k.add(box(46, 1.25, .1), '#7d4826', [0, .62, -5.55]); k.add(round(46, .12, .24, .04), '#a5672f', [0, 1.28, -5.5]); k.add(box(46, .2, .16), '#5f3519', [0, .1, -5.5]);
  for (let i = -11; i <= 11; i++) k.add(round(.72, .78, .05, .02), '#8a522c', [i * .92, .7, -5.49]);
  nightWindow(s, k);
  bookcase(k);
  const { fire, glow } = fireplace(s, k);
  table(s);
  k.add(tube(.4, .75, .82, 24), '#6b3a1c', [0, .41, 0]);
  tableThings(s, k);
  // quadros na parede
  for (const [x, y, w, h, c] of [[-2.95 - .55, 3.9, .7, .9, '#ee6352'], [8, 3.4, 1, 1.2, '#4a90d9'], [-8, 3.2, 1.1, .9, '#3fae8c']]) { k.add(round(w, h, .08, .02), '#f1dfbd', [x, y, -5.52]); k.add(box(w * .76, h * .78, .02), c, [x, y, -5.47]); k.add(ball, '#fff3dc', [x, y, -5.46], [], [w * .2, w * .2, .01]); }
  k.build(s);
  const { cat, tail } = catOn(s, 5.35, 2.28, -5.05);
  const bulbs = stringLights(s);

  // luminária
  const shade = mesh(new THREE.LatheGeometry([[.16, .42], [.3, .4], [.8, .08], [.92, -.08]].map((p) => new THREE.Vector2(...p)), 40),
    new THREE.MeshStandardMaterial({ color: '#ffc83d', side: THREE.DoubleSide, emissive: '#c9731a', emissiveIntensity: .55, roughness: .6 }), s, 0, 4.95, -.5);
  shade.castShadow = false;
  mesh(tube(.02, .02, 4), flat('#17323c'), s, 0, 7.2, -.5).castShadow = false;

  // estrelas que piscam e poeira na luz
  const dots = (n, place, size, color) => {
    const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(place(i), i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.add(p); return p;
  };
  const R = Math.random;
  const stars = [0, 1, 2].map(() => dots(16, () => [(R() - .5) * 3.5, 3 + R() * 1.4, -5.54], .045, '#fff6dd'));
  const dust = dots(70, () => [(R() - .5) * 7, 1.4 + R() * 3, (R() - .5) * 5], .022, '#ffe2ad');
  const streak = mesh(new THREE.PlaneGeometry(.5, .012), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0 }), s, 0, 4, -5.53); streak.castShadow = false; streak.rotation.z = -.35;
  const warm = new THREE.Color();

  return {
    lamp,
    update(dt, t) {
      if (calm) return;
      fire.children.forEach((f, i) => { f.scale.set(f.userData.q * (1 + Math.sin(t * 9 + i * 2) * .07), f.userData.q * (1 + Math.sin(t * 13 + i * 1.7) * .16), f.userData.q); f.rotation.z = Math.sin(t * 6 + i) * .09; });
      glow.intensity = 14 + Math.sin(t * 11) * 1.6 + Math.sin(t * 17.3) * 1.4;
      cat.scale.y = 1 + Math.sin(t * 1.7) * .035;
      tail.rotation.z = Math.sin(t * 1.1) * .16 * (Math.sin(t * .23) > 0 ? 1.7 : .5);
      stars.forEach((p, i) => { p.material.opacity = .55 + Math.sin(t * (1.3 + i * .6) + i * 2) * .45; });
      dust.position.set(Math.sin(t * .11) * .3, Math.sin(t * .17) * .25, 0); dust.material.opacity = .4 + Math.sin(t * .5) * .12;
      const f = (t % 13) / .8; streak.material.opacity = f < 1 ? Math.sin(f * Math.PI) : 0; streak.position.set(-1.2 + f * 1.6, 4.25 - f * .55, -5.53);
      // uma onda de brilho bem suave corre pelo varal
      if ((this.wave = (this.wave || 0) + dt) > .12) { this.wave = 0; for (let i = 0; i < bulbs.count; i++) bulbs.setColorAt(i, warm.set('#ffd98a').multiplyScalar(.72 + .38 * Math.max(0, Math.sin(t * 1.4 - i * .35)))); bulbs.instanceColor.needsUpdate = true; }
    },
  };
}
