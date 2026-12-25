// Line and point charts on canvas, with an HTML legend, a crosshair tooltip and a table of the numbers.
import { h, rich, num } from './ui.js';
const INK = '#13251f',
  SOFT = '#51625b',
  GRID = '#e4eae6',
  AXIS = '#9fb0a8',
  PAPER = '#ffffff';
export const C = ['#2a6fd0', '#c26a00', '#0b7a5a', '#a03fa0']; // fixed order, checked for colour-blind separation
const FONT = '"Atkinson Hyperlegible Next","Segoe UI",system-ui,sans-serif';
const col = s => (s.c === 'ink' ? INK : s.c === 'soft' ? '#8b9a93' : C[(s.c || 1) - 1]);
function ticks(a, b, n) {
  const r = (b - a) / Math.max(1, n),
    p = 10 ** Math.floor(Math.log10(r)),
    m = r / p,
    s = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p,
    o = [];
  for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-6; v += s) o.push(Math.abs(v) < s * 1e-6 ? 0 : v);
  return [o, Math.max(0, -Math.floor(Math.log10(s) + 1e-9))];
}
// "10^{-3}" and "V_{G}" drawn as text on the canvas
function text(g, s, x, y, size, { align = 'left', weight = 400, color = SOFT, rot = 0 } = {}) {
  const parts = [...String(s).matchAll(/([_^])\{([^}]*)\}|([^_^]+|[_^])/g)].map(m => (m[1] ? [m[2], m[1]] : [m[3], '']));
  const f = q => `${weight} ${q ? size * 0.72 : size}px ${FONT}`;
  let w = 0;
  for (const p of parts) {
    g.font = f(p[1]);
    p[2] = g.measureText(p[0]).width;
    w += p[2];
  }
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.fillStyle = color;
  g.textAlign = 'left';
  let q = align === 'right' ? -w : align === 'center' ? -w / 2 : 0;
  for (const [t, k, d] of parts) {
    g.font = f(k);
    g.fillText(t, q, k === '^' ? -size * 0.36 : k === '_' ? size * 0.2 : 0);
    q += d;
  }
  g.restore();
  return w;
}
export class Plot {
  /** o: { title, x:{label,min,max,log,fmt,unit}, y:{...}, height, ratio, aria, table, tip, equal } */
  constructor(host, o) {
    this.o = { height: 300, table: true, ...o };
    this.s = { series: [], refs: [], marks: [], bands: [] };
    this.title = h('figcaption', { class: 'plot-title' }, rich(o.title || ''));
    this.legend = h('div', { class: 'plot-legend' });
    this.cv = h('canvas', { role: 'img', tabindex: '0', 'aria-label': o.aria || String(o.title).replace(/[_^{}]/g, '') });
    this.tip = h('div', { class: 'plot-tip', hidden: true });
    this.box = h('div', { class: 'plot-box' }, this.cv, this.tip);
    this.root = h('figure', { class: 'plot' }, this.title, this.legend, this.box);
    if (this.o.table) {
      this.tab = h('div', { class: 'table-wrap' });
      this.det = h('details', { class: 'plot-nums', ontoggle: () => this.table() }, h('summary', { text: 'Show the numbers' }), this.tab);
      this.root.append(this.det);
    }
    host.append(this.root);
    this.hx = null;
    new ResizeObserver(() => this.draw()).observe(this.box);
    const at = e => {
      const r = this.cv.getBoundingClientRect();
      this.pt = [e.clientX - r.left, e.clientY - r.top];
      this.hx = this.inv(this.pt[0]);
      this.draw();
    };
    this.cv.addEventListener('pointermove', at);
    this.cv.addEventListener('pointerdown', at);
    this.cv.addEventListener('pointerleave', () => {
      this.hx = this.pt = null;
      this.draw();
    });
    this.cv.addEventListener('blur', () => {
      this.hx = this.pt = null;
      this.draw();
    });
    this.cv.addEventListener('keydown', e => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!d || !this.fr) return;
      e.preventDefault();
      const { l, w } = this.fr;
      const p = Math.min(l + w, Math.max(l, (this.hx === null ? l + w / 2 : this.X(this.hx)) + (d * w) / 60));
      this.pt = null;
      this.hx = this.inv(p);
      this.draw();
    });
  }
  set(s) {
    Object.assign(this.s, s);
    if (s.x) Object.assign(this.o.x, s.x);
    if (s.y) Object.assign(this.o.y, s.y);
    if (s.title) this.title.replaceChildren(rich(s.title));
    this.names();
    this.draw();
    if (this.det && this.det.open) {
      clearTimeout(this.q);
      this.q = setTimeout(() => this.table(), 160);
    }
  }
  names() {
    const k = JSON.stringify(this.s.series.map(s => [s.name, s.c, s.t, s.dash]));
    if (k === this.nk) return;
    this.nk = k;
    const L = this.s.series.filter(s => s.name && !s.quiet);
    this.legend.replaceChildren(
      ...(L.length < 2
        ? []
        : L.map(s =>
            h(
              'span',
              {},
              h('i', { class: s.t === 'dots' ? 'dot' : s.dash ? 'dash' : 'line', style: `--k:${col(s)}` }),
              h('span', {}, rich(s.name)),
            ),
          )),
    );
    this.legend.classList.toggle('none', L.length < 2);
  }
  f(a, v) {
    return a.log ? Math.log10(Math.max(v, 1e-300)) : v;
  }
  X(v) {
    const { l, w } = this.fr,
      a = this.o.x;
    return l + ((this.f(a, v) - this.f(a, a.min)) / (this.f(a, a.max) - this.f(a, a.min))) * w;
  }
  Y(v) {
    const { t, H } = this.fr,
      a = this.o.y;
    return t + H - ((this.f(a, v) - this.f(a, a.min)) / (this.f(a, a.max) - this.f(a, a.min))) * H;
  }
  inv(p) {
    if (!this.fr) return null;
    const { l, w } = this.fr,
      a = this.o.x,
      u = Math.min(1, Math.max(0, (p - l) / w)),
      v = this.f(a, a.min) + u * (this.f(a, a.max) - this.f(a, a.min));
    return a.log ? 10 ** v : v;
  }
  ax(a, n) {
    if (a.ticks) return a.ticks.map(v => (Array.isArray(v) ? v : [v, (a.fmt || (q => num(q, 0)))(v)]));
    if (a.log) {
      const lo = Math.ceil(Math.log10(a.min) - 1e-9),
        hi = Math.floor(Math.log10(a.max) + 1e-9),
        st = Math.max(1, Math.ceil((hi - lo + 1) / n)),
        o = [];
      for (let e = hi; e >= lo; e -= st) o.push([10 ** e, a.fmt ? a.fmt(10 ** e) : `10^{${String(e).replace('-', '−')}}`]);
      return o;
    }
    const [t, d] = ticks(a.min, a.max, n);
    return t.map(v => [v, a.fmt ? a.fmt(v) : num(v, d)]);
  }
  draw() {
    const W = this.box.clientWidth;
    if (!W) return;
    const o = this.o,
      small = W < 430,
      fs = small ? 12 : 13;
    const H0 = o.ratio ? Math.round(Math.min(W, o.maxw || 1e9) * o.ratio) : Math.round(small ? Math.min(o.height, W * 0.78) : o.height),
      d = Math.min(devicePixelRatio || 1, 2.5);
    if (this.cv.width !== Math.round(W * d) || this.cv.height !== Math.round(H0 * d)) {
      this.cv.width = Math.round(W * d);
      this.cv.height = Math.round(H0 * d);
      this.cv.style.height = H0 + 'px';
    }
    const g = this.cv.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, W, H0);
    const yt = this.ax(o.y, Math.max(3, Math.round(H0 / 62)));
    g.font = `400 ${fs}px ${FONT}`;
    const yw = o.y.hide ? 0 : Math.max(...yt.map(([, t]) => g.measureText(t.replace(/[_^{}]/g, '')).width * (t.includes('^') ? 0.9 : 1)));
    let l = (o.y.label ? fs + 10 : 0) + yw + 10,
      r = o.pad || 12,
      t = 10,
      b = (o.x.hide ? 6 : fs + 9) + (o.x.label ? fs + 9 : 0);
    let w = W - l - r,
      H = H0 - t - b;
    if (o.equal) {
      const s = Math.min(w, H);
      l += (w - s) / 2;
      t += (H - s) / 2;
      w = H = s;
    }
    this.fr = { l, t, w, H };
    const X = v => this.X(v),
      Y = v => this.Y(v);
    const xt = this.ax(o.x, Math.max(3, Math.round(w / (small ? 62 : 84))));
    g.lineWidth = 1;
    g.strokeStyle = GRID;
    g.beginPath();
    for (const [v] of yt) {
      const y = Math.round(Y(v)) + 0.5;
      g.moveTo(l, y);
      g.lineTo(l + w, y);
    }
    if (o.xgrid)
      for (const [v] of xt) {
        const x = Math.round(X(v)) + 0.5;
        g.moveTo(x, t);
        g.lineTo(x, t + H);
      }
    g.stroke();
    for (const q of this.s.bands || []) {
      const a = X(Math.max(o.x.min, q.x0)),
        c = X(Math.min(o.x.max, q.x1));
      if (c > a) {
        g.fillStyle = q.fill || 'rgba(11,122,90,.08)';
        g.fillRect(a, t, c - a, H);
        if (q.label && c - a > 30) text(g, q.label, (a + c) / 2, t + fs + 3, fs, { align: 'center' });
      }
    }
    g.strokeStyle = AXIS;
    g.beginPath();
    g.moveTo(l, Math.round(t + H) + 0.5);
    g.lineTo(l + w, Math.round(t + H) + 0.5);
    g.stroke();
    if (!o.y.hide) for (const [v, s] of yt) text(g, s, l - 8, Y(v) + fs * 0.35, fs, { align: 'right' });
    if (!o.x.hide) for (const [v, s] of xt) text(g, s, X(v), t + H + fs + 6, fs, { align: 'center' });
    if (o.x.label) text(g, o.x.label, l + w / 2, H0 - 5, fs, { align: 'center' });
    if (o.y.label) text(g, o.y.label, fs, t + H / 2, fs, { align: 'center', rot: -Math.PI / 2 });
    g.save();
    g.beginPath();
    g.rect(l - 1, t - 2, w + 2, H + 3);
    g.clip();
    for (const q of this.s.refs || []) {
      g.strokeStyle = SOFT;
      g.lineWidth = 1.5;
      g.setLineDash([6, 4]);
      g.beginPath();
      if (q.y !== undefined) {
        g.moveTo(l, Y(q.y));
        g.lineTo(l + w, Y(q.y));
      } else {
        g.moveTo(X(q.x), t);
        g.lineTo(X(q.x), t + H);
      }
      g.stroke();
      g.setLineDash([]);
    }
    g.lineJoin = g.lineCap = 'round';
    for (const s of this.s.series) {
      const P = s.pts;
      g.strokeStyle = g.fillStyle = col(s);
      g.globalAlpha = s.alpha || 1;
      if (s.t === 'dots') {
        const q = s.r || 4;
        for (const p of P) {
          const x = X(p[0]),
            y = Y(p[1]);
          if (s.ring !== false) {
            g.fillStyle = PAPER;
            g.beginPath();
            g.arc(x, y, q + 2, 0, 7);
            g.fill();
          }
          g.fillStyle = col(s);
          g.beginPath();
          g.arc(x, y, q, 0, 7);
          g.fill();
        }
      } else if (s.t === 'seg') {
        g.lineWidth = s.w || 1;
        g.beginPath();
        for (const Q of P) {
          g.moveTo(X(Q[0][0]), Y(Q[0][1]));
          for (let i = 1; i < Q.length; i++) g.lineTo(X(Q[i][0]), Y(Q[i][1]));
        }
        g.stroke();
      } else {
        if (s.t === 'area') {
          g.globalAlpha = 0.1;
          g.beginPath();
          P.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
          g.lineTo(X(P[P.length - 1][0]), Y(s.base || 0));
          g.lineTo(X(P[0][0]), Y(s.base || 0));
          g.fill();
          g.globalAlpha = 1;
        }
        g.lineWidth = s.w || 2;
        if (s.dash) g.setLineDash([7, 5]);
        g.beginPath();
        let on = false;
        for (const p of P) {
          if (p[1] === null || Number.isNaN(p[1])) {
            on = false;
            continue;
          }
          const x = X(p[0]),
            y = Y(p[1]);
          if (on) g.lineTo(x, y);
          else g.moveTo(x, y);
          on = true;
        }
        g.stroke();
        g.setLineDash([]);
      }
      g.globalAlpha = 1;
    }
    g.restore();
    g.save();
    g.beginPath();
    g.rect(l - 9, t - 9, w + 18, H + 18);
    g.clip();
    for (const q of this.s.marks || []) {
      const x = X(q.x),
        y = Y(q.y);
      g.fillStyle = PAPER;
      g.beginPath();
      g.arc(x, y, (q.r || 5) + 2, 0, 7);
      g.fill();
      g.fillStyle = col(q);
      g.beginPath();
      g.arc(x, y, q.r || 5, 0, 7);
      g.fill();
    }
    g.restore();
    const halo = (s, x, y, al, k) => {
      g.save();
      g.font = `600 ${fs}px ${FONT}`;
      const wd = g.measureText(s.replace(/[_^{}]/g, '')).width + 6;
      g.fillStyle = 'rgba(255,255,255,.86)';
      g.fillRect(al === 'right' ? x - wd + 3 : al === 'center' ? x - wd / 2 : x - 3, y - fs, wd, fs + 5);
      g.restore();
      text(g, s, x, y, fs, { align: al, weight: 600, color: k || INK });
    };
    for (const q of this.s.refs || [])
      if (q.label) {
        if (q.y !== undefined) {
          if (q.y >= Math.min(o.y.min, o.y.max) && q.y <= Math.max(o.y.min, o.y.max))
            halo(q.label, q.at === 'left' ? l + 6 : l + w - 4, Y(q.y) + (q.below ? 17 : -6), q.at === 'left' ? 'left' : 'right', SOFT);
        } else {
          const x = X(q.x),
            right = x > l + w * 0.7;
          if (x >= l && x <= l + w)
            halo(q.label, right ? x - 6 : x + 6, t + (q.row || 0) * (fs + 7) + fs + 2, right ? 'right' : 'left', SOFT);
        }
      }
    for (const s of this.s.series)
      if (s.label && s.pts.length) {
        const p = s.pts[s.at !== undefined ? Math.round(s.at * (s.pts.length - 1)) : s.pts.length - 1];
        const x = X(p[0]),
          y = Y(p[1]);
        halo(s.label, Math.min(l + w - 4, x) + (s.dx || 0), Math.max(t + fs, y - 8 + (s.dy || 0)), x > l + w * 0.55 ? 'right' : 'left');
      }
    for (const q of this.s.marks || [])
      if (q.label) {
        const x = X(q.x),
          y = Y(q.y);
        if (x >= l - 2 && x <= l + w + 2)
          halo(
            q.label,
            x > l + w * 0.6 ? x - 11 : x + 11,
            Math.min(t + H - 5, Math.max(t + fs, y + (q.dy ?? -9))),
            x > l + w * 0.6 ? 'right' : 'left',
          );
      }
    this.hover(g, { l, t, w, H, fs });
  }
  rowsAt(x) {
    const o = [];
    for (const s of this.s.series) {
      if (s.t === 'dots' || s.t === 'seg' || s.notip) continue;
      const P = s.pts;
      let lo = 0,
        hi = P.length - 1;
      if (hi < 1 || x < P[0][0] - 1e-9 || x > P[hi][0] + 1e-9) continue;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (P[m][0] <= x) lo = m;
        else hi = m;
      }
      const a = P[lo],
        b = P[hi];
      if (a[1] === null || b[1] === null) continue;
      const u = b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]);
      const y = this.o.y.log
        ? 10 ** (Math.log10(Math.max(a[1], 1e-300)) * (1 - u) + Math.log10(Math.max(b[1], 1e-300)) * u)
        : a[1] + (b[1] - a[1]) * u;
      o.push([s, y]);
    }
    return o;
  }
  hover(g, { l, t, w, H }) {
    if (this.hx === null || this.hx === undefined) {
      this.tip.hidden = true;
      return;
    }
    if (this.o.tip) {
      const q = this.o.tip(this.pt, this);
      if (!q) {
        this.tip.hidden = true;
        return;
      }
      const x = this.X(q.x),
        y = this.Y(q.y);
      g.strokeStyle = INK;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(x, y, 7, 0, 7);
      g.stroke();
      this.show(x, y, q.rows, q.head);
      return;
    }
    const x = this.hx,
      px = this.X(x),
      R = this.rowsAt(x);
    if (!R.length) {
      this.tip.hidden = true;
      return;
    }
    g.strokeStyle = AXIS;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(Math.round(px) + 0.5, t);
    g.lineTo(Math.round(px) + 0.5, t + H);
    g.stroke();
    for (const [s, y] of R) {
      const py = this.Y(y);
      if (py < t - 2 || py > t + H + 2) continue;
      g.fillStyle = PAPER;
      g.beginPath();
      g.arc(px, py, 6, 0, 7);
      g.fill();
      g.fillStyle = col(s);
      g.beginPath();
      g.arc(px, py, 4, 0, 7);
      g.fill();
    }
    const a = this.o.x,
      b = this.o.y,
      fx = a.tip || a.fmt || (v => num(v, 2)),
      fy = b.tip || b.fmt || (v => num(v, 2));
    this.show(
      px,
      t + 6,
      R.map(([s, y]) => [fy(y), s.name || b.label || '', s]),
      `${a.name || a.label || ''} ${fx(x)}`.trim(),
    );
    void l;
    void w;
  }
  show(x, y, rows, head) {
    const T = this.tip;
    T.replaceChildren(
      h('p', {}, rich(head)),
      ...rows.map(([v, n, s]) =>
        h(
          'div',
          {},
          s ? h('i', { class: s.dash ? 'dash' : 'line', style: `--k:${col(s)}` }) : null,
          h('b', {}, rich(v)),
          h('span', {}, rich(n)),
        ),
      ),
    );
    T.hidden = false;
    const W = this.box.clientWidth,
      tw = T.offsetWidth,
      th = T.offsetHeight;
    T.style.left = Math.max(0, Math.min(W - tw, x > W / 2 ? x - tw - 14 : x + 14)) + 'px';
    T.style.top = Math.max(0, Math.min(this.box.clientHeight - th, y)) + 'px';
  }
  table() {
    if (!this.det.open) return;
    const a = this.o.x,
      b = this.o.y,
      S = this.s.series.filter(s => s.t !== 'dots' && s.t !== 'seg' && !s.notip),
      D = this.s.series.filter(s => s.t === 'dots' && !s.notab),
      fx = a.tip || a.fmt || (v => num(v, 2)),
      fy = b.tip || b.fmt || (v => num(v, 3));
    const X = [],
      n = 12;
    if (S.length)
      for (let i = 0; i <= n; i++)
        X.push(a.log ? 10 ** (Math.log10(a.min) + (i / n) * Math.log10(a.max / a.min)) : a.min + (i / n) * (a.max - a.min));
    const T = h(
        'table',
        { class: 'data' },
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            h('th', { scope: 'col' }, rich(a.label || 'x')),
            ...S.map(s => h('th', { scope: 'col' }, rich(s.name || b.label || 'y'))),
          ),
        ),
      ),
      B = h('tbody');
    for (const x of X) {
      const R = this.rowsAt(x);
      B.append(
        h(
          'tr',
          {},
          h('td', {}, rich(fx(x))),
          ...S.map(s => {
            const q = R.find(r => r[0] === s);
            return h('td', {}, rich(q ? fy(q[1]) : '–'));
          }),
        ),
      );
    }
    T.append(B);
    const all = S.length ? [T] : [];
    for (const s of D)
      all.push(
        h(
          'table',
          { class: 'data' },
          h('caption', {}, rich(s.name || 'Points')),
          h('tbody', {}, ...s.pts.slice(0, 40).map(p => h('tr', {}, h('td', {}, rich(fx(p[0]))), h('td', {}, rich(fy(p[1])))))),
        ),
      );
    this.tab.replaceChildren(...all);
  }
}
export const lin = (a, b, n, f) => {
  const o = new Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n;
    o[i] = [x, f(x)];
  }
  return o;
};
