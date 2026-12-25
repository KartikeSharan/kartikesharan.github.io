// The three interactive panels on the Electronic Devices page.
import { h, rich, slider, choice, button, readouts, sci, num, perFrame } from '../lib/ui.js';
import { Plot, lin } from '../lib/plot.js';
import { K, junction, mos, mosfet, RUNS } from './devices-core.js';
const dope = v => sci(v, 1) + ' cm^{−3}', V = d => v => num(v, d) + ' V', near = (a, b) => Math.abs(a - b) < Math.abs(b) * .012 + 1e-9;
const head = (t, p) => h('div', { class: 'lab-head' }, h('h3', {}, rich(t)), h('p', {}, rich(p)));
const amps = v => v >= 1e-3 ? num(v * 1e3, 2) + ' mA/µm' : v >= 1e-6 ? num(v * 1e6, 0) + ' µA/µm' : sci(v, 1) + ' A/µm';

export function junctionLab(root) {
  // what Sentaurus gave for the two diodes in the report, at 0, +0.6 and -1 V
  const SIM = [{ NA: 1e17, ND: 1e17, psi: .823, w: { 0: 138.4, .6: 62.9, '-1': 210.2 } }, { NA: 1e18, ND: 1e17, psi: .846, w: { 0: 104.8, .6: 52.2, '-1': 163.7 } }];
  const up = perFrame(draw), NA = slider({ label: 'Acceptors on the p side, N_{A}', min: 1e15, max: 1e19, value: 1e17, log: true, fmt: dope }, up), ND = slider({ label: 'Donors on the n side, N_{D}', min: 1e15, max: 1e19, value: 1e17, log: true, fmt: dope }, up), Va = slider({ label: 'Applied voltage, V', min: -2, max: .7, step: .01, value: 0, fmt: V(2) }, up);
  const ni = choice({ label: 'Intrinsic carrier density, n_{i}', items: [['lab', '10^{11} (lab notes)'], ['sim', '1.08 × 10^{10} (simulator)']], value: 'lab' }, up), set = (a, d, v) => () => { NA.value = a; ND.value = d; Va.value = v; up(); };
  const R = readouts([['psi', 'Built-in potential, ψ_{0}'], ['w', 'Depletion width, w'], ['n', 'Share on the n side'], ['sim', 'Sentaurus gave']]), box = h('div', { class: 'charts one' });
  root.append(head('Bias a p-n junction', 'The band diagram comes from the depletion approximation in the lectures. Set one of the report’s diodes to compare the width with the simulator.'), h('div', { class: 'btns' }, button('Symmetric diode', set(1e17, 1e17, 0)), button('Forward, +0.6 V', set(1e17, 1e17, .6)), button('Reverse, −1 V', set(1e17, 1e17, -1)), button('Asymmetric diode', set(1e18, 1e17, 0))), h('div', { class: 'ctls' }, NA.root, ND.root, Va.root, ni.root), R.root, box);
  const P = new Plot(box, { title: 'Band diagram', x: { label: 'Position from the junction (nm)', min: -200, max: 200, name: 'At' }, y: { label: 'Energy (eV)', min: -2.4, max: 1.6, tip: v => num(v, 2) + ' eV' }, height: 380 });
  function draw() {
    const j = junction({ NA: NA.value, ND: ND.value, V: Va.value, ni: ni.value === 'lab' ? K.niLab : K.niSim }), half = [60, 100, 150, 200, 300, 400, 600, 1000, 1500, 2500, 4000].find(v => v >= 1.35 * j.w) || 6000, lo = Math.min(-1.6, j.Ec(half) - K.Eg - .25), hi = Math.max(1.2, j.Ec(-half) + .2);
    P.set({ x: { min: -half, max: half }, y: { min: lo, max: hi }, bands: [{ x0: -j.wp, x1: j.wn, label: 'depletion region' }], series: [{ name: 'Conduction band, E_{C}', c: 1, pts: lin(-half, half, 240, j.Ec) }, { name: 'Valence band, E_{V}', c: 2, pts: lin(-half, half, 240, j.Ev) }, { name: 'Fermi level, p side', c: 'ink', dash: true, w: 1.5, pts: [[-half, 0], [j.wn, 0]] }, { name: 'Fermi level, n side', c: 'soft', dash: true, w: 1.5, pts: [[-j.wp, j.Efn], [half, j.Efn]] }] });
    const s = SIM.find(q => near(NA.value, q.NA) && near(ND.value, q.ND)), k = s && Object.keys(s.w).find(v => Math.abs(v - Va.value) < .006); R.set({ psi: num(j.psi0, 3) + ' V', w: num(j.w, 1) + ' nm', n: num(j.wn / Math.max(j.w, 1e-9) * 100, 0) + '%', sim: k !== undefined && s ? `${s.w[k]} nm, ψ_{0} ${s.psi} V` : 'no run at this setting' });
  }
  draw();
}

