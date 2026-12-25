// The 3D board: geometry, materials, lights. home3d.js drives the camera from the page scroll.
import * as THREE from 'three';
import { loadPack } from './pack.js';
import { Mesher } from './mesher.js';
import { capsules, capsuleMaterial, rows, setFont, label } from './capsules.js';
import { makeParts, placeFootprint, K } from './parts.js';

export const MASKS = {
  green: { lam: '#05231b', pour: '#0a4434', trace: '#13705a', side: '#c2ae74', silk: '#f3f3ea', stick: '#0e4a3a' },
  black: { lam: '#08090a', pour: '#15171a', trace: '#2a2e33', side: '#3a3a36', silk: '#f3f3ea', stick: '#16181b' },
  blue: { lam: '#06183a', pour: '#0c2f66', trace: '#1c4f98', side: '#c2ae74', silk: '#f3f3ea', stick: '#0e3066' },
  purple: { lam: '#1b0b30', pour: '#371a5c', trace: '#57318a', side: '#c2ae74', silk: '#f3f3ea', stick: '#371a5c' },
  red: { lam: '#3a0709', pour: '#7a1419', trace: '#a92a2c', side: '#c2ae74', silk: '#f3f3ea', stick: '#7a1419' },
};
const DIE = ['#f0b84a', '#4fc39a', '#f0805a', '#5fb6e8', '#b98ae6', '#f2efe2', '#9fb2ac'];

