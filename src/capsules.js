// Thousands of round-ended strokes (tracks, silkscreen, labels) drawn as one instanced mesh.
import * as THREE from 'three';
const SEG = 5;
function unit() {
  const p = [],
    idx = [];
  for (let e = 0; e < 2; e++)
    for (let i = 0; i <= SEG; i++) {
      const a = (e ? -0.5 : 0.5) * Math.PI + (i / SEG) * Math.PI;
      p.push(e, Math.cos(a), Math.sin(a));
    }
  const N = p.length / 3;
  for (let i = 1; i < N - 1; i++) idx.push(0, i, i + 1);
  return { p: new Float32Array(p), idx };
}
const U = unit();
/** items: flat array of x1 y1 x2 y2 z width colourIndex along0 along1 */
export function capsules(items, mat, palette) {
  const n = items.length / 9,
    g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(U.p, 3));
  g.setIndex(U.idx);
  const ab = new Float32Array(n * 4),
    zw = new Float32Array(n * 3),
    s = new Float32Array(n * 2);
  let R = 1;
  for (let i = 0; i < n; i++) {
    const o = i * 9;
    ab.set([items[o], items[o + 1], items[o + 2], items[o + 3]], i * 4);
    zw.set([items[o + 4], items[o + 5], items[o + 6]], i * 3);
    s.set([items[o + 7], items[o + 8]], i * 2);
    R = Math.max(R, Math.abs(items[o]), Math.abs(items[o + 1]), Math.abs(items[o + 2]), Math.abs(items[o + 3]));
  }
  g.setAttribute('aAB', new THREE.InstancedBufferAttribute(ab, 4));
  g.setAttribute('aZW', new THREE.InstancedBufferAttribute(zw, 3));
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 2));
  g.instanceCount = n;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 1.5);
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}
export function capsuleMaterial(opts, { palette, grow = 0, vert = '', frag = '', uniforms = {}, decl = '' } = {}) {
  const m = new THREE.MeshStandardMaterial(opts);
  m.userData.u = { uPal: { value: palette.map(c => new THREE.Color(c)) }, uGrow: { value: grow }, ...uniforms };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
      attribute vec4 aAB; attribute vec3 aZW; attribute vec2 aS; uniform float uGrow; uniform vec3 uPal[${palette.length}]; varying vec3 vPal; varying float vS; varying float vK;`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.,0.,1.);')
      .replace(
        '#include <begin_vertex>',
        `vec2 A=aAB.xy,B=aAB.zw,D=B-A; float L=length(D); vec2 u=L>1e-5?D/L:vec2(1.,0.); float hw=(aZW.y+uGrow)*.5;
        vec2 q=mix(A,B,position.x)+u*position.y*hw+vec2(-u.y,u.x)*position.z*hw; vec3 transformed=vec3(q,aZW.x);
        vPal=uPal[int(aZW.z+.5)]; vS=mix(aS.x,aS.y,position.x); vK=aZW.z; ${vert}`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec3 vPal; varying float vS; varying float vK; ${decl}`,
      )
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=vPal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${frag}`);
  };
  m.customProgramCacheKey = () => palette.length + vert + frag;
  return m;
}
/** int16 pack rows (x1 y1 x2 y2 w class) -> capsule items */
export function rows(a, z, cls, d) {
  const n = a.length / 6,
    o = new Array(n * 9);
  for (let i = 0; i < n; i++) {
    const p = i * 6,
      q = i * 9;
    o[q] = a[p] / 100;
    o[q + 1] = a[p + 1] / 100;
    o[q + 2] = a[p + 2] / 100;
    o[q + 3] = a[p + 3] / 100;
    o[q + 4] = z;
    o[q + 5] = a[p + 4] / 1000;
    o[q + 6] = cls === undefined ? a[p + 5] : cls;
    o[q + 7] = d ? d[i * 2] : 0;
    o[q + 8] = d ? d[i * 2 + 1] : 0;
  }
  return o;
}
let F = null;
export const setFont = f => {
  F = f;
};
export function label(out, t, x, y, z, size, { rot = 0, col = 0, w = 0.12, align = 'c', aspect = 0.92 } = {}) {
  let W = 0;
  for (const c of t) W += ((F[c] || F['?'])[0] / 100) * size * aspect;
  let X = align === 'c' ? -W / 2 : align === 'r' ? -W : 0;
  const a = (rot * Math.PI) / 180,
    C = Math.cos(a),
    S = Math.sin(a);
  for (const c of t) {
    const g = F[c] || F['?'];
    for (let k = 1; k < g.length; k++) {
      const s = g[k];
      for (let i = 0; i + 3 < Math.max(s.length, 4); i += 2) {
        const e = i + 3 < s.length ? i + 2 : i,
          p = [X + (s[i] / 100) * size * aspect, (-s[i + 1] / 100) * size - size / 2],
          q = [X + (s[e] / 100) * size * aspect, (-s[e + 1] / 100) * size - size / 2];
        out.push(
          x + p[0] * C - p[1] * S,
          y + p[0] * S + p[1] * C,
          x + q[0] * C - q[1] * S,
          y + q[0] * S + q[1] * C,
          z,
          w * size,
          col,
          0,
          0,
        );
      }
    }
    X += (g[0] / 100) * size * aspect;
  }
}
