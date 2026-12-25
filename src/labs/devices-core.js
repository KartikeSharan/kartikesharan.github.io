// The lecture equations from my Electronic Devices 3 report, with the same constants. Lengths in cm, energies in eV.
export const K = { kT: .0259, q: 1.602e-19, es: 11.8 * 8.854e-14, eo: 3.9 * 8.854e-14, chi: 4.05, Eg: 1.12, phiM: 4.25, niLab: 1e11, niSim: 1.08e10 };
const { kT, q, es, eo, chi, Eg, phiM } = K;
/** p-n junction in the depletion approximation. x in nm from the junction, p side negative. */
export function junction({ NA, ND, V, ni }) {
  const psi0 = kT * Math.log(NA * ND / ni ** 2), Vj = Math.max(psi0 - V, 0), w = Math.sqrt(2 * es * Vj / q * (1 / NA + 1 / ND)), wn = w * NA / (NA + ND), wp = w - wn;
  const phi = x => x <= -wp ? 0 : x < 0 ? q * NA / (2 * es) * (x + wp) ** 2 : x < wn ? Vj - q * ND / (2 * es) * (wn - x) ** 2 : Vj; // potential above the p side
  const Ecp = Eg / 2 + kT * Math.log(NA / ni); return { psi0, w: w * 1e7, wn: wn * 1e7, wp: wp * 1e7, Vj, Emax: 2 * Vj / Math.max(w, 1e-12), Ec: nm => Ecp - phi(nm * 1e-7), Ev: nm => Ecp - Eg - phi(nm * 1e-7), Efp: 0, Efn: V };
}
/** MOS capacitor on p-type silicon. alu: aluminium gate, otherwise the flat-band voltage is taken as zero. xox in nm. */
export function mos({ NA, xox, VG, alu, ni = K.niLab }) {
  const phf = kT * Math.log(NA / ni), Co = eo / (xox * 1e-7), QBm = -Math.sqrt(2 * q * es * NA * 2 * phf), VFB = alu ? phiM - (chi + Eg / 2 + phf) : 0, VT = VFB + 2 * phf - QBm / Co, g = Math.sqrt(2 * q * es * NA) / Co;
  const F = s => { const a = Math.exp(-s / kT) * kT + s - kT, b = Math.exp(-2 * phf / kT) * (kT * Math.exp(Math.min(s, 3) / kT) - s - kT); return VFB + s + Math.sign(s) * g * Math.sqrt(Math.max(0, a + b)); };
  let lo = -1.2, hi = 2.4; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (F(m) > VG) hi = m; else lo = m; } const s = (lo + hi) / 2, W = s > 0 ? Math.sqrt(2 * es * Math.min(s, 2 * phf + 6 * kT) / (q * NA)) * 1e7 : 0, Vox = VG - VFB - s;
  const LD = Math.sqrt(es * kT / (q * NA)) * 1e7, bend = nm => s > 0 ? (nm < W ? s * (1 - nm / W) ** 2 : 0) : s * Math.exp(-nm / (LD * 1.2)); const Ec0 = Eg / 2 + phf; // conduction band above the Fermi level in the bulk
  const mode = VG < VFB - .02 ? 'accumulation' : VG < VFB + .02 ? 'flat band' : s < 2 * phf ? (s < phf ? 'depletion' : 'weak inversion') : 'strong inversion';
  return { phf, Co, QBm, VFB, VT, s, W, Vox, mode, QI: VG > VT ? Co * (VG - VT) : 0, Ec: nm => Ec0 - bend(nm), Ev: nm => Ec0 - Eg - bend(nm), Ei: nm => Ec0 - Eg / 2 - bend(nm), Wmax: Math.sqrt(2 * es * 2 * phf / (q * NA)) * 1e7 };
}
/** The five Sentaurus runs in Table 4 of the report. Currents in A/um at VG = 1.5 V; Ioff at VG = 0. */
export const RUNS = [
  { id: 'Baseline', N: 1.5e18, x: 1.2, VT: .272, Ilin: 130e-6, Isat: 1.04e-3, Ioff: 2.7e-9 }, { id: 'Lighter doping', N: 1e18, x: 1.2, VT: .179, Ilin: 147e-6, Isat: 1.19e-3, Ioff: 3.7e-8 }, { id: 'Heavier doping', N: 2e19, x: 1.2, VT: .733, Ilin: 45e-6, Isat: .24e-3, Ioff: null },
  { id: 'Thinner oxide', N: 1.5e18, x: 1.1, VT: .268, Ilin: 132e-6, Isat: 1.08e-3, Ioff: 3.6e-9 }, { id: 'Thicker oxide', N: 1.5e18, x: 3, VT: .423, Ilin: 74e-6, Isat: .45e-3, Ioff: 3.6e-11 }];