export function mosLab(root) {
  const up = perFrame(draw), NA = slider({ label: 'Substrate doping, N_{A}', min: 1e16, max: 1e19, value: 5e17, log: true, fmt: dope }, up), xo = slider({ label: 'Oxide thickness, x_{ox}', min: 1, max: 10, step: .01, value: 1.5, fmt: v => num(v, 2) + ' nm' }, up), VG = slider({ label: 'Gate voltage, V_{G}', min: -2, max: 2, step: .01, value: .2, fmt: V(2) }, up), gate = choice({ label: 'Gate', items: [['alu', 'Aluminium'], ['ideal', 'Ideal, V_{FB} = 0']], value: 'alu' }, up);
  const set = (n, x, g, v) => () => { NA.value = n; xo.value = x; gate.value = g; if (v === 'T') { const m = mos({ NA: n, xox: x, VG: 0, alu: g === 'alu' }); v = m.VT; } VG.value = v; up(); };
  const R = readouts([['mode', 'The surface is in'], ['VT', 'Threshold, V_{T}'], ['VFB', 'Flat band, V_{FB}'], ['s', 'Surface potential, ψ_{s}'], ['QI', 'Inversion charge']]), box = h('div', { class: 'charts' });
  root.append(head('Turn on a MOS capacitor', 'Raise the gate voltage and watch the bands bend down at the surface. At threshold the surface potential reaches 2φ_{f}, and after that it hardly moves: extra gate voltage goes into the inversion charge.'), h('div', { class: 'btns' }, button('Real structure at threshold', set(5e17, 1.5, 'alu', 'T')), button('Flat band', set(5e17, 1.5, 'alu', -.76)), button('Design 1: 4.33 nm oxide', set(5e17, 4.33, 'alu', 'T')), button('Design 2: heavier doping', set(3e18, 1.5, 'alu', 'T'))), h('div', { class: 'ctls' }, VG.root, NA.root, xo.root, gate.root), R.root, box);
  const P = new Plot(box, { title: 'Band diagram', x: { label: 'Depth into the silicon (nm)', min: -10, max: 60, name: 'Depth' }, y: { label: 'Energy (eV)', min: -2.2, max: 2, tip: v => num(v, 2) + ' eV' }, height: 360 }), Q = new Plot(box, { title: 'Surface potential against gate voltage', x: { label: 'Gate voltage, V_{G} (V)', min: -2, max: 2, name: 'V_{G}', tip: V(2) }, y: { label: 'ψ_{s} (V)', min: -.4, max: 1.4, tip: V(2) }, height: 360 });
  function draw() {
    const o = { NA: NA.value, xox: xo.value, alu: gate.value === 'alu' }, m = mos({ ...o, VG: VG.value }), D = [30, 45, 60, 90, 130, 200, 300, 400].find(v => v >= 1.45 * m.Wmax) || 500, t = Math.max(xo.value, D * .03), g0 = -t - D * .13;
    P.set({ x: { min: g0, max: D }, bands: [{ x0: -t, x1: 0, fill: 'rgba(194,106,0,.2)', label: t > D * .1 ? 'oxide' : '' }, ...(m.W > .5 ? [{ x0: 0, x1: m.W, label: m.W > D * .28 ? 'depletion' : '' }] : [])], series: [{ name: 'E_{C}', c: 1, pts: lin(0, D, 200, m.Ec) }, { name: 'E_{V}', c: 2, pts: lin(0, D, 200, m.Ev) }, { name: 'Mid-gap, E_{i}', c: 3, w: 1.5, pts: lin(0, D, 200, m.Ei) }, { name: 'Fermi level', c: 'ink', dash: true, w: 1.5, pts: [[0, 0], [D, 0]] }, { name: 'Gate', c: 4, pts: [[g0, -VG.value], [-t, -VG.value]], quiet: true, label: 'gate', dx: 0, at: 0 }] });
    Q.set({ series: [{ name: 'ψ_{s}', c: 1, pts: lin(-2, 2, 120, v => mos({ ...o, VG: v }).s) }], refs: [{ y: 2 * m.phf, label: `2φ_{f} = ${num(2 * m.phf, 2)} V`, at: 'left' }, ...(m.VT < 2 ? [{ x: m.VT, label: 'V_{T}' }] : []), { x: m.VFB, label: 'V_{FB}' }], marks: [{ x: VG.value, y: m.s, c: 1, r: 6 }] });
    R.set({ mode: m.mode, VT: num(m.VT, 2) + ' V', VFB: num(m.VFB, 2) + ' V', s: num(m.s, 2) + ' V', QI: m.QI ? num(m.QI * 1e6, 2) + ' µC/cm^{2}' : 'none' });
  }
  draw();
}

