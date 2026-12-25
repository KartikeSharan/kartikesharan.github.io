// Draws the fine-line project artwork on <canvas data-art="name">, line by line the first time it comes into view.
const cache = {},
  still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const base = new URL('../art/', import.meta.url).href;
export const load = n => cache[n] || (cache[n] = fetch(base + n + '.json').then(r => r.json()));
const DEF = ['#e6b85a', '#fff1c9', '#5fd0a6', '#74bdf0', '#f2926c', '#bf9bea', 'rgba(214,232,224,.2)'];
export async function paint(cv, { instant = false } = {}) {
  const a = await load(cv.dataset.art),
    r = cv.getBoundingClientRect();
  if (!r.width) return;
  const d = Math.min(devicePixelRatio || 1, 2),
    W = (cv.width = Math.round(r.width * d)),
    H = (cv.height = Math.round(r.height * d)),
    g = cv.getContext('2d');
  const z = +(cv.dataset.zoom || 1),
    fit = cv.dataset.fit === 'contain' ? Math.min(W / a.w, H / a.h) * 0.94 : Math.max(W / a.w, H / a.h);
  const s = fit * z;
  const [px, py] = (cv.dataset.at || '.5 .5').split(' ').map(Number),
    ox = (W - a.w * s) * px,
    oy = (H - a.h * s) * py;
  const cs = getComputedStyle(cv),
    pal = DEF.map((c, i) => cs.getPropertyValue('--a' + i).trim() || c),
    lw = Math.max(0.75, +(cv.dataset.lw || 1)) * d * 0.85;
  const X = x => ox + x * s,
    Y = y => oy + y * s;
  const vis = a.l.filter(l => {
    for (let i = 1; i < l.length; i += 2) {
      const x = X(l[i]),
        y = Y(l[i + 1]);
      if (x > -W * 0.1 && x < W * 1.1 && y > -H * 0.1 && y < H * 1.1) return true;
    }
    return false;
  });
  g.lineCap = g.lineJoin = 'round';
  const stroke = (l, t) => {
    let L = 0;
    const n = (l.length - 1) / 2;
    if (t >= 1) {
      g.beginPath();
      g.moveTo(X(l[1]), Y(l[2]));
      for (let i = 1; i < n; i++) g.lineTo(X(l[1 + i * 2]), Y(l[2 + i * 2]));
    } else {
      const m = Math.max(1, Math.ceil((n - 1) * t));
      g.beginPath();
      g.moveTo(X(l[1]), Y(l[2]));
      for (let i = 1; i <= m; i++) {
        const f = i < m ? 1 : (n - 1) * t - (m - 1);
        const x0 = l[1 + (i - 1) * 2],
          y0 = l[2 + (i - 1) * 2];
        g.lineTo(X(x0 + (l[1 + i * 2] - x0) * f), Y(y0 + (l[2 + i * 2] - y0) * f));
      }
    }
    void L;
    g.strokeStyle = pal[l[0]] || pal[0];
    g.lineWidth = l[0] === 1 ? lw * 1.35 : lw;
    g.stroke();
  };
  const blobs = al => {
    g.globalAlpha = al;
    for (const [c, x, y, w, h] of a.r) {
      g.fillStyle = pal[c] || pal[0];
      const q = [X(x), Y(y), w * s, h * s];
      if (q[0] > W || q[1] > H || q[0] + q[2] < 0 || q[1] + q[3] < 0) continue;
      g.globalAlpha = al * 0.22;
      g.fillRect(...q);
      g.globalAlpha = al * 0.8;
      g.strokeStyle = pal[c] || pal[0];
      g.lineWidth = lw * 0.8;
      g.strokeRect(...q);
    }
    g.globalAlpha = al;
    for (const [c, x, y, q] of a.d) {
      g.fillStyle = pal[c] || pal[0];
      g.beginPath();
      g.arc(X(x), Y(y), Math.max(q * s, 0.8 * d), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  };
  if (still || instant) {
    g.clearRect(0, 0, W, H);
    blobs(1);
    vis.forEach(l => stroke(l, 1));
    cv.dataset.done = 1;
    return;
  }
  const T = 1100,
    t0 = performance.now(),
    N = vis.length,
    tok = (cv._t = {});
  const f = now => {
    if (cv._t !== tok) return;
    const p = Math.min(1, (now - t0) / T),
      e = 1 - (1 - p) ** 2;
    g.clearRect(0, 0, W, H);
    blobs(Math.min(1, p * 1.6));
    for (let i = 0; i < N; i++) {
      const t = (e * 1.35 - i / N) / 0.35;
      if (t > 0) stroke(vis[i], Math.min(1, t));
    }
    if (p < 1) requestAnimationFrame(f);
    else cv.dataset.done = 1;
  };
  requestAnimationFrame(f);
}
export function watchArt(root = document) {
  const all = [...root.querySelectorAll('canvas[data-art]')];
  const io = new IntersectionObserver(
    es =>
      es.forEach(e => {
        if (e.isIntersecting) {
          io.unobserve(e.target);
          paint(e.target);
        }
      }),
    { rootMargin: '120px' },
  );
  all.forEach(c => io.observe(c));
  let q;
  addEventListener('resize', () => {
    clearTimeout(q);
    q = setTimeout(() => all.filter(c => c.dataset.done).forEach(c => paint(c, { instant: true })), 180);
  });
}
