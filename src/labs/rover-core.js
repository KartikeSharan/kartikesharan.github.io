// The rover's turning control system from my ENG3036 assignment: ten states, 4th-order Runge-Kutta, the same parameters.
const BS = .02, JM = .003, JW = .001, KC = 1.2, KD = 18.14, KE = .35, KH = 1.2, KS = 9.81, KT = .35, KV = .486, KY = 29.94, LA = .17, R = 5.1, RM = .124, RW = .064, VD = 3, D = Math.PI / 180;
// forward speed through the six data points in the brief, by Newton's divided differences
const T = [0, 1.4, 3.2, 6.5, 8, 10], A = (() => { const c = [.65, .8, 1.6, .94, .5, .2]; for (let k = 1; k < 6; k++) for (let i = 5; i >= k; i--) c[i] = (c[i] - c[i - 1]) / (T[i] - T[i - k]); return c; })();
export const speedAt = t => { let p = 0; for (let k = 5; k >= 0; k--) p = p * (t - T[k]) + A[k]; return p; };
export function run({ gc, ki, vt = .92, target = 55, rest = false, end = 10, h = .002, keep = 5 }) {
  const ref = target * D, w0 = rest ? 0 : VD / KE, x = new Float64Array(12); x[1] = x[2] = x[4] = x[5] = w0; x[7] = .5; x[8] = -12 * D; x[9] = gc * (KC * ref - KH * x[8]);
  const f = (x, V, o) => { const VL = VD + x[9], VR = VD - x[9], FL = 2 * KT / RW * x[0], FR = 2 * KT / RW * x[3], e = KC * ref - KH * x[8]; o[0] = (VL - R * x[0] - KE * x[1]) / LA; o[1] = (KT * x[0] - BS * (x[1] - x[2])) / JM; o[2] = BS * (x[1] - x[2]) / JW; o[3] = (VR - R * x[3] - KE * x[4]) / LA; o[4] = (KT * x[3] - BS * (x[4] - x[5])) / JM; o[5] = BS * (x[4] - x[5]) / JW; o[6] = KV / V * (FL + FR) * x[6] - KS * x[6] + V * x[7]; o[7] = KY * RM * (FL - FR) + KD * x[6] - V * x[7]; o[8] = x[7]; o[9] = gc * (ki * e - KH * x[7]); o[10] = V * Math.cos(x[8]) - x[6] * Math.sin(x[8]); o[11] = V * Math.sin(x[8]) + x[6] * Math.cos(x[8]); };
  const a = new Float64Array(12), b = new Float64Array(12), c = new Float64Array(12), d = new Float64Array(12), y = new Float64Array(12), n = Math.round(end / h), out = []; let bad = false;
  for (let k = 0; k <= n; k++) {
    const t = k * h, V = vt === 'data' ? Math.max(.05, speedAt(t)) : vt; if (k % keep === 0) out.push([t, x[8] / D, VD + x[9], VD - x[9], x[10], x[11], V]); if (Math.abs(x[8]) > 60) { bad = true; break; }
    f(x, V, a); for (let i = 0; i < 12; i++) y[i] = x[i] + h / 2 * a[i]; f(y, V, b); for (let i = 0; i < 12; i++) y[i] = x[i] + h / 2 * b[i]; f(y, V, c); for (let i = 0; i < 12; i++) y[i] = x[i] + h * c[i]; f(y, V, d); for (let i = 0; i < 12; i++) x[i] += h / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i]);
  }
  const psi = out.map(q => q[1]), fin = psi[psi.length - 1], peak = Math.max(...psi), tail = psi.slice(Math.round(psi.length * .85)), swing = Math.max(...tail) - Math.min(...tail); let ts = 0; const band = .02 * Math.abs(fin + 12); for (let i = psi.length - 1; i >= 0; i--) if (Math.abs(psi[i] - fin) > band) { ts = out[Math.min(i + 1, out.length - 1)][0]; break; }
  const first = Math.max(...psi.slice(0, Math.round(psi.length * .3))), late = Math.max(...tail); if (bad || (swing > 25 && late > first * .97)) bad = true;
  return { out, over: peak - target, peak, final: fin, err: fin - target, settle: swing > 2 * band ? null : ts, unstable: bad, vmin: Math.min(...out.map(q => Math.min(q[2], q[3]))), vmax: Math.max(...out.map(q => Math.max(q[2], q[3]))) };
}
