// The interactive 64-QAM link: constellation, eye diagram, bit error rate and the received text.
import { h, rich, slider, choice, button, readouts, sci, num, perFrame } from '../lib/ui.js';
import { Plot, lin } from '../lib/plot.js';
import * as Q from './qam-core.js';
const MEAS = [
  [6, 2.09e-1],
  [8, 1.66e-1],
  [10, 1.28e-1],
  [12, 9.23e-2],
  [14, 6e-2],
  [16, 3.17e-2],
  [18, 1.27e-2],
  [20, 3.46e-3],
  [22, 4.25e-4],
  [24, 3.38e-5],
]; // from my notebook
export function linkLab(root) {
  let R,
    seed = 1,
    job = 0;
  const up = perFrame(draw);
  const snr = slider({ label: 'Signal to noise ratio (SNR)', min: 0, max: 30, step: 0.1, value: 18, fmt: v => num(v, 1) + ' dB' }, () => {
      km.value = Math.min(9, Math.max(1, Q.kmAt(snr.value)));
      up();
    }),
    km = slider(
      {
        label: 'Distance from the mast',
        min: 1,
        max: 9,
        step: 0.01,
        value: Q.kmAt(18),
        fmt: v => num(v, 2) + ' km',
        note: 'Glasgow city centre at 1800 MHz, by the COST-231 Hata model',
      },
      () => {
        snr.value = Math.min(30, Math.max(0, Q.snrAt(km.value)));
        up();
      },
    );
  const rs = choice(
    {
      label: 'Reed-Solomon check bytes in each block of 255',
      items: [
        [0, 'None'],
        [32, '32'],
        [64, '64'],
        [96, '96'],
        [128, '128'],
      ],
      value: 0,
    },
    up,
  );
  const ta = h('textarea', { id: 'qam-msg', maxlength: '400', spellcheck: 'false', oninput: up });
  ta.value = Q.MESSAGE;
  const got = h('div', { class: 'got', 'aria-live': 'off' }),
    say = h('p', { class: 'say', role: 'status' });
  const reads = readouts([
      ['ber', 'Bit error rate, measured'],
      ['th', 'Theory, with no code'],
      ['ch', 'Characters wrong'],
      ['rate', 'Data rate'],
    ]),
    box = h('div', { class: 'charts' });
  root.append(
    h(
      'div',
      { class: 'lab-head' },
      h('h3', {}, rich('Send a message over the link')),
      h('p', {
        text: 'Type anything, then add noise or walk away from the mast. The message is scrambled, sent as 64-QAM, and decided point by point at the receiver.',
      }),
    ),
    h('div', { class: 'msg' }, h('label', { for: 'qam-msg', text: 'Your message' }), ta),
    h('div', { class: 'ctls' }, snr.root, km.root, rs.root),
    h(
      'div',
      { class: 'btns' },
      button('Near, 24 dB', () => go(24)),
      button('Middle, 18 dB', () => go(18)),
      button('Far, 6 dB', () => go(6)),
      button(
        'Send it again',
        () => {
          seed++;
          draw();
        },
        'gold',
      ),
    ),
    h('p', { style: 'margin:14px 0 0', text: 'What arrives' }),
    got,
    say,
    reads.root,
    box,
  );
  const go = v => {
    snr.value = v;
    km.value = Math.min(9, Math.max(1, Q.kmAt(v)));
    up();
  };
  let last = null;
  const A = new Plot(box, {
    title: 'Constellation: received points',
    x: { label: 'I', min: -1.45, max: 1.45, ticks: [-1, 0, 1] },
    y: { label: 'Q', min: -1.45, max: 1.45, ticks: [-1, 0, 1] },
    equal: true,
    height: 400,
    table: false,
    aria: 'Received points on the 64-QAM constellation',
    tip: (p, P) => {
      if (!p || !last) return null;
      let b = null,
        d = 900;
      for (let i = 0; i < last.x.length; i++) {
        const dx = P.X(last.x[i]) - p[0],
          dy = P.Y(last.y[i]) - p[1],
          q = dx * dx + dy * dy;
        if (q < d) {
          d = q;
          b = i;
        }
      }
      if (b === null) return null;
      const f = v => v.toString(2).padStart(6, '0');
      return {
        x: last.x[b],
        y: last.y[b],
        head: 'Symbol ' + (b + 1),
        rows: [
          [f(last.sent[b]), 'bits sent'],
          [f(last.d[b]), last.sent[b] === last.d[b] ? 'bits decided, correct' : 'bits decided, wrong'],
        ],
      };
    },
  });
  const E = new Plot(box, {
    title: 'Eye diagram: the I branch over two symbol periods',
    x: { label: 'Time (symbol periods)', min: -1, max: 1, ticks: [-1, [-0.5, '−0.5'], 0, [0.5, '0.5'], 1] },
    y: { label: 'I', min: -1.75, max: 1.75, ticks: [-1, 0, 1] },
    height: 400,
    table: false,
    aria: 'Eye diagram with eight levels',
  });
  const B = new Plot(box, {
    title: 'Bit error rate against SNR',
    x: { label: 'SNR (dB)', name: 'SNR', min: 0, max: 30, tip: v => num(v, 1) + ' dB' },
    y: { label: 'Bit error rate', log: true, min: 1e-6, max: 1, tip: v => sci(v, 1) },
    height: 400,
  });
  B.root.style.gridColumn = '1 / -1';
  function draw() {
    clearTimeout(job);
    R = Q.rng(3014 + seed * 7919);
    const text = ta.value || ' ',
      by = Q.toBytes(text),
      p = +rs.value,
      dB = snr.value,
      code = Q.rsEncode(by, p),
      cb = Q.toBits(code),
      sy = Q.toSymbols(Q.scramble(cb)),
      r = Q.send(sy, dB, R),
      out = Q.rsDecode(Q.fromBits(Q.scramble(Q.symBits(r.d, cb.length))), p, by.length);
    last = { ...r, sent: sy };
    let wrong = 0,
      run = '',
      bad = false;
    got.replaceChildren();
    const flush = () => {
      if (run) got.append(bad ? h('mark', { text: run }) : run);
      run = '';
    };
    for (let i = 0; i < by.length; i++) {
      const w = out.data[i] !== by[i];
      if (w) wrong++;
      if (w !== bad) {
        flush();
        bad = w;
      }
      const c = out.data[i];
      run += (c < 32 && c !== 10) || (c > 126 && c < 161) ? '\u25a1' : String.fromCharCode(c);
    }
    flush();
    const ok = [],
      no = [];
    for (let i = 0; i < sy.length; i++) (r.d[i] === sy[i] ? ok : no).push([r.x[i], r.y[i]]);
    A.set({
      series: [
        { name: 'Ideal points', c: 'soft', t: 'dots', r: 1.6, ring: false, pts: Q.POINTS },
        { name: 'Decided correctly', c: 1, t: 'dots', r: 2.6, ring: false, pts: ok, alpha: 0.8 },
        { name: 'Decided wrongly', c: 2, t: 'dots', r: 4, pts: no },
      ],
    });
    E.set({
      series: [{ name: 'I', c: 1, t: 'seg', w: 1, alpha: 0.42, pts: Q.eye(sy, dB, Q.rng(seed + 5), 12, 90) }],
      refs: [{ x: 0, label: 'sampled here' }],
    });
    const pc = (wrong / by.length) * 100;
    reads.set({
      ber: 'measuring…',
      th: sci(Q.theory(dB), 1),
      ch: `${wrong} of ${by.length}`,
      rate: num(Q.rate(by.length, p) / 1e3, 1) + ' kbit/s',
    });
    say.replaceChildren(
      rich(
        wrong === 0
          ? p
            ? `Every character arrived. ${out.bad ? '' : 'Reed-Solomon fixed any wrong bytes before they reached the text.'}`
            : 'Every character arrived.'
          : pc > 60
            ? 'Too noisy: the points land in the wrong squares so often that the text is unreadable. A real link would drop to a smaller constellation here.'
            : p && out.bad
              ? `More than ${p / 2} bytes in a block are wrong, which is more than ${p} check bytes can fix, so the block is passed on as it arrived.`
              : `${num(pc, 0)}% of the characters are wrong. Try adding check bytes.`,
      ),
    );
    measure(by, p, dB);
  }
  function measure(by, p, dB) {
    // sends the message many more times in the background to measure the error rate
    const code = Q.rsEncode(by, p),
      cb = Q.toBits(code),
      sy = Q.toSymbols(Q.scramble(cb)),
      bits = Q.toBits(by);
    let n = 0,
      e = 0;
    const goal = p ? 200 : 600,
      pad = sy.length * 6 - cb.length,
      rr = Q.rng(seed * 31 + 7);
    const curve = () =>
      B.set({
        series: [
          { name: '64-QAM theory', c: 1, pts: lin(0, 30, 150, v => Q.theory(v)) },
          { name: 'QPSK theory', c: 'soft', pts: lin(0, 30, 150, v => Q.theory(v, 4)) },
          { name: 'Measured in my notebook', c: 3, t: 'dots', r: 4, pts: MEAS },
        ],
        marks: e ? [{ x: dB, y: e / n / bits.length, c: 2, r: 7, label: 'this link' }] : [],
      });
    curve();
    const step = () => {
      const t = performance.now();
      while (performance.now() - t < 9 && n < goal) {
        const r = Q.send(sy, dB, rr);
        if (p) {
          const o = Q.toBits(Q.rsDecode(Q.fromBits(Q.scramble(Q.symBits(r.d, cb.length))), p, by.length).data);
          for (let i = 0; i < bits.length; i++) e += o[i] !== bits[i];
        } else
          for (let i = 0; i < sy.length; i++) {
            let q = r.d[i] ^ sy[i];
            if (i === sy.length - 1) q >>= pad;
            while (q) {
              q &= q - 1;
              e++;
            }
          }
        n++;
      }
      reads.set({ ber: e ? sci(e / n / bits.length, 1) : n < goal ? 'measuring…' : `none in ${n} sends` });
      if (n < goal) job = setTimeout(step, 16);
      else curve();
    };
    job = setTimeout(step, 60);
  }
  draw();
}
