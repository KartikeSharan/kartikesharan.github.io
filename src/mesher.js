// Collects simple solids into a few big vertex-coloured meshes, one per surface finish.
import * as THREE from 'three';
const v = new THREE.Vector3(),
  nm = new THREE.Matrix3(),
  n = new THREE.Vector3(),
  C = new THREE.Color();
export class Mesher {
  constructor() {
    this.b = {};
    this.stack = [];
    this.m = new THREE.Matrix4();
  }
  push(x = 0, y = 0, z = 0, rot = 0, rx = 0, ry = 0) {
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, (rot * Math.PI) / 180, 'ZYX')).setPosition(x, y, z));
    return this;
  }
  pop() {
    this.m = this.stack.pop();
    return this;
  }
  bucket(k) {
    return this.b[k] || (this.b[k] = { p: [], n: [], c: [] });
  }
  tri(k, a, b, c, na, nb, nc, col) {
    const B = this.bucket(k);
    C.set(col);
    nm.getNormalMatrix(this.m);
    for (const [p, q] of [
      [a, na],
      [b, nb],
      [c, nc],
    ]) {
      v.set(p[0], p[1], p[2]).applyMatrix4(this.m);
      n.set(q[0], q[1], q[2]).applyMatrix3(nm).normalize();
      B.p.push(v.x, v.y, v.z);
      B.n.push(n.x, n.y, n.z);
      B.c.push(C.r, C.g, C.b);
    }
  }
  quad(k, a, b, c, d, col, na, nb, nc, nd) {
    if (!na) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      na = nb = nc = nd = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    }
    this.tri(k, a, b, c, na, nb, nc, col);
    this.tri(k, a, c, d, na, nc, nd, col);
  }
  // prism over a counter-clockwise outline; smooth: true gives round sides
  prism(k, pts, z0, h, col, bevel = 0, smooth = false, topCol = col, bottom = false) {
    const N = pts.length,
      z1 = z0 + h,
      zb = z1 - bevel;
    let cx = 0,
      cy = 0;
    for (const p of pts) {
      cx += p[0] / N;
      cy += p[1] / N;
    }
    const en = pts.map((p, i) => {
      const q = pts[(i + 1) % N],
        dx = q[0] - p[0],
        dy = q[1] - p[1],
        l = Math.hypot(dx, dy) || 1;
      return [dy / l, -dx / l];
    });
    const vn = pts.map((p, i) => {
      const a = en[(i + N - 1) % N],
        b = en[i],
        x = a[0] + b[0],
        y = a[1] + b[1],
        l = Math.hypot(x, y) || 1;
      return [x / l, y / l, l / 2];
    });
    const inn = pts.map((p, i) => {
      const q = vn[i],
        s = bevel / Math.max(0.35, q[2]);
      return [p[0] - q[0] * s, p[1] - q[1] * s];
    });
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N,
        p = pts[i],
        q = pts[j],
        a = smooth ? [vn[i][0], vn[i][1], 0] : [...en[i], 0],
        b = smooth ? [vn[j][0], vn[j][1], 0] : a;
      this.quad(k, [...p, z0], [...q, z0], [...q, zb], [...p, zb], col, a, b, b, a);
      if (bevel) {
        const r = inn[i],
          s = inn[j],
          A = [a[0], a[1], 1],
          B = [b[0], b[1], 1];
        this.quad(k, [...p, zb], [...q, zb], [...s, z1], [...r, z1], col, A, B, B, A);
      }
      const t = bevel ? inn : pts;
      this.tri(k, [cx, cy, z1], [...t[i], z1], [...t[j], z1], [0, 0, 1], [0, 0, 1], [0, 0, 1], topCol);
      if (bottom) this.tri(k, [cx, cy, z0], [...pts[j], z0], [...pts[i], z0], [0, 0, -1], [0, 0, -1], [0, 0, -1], col);
    }
  }
  box(k, x, y, z0, l, w, h, col, bevel = 0, topCol = col, bottom = false) {
    const a = l / 2,
      b = w / 2;
    this.prism(
      k,
      [
        [x - a, y - b],
        [x + a, y - b],
        [x + a, y + b],
        [x - a, y + b],
      ],
      z0,
      h,
      col,
      bevel,
      false,
      topCol,
      bottom,
    );
  }
  rbox(k, x, y, z0, l, w, h, r, col, bevel = 0, topCol = col, seg = 4, bottom = false) {
    const p = [],
      a = l / 2 - r,
      b = w / 2 - r;
    for (const [sx, sy, t0] of [
      [1, 1, 0],
      [-1, 1, 1],
      [-1, -1, 2],
      [1, -1, 3],
    ])
      for (let i = 0; i <= seg; i++) {
        const t = ((t0 + i / seg) * Math.PI) / 2;
        p.push([x + sx * a + r * Math.cos(t), y + sy * b + r * Math.sin(t)]);
      }
    this.prism(k, p, z0, h, col, bevel, true, topCol, bottom);
  }
  cyl(k, x, y, z0, r, h, col, seg = 24, bevel = 0, topCol = col, bottom = false) {
    const p = [];
    for (let i = 0; i < seg; i++) {
      const t = (i / seg) * 2 * Math.PI;
      p.push([x + r * Math.cos(t), y + r * Math.sin(t)]);
    }
    this.prism(k, p, z0, h, col, bevel, true, topCol, bottom);
  }
  tube(k, a, b, r0, r1, col, seg = 14, cap = true) {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      d = B.clone().sub(A).normalize(),
      u = Math.abs(d.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const s = new THREE.Vector3().crossVectors(d, u).normalize(),
      t = new THREE.Vector3().crossVectors(s, d).normalize(),
      R = [];
    for (let i = 0; i <= seg; i++) {
      const q = (i / seg) * 2 * Math.PI;
      R.push(s.clone().multiplyScalar(Math.cos(q)).addScaledVector(t, -Math.sin(q)));
    }
    const P = (c, w, r) => {
        const o = c.clone().addScaledVector(w, r);
        return [o.x, o.y, o.z];
      },
      V = w => [w.x, w.y, w.z];
    for (let i = 0; i < seg; i++) {
      this.quad(k, P(A, R[i], r0), P(A, R[i + 1], r0), P(B, R[i + 1], r1), P(B, R[i], r1), col, V(R[i]), V(R[i + 1]), V(R[i + 1]), V(R[i]));
      if (cap) {
        const e = V(d),
          f = [-d.x, -d.y, -d.z];
        this.tri(k, V(B), P(B, R[i], r1), P(B, R[i + 1], r1), e, e, e, col);
        this.tri(k, V(A), P(A, R[i + 1], r0), P(A, R[i], r0), f, f, f, col);
      }
    }
  }
  path(k, pts, r, col, seg = 12) {
    for (let i = 1; i < pts.length; i++) this.tube(k, pts[i - 1], pts[i], r, r, col, seg, i === 1 || i === pts.length - 1);
  }
  dome(k, x, y, z, r, col, seg = 20) {
    const N = 6;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < seg; i++) {
        const f = (a, b) => {
          const p = ((a / N) * Math.PI) / 2,
            q = (b / seg) * 2 * Math.PI;
          return [Math.cos(p) * Math.cos(q), Math.cos(p) * Math.sin(q), Math.sin(p)];
        };
        const a = f(j, i),
          b = f(j, i + 1),
          c = f(j + 1, i + 1),
          d = f(j + 1, i),
          P = w => [x + r * w[0], y + r * w[1], z + r * w[2]];
        this.quad(k, P(a), P(b), P(c), P(d), col, a, b, c, d);
      }
  }
  build(mats) {
    const g = new THREE.Group();
    for (const k in this.b) {
      const B = this.b[k],
        q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
      q.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
      q.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
      const m = new THREE.Mesh(q, mats[k]);
      m.castShadow = k !== 'glass';
      m.receiveShadow = true;
      m.name = k;
      g.add(m);
    }
    this.b = {};
    return g;
  }
}
