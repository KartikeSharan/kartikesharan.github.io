// Every component on the boards, modelled from its package size (millimetres).
import { label } from './capsules.js';
export const K = {
  epoxy: '#1b1d1f',
  epoxy2: '#26292b',
  tin: '#c9ccd0',
  steel: '#b7bbc0',
  gold: '#e3b04b',
  brass: '#c99a3c',
  alu: '#dfe2e4',
  ceramic: '#ab8f70',
  white: '#eeece4',
  cream: '#e9dcc0',
  ink: 0,
  fr4: '#b9a56a',
};
const OFF = { r: '#8a2a20', g: '#2f7d4c', a: '#a4702a', b: '#33669c', w: '#c3baa4' }; // lens colours when unlit
const LED = { r: '#ff4a36', g: '#57e08a', a: '#ffb23e', b: '#5aa9ff', w: '#fff3d6' };
export function makeParts(M, L, leds) {
  const chipEnds = (l, w, h, body, top, e = 0.22) => {
    M.box('satin', 0, 0, 0.06, l * (1 - 2 * e) + 0.02, w * 0.98, h - 0.06, body, Math.min(0.08, h * 0.12), top);
    for (const q of [-1, 1]) M.box('metal', (q * l * (1 - e)) / 2, 0, 0.02, l * e, w, h, K.tin, Math.min(0.08, h * 0.12));
  };
  const P = {
    c: (l, w, h) => chipEnds(l, w, h, K.ceramic, '#b59a7b'),
    r: (l, w, h) => {
      M.box('satin', 0, 0, 0.05, l * 0.6, w * 0.98, h * 0.62, '#e8e6df');
      M.box('matte', 0, 0, 0.05 + h * 0.6, l * 0.6, w * 0.92, h * 0.36, '#141516');
      for (const q of [-1, 1]) M.box('metal', q * l * 0.4, 0, 0.02, l * 0.2, w, h * 0.98, K.tin);
    },
    l: (l, w, h) => chipEnds(l, w, h, '#4a4d50', '#54585b'),
    fuse: (l, w, h) => {
      chipEnds(l, w, h, '#23402f', '#2b4d39', 0.16);
    },
    led: (l, w, h, col = 'a', id) => {
      M.box('satin', 0, 0, 0.04, l * 0.98, w, h * 0.45, K.white, 0.06);
      M.box('lens', 0, 0, h * 0.45, l * 0.62, w * 0.86, h * 0.42, OFF[col] || col, 0.14);
      for (const q of [-1, 1]) M.box('metal', q * l * 0.45, 0, 0.02, l * 0.1, w * 1.01, h * 0.5, K.gold);
      leds.push({ id, col: LED[col] || col, size: l, m: M.m.clone(), z: h });
    },
    can: (d, _, h, mark = '') => {
      const r = d / 2,
        k = r * 1.04;
      M.prism(
        'satin',
        [
          [-k, -k],
          [k * 0.5, -k],
          [k, -k * 0.5],
          [k, k * 0.5],
          [k * 0.5, k],
          [-k, k],
        ],
        0.1,
        h * 0.13,
        '#17191b',
        0.1,
      );
      M.cyl('metal', 0, 0, h * 0.13, r * 0.94, h * 0.87, K.alu, 36, r * 0.1);
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const a = ((0.36 * i) / 10 + 0.82) * Math.PI;
        pts.push([Math.cos(a) * r * 0.83, Math.sin(a) * r * 0.83]);
      }
      M.prism('matte', pts, h * 1.0, 0.02, '#16181a');
      if (mark) lab(mark, r * 0.1, 0, h + 0.05, r * 0.5, 3);
    },
    ind: (l, w, h, mark) => {
      M.rbox('matte', 0, 0, 0.5, l, w, h - 0.5, l * 0.16, '#3b3f42', 0.5, '#43474a', 5);
      for (const q of [-1, 1]) M.box('metal', q * l * 0.47, 0, 0.05, l * 0.14, w * 0.6, 0.7, K.tin);
      lab(mark, 0, 0, h + 0.03, l * 0.3, 1);
    },
    gull: (bw, bl, h, n, p, sides, lead, mark = '', dot = true) => {
      const z0 = 0.12,
        m = h * 0.5;
      M.box('epoxy', 0, 0, z0, bw - 0.16, bl - 0.16, m - z0 + 0.02, K.epoxy);
      M.box('epoxy', 0, 0, m, bw, bl, h - m, K.epoxy, Math.min(0.22, h * 0.2), K.epoxy2);
      for (let s = 0; s < sides; s++) {
        M.push(0, 0, 0, sides === 2 ? 180 * s : 90 * s);
        const e = (sides === 2 || s % 2 === 0 ? bw : bl) / 2,
          w = p * 0.42;
        for (let i = 0; i < n; i++) {
          const t = (i - (n - 1) / 2) * p;
          M.box('metal', e + lead * 0.16, t, m - 0.08, lead * 0.36, w, 0.14, K.tin);
          M.box('metal', e + lead * 0.4, t, 0.04, 0.16, w, m, K.tin);
          M.box('metal', e + lead * 0.72, t, 0.02, lead * 0.56, w, 0.14, K.tin);
        }
        M.pop();
      }
      if (dot) M.cyl('matte', -bw / 2 + bw * 0.16, bl / 2 - Math.min(bw, bl) * 0.16, h, Math.min(bw, bl) * 0.055, 0.012, '#0c0d0e', 14);
      if (mark) {
        const sz = Math.min((bl / Math.max(3, mark.length)) * 1.35, bw * 0.3, 1.7),
          v = sides === 2 && bl > bw;
        lab(mark, 0, 0, h + 0.02, sz, 2, v ? 90 : 0);
      }
    },
    qfn: (b, _, h, mark = '') => {
      M.box('epoxy', 0, 0, 0.06, b, b, h, K.epoxy, 0.06, K.epoxy2);
      M.cyl('matte', -b * 0.36, b * 0.36, h + 0.06, b * 0.045, 0.01, '#0c0d0e', 12);
      if (mark) lab(mark, 0, 0, h + 0.08, Math.min((b / Math.max(3, mark.length)) * 1.3, 1.4), 2);
    },
    hc49: (l, w, h, mark) => {
      M.rbox('metal', 0, 0, 0.1, l + 1, w + 0.9, 0.5, (w + 0.9) / 2, K.tin, 0.1, K.tin, 8);
      M.rbox('metal', 0, 0, 0.5, l, w, h - 0.5, w / 2 - 0.01, '#d4d7da', 0.5, '#dcdfe1', 9);
      lab(mark, 0, 0, h + 0.02, w * 0.34, 3);
      for (const q of [-1, 1]) M.tube('metal', [q * l * 0.45, 0, 0.5], [q * (l * 0.5 + 3), 0, 0.3], 0.22, 0.22, K.tin, 8);
    },
    usbc: (l, w, h) => {
      const r = h * 0.42;
      const ring = (a, b, r) => {
        const p = [];
        for (const [sx, sy, t0] of [
          [1, 1, 0],
          [-1, 1, 1],
          [-1, -1, 2],
          [1, -1, 3],
        ])
          for (let i = 0; i <= 6; i++) {
            const t = ((t0 + i / 6) * Math.PI) / 2;
            p.push([sx * (a / 2 - r) + r * Math.cos(t), sy * (b / 2 - r) + r * Math.sin(t)]);
          }
        return p;
      };
      const wS = w * 0.7,
        o = ring(wS, h, r),
        q = ring(wS - 0.8, h - 0.8, r - 0.4),
        z = h / 2 + 0.15,
        x0 = -l / 2,
        x1 = l / 2 - 1;
      for (let i = 0; i < o.length; i++) {
        const j = (i + 1) % o.length,
          A = o[i],
          B = o[j],
          a = q[i],
          b = q[j],
          nn = p => {
            const g = Math.hypot(p[0], p[1]);
            return [0, p[0] / g, p[1] / g];
          },
          inv = p => nn(p).map(v => -v);
        M.quad(
          'metal',
          [x0, A[0], z + A[1]],
          [x0, B[0], z + B[1]],
          [x1, B[0], z + B[1]],
          [x1, A[0], z + A[1]],
          K.steel,
          nn(A),
          nn(B),
          nn(B),
          nn(A),
        );
        M.quad(
          'metal',
          [x0, b[0], z + b[1]],
          [x0, a[0], z + a[1]],
          [x0 + l * 0.8, a[0], z + a[1]],
          [x0 + l * 0.8, b[0], z + b[1]],
          '#7d8287',
          inv(b),
          inv(a),
          inv(a),
          inv(b),
        );
        M.quad('metal', [x0, a[0], z + a[1]], [x0, b[0], z + b[1]], [x0, B[0], z + B[1]], [x0, A[0], z + A[1]], K.tin);
        M.quad('metal', [x1, A[0], z + A[1]], [x1, B[0], z + B[1]], [x1, 0, z], [x1, 0, z], K.steel);
      }
      M.box('epoxy', x0 + l * 0.45, 0, z - 0.35, l * 0.72, wS * 0.7, 0.7, '#101112', 0.1, '#101112', true);
      M.box('metal', x1 - 1, 0, 0.05, 2, wS, 0.3, K.tin);
      for (const s of [-1, 1]) for (const x of [-l * 0.22, l * 0.22]) M.box('metal', x, (s * wS) / 2, 0.05, 2, 0.5, h * 0.5, K.steel);
    },
    cpu: s => {
      M.box('satin', 0, 0, 0.35, s, s, 1.25, '#0d3b30', 0.1, '#114a3c');
      for (let i = 0; i < 40; i++)
        for (let j = 0; j < 40; j++)
          if ((i < 3 || i > 36 || j < 3 || j > 36) && (i + j) % 2 === 0)
            M.box('metal', ((i - 19.5) * s) / 41, ((j - 19.5) * s) / 41, 0.02, 0.5, 0.5, 0.34, K.tin);
      const o = s * 0.47,
        q = s * 0.335,
        z0 = 1.6,
        z1 = 2.4,
        v = 0.14,
        S = r => [
          [-r, -r],
          [r, -r],
          [r, r],
          [-r, r],
        ],
        A = S(o),
        Ai = S(o - v),
        B = S(q),
        Bi = S(q + v);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4,
          f = '#c3c7ca';
        M.quad('metal', [...A[i], z0], [...A[j], z0], [...A[j], z1 - v], [...A[i], z1 - v], f);
        M.quad('metal', [...A[i], z1 - v], [...A[j], z1 - v], [...Ai[j], z1], [...Ai[i], z1], f);
        M.quad('metal', [...Ai[i], z1], [...Ai[j], z1], [...Bi[j], z1], [...Bi[i], z1], '#cfd3d5');
        M.quad('metal', [...Bi[i], z1], [...Bi[j], z1], [...B[j], z1 - v], [...B[i], z1 - v], f);
        M.quad('metal', [...B[i], z1 - v], [...B[j], z1 - v], [...B[j], z0], [...B[i], z0], f);
      }
      M.box('die', 0, 0, 1.6, 20, 20, 0.55, '#15181d', 0.05, '#1b2026');
      for (let i = 0; i < 9; i++)
        for (const q of [-1, 1]) {
          M.push((i - 4) * 2.6, q * 12.4, 1.6);
          P.c(1.2, 0.7, 0.6);
          M.pop();
          M.push(q * 12.4, (i - 4) * 2.6, 1.6, 90);
          P.c(1.2, 0.7, 0.6);
          M.pop();
        }
      M.prism(
        'gold',
        [
          [-s * 0.47, s * 0.47],
          [-s * 0.47, s * 0.4],
          [-s * 0.4, s * 0.47],
        ]
          .map(p => [p[0], p[1]])
          .reverse(),
        2.4,
        0.02,
        K.gold,
      );
    },
    dimm: (l, w, h, year) => {
      for (const q of [-1, 1]) M.box('epoxy', 0, q * 2.6, 0.1, l, 2.2, 6.2, '#17191c', 0.3, '#1f2225');
      M.box('epoxy', 0, 0, 0.1, l, 3.4, 2.4, '#0f1113');
      for (const q of [-1, 1]) {
        M.box('satin', q * (l / 2 + 1.6), 0, 0.1, 4.4, 6, 10.4, K.white, 0.5);
        M.box('satin', q * (l / 2 + 2.4), 0, 10, 2.6, 3.6, 3.4, K.white, 0.5);
      }
      M.push(0, 0, 4.6, 0, Math.PI / 2); // stand the stick up: its x runs along the slot, its y goes up
      M.box('satin', 0, 14, -0.65, l - 6, 28, 1.3, '#0e4a3a', 0.06, '#12594a', true);
      for (let i = 0; i < 46; i++)
        if (i !== 25)
          for (const q of [-1, 1])
            M.box('gold', ((i - 22.5) * (l - 10)) / 46, 1.8, q > 0 ? 0.66 : -0.68, 1.3, 3, 0.02, K.gold, 0, K.gold, true);
      for (const q of [-1, 1]) {
        M.push(0, 0, 0, 0, 0, q > 0 ? 0 : Math.PI);
        for (let i = 0; i < 8; i++) {
          M.box('epoxy', (i - 3.5) * 11.6 + (i > 3 ? 1.6 : -1.6), 15.5, 0.65, 9.2, 11.2, 1, K.epoxy, 0.12, K.epoxy2);
          for (let j = 0; j < 3; j++) {
            M.push((i - 3.5) * 11.6 + (i > 3 ? 1.6 : -1.6) + (j - 1) * 2.6, 7.4, 0.65);
            P.c(1.1, 0.6, 0.5);
            M.pop();
          }
        }
        M.box('epoxy', 0, 12, 0.65, 2.6, 4, 0.8, K.epoxy, 0.08);
        M.pop();
      }
      M.pop();
    },
    hdr: (l, w, h, nx, ny) => {
      const t = 1.1;
      M.box('epoxy', 0, 0, 0.1, l, w, 1.4, '#141517');
      for (const q of [-1, 1]) {
        M.box('epoxy', 0, q * (w / 2 - t / 2), 0.1, l, t, h, '#1a1c1e', 0.15);
        M.box('epoxy', q * (l / 2 - t / 2), 0, 0.1, t, w, h, '#1a1c1e', 0.15);
      }
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++)
          M.box('gold', (i - (nx - 1) / 2) * 2.54, (j - (ny - 1) / 2) * 2.54, 0.1, 0.64, 0.64, h * 0.86, K.gold, 0.14);
    },
    pins: (nx, ny, p = 2.54, h = 8.5, z = 2.5) => {
      M.box('epoxy', 0, 0, 0.05, nx * p, ny * p, z, '#141517', 0.2);
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++) M.box('gold', (i - (nx - 1) / 2) * p, (j - (ny - 1) / 2) * p, 0.05, 0.62, 0.62, h, K.gold, 0.12);
    },
    dip: (l, w, h, n) => {
      M.box('satin', 0, 0, 0.1, l, w * 0.72, h, '#b5392c', 0.2, '#c04435');
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 2.54;
        M.box('matte', x, 0, h + 0.02, 1.5, 4, 0.08, '#7d2219');
        M.box('satin', x, [1, -1, 1, 1, -1, -1, 1, -1][i] * 1.05, h + 0.05, 1.3, 1.7, 0.9, K.white, 0.1);
        lab(String(i + 1), x, -w * 0.28, h + 0.13, 1, 1);
      }
    },
    tact: (l, w, h) => {
      M.box('satin', 0, 0, 0.1, l, w, h * 0.5, '#202326', 0.2);
      M.box('metal', 0, 0, h * 0.5, l * 0.98, w * 0.98, 0.3, K.tin, 0.1);
      for (const x of [-1, 1]) for (const y of [-1, 1]) M.cyl('satin', x * l * 0.38, y * w * 0.38, h * 0.5 + 0.3, 0.5, 0.2, '#101214', 10);
      M.cyl('satin', 0, 0, h * 0.5 + 0.3, l * 0.28, h * 0.5, '#2b2f33', 26, 0.3);
    },
    kmr: (l, w, h) => {
      M.box('metal', 0, 0, 0.1, l, w, h * 0.7, K.tin, 0.1);
      M.rbox('satin', 0, 0, h * 0.7, l * 0.5, w * 0.5, h * 0.35, 0.3, '#1c1e20', 0.1);
    },
    slide: (l, w, h) => {
      M.box('metal', 0, 0, 0.1, l, w, h, K.tin, 0.1);
      M.box('epoxy', 0, -w / 2 - 0.7, 0.5, 1.4, 1.5, 0.8, '#1a1c1e', 0.1, '#1a1c1e', true);
    },
    lcd: (l, w, h) => {
      M.box('satin', 0, 0, 1.6, l, w, 1.4, '#e9e7df', 0.1);
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          M.cyl('gold', x * (l / 2 - 3), y * (w / 2 - 3), 0.1, 2, 1.6, K.brass, 6);
          M.cyl('metal', x * (l / 2 - 3), y * (w / 2 - 3), 3, 2.2, 1, K.tin, 20, 0.3);
        }
      M.box('epoxy', 0, 0, 3, l - 11, w - 3, 3, '#14171a', 0.4);
    },
    fpc: (l, w, h) => {
      M.box('satin', 0, 0, 0.1, l, w, h, K.white, 0.2);
      M.box('epoxy', 0, w * 0.3, h * 0.5, l * 0.96, w * 0.5, h * 0.55, '#1b1d1f', 0.15);
    },
    rfcan: (l, w, h, mark) => {
      M.box('satin', 0, 0, 0.1, l + 1, w + 1, 0.8, '#123f33', 0.05);
      M.box('metal', 0, 0, 0.8, l - 1, w - 1, h - 0.6, '#cfd3d6', 0.3, '#d9dcde');
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 3; j++) M.cyl('matte', (i - 5.5) * 2.1, 5.6 + j * 1.7, h + 0.2, 0.5, 0.012, '#2c3033', 10);
      lab(mark, 0, -2.4, h + 0.24, 5, 3);
    },
    sma: () => {
      M.box('gold', 0, 0, 0.1, 9, 9, 2, K.gold, 0.2);
      M.cyl('gold', 0, 0, 2.1, 3.1, 7, K.gold, 24, 0.2);
      for (let i = 0; i < 7; i++) M.cyl('gold', 0, 0, 2.6 + i * 0.8, 3.3, 0.35, '#d8a53f', 24, 0.08);
      M.cyl('gold', 0, 0, 8.4, 4.3, 5, K.gold, 6, 0.3);
      M.cyl('satin', 0, 0, 13.4, 4.1, 9, '#17191b', 30, 0.4);
      M.tube('satin', [0, 0, 22], [0, 0, 78], 3.7, 2.7, '#1a1c1e', 26);
      M.dome('satin', 0, 0, 78, 2.7, '#1a1c1e', 22);
    },
    esp32: () => {
      M.box('matte', 0, 0, 0.05, 18, 20, 0.8, '#17191b', 0, '#1d2022');
      M.box('metal', 0, -2.9, 0.85, 15.8, 12.6, 2.4, '#ced2d5', 0.3, '#d8dbdd');
      lab('ESP32-C3', 0, -1.8, 3.28, 1.9, 3);
      lab('WROOM-02', 0, -4.4, 3.28, 1.3, 3);
      const y0 = 5.2,
        w = 0.5;
      const m = [
        [-7, y0],
        [-7, 9],
        [-5.2, 9],
        [-5.2, 5.6],
        [-3.4, 5.6],
        [-3.4, 9],
        [-1.6, 9],
        [-1.6, 5.6],
        [0.2, 5.6],
        [0.2, 9],
        [2, 9],
        [2, 5.6],
        [3.8, 5.6],
        [3.8, 9],
        [7, 9],
      ];
      for (let i = 1; i < m.length; i++) {
        const a = m[i - 1],
          b = m[i],
          hz = a[1] === b[1];
        M.box(
          'gold',
          (a[0] + b[0]) / 2,
          (a[1] + b[1]) / 2,
          0.86,
          hz ? Math.abs(b[0] - a[0]) + w : w,
          hz ? w : Math.abs(b[1] - a[1]) + w,
          0.02,
          '#c08a35',
        );
      }
    },
    jstph: () => {
      M.box('satin', 0, 0, 0.1, 6, 4.5, 1.2, K.cream, 0.1);
      for (const [x, y, l, w] of [
        [0, 2, 6, 0.5],
        [0, -2, 6, 0.5],
        [2.75, 0, 0.5, 4],
        [-2.75, 0, 0.5, 4],
      ])
        M.box('satin', x, y, 1.2, l, w, 4.6, K.cream, 0.1);
      for (const x of [-1, 1]) M.box('gold', x, 0, 1.2, 0.6, 0.6, 3.6, K.gold, 0.1);
    },
    jstgh: () => {
      M.box('satin', 0, 0, 0.1, 4.6, 3.9, 1, K.cream, 0.1);
      for (const [x, y, l, w] of [
        [0, 1.75, 4.6, 0.4],
        [0, -1.75, 4.6, 0.4],
        [2.1, 0, 0.4, 3.4],
        [-2.1, 0, 0.4, 3.4],
      ])
        M.box('satin', x, y, 1.1, l, w, 3, K.cream, 0.08);
      for (const x of [-0.625, 0.625]) M.box('metal', x, 0, 1, 0.35, 0.35, 2.4, K.tin);
      for (const q of [-1, 1]) M.box('metal', q * 2.6, -0.4, 0.04, 0.9, 2, 0.3, K.tin);
    },
    to220: () => {
      M.box('epoxy', 0, 0.6, 3.4, 10, 4.4, 9, K.epoxy, 0.3, K.epoxy2, true);
      M.box('metal', 0, 2.6, 3.4, 10, 1.2, 15.4, K.tin, 0.1, K.tin, true);
      for (const x of [-2.54, 0, 2.54]) M.box('metal', x, 0, 0.05, 0.8, 0.5, 3.6, K.tin);
    },
    led5: () => {
      M.cyl('lens', 0, 0, 1.2, 2.9, 1, '#b8301f', 24, 0.1);
      M.cyl('lens', 0, 0, 2.2, 2.5, 4, '#b8301f', 24);
      M.dome('lens', 0, 0, 6.2, 2.5, '#b8301f', 22);
      for (const x of [-1.27, 1.27]) M.box('metal', x, 0, 0.02, 0.5, 0.5, 1.3, K.tin);
      leds.push({ id: 'fc', col: '#ff4a36', size: 5, m: M.m.clone(), z: 7 });
    },
    xtal: (l, w, h) => {
      M.box('satin', 0, 0, 0.05, l, w, h * 0.4, '#d8d5cb');
      M.box('metal', 0, 0, h * 0.4, l * 0.9, w * 0.88, h * 0.6, K.tin, 0.1);
    },
    loop: () => {
      M.push(0, 0, 0.2, 0);
      const p = [];
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * Math.PI;
        p.push([Math.cos(a) * 0.8, 0, Math.sin(a) * 1.1]);
      }
      M.path('metal', p, 0.16, K.tin, 6);
      M.pop();
    },
    bga: (b, h, mark, m2) => {
      M.box('epoxy', 0, 0, 0.25, b, b, h, K.epoxy, 0.08, K.epoxy2);
      M.cyl('matte', -b * 0.4, b * 0.4, h + 0.25, b * 0.03, 0.01, '#0c0d0e', 12);
      if (mark) lab(mark, 0, m2 ? b * 0.1 : 0, h + 0.27, b * 0.135, 2);
      if (m2) lab(m2, 0, -b * 0.13, h + 0.27, b * 0.1, 2);
    },
    probe: () => {
      M.tube('metal', [0, 0, 0.4], [1.6, 2.6, 7], 0.35, 0.5, K.tin, 10);
      M.tube('satin', [1.6, 2.6, 7], [6, 9.8, 25], 2, 2.6, '#22262a', 20);
      M.tube('satin', [6, 9.8, 25], [7, 11.4, 29], 3.8, 3.8, '#d8ab3a', 20);
      M.tube('satin', [7, 11.4, 29], [19, 31, 76], 2.7, 2.7, '#2a2e33', 20);
      M.tube('satin', [19, 31, 76], [34, 55, 130], 1.5, 1.3, '#15181a', 14);
    },
  };
  function lab(t, x, y, z, s, c, rot = 0) {
    const e = M.m.elements,
      g = ((((Math.atan2(e[1], e[0]) * 180) / Math.PI + rot) % 360) + 360) % 360;
    if (Math.abs(e[10]) > 0.5 && g > 91 && g < 271) rot += 180;
    const o = [];
    label(o, t, 0, 0, 0, s, { col: c, rot, w: 0.11 });
    L(o, x, y, z, M.m);
  }
  P.lab = lab;
  return P;
}
// KiCad footprint names -> the models above
const SZ = {
  '0201': [0.6, 0.3, 0.3],
  '0402': [1, 0.5, 0.5],
  '0603': [1.6, 0.8, 0.8],
  '0805': [2, 1.25, 1.2],
  1206: [3.2, 1.6, 1.5],
  1812: [4.5, 3.2, 1.6],
};
export function placeFootprint(P, M, [lib, x, y, rot, ref, val]) {
  const z = s => {
    const m = s.match(/_(0201|0402|0603|0805|1206|1812)_/);
    return m && SZ[m[1]];
  };
  M.push(x, y, 0, rot);
  if (/^C_\d/.test(lib)) P.c(...z(lib));
  else if (/^R_\d/.test(lib)) {
    const s = z(lib);
    P.r(s[0], s[1], s[2] * 0.7);
  } else if (/^L_\d/.test(lib)) P.l(...z(lib));
  else if (/^LED_0/.test(lib)) P.led(...z(lib), /Green/.test(val) ? 'g' : /RED/.test(val) ? 'r' : 'w', 'dk' + ref);
  else if (/^Fuse/.test(lib)) P.fuse(4.5, 3.2, 1.2);
  else if (/CP_Elec_3x/.test(lib)) P.can(3.2, 3.2, 5.3);
  else if (/CP_Elec_6/.test(lib)) P.can(6.3, 6.3, 5.4, val.replace('uF', ''));
  else if (/^LED_D5/.test(lib)) {
    M.push(1.27, 0, 0);
    P.led5();
    M.pop();
  } else if (/USB_C/.test(lib)) {
    M.push(0, /HRO/.test(lib) ? -1.2 : -1, 0, 90);
    P.usbc(7.3, 12.8, 3.2);
    M.pop();
  } else if (/5GSH9/.test(lib)) P.tact(8, 8, 6);
  else if (/KMR2/.test(lib)) P.kmr(4.2, 2.8, 1.9);
  else if (/PCM12/.test(lib)) P.slide(6.7, 2.6, 1.4);
  else if (/UFBGA/.test(lib)) P.bga(7, 0.6, 'STM32', 'H743');
  else if (/TO-220/.test(lib)) {
    M.push(2.54, 0, 0);
    P.to220();
    M.pop();
  } else if (/LGA-8/.test(lib)) P.bga(2.5, 0.7);
  else if (/BMI323/.test(lib)) P.bga(2.7, 0.6);
  else if (/BMM350/.test(lib)) P.bga(1.3, 0.4);
  else if (/ICM42670/.test(lib)) P.bga(2.8, 0.6);
  else if (/Crystal/.test(lib)) P.xtal(3.2, 2.5, 0.8);
  else if (/JST_PH/.test(lib)) {
    M.push(1, 0, 0);
    P.jstph();
    M.pop();
  } else if (/JST_GH/.test(lib)) P.jstgh();
  else if (/DRC0010/.test(lib)) P.qfn(3, 3, 0.8, 'TPS');
  else if (/VQFN/.test(lib)) P.qfn(3, 3, 0.85, 'BQ');
  else if (/TSSOP-16/.test(lib)) P.gull(4.4, 5, 1.1, 8, 0.65, 2, 0.95, 'DRV8833');
  else if (/ESP32/.test(lib)) P.esp32();
  else if (/5019/.test(lib)) P.loop();
  M.pop();
}