export function mosfetLab(root) {
  const up = perFrame(draw), N = slider({ label: 'Channel doping, N_{sub}', min: 1e18, max: 2e19, value: 1.5e18, log: true, step: .001, fmt: dope }, up), x = slider({ label: 'Oxide thickness, x_{ox}', min: 1.1, max: 3, step: .01, value: 1.2, fmt: v => num(v, 2) + ' nm' }, up), VG = slider({ label: 'Gate voltage, V_{G}', min: 0, max: 1.5, step: .01, value: 1.5, fmt: V(2) }, up);
  const bs = RUNS.map(r => button(r.id, () => { N.value = r.N; x.value = r.x; VG.value = 1.5; up(); })), R = readouts([['VT', 'Threshold, V_{T}'], ['on', 'On current, V_{D} = 1.5 V'], ['long', 'Long-channel equation says'], ['off', 'Off current, V_{G} = 0'], ['ratio', 'On to off']]), box = h('div', { class: 'charts' });
  root.append(head('Design a 0.1 µm MOSFET', 'The solid curves pass through my five Sentaurus runs and are interpolated between them. The dashed one is the lectures’ long-channel equation, which ignores velocity saturation. Moving both doping and oxide at once is an estimate.'), h('div', { class: 'btns' }, ...bs), h('div', { class: 'ctls' }, N.root, x.root, VG.root), R.root, box);
  const P = new Plot(box, { title: 'Drain current against drain voltage', x: { label: 'Drain voltage, V_{D} (V)', name: 'V_{D}', min: 0, max: 1.5, tip: V(2) }, y: { label: 'I_{D} (mA/µm)', min: 0, max: 2, tip: v => num(v, 2) + ' mA/µm' }, height: 340 }), Q = new Plot(box, { title: 'Turning on: drain current against gate voltage, V_{D} = 0.05 V', x: { label: 'Gate voltage, V_{G} (V)', name: 'V_{G}', min: 0, max: 1.5, tip: V(2) }, y: { label: 'I_{D} (A/µm)', log: true, min: 1e-13, max: 1e-3, tip: amps }, height: 340 });
  function draw() {
    const m = mosfet({ N: N.value, x: x.value, VG: VG.value }), run = RUNS.find(r => near(N.value, r.N) && Math.abs(x.value - r.x) < .006), top = VG.value === 1.5 && run; bs.forEach((b, i) => b.setAttribute('aria-pressed', RUNS[i] === run));
    P.set({ y: { max: Math.max(.4, Math.ceil(m.Ilong * 1e3 * 5.6) / 5) }, series: [{ name: 'With velocity saturation', c: 1, pts: lin(0, 1.5, 90, v => m.id(v) * 1e3) }, { name: 'Long-channel equation', c: 2, dash: true, pts: lin(0, 1.5, 90, v => m.long(v) * 1e3) }], marks: top ? [{ x: 1.5, y: run.Isat * 1e3, c: 'ink', label: `Sentaurus ${num(run.Isat * 1e3, 2)} mA/µm`, dy: 22 }] : [] });
    Q.set({ series: [{ name: 'I_{D}', c: 1, pts: lin(0, 1.5, 120, m.low) }], refs: [{ x: m.VT, label: `V_{T} = ${num(m.VT, 2)} V`, row: 8 }], marks: [...(run && run.Ioff ? [{ x: 0, y: run.Ioff, c: 'ink', label: 'Sentaurus', dy: -9 }] : []), { x: VG.value, y: Math.max(1e-13, m.low(VG.value)), c: 1 }] });
    const off = m.Ioff; R.set({ VT: num(m.VT, 3) + ' V', on: amps(m.on), long: `${amps(m.Ilong)}`, off: off < 1e-12 ? 'below 10^{−12} A/µm' : amps(off), ratio: off < 1e-12 ? 'over 10^{8}' : sci(m.on / off, 1) });
  }
  draw();
}