export async function createBoard({ canvas, base, mobile = false, mask = 'green' }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(28, 1, 8, 2600);
  camera.up.set(0, 0, 1);

  // --- studio light: soft boxes for the metal to reflect, one key light for the shadows
  const env = new THREE.Scene();
  env.background = new THREE.Color('#5b6663');
  const panel = (x, y, z, w, h, i, c = '#ffffff') => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(0, 5, 14, 16, 9, 5.5, '#fffaf0');
  panel(-15, 6, 5, 7, 12, 3.2, '#eaf4ff');
  panel(15, -3, 6, 5, 12, 2.2, '#fff1dc');
  panel(0, 17, 4, 24, 5, 3.4);
  panel(0, -16, 3, 18, 3, 0.8, '#dfe9e6');
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.035).texture;
  pm.dispose();
  const key = new THREE.DirectionalLight('#fff3df', 2.5);
  key.position.set(-190, 210, 330);
  key.castShadow = true;
  const sc = key.shadow.camera;
  sc.left = -235;
  sc.right = 235;
  sc.top = 200;
  sc.bottom = -200;
  sc.near = 60;
  sc.far = 900;
  const sm = mobile ? 2048 : 4096;
  key.shadow.mapSize.set(sm, sm);
  key.shadow.radius = 2.2;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.12;
  scene.add(key, key.target);
  const hemi = new THREE.HemisphereLight('#eaf3f0', '#26352f', 0.22);
  scene.add(hemi);

  const [home, fc, dk, font] = await Promise.all([
    loadPack(base + 'home.bin.gz'),
    loadPack(base + 'fc.bin.gz'),
    loadPack(base + 'dk.bin.gz'),
    fetch(base + 'strokes.json').then(r => r.json()),
  ]);
  setFont(font);

  // --- finishes
  const std = o => new THREE.MeshStandardMaterial(o),
    vc = o => std({ vertexColors: true, ...o });
  const mats = {
    epoxy: vc({ roughness: 0.62 }),
    matte: vc({ roughness: 0.85 }),
    satin: vc({ roughness: 0.42 }),
    metal: vc({ roughness: 0.3, metalness: 1 }),
    gold: vc({ roughness: 0.32, metalness: 1 }),
    lens: vc({ roughness: 0.18, transparent: true, opacity: 0.92 }),
    die: vc({ roughness: 0.16, metalness: 0.75 }),
  };
  const col = {};
  for (const k of ['lam', 'pour', 'side']) col[k] = std({ roughness: k === 'side' ? 0.8 : 0.4, metalness: 0, envMapIntensity: 0.32 });
  // flat layers are microns apart, so each one is also nudged towards the camera in order
  const order = (m, n) => {
    m.polygonOffset = true;
    m.polygonOffsetFactor = -n * 0.25;
    m.polygonOffsetUnits = -n * 24;
    return m;
  };
  order(col.pour, 1);
  const pads = std({ color: K.gold, roughness: 0.3, metalness: 1 }),
    silkMat = std({ roughness: 0.75 });
  const trk = capsuleMaterial({ roughness: 0.36, envMapIntensity: 0.5 }, { palette: ['#fff', '#fff', '#fff', '#fff'] }),
    clr = capsuleMaterial({ roughness: 0.4, envMapIntensity: 0.38 }, { palette: ['#fff', '#fff', '#fff', '#fff'], grow: 0.56 });
  const viaMat = capsuleMaterial({ roughness: 0.36, envMapIntensity: 0.5 }, { palette: ['#fff', '#fff', '#fff'] }),
    hole = capsuleMaterial({ roughness: 0.6 }, { palette: ['#000'] });
  const silk = capsuleMaterial({ roughness: 0.75 }, { palette: ['#ffffff'] });
  const flow = { uHead: { value: -20 }, uTime: { value: 0 }, uGlow: { value: 1 } };
  const jrn = capsuleMaterial(
    { roughness: 0.32, metalness: 0.1 },
    {
      palette: ['#ffffff'],
      uniforms: flow,
      decl: 'uniform float uHead,uTime,uGlow;',
      frag: `float lit=smoothstep(uHead,uHead-14.,vS); float ph=fract(vS/92.-uTime*.55); float pl=pow(1.-abs(ph-.5)*2.,14.); float hd=exp(-pow((vS-uHead+6.)/9.,2.));
           totalEmissiveRadiance+=vec3(1.,.66,.24)*(lit*(.42+1.5*pl)+hd*1.7*step(.0,uHead))*uGlow; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.72,.32),lit*.55);`,
    },
  );
  const labels = capsuleMaterial({ roughness: 0.7 }, { palette: ['#f3f3ea', '#d9dcda', '#9a9fa2', '#55595d'] });
  const die = capsuleMaterial(
    { roughness: 0.3, metalness: 0.4 },
    {
      palette: DIE,
      uniforms: { uPow: { value: 0 } },
      decl: 'uniform float uPow;',
      frag: 'totalEmissiveRadiance+=vPal*(.22+uPow*.9);',
    },
  );

  [
    [clr, 2],
    [trk, 3],
    [viaMat, 4],
    [hole, 5],
    [jrn, 5],
    [pads, 5],
    [silkMat, 6],
    [silk, 6],
  ].forEach(([m, n]) => order(m, n));
  function setMask(name) {
    const m = MASKS[name] || MASKS.green;
    mask = name;
    col.lam.color.set(m.lam);
    col.pour.color.set(m.pour);
    col.side.color.set(m.side);
    silkMat.color.set(m.silk);
    const p = (mt, c) => mt.userData.u.uPal.value.forEach(q => q.set(c));
    p(trk, m.trace);
    p(clr, m.lam);
    p(viaMat, m.trace);
    p(silk, m.silk);
    jrn.userData.u.uPal.value[0].set(m.trace);
  }

  const mesh = (pk, name, z, mat) => {
    const v = pk.arr[name + '.v'],
      n = v.length / 2,
      p = new Float32Array(n * 3),
      q = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      p[i * 3] = v[i * 2] / 100;
      p[i * 3 + 1] = v[i * 2 + 1] / 100;
      p[i * 3 + 2] = z;
      q[i * 3 + 2] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(q, 3));
    g.setIndex(new THREE.BufferAttribute(pk.arr[name + '.i'].slice(), 1));
    // earcut may return clockwise triangles; draw both faces of flat copper
    mat.side = THREE.DoubleSide;
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return m;
  };
  const walls = (rings, t) => {
    const p = [],
      q = [],
      o = new THREE.Vector3();
    for (const r of rings)
      for (let i = 1; i < r.length; i++) {
        const [a, b] = [r[i - 1], r[i]];
        o.set(b[1] - a[1], a[0] - b[0], 0).normalize();
        for (const [x, y, z] of [
          [a[0], a[1], -t],
          [b[0], b[1], -t],
          [b[0], b[1], 0],
          [a[0], a[1], -t],
          [b[0], b[1], 0],
          [a[0], a[1], 0],
        ]) {
          p.push(x, y, z);
          q.push(o.x, o.y, 0);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3));
    col.side.side = THREE.DoubleSide;
    const m = new THREE.Mesh(g, col.side);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  function pcb(pk, t, { carrier = false } = {}) {
    const g = new THREE.Group(),
      a = pk.arr;
    const b = mesh(pk, 'base', 0, col.lam);
    b.castShadow = true;
    g.add(b);
    const under = b.clone();
    under.position.z = -t;
    g.add(under);
    g.add(walls(pk.meta.rings, t));
    if (carrier) g.add(mesh(pk, 'pour', 0.02, col.pour));
    else if (a['pour.f.v']) g.add(mesh(pk, 'pour.f', 0.02, col.pour));
    else {
      const m = mesh(pk, 'base', 0.02, col.pour);
      g.add(m);
    }
    const T = a.trk || a['trk.f'];
    if (T) {
      g.add(capsules(rows(T, 0.035), clr));
      g.add(capsules(rows(T, 0.05), trk));
    }
    const V = rows(a.via, 0.062, 0),
      V2 = V.slice();
    for (let i = 5; i < V2.length; i += 9) V2[i] *= 0.46;
    for (let i = 4; i < V2.length; i += 9) V2[i] = 0.072;
    g.add(capsules(V, viaMat), capsules(V2, hole));
    g.add(mesh(pk, 'pads', 0.08, pads));
    g.add(capsules(rows(a.silk, 0.095, 0), silk));
    if (a['silkf.v']) g.add(mesh(pk, 'silkf', 0.095, silkMat));
    return g;
  }
  setMask(mask);

  const world = new THREE.Group();
  scene.add(world);
  const big = pcb(home, 1.8, { carrier: true });
  world.add(big);
  const leds = [],
    M = new Mesher(),
    lab = [];
  const tmp = new THREE.Vector3();
  const L = (o, x, y, z, m) => {
    for (let i = 0; i < o.length; i += 9) {
      const a = tmp
          .set(x + o[i], y + o[i + 1], z)
          .applyMatrix4(m)
          .clone(),
        b = tmp.set(x + o[i + 2], y + o[i + 3], z).applyMatrix4(m);
      lab.push(a.x, a.y, b.x, b.y, (a.z + b.z) / 2, o[i + 5], o[i + 6], 0, 0);
    }
  };
  const P = makeParts(M, L, leds);
  const slots = {},
    parts = home.meta.parts,
    ledCol = ['a', 'g', 'b', 'a', 'w'];
  let li = 0,
    ri = 0;
  const sticks = [];
  for (const [t, x, y, r, l, w, h, ...e] of parts) {
    M.push(x, y, 0, r);
    if (t === 'led') P.led(l, w, h, ledCol[li], 'S' + li++);
    else if (t === 'ledr') P.led(l, w, h, 'r', 'R' + ri++);
    else if (t === 'gull') P.gull(l, w, h, ...e);
    else if (t === 'cpu') P.cpu(l);
    else if (t === 'modslot') slots[e[0]] = [x, y];
    else if (t === 'dimm') {
      P.dimm(l, w, h, e[0]);
      sticks.push([x, y, e[0]]);
    } else if (t === 'sma') P.sma();
    else if (t === 'probe') P.probe();
    else if (P[t]) P[t](l, w, h, ...e);
    M.pop();
  }
  // standoffs and headers under the two plugged-in boards
  const lift = 9.4;
  const under = {
    fc: [
      [-25.5, 28.95],
      [25.4, 29.2],
      [25.4, -28.8],
      [-25.5, -28.8],
    ],
    dk: [
      [-31.5, 31.5],
      [31.5, 31.5],
      [31.5, -31.5],
      [-31.5, -31.5],
    ],
  };
  for (const k of ['fc', 'dk']) {
    const [x, y] = slots[k];
    for (const [a, b] of under[k]) {
      M.cyl('gold', x + a, y + b, 0, 2.7, lift - (k === 'fc' ? 2.17 : 1.6), K.brass, 6, 0.2);
    }
  }
  M.push(slots.fc[0], slots.fc[1], 0);
  for (const q of [-1, 1]) {
    M.push(q * 17, 0, 0, 90);
    P.pins(14, 2, 2, lift - 2.2, 4.2);
    M.pop();
  }
  M.pop();
  M.push(slots.dk[0], slots.dk[1], 0);
  for (const q of [-1, 1]) {
    M.push(q * 20, 0, 0, 90);
    P.pins(16, 2, 2, lift - 1.7, 4.2);
    M.pop();
  }
  M.pop();
  world.add(M.build(mats));
  const mods = {};
  for (const [k, pk, t] of [
    ['fc', fc, 2.17],
    ['dk', dk, 1.6],
  ]) {
    const g = pcb(pk, t),
      [x, y] = slots[k];
    g.position.set(x, y, lift);
    M.push(x, y, lift);
    const keep = lab.length;
    for (const p of pk.meta.parts) placeFootprint(P, M, p);
    M.pop();
    void keep;
    const s = M.build(mats);
    world.add(g, s);
    mods[k] = [g, s];
  }
  // die artwork on the processor
  const u = parts.find(p => p[0] === 'cpu');
  const dg = new THREE.Group();
  dg.position.set(u[1], u[2], 2.16);
  dg.add(capsules(rows(home.arr.die, 0.012), die));
  {
    const c = home.arr.cells,
      n = c.length / 5,
      o = [];
    for (let i = 0; i < n; i++) {
      const [x, y, w, h, m] = c.subarray(i * 5, i * 5 + 5);
      o.push((x - w / 2 + h / 2) / 100, y / 100, (x + w / 2 - h / 2) / 100, y / 100, 0.006, h / 100, m, 0, 0);
    }
    const cm = capsuleMaterial(
      { roughness: 0.35, metalness: 0.3 },
      {
        palette: DIE.map(q => '#' + new THREE.Color(q).multiplyScalar(0.42).getHexString()),
        uniforms: { uPow: die.userData.u.uPow },
        decl: 'uniform float uPow;',
        frag: 'totalEmissiveRadiance+=vPal*(.12+uPow*.8);',
      },
    );
    dg.add(capsules(o, cm));
  }
  world.add(dg);
  // journey line, silkscreen name, labels on the parts
  const J = rows(home.arr.jrn, 0.04, 0, home.arr['jrn.d']);
  world.add(
    capsules(J, clr),
    capsules(
      J.map((v, i) => (i % 9 === 4 ? 0.068 : v)),
      jrn,
    ),
  );
  const n1 = mesh(home, 'name1', 0.1, silkMat),
    n2 = mesh(home, 'name2', 0.1, silkMat);
  world.add(n1, n2);
  n2.visible = false;
  world.add(capsules(lab, labels));
  // a lit edge along the top of each memory stick, for the year being read
  const bars = {};
  for (const [x, y, yr] of sticks) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 102, 0.5),
      new THREE.MeshBasicMaterial({ color: '#ffcf73', transparent: true, opacity: 0, toneMapped: false }),
    );
    m.position.set(x, y, 32.9);
    m.visible = false;
    world.add(m);
    bars[yr] = m;
  }

  // glowing lamps
  const glow = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'),
      g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,.55)');
    g.addColorStop(0.55, 'rgba(255,255,255,.13)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const lamps = {};
  for (const l of leds) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: l.col,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        opacity: 0,
      }),
    );
    s.position.setFromMatrixPosition(l.m);
    s.position.z += l.z * 0.7;
    const z = l.size * (l.id[0] === 'S' ? 5.4 : 3.2);
    s.scale.set(z, z, 1);
    s.renderOrder = 5;
    world.add(s);
    lamps[l.id] = s;
  }

  // the display on DS1
  const lcdMat = new THREE.MeshBasicMaterial({ color: '#0a0d0f', toneMapped: false }),
    lcd = new THREE.Mesh(new THREE.PlaneGeometry(69, 48), lcdMat);
  const ld = parts.find(p => p[0] === 'lcd');
  lcd.position.set(ld[1], ld[2], 6.06);
  world.add(lcd);
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(72, 52),
    new THREE.MeshPhysicalMaterial({ color: '#000', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.12, clearcoat: 1 }),
  );
  glass.position.set(ld[1], ld[2], 6.14);
  world.add(glass);
  // flat cable from the display to its socket
  {
    const w = 24,
      y = ld[2],
      p = [
        [39, 3.2],
        [42, 3.6],
        [45, 3.0],
        [47.5, 1.8],
      ],
      q = [],
      id = [];
    p.forEach(([x, z], i) => {
      q.push(x, y - w / 2, z, x, y + w / 2, z);
      if (i) {
        const k = i * 2;
        id.push(k - 2, k, k - 1, k - 1, k, k + 1);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
    g.setIndex(id);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, std({ color: '#c8772c', roughness: 0.4, side: THREE.DoubleSide }));
    m.castShadow = true;
    world.add(m);
  }

  // USB cable that plugs itself in
  const usb = new THREE.Group();
  {
    const m = new Mesher(),
      z = 2.85;
    m.push(0, 0, 0);
    m.tube('metal', [0, 0, z], [0, 0, z], 0, 0, K.tin, 4, false);
    m.push(0, 0, z, 0, 0, Math.PI / 2);
    m.pop();
    const ring = (a, b) => {
      const r = (b / 2) * 0.98,
        o = [];
      for (const s of [1, -1])
        for (let i = 0; i <= 10; i++) {
          const t = (s > 0 ? -0.5 : 0.5) * Math.PI + (i / 10) * Math.PI;
          o.push([s * (a / 2 - r) + r * Math.cos(t), r * Math.sin(t)]);
        }
      return o;
    };
    // prisms run along z, so lay them down along -x
    m.push(-9.6, 0, z, 0, 0, Math.PI / 2);
    m.prism(
      'metal',
      ring(4.2, 9.4).map(([a, b]) => [a * 0.0 + b * 0.0 + a, b]),
      0,
      9.6,
      K.tin,
      0.2,
      true,
    );
    m.pop();
    m.push(-9.4, 0, z, 0, 0, -Math.PI / 2);
    m.rbox('satin', 0, 0, 0, 6.6, 13.6, 24, 2.6, '#e9ebe6', 0.8, '#e9ebe6', 6, true);
    m.cyl('satin', 0, 0, 24, 2.6, 7, '#d5d8d2', 24, 0.3);
    m.pop();
    const cv = new THREE.CatmullRomCurve3(
      [
        [-38, 0, z],
        [-60, 0, z + 0.6],
        [-90, -8, z - 1],
        [-140, -40, -1.2],
        [-220, -70, -1.2],
        [-360, -60, -1.2],
      ].map(p => new THREE.Vector3(...p)),
    );
    const g = new THREE.TubeGeometry(cv, 90, 2.05, 14);
    const c = new THREE.Mesh(g, std({ color: '#e4e6e0', roughness: 0.5 }));
    c.castShadow = true;
    c.receiveShadow = true;
    usb.add(m.build(mats), c);
  }
  const j = parts.find(p => p[0] === 'usbc');
  usb.position.set(j[1] + 2.6, j[2], 0);
  world.add(usb);
  const usbHome = usb.position.x;

  // radio waves over the antenna
  const ant = parts.find(p => p[0] === 'sma'),
    waves = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.955, 1, 96),
      new THREE.MeshBasicMaterial({ color: '#ffd07a', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    m.position.set(ant[1], ant[2], 80);
    world.add(m);
    waves.push(m);
  }

  // bench mat: blue antistatic rubber with a printed centimetre grid
  const matU = { uLine: { value: new THREE.Color('#bfe0ef') }, uAmt: { value: 0.2 } };
  const benchMat = std({ color: '#2f6f97', roughness: 0.92, envMapIntensity: 0.25 });
  benchMat.userData.lines = matU.uAmt;
  benchMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, matU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position.xy;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec2 vW; uniform vec3 uLine; uniform float uAmt;
      float ln(vec2 p,float s,float w){vec2 q=p/s,f=fwidth(q),g=abs(fract(q-.5)-.5);vec2 l=1.-smoothstep(f*.5+w/s,f*1.5+w/s,g);float k=1.-smoothstep(.12,.5,max(f.x,f.y));return max(l.x,l.y)*k;}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float r=length(vW-vec2(0.,0.)); float fade=1.-smoothstep(380.,1100.,r); float g=max(ln(vW,10.,.03)*.42,ln(vW,50.,.12)); vec2 t=abs(vW); float inb=1.;
      diffuseColor.rgb=mix(diffuseColor.rgb,uLine,g*uAmt*fade*inb);`,
      );
  };
  const bench = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200), benchMat);
  bench.position.z = -7.6;
  bench.receiveShadow = true;
  scene.add(bench);
  {
    const m = new Mesher();
    for (const [x, y] of [
      [-188, 118],
      [188, 118],
      [-188, -118],
      [120, -118],
      [0, 118],
      [-20, -118],
    ])
      m.cyl('satin', x, y, -7.6, 6, 5.8, '#1b1e21', 26, 0);
    scene.add(m.build(mats));
  } // rubber feet

  renderer.shadowMap.needsUpdate = true;
  return {
    THREE,
    renderer,
    scene,
    camera,
    world,
    key,
    hemi,
    bench,
    flow,
    die,
    lamps,
    bars,
    lcd,
    lcdMat,
    usb,
    usbHome,
    waves,
    n1,
    n2,
    setMask,
    mods,
    mats,
    slots,
    meta: home.meta,
    col,
    get mask() {
      return mask;
    },
  };
}
