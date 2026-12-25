// The Quine-McCluskey minimiser as an interactive page: Karnaugh map in, simplified expression out, with every step shown.
import { h, rich, choice, button } from '../lib/ui.js';
import { minimise, literal, pattern, names } from './qm-core.js';
const GRAY = [0, 1, 3, 2],
  EX = [
    ['From my report', 4, '2,3,8,9,14,15', '4,5,10,11'],
    ['Seven-segment, top bar', 4, '0,2,3,5,6,7,8,9', '10,11,12,13,14,15'],
    ['Majority of three', 3, '3,5,6,7', ''],
    ['Odd parity', 4, '1,2,4,7,8,11,13,14', ''],
    ['Six variables', 6, '0,2,8,10,16,18,24,26,33,35,37,39,41,43,45,47,53,55,61,63', '32,34'],
  ];
export function qmLab(root) {
  let n = 4,
    out = Array(16).fill(0),
    hot = -1,
    res = null;
  const vars = choice({ label: 'Variables', items: [2, 3, 4, 5, 6].map(v => [v, String(v)]), value: 4 }, v => {
      resize(v);
      own();
    }),
    // a plain keyboard, because a phone's number pad has no comma
    mIn = h('input', { type: 'text', id: 'qm-m', autocomplete: 'off', oninput: () => typed() }),
    dIn = h('input', { type: 'text', id: 'qm-d', autocomplete: 'off', oninput: () => typed() }),
    pick = h(
      'select',
      { id: 'qm-ex', onchange: () => example(+pick.value) },
      ...EX.map(([t], i) => h('option', { value: i, text: t })),
      h('option', { value: -1, text: 'Your own', disabled: true }),
    ),
    err = h('p', { class: 'err', role: 'alert' });
  const maps = h('div', { class: 'maps' }),
    expr = h('p', { class: 'expr', 'aria-live': 'polite' }),
    cost = h('p'),
    steps = h('ol', { class: 'steps' }),
    fold = h('summary'),
    working = h('details', { class: 'working', ontoggle: () => title() }, fold, steps),
    title = () => (fold.textContent = working.open ? 'Hide the steps' : 'Show every step');
  working.open = matchMedia('(min-width: 641px)').matches;
  title();
  root.append(
    h(
      'div',
      { class: 'lab-head' },
      h('h3', { text: 'Minimise a Boolean function' }),
      h('p', {
        text: 'Select a cell to step it through 0, 1 and X (don’t care), or type the row numbers. Select a term in the answer to see its group on the map.',
      }),
    ),
    h(
      'div',
      { class: 'btns' },
      h('label', { for: 'qm-ex', text: 'Example' }),
      pick,
      button('Random', () => {
        out = out.map(() => {
          const r = Math.random();
          return r < 0.4 ? 1 : r < 0.5 ? 'X' : 0;
        });
        own();
      }),
      button('Clear', () => {
        out.fill(0);
        own();
      }),
    ),
    h(
      'div',
      { class: 'qm-top' },
      maps,
      h('div', { class: 'qm-out' }, h('p', { text: 'Simplified expression' }), expr, cost),
      h(
        'div',
        { class: 'qm-f' },
        vars.root,
        h('div', {}, h('label', { for: 'qm-m', text: 'Rows where the output is 1 (minterms)' }), mIn),
        h('div', {}, h('label', { for: 'qm-d', text: 'Don’t cares' }), dIn),
        err,
      ),
    ),
    working,
  );
  function resize(k) {
    const o = Array(2 ** k).fill(0);
    for (let i = 0; i < Math.min(o.length, out.length); i++) o[i] = out[i];
    out = o;
    n = k;
  }
  const parse = s =>
    s
      .split(/[^0-9]+/)
      .filter(Boolean)
      .map(Number);
  function load(a, b) {
    out.fill(0);
    parse(b).forEach(i => {
      if (i < out.length) out[i] = 'X';
    });
    parse(a).forEach(i => {
      if (i < out.length) out[i] = 1;
    });
    render();
  }
  function example(i) {
    const [, k, a, b] = EX[i];
    vars.value = k;
    resize(k);
    load(a, b);
  }
  // redraws after a change by hand, when the example named in the menu no longer applies
  function own(keep) {
    pick.value = -1;
    render(keep);
  }
  function typed() {
    const a = parse(mIn.value),
      b = parse(dIn.value),
      big = [...a, ...b].filter(i => i >= 2 ** n),
      both = a.filter(i => b.includes(i));
    err.textContent = big.length
      ? `With ${n} variables the rows run from 0 to ${2 ** n - 1}, so ${big[0]} is ignored.`
      : both.length
        ? `Row ${both[0]} is in both lists. It counts as a 1.`
        : '';
    out.fill(0);
    b.forEach(i => {
      if (i < out.length) out[i] = 'X';
    });
    a.forEach(i => {
      if (i < out.length) out[i] = 1;
    });
    own(true);
  }
  function light(i) {
    hot = i;
    root.querySelectorAll('.lit,.loop.hot').forEach(e => e.classList.remove('lit', 'hot'));
    if (i < 0) return;
    const p = res.chosen[i];
    for (const c of p.covers) {
      const b = maps.querySelector(`[data-i="${c}"]`);
      if (b) b.classList.add('lit');
    }
    root.querySelectorAll(`[data-p="${i}"]`).forEach(e => e.classList.add(e.classList.contains('loop') ? 'hot' : 'lit'));
  }
  const over = i => ({
    onpointerenter: () => light(i),
    onpointerleave: () => light(-1),
    onclick: () => light(i), // keeps the group lit after a tap
    onfocus: () => light(i),
    onblur: () => light(-1),
  });
  function kmap(top) {
    // one map of up to 4 variables; top holds the variables above that
    const c = n <= 2 ? 1 : 2,
      r = Math.min(n, 4) - c,
      C = 1 << c,
      Rw = 1 << r,
      v = names(n),
      low = v.slice(-Math.min(n, 4)),
      rn = low.slice(0, r),
      cn = low.slice(r),
      bits = (k, w) => k.toString(2).padStart(w, '0'),
      g = [];
    const T = h(
      'table',
      { class: 'kmap' },
      n > 4
        ? h('caption', {
            text: v
              .slice(0, n - 4)
              .map((q, i) => `${q} = ${(top >> (n - 5 - i)) & 1}`)
              .join(', '),
          })
        : null,
      h(
        'tbody',
        {},
        h(
          'tr',
          {},
          h('th', { text: `${rn.join('')}\\${cn.join('')}` }),
          ...Array.from({ length: C }, (_, j) => h('th', { scope: 'col', text: bits(c > 1 ? GRAY[j] : j, c) })),
        ),
        ...Array.from({ length: Rw }, (_, i) =>
          h(
            'tr',
            {},
            h('th', { scope: 'row', text: bits(r > 1 ? GRAY[i] : i, r) }),
            ...Array.from({ length: C }, (_, j) => {
              const m = (top << 4) | ((r > 1 ? GRAY[i] : i) << c) | (c > 1 ? GRAY[j] : j),
                q = out[m],
                td = h(
                  'td',
                  {},
                  h(
                    'button',
                    {
                      type: 'button',
                      'data-i': m,
                      class: q === 1 ? 'on' : q === 'X' ? 'x' : '',
                      'aria-label': `Row ${m}: ${q}`,
                      onclick: () => {
                        out[m] = q === 0 ? 1 : q === 1 ? 'X' : 0;
                        own();
                        maps.querySelector(`[data-i="${m}"]`).focus({ preventScroll: true });
                      },
                    },
                    h('small', { text: m }),
                    String(q),
                  ),
                );
              g.push([m, i, j, td]);
              return td;
            }),
          ),
        ),
      ),
    );
    T.cells = { g, C, Rw };
    return T;
  }
  function loops(T) {
    const { g, C, Rw } = T.cells,
      at = new Map(g.map(q => [q[1] + ',' + q[2], q]));
    res.chosen.forEach((p, k) => {
      const S = new Set(p.covers);
      for (const [m, i, j, td] of g) {
        if (!S.has(m)) continue;
        const nb = (a, b) => {
            const q = at.get(a + ',' + b);
            return q && S.has(q[0]);
          },
          wrap = (a, b) => {
            const q = at.get(((a + Rw) % Rw) + ',' + ((b + C) % C));
            return q && S.has(q[0]);
          };
        const open = (a, b, edge) => (edge ? wrap(a, b) : nb(a, b));
        const cl = [
          open(i - 1, j, i === 0) && Rw > 1 && !(i === 0 && Rw === 2) ? 't' : '',
          open(i + 1, j, i === Rw - 1) && Rw > 1 && !(i === Rw - 1 && Rw === 2) ? 'b' : '',
          open(i, j - 1, j === 0) && C > 2 ? 'l' : C === 2 && j === 1 && nb(i, 0) ? 'l' : '',
          open(i, j + 1, j === C - 1) && C > 2 ? 'r' : C === 2 && j === 0 && nb(i, 1) ? 'r' : '',
        ]
          .filter(Boolean)
          .join(' ');
        td.append(h('span', { class: 'loop ' + cl, 'data-p': k, style: `--in:${3 + (k % 5) * 3}px`, 'aria-hidden': 'true' }));
      }
    });
  }
  function render(keep) {
    res = minimise(out);
    if (!keep) {
      mIn.value = res.min.join(', ');
      dIn.value = res.dc.join(', ');
      err.textContent = '';
    }
    const tops = n > 4 ? Array.from({ length: 1 << (n - 4) }, (_, i) => i) : [0];
    maps.style.setProperty('--mc', n > 4 ? 2 : 1);
    const M = tops.map(kmap);
    maps.replaceChildren(...M);
    M.forEach(loops);
    expr.replaceChildren(
      'F = ',
      ...(res.chosen.length
        ? res.chosen.flatMap((p, i) => [
            i ? h('i', { text: ' + ' }) : '',
            h(
              'button',
              { type: 'button', 'data-p': i, 'aria-label': `Term ${literal(p.bits, p.mask, n)}`, ...over(i) },
              literal(p.bits, p.mask, n),
            ),
          ])
        : ['0']),
    );
    const c = res.cost;
    cost.textContent = c.before[0]
      ? `Down from ${c.before[0]} ${c.before[0] === 1 ? 'term' : 'terms'} and ${c.before[1]} literals to ${c.after[0]} ${c.after[0] === 1 ? 'term' : 'terms'} and ${c.after[1]}.`
      : 'Every row is 0, so there is nothing to minimise.';
    explain();
    light(-1);
  }
  function explain() {
    const T = res.rounds.map((gr, k) =>
        h(
          'div',
          { class: 'round' },
          h('h5', { text: k ? `After round ${k}` : 'Starting terms' }),
          h(
            'table',
            {},
            h(
              'tbody',
              {},
              ...gr.flatMap(([ones, ts]) => [
                h(
                  'tr',
                  { class: 'gap' },
                  h('td', {
                    colspan: '2',
                    text: ones === 1 ? 'one 1' : `${['no', 'one', 'two', 'three', 'four', 'five', 'six'][ones]} 1s`,
                  }),
                ),
                ...ts.map(t =>
                  h(
                    'tr',
                    { class: t.used ? '' : 'prime' },
                    h('td', { text: pattern(t.bits, t.mask, n) }),
                    h('td', {
                      class: 'covers',
                      title: t.covers.join(', '),
                      text: t.covers
                        .slice()
                        .sort((a, b) => a - b)
                        .join(', '),
                    }),
                  ),
                ),
              ]),
            ),
          ),
        ),
      ),
      need = res.min;
    const chart =
      need.length > 26
        ? h('p', {
            class: 'quiet',
            text: `The chart for ${need.length} minterms is too wide to show, but the choice is made the same way.`,
          })
        : h(
            'div',
            { class: 'table-wrap' },
            h(
              'table',
              { class: 'pic' },
              h(
                'thead',
                {},
                h(
                  'tr',
                  {},
                  h('th', { scope: 'col', text: 'Prime implicant' }),
                  ...need.map(m => h('th', { scope: 'col', text: m })),
                  h('th', { scope: 'col', text: 'Used?' }),
                ),
              ),
              h(
                'tbody',
                {},
                ...res.primes.map(p => {
                  const i = res.chosen.indexOf(p);
                  return h(
                    'tr',
                    { class: i >= 0 ? 'pick' : '', ...(i >= 0 ? { 'data-p': i } : {}) },
                    h('th', { scope: 'row', text: `${pattern(p.bits, p.mask, n)}  ${literal(p.bits, p.mask, n)}` }),
                    ...need.map(m => {
                      const has = p.covers.includes(m),
                        only = has && res.primes.filter(q => q.covers.includes(m)).length === 1;
                      return h('td', { class: only ? 'only' : '', text: has ? '×' : '' });
                    }),
                    h('td', { class: 'why', text: i < 0 ? 'not needed' : res.essential.has(p) ? 'essential' : 'covers the most left' }),
                  );
                }),
              ),
            ),
          );
    const some = res.min.length + res.dc.length > 0;
    working.hidden = !some;
    steps.replaceChildren(
      h(
        'li',
        {},
        h('h4', { text: 'Combine terms that differ in one bit' }),
        h('p', {
          class: 'prose',
          text: 'Terms are grouped by how many 1s they have. Two terms from neighbouring groups that differ in a single bit merge, and that bit becomes a dash. This repeats until nothing merges. The highlighted terms never merged, so they are the prime implicants.',
        }),
        h('div', { class: 'rounds', tabindex: '0', role: 'group', 'aria-label': 'Combining rounds' }, ...T),
      ),
      h(
        'li',
        {},
        h('h4', { text: 'Pick the prime implicants that are needed' }),
        h('p', {
          class: 'prose',
          text: 'A minterm covered by only one prime implicant makes it essential (the highlighted crosses). After those, the program keeps taking whichever one covers the most minterms still left. That greedy choice can miss the smallest answer when there are five or more variables, which I say in the report. The green rows are in the answer.',
        }),
        chart,
      ),
    );
  }
  example(0);
}