const WL = 10, NUT = .0352; // 1 um wide, 0.1 um long; subthreshold slope 81 mV per decade, read from the runs' off currents
const cox = x => eo / (x * 1e-7);
const sat = (b, ov, Vc) => { const vd = Vc * (Math.sqrt(1 + 2 * ov / Vc) - 1); return b * (ov * vd - vd * vd / 2) / (1 + vd / Vc); };
const soft = v => NUT * Math.log1p(Math.exp(Math.min(v / NUT, 400))); // V_G - V_T above threshold, falling off exponentially below it
// current at V_D = 0.05 V: exponential below threshold, the linear-region equation above it
const lowId = (b, o, Vc) => { const p = v => Math.log1p(Math.exp(Math.min(v / (2 * NUT), 400))) ** 2; return 2 * b * NUT * NUT * (p(o) - p(o - .05)) / (1 + .05 / Vc); }, near = o => 1 / (1 + Math.exp(o / .045));
const FIT = RUNS.map(r => { // the mobility, velocity-saturation voltage and leakage that make the equations pass through each run
  const ov = 1.5 - r.VT; let lo = .05, hi = 50; const mu = Vc => r.Ilin * (1 + .05 / Vc) / (cox(r.x) * WL * (ov * .05 - .00125)); for (let i = 0; i < 80; i++) { const m = Math.sqrt(lo * hi); if (sat(mu(m) * cox(r.x) * WL, ov, m) > r.Isat) hi = m; else lo = m; } const Vc = Math.sqrt(lo * hi), m = mu(Vc), b = m * cox(r.x) * WL; return { ...r, mu: m, Vc, leak: r.Ioff ? Math.log(r.Ioff / lowId(b, -r.VT, Vc)) / near(-r.VT) : .4 };
});
const L = Math.log, at = (xs, ys, x) => { let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++; const u = Math.min(1, Math.max(0, (x - xs[i]) / (xs[i + 1] - xs[i]))); return ys[i] + (ys[i + 1] - ys[i]) * u; };
const [B0, NL, NH, XL, XH] = FIT, inN = k => N => at([L(1e18), L(1.5e18), L(2e19)], [k(NL), k(B0), k(NH)], L(N)), inX = k => x => at([1.1, 1.2, 3], [k(XL), k(B0), k(XH)], x), both = k => (N, x) => inN(k)(N) + inX(k)(x) - k(B0);
/** MOSFET between the five runs. id(VD) is fitted to the simulator, long(VD) is the lecture's long-channel equation with the same mobility. */
export function mosfet({ N, x, VG }) {
  const VT = both(r => r.VT)(N, x), mu = Math.exp(both(r => L(r.mu))(N, x)), Vc = Math.exp(both(r => L(r.Vc))(N, x)), leak = both(r => r.leak)(N, x), b = mu * cox(x) * WL, ov = soft(VG - VT), vds = Vc * (Math.sqrt(1 + 2 * ov / Vc) - 1), id = (VD, o = ov) => { const v = Math.min(VD, Vc * (Math.sqrt(1 + 2 * o / Vc) - 1)); return b * (o * v - v * v / 2) / (1 + v / Vc); };
  const muL = 70 * Math.exp(inN(r => L(r.mu))(N) - L(B0.mu)), bL = muL * cox(x) * WL, long = VD => { const v = Math.min(VD, ov); return bL * (ov * v - v * v / 2); }; // 70 cm2/Vs is the surface mobility I used in the report
  const low = vg => lowId(b, vg - VT, Vc) * Math.exp(leak * near(vg - VT));
  return { VT, mu, muL, Vc, Co: cox(x), id, long, low, vds, Ilin: id(.05), Isat: id(1.5), Ilong: long(1.5), Ioff: low(0), on: id(1.5, soft(1.5 - VT)) };
}
export { FIT };
