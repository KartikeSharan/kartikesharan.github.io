// The 64-QAM radio link from my channel simulation notebook, worked out at one sample per symbol.
export const LINK = { Rs: 10e3, beta: 0.35, B: 13.5e3, k: 6, M: 64 };
export const MESSAGE =
  "I want to try every letter, number and symbol so here we go: abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789 !@£$%^&*()-_=+[]{};:'\"\\|,.<>/?`~§±# I've still got to meet the minimum message length so bla bla bla bla bla bla bla bla bla bla bla.";
export const toBytes = s =>
  Uint8Array.from(
    [...s].map(c => {
      const v = c.codePointAt(0);
      return v < 256 ? v : 63;
    }),
  ); // Latin-1, "?" for anything outside it
export const toText = b => Array.from(b, v => String.fromCharCode(v)).join('');
export const toBits = b => {
  const o = new Uint8Array(b.length * 8);
  b.forEach((v, i) => {
    for (let k = 0; k < 8; k++) o[i * 8 + k] = (v >> (7 - k)) & 1;
  });
  return o;
};
export const fromBits = b => {
  const o = new Uint8Array(b.length >> 3);
  for (let i = 0; i < o.length; i++) {
    let v = 0;
    for (let k = 0; k < 8; k++) v = (v << 1) | b[i * 8 + k];
    o[i] = v;
  }
  return o;
};
// Wi-Fi's 127-bit scrambler pattern: new bit = bit 7 XOR bit 4 of a shift register that starts as all ones
const PAT = (() => {
  let r = [1, 1, 1, 1, 1, 1, 1];
  const o = [];
  for (let i = 0; i < 127; i++) {
    const q = r[6] ^ r[3];
    o.push(q);
    r = [q, ...r.slice(0, 6)];
  }
  return o;
})();
export const scramble = b => b.map((v, i) => v ^ PAT[i % 127]);
// Gray-coded 8 x 8 constellation with an average power of 1
const LEV = new Float64Array(8);
for (let i = 0; i < 8; i++) LEV[i ^ (i >> 1)] = 2 * i - 7;
const S = 1 / Math.sqrt(42);
export const POINTS = Array.from({ length: 64 }, (_, n) => [LEV[n >> 3] * S, LEV[n & 7] * S]);
const INV = new Uint8Array(8);
for (let i = 0; i < 8; i++) INV[(LEV[i] + 7) / 2] = i;
const near = v => INV[Math.max(0, Math.min(7, Math.round((v / S + 7) / 2)))];
export const decide = (x, y) => (near(x) << 3) | near(y);
export const toSymbols = b => {
  const n = Math.ceil(b.length / 6),
    o = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let k = 0; k < 6; k++) v = (v << 1) | (b[i * 6 + k] || 0);
    o[i] = v;
  }
  return o;
};
export function rng(seed) {
  let a = seed >>> 0,
    spare = null;
  const u = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const g = () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let x, y, r;
    do {
      x = 2 * u() - 1;
      y = 2 * u() - 1;
      r = x * x + y * y;
    } while (r >= 1 || !r);
    const m = Math.sqrt((-2 * Math.log(r)) / r);
    spare = y * m;
    return x * m;
  };
  return { u, g };
}
/** noise on each axis after the matched filter: symbol energy 1, SNR measured in the bandwidth B */
export const sigma = dB => Math.sqrt(LINK.Rs / (2 * LINK.B * 10 ** (dB / 10)));
export function send(symbols, dB, R) {
  const s = sigma(dB),
    n = symbols.length,
    x = new Float64Array(n),
    y = new Float64Array(n),
    d = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = POINTS[symbols[i]];
    x[i] = p[0] + s * R.g();
    y[i] = p[1] + s * R.g();
    d[i] = decide(x[i], y[i]);
  }
  return { x, y, d };
}
export const symBits = (d, len) => {
  const o = new Uint8Array(len);
  for (let i = 0; i < len; i++) o[i] = (d[(i / 6) | 0] >> (5 - (i % 6))) & 1;
  return o;
};
const erfc = x => {
  const z = Math.abs(x),
    t = 1 / (1 + z / 2),
    r =
      t *
      Math.exp(
        -z * z -
          1.26551223 +
          t *
            (1.00002368 +
              t *
                (0.37409196 +
                  t *
                    (0.09678418 +
                      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
      );
  return x >= 0 ? r : 2 - r;
};
export const theory = (dB, M = 64) => {
  const k = Math.log2(M),
    e = (10 ** (dB / 10) * LINK.B) / (LINK.Rs * k);
  return (2 / k) * (1 - 1 / Math.sqrt(M)) * erfc(Math.sqrt((3 * k * e) / (2 * (M - 1))));
};
// COST-231 Hata path loss for a rooftop mast in Glasgow city centre: 1800 MHz, 30 m mast, 1.5 m phone, 20 W, 5 dB noise figure
const lg = Math.log10,
  SL = 44.9 - 6.55 * lg(30),
  L1 = 46.3 + 33.9 * lg(1800) - 13.82 * lg(30) - ((1.1 * lg(1800) - 0.7) * 1.5 - (1.56 * lg(1800) - 0.8)) + 3,
  N0 = -174 + 10 * lg(LINK.B) + 5;
export const snrAt = km => 43 - L1 - SL * lg(km) - N0;
export const kmAt = dB => 10 ** ((snrAt(1) - dB) / SL);

// Reed-Solomon over GF(256): p check bytes in every block of 255, fixes up to p/2 wrong bytes
const EXP = new Uint8Array(512),
  LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 256) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const inv = a => EXP[255 - LOG[a]];
const GEN = {};
const gen = p =>
  GEN[p] ||
  (GEN[p] = (() => {
    let g = [1];
    for (let i = 0; i < p; i++) {
      const o = new Array(g.length + 1).fill(0);
      g.forEach((c, j) => {
        o[j] ^= c;
        o[j + 1] ^= mul(c, EXP[i]);
      });
      g = o;
    }
    return g;
  })());
export function rsEncode(data, p) {
  if (!p) return data.slice();
  const K = 255 - p,
    G = gen(p),
    out = [];
  for (let a = 0; a < data.length; a += K) {
    const m = data.subarray(a, a + K),
      r = new Uint8Array(p);
    for (const v of m) {
      const f = v ^ r[0];
      r.copyWithin(0, 1);
      r[p - 1] = 0;
      if (f) for (let j = 0; j < p; j++) r[j] ^= mul(G[j + 1], f);
    }
    out.push(...m, ...r);
  }
  return Uint8Array.from(out);
}
function fix(b, p) {
  // one block: Berlekamp-Massey, Chien search and Forney's formula. Returns null if it can't be fixed
  const n = b.length,
    s = new Uint8Array(p);
  let any = 0;
  for (let i = 0; i < p; i++) {
    let v = 0;
    for (let j = 0; j < n; j++) v = mul(v, EXP[i]) ^ b[j];
    s[i] = v;
    any |= v;
  }
  if (!any) return b;
  let C = [1],
    B = [1],
    L = 0,
    m = 1,
    bb = 1;
  for (let k = 0; k < p; k++) {
    let d = s[k];
    for (let i = 1; i <= L; i++) d ^= mul(C[i] || 0, s[k - i]);
    if (!d) {
      m++;
      continue;
    }
    const q = mul(d, inv(bb)),
      T = C.slice();
    while (C.length < B.length + m) C.push(0);
    B.forEach((v, i) => {
      C[i + m] ^= mul(q, v);
    });
    if (2 * L <= k) {
      L = k + 1 - L;
      B = T;
      bb = d;
      m = 1;
    } else m++;
  }
  if (L > p / 2) return null;
  const pos = [];
  for (let j = 0; j < n; j++) {
    const xi = (255 - (n - 1 - j)) % 255;
    let v = 0;
    C.forEach((c, i) => {
      if (c) v ^= EXP[(LOG[c] + xi * i) % 255];
    });
    if (!v) pos.push(j);
  }
  if (pos.length !== L) return null;
  const W = new Uint8Array(p);
  for (let i = 0; i < p; i++) for (let j = 0; j <= Math.min(i, L); j++) W[i] ^= mul(s[i - j], C[j] || 0);
  const o = b.slice();
  for (const j of pos) {
    const e = n - 1 - j,
      xi = (255 - e) % 255;
    let w = 0,
      d = 0;
    for (let i = 0; i < p; i++) if (W[i]) w ^= EXP[(LOG[W[i]] + xi * i) % 255];
    for (let i = 1; i < C.length; i += 2) if (C[i]) d ^= EXP[(LOG[C[i]] + xi * (i - 1)) % 255];
    if (!d) return null;
    o[j] ^= mul(EXP[e % 255], mul(w, inv(d)));
  }
  for (let i = 0; i < p; i++) {
    let v = 0;
    for (let j = 0; j < n; j++) v = mul(v, EXP[i]) ^ o[j];
    if (v) return null;
  }
  return o;
}
export function rsDecode(code, p, len) {
  if (!p) return { data: code.slice(0, len), bad: 0 };
  const out = [];
  let bad = 0;
  for (let a = 0; a < code.length; a += 255) {
    const b = code.subarray(a, a + 255),
      f = fix(b, p);
    if (!f) bad++;
    out.push(...(f || b).subarray(0, b.length - p));
  }
  return { data: Uint8Array.from(out).slice(0, len), bad };
}
export const rate = (len, p) => (LINK.Rs * 6 * len) / rsEncode(new Uint8Array(len), p).length;

/** the eye diagram: RRC at both ends, sps samples per symbol, noise shaped by the receive filter */
let G = null;
function rrc(sps) {
  if (G && G.sps === sps) return G;
  const n = 6 * sps,
    g = new Float64Array(2 * n + 1),
    b = LINK.beta;
  let e = 0;
  for (let i = -n; i <= n; i++) {
    const t = i === 0 ? 1e-9 : i / sps;
    const v = (Math.sin(Math.PI * t * (1 - b)) + 4 * b * t * Math.cos(Math.PI * t * (1 + b))) / (Math.PI * t * (1 - (4 * b * t) ** 2));
    g[i + n] = v;
    e += v * v;
  }
  for (let i = 0; i < g.length; i++) g[i] /= Math.sqrt(e);
  g.sps = sps;
  return (G = g);
}
export function eye(symbols, dB, R, sps = 12, count = 110) {
  const g = rrc(sps),
    n = Math.min(symbols.length, count + 16),
    N = n * sps,
    L = g.length,
    x = new Float64Array(N + L);
  for (let i = 0; i < n; i++) {
    const a = POINTS[symbols[i]][0];
    for (let j = 0; j < L; j++) x[i * sps + j] += a * g[j];
  }
  const s = dB === null ? 0 : sigma(dB);
  if (s) for (let i = 0; i < x.length; i++) x[i] += s * R.g();
  const out = [];
  for (let c = 6; c < n - 7 && out.length < count; c++) {
    const q = [];
    for (let k = -sps; k <= sps; k++) {
      const at = c * sps + L - 1 + k;
      let v = 0;
      for (let j = 0; j < L; j++) {
        const i = at - j;
        if (i >= 0 && i < x.length) v += x[i] * g[j];
      }
      q.push([k / sps, v]);
    }
    out.push(q);
  }
  return out;
}
