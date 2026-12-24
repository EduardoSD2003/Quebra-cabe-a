// Muitas partículas num desenho só: confete, enchimento, poeira.
import * as THREE from 'three';

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class Particles {
  constructor(parent, geo, mat, max) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < max; i++) { this.mesh.setMatrixAt(i, ZERO); this.mesh.setColorAt(i, new THREE.Color('#fff')); }
    this.items = []; this.max = max; this.dummy = new THREE.Object3D(); this.color = new THREE.Color();
    parent.add(this.mesh);
  }

  spawn({ at, v, color = '#ffffff', size = 1, life = 2, spin = 0, fall = 5, drag = 1.1, grow = 0 }) {
    if (this.items.length >= this.max) this.items.shift();
    this.items.push({ p: at.clone(), v, color, size, life, max: life, spin, fall, drag, grow, r: Math.random() * 6 });
  }

  update(dt) {
    if (!this.items.length && !this.shown) return;
    this.items = this.items.filter((b) => (b.life -= dt) > 0);
    this.items.forEach((b, i) => {
      b.v.y -= b.fall * dt; b.v.multiplyScalar(Math.max(0, 1 - b.drag * dt));
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < .04) { b.p.y = .04; b.v.set(0, 0, 0); b.spin = 0; }
      b.r += b.spin * dt;
      const age = 1 - b.life / b.max;
      this.dummy.position.copy(b.p);
      this.dummy.rotation.set(b.r, b.r * .7, b.r * .3);
      this.dummy.scale.setScalar(b.size * (1 + b.grow * age) * Math.min(1, b.life * 3));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.color.set(b.color));
    });
    this.mesh.count = this.shown = this.items.length;
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}
