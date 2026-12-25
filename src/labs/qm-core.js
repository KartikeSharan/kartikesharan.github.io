// Quine-McCluskey minimisation: a JavaScript version of my Python program, working in the same order.
export const names = n => 'ABCDEFGHIJ'.slice(0, n).split('').reverse(); // left to right as printed, e.g. D C B A
const ones = x => {
  let c = 0;
  while (x) {
    x &= x - 1;
    c++;
  }
  return c;
};
export function literal(bits, mask, n) {
  const v = names(n);
  let s = '';
  for (let i = 0; i < n; i++) {
    const p = n - 1 - i;
    if ((mask >> p) & 1) continue;
    s += v[i] + ((bits >> p) & 1 ? '' : "'");
  }
  return s || '1';
}
export const pattern = (bits, mask, n) =>
  Array.from({ length: n }, (_, i) => {
    const p = n - 1 - i;
    return (mask >> p) & 1 ? '-' : (bits >> p) & 1;
  }).join('');
/** out: array of 0, 1 or 'X' for each row of the truth table. Returns every step. */
export function minimise(out) {
  const n = Math.log2(out.length),
    T = (b, m, c) => ({ bits: b, mask: m, covers: c, used: false }),
    min = [],
    dc = [];
  out.forEach((q, i) => (q === 1 ? min : q === 'X' ? dc : []).push(T(i, 0, [i])));
  const rounds = [],
    primes = [];
  let cur = min.concat(dc);
  while (cur.length) {
    const groups = new Map();
    for (const t of cur) {
      const k = ones(t.bits);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(t);
    }
    const keys = [...groups.keys()].sort((a, b) => a - b),
      next = new Map();
    for (const k of keys) {
      if (!groups.has(k + 1)) continue;
      for (const a of groups.get(k))
        for (const b of groups.get(k + 1)) {
          if (a.mask !== b.mask) continue;
          const d = (a.bits ^ b.bits) & ~a.mask;
          if (ones(d) !== 1) continue;
          a.used = b.used = true;
          const nb = a.bits & ~d,
            nm = a.mask | d,
            key = nb + ',' + nm,
            o = next.get(key);
          if (o) o.covers = [...new Set([...o.covers, ...a.covers, ...b.covers])];
          else next.set(key, T(nb, nm, [...new Set([...a.covers, ...b.covers])]));
        }
    }
    rounds.push(keys.map(k => [k, groups.get(k)]));
    for (const t of cur) if (!t.used) primes.push(t);
    cur = [...next.values()];
  }
  const need = min.map(t => t.bits),
    cov = new Map(need.map(m => [m, primes.filter(p => p.covers.includes(m))])),
    chosen = [],
    essential = new Set();
  for (const [, ps] of cov)
    if (ps.length === 1 && !chosen.includes(ps[0])) {
      chosen.push(ps[0]);
      essential.add(ps[0]);
    }
  const left = new Set(need.filter(m => !chosen.some(p => p.covers.includes(m))));
  while (left.size) {
    let best = null,
      got = [];
    for (const p of primes) {
      if (chosen.includes(p)) continue;
      const c = p.covers.filter(m => left.has(m));
      if (c.length > got.length) {
        got = c;
        best = p;
      }
    }
    if (!best) break;
    chosen.push(best);
    got.forEach(m => left.delete(m));
  }
  const expr = chosen.length ? chosen.map(p => literal(p.bits, p.mask, n)).join(' + ') : '0';
  const lits = p => n - ones(p.mask);
  return {
    n,
    min: need,
    dc: dc.map(t => t.bits),
    rounds,
    primes,
    chosen,
    essential,
    expr,
    cost: { before: [need.length, need.length * n], after: [chosen.length, chosen.reduce((s, p) => s + lits(p), 0)] },
  };
}
