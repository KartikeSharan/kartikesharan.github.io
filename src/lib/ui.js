// Small helpers for the interactive panels: elements, sliders, choices and readouts.
export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}
let uid = 0;
/** Text with subscripts and superscripts: "V_{G}", "10^{17}" */
export function rich(s) {
  const f = document.createDocumentFragment();
  for (const m of String(s).matchAll(/([_^])\{([^}]*)\}|([^_^]+|[_^])/g))
    f.append(m[1] ? h(m[1] === '_' ? 'sub' : 'sup', { text: m[2] }) : m[3]);
  return f;
}
/** A labelled range input. opts: label, min, max, step, value, fmt(v) -> text, log (slider moves in decades) */
export function slider(o, change) {
  const id = 'c' + ++uid,
    to = v => (o.log ? Math.log10(v) : v),
    from = v => (o.log ? 10 ** v : v);
  const inp = h('input', { type: 'range', id, min: to(o.min), max: to(o.max), step: o.log ? o.step || 0.01 : o.step || 'any' });
  const out = h('output', { for: id }),
    root = h('div', { class: 'ctl' }, h('label', { for: id }, rich(o.label)), out, inp);
  if (o.note) root.append(h('span', { class: 'ctl-note' }, rich(o.note)));
  const show = () => {
    const t = (o.fmt || String)(from(+inp.value));
    out.replaceChildren(rich(t));
    inp.setAttribute('aria-valuetext', t.replace(/[_^]\{([^}]*)\}/g, ' $1'));
    inp.style.setProperty('--f', (inp.value - inp.min) / (inp.max - inp.min));
  };
  inp.value = to(o.value);
  show();
  inp.addEventListener('input', () => {
    show();
    change && change(api.value);
  });
  const api = {
    root,
    input: inp,
    get value() {
      return from(+inp.value);
    },
    set value(v) {
      inp.value = to(v);
      show();
    },
    set disabled(b) {
      inp.disabled = b;
      root.classList.toggle('off', b);
    },
  };
  return api;
}
/** A row of mutually exclusive buttons (radio group). items: [[value, label], ...] */
export function choice(o, change) {
  const name = 'g' + ++uid,
    root = h('fieldset', { class: 'choice' }, h('legend', {}, rich(o.label)));
  const row = h('div', { class: 'choice-row' });
  root.append(row);
  const ins = [];
  for (const [v, t] of o.items) {
    const id = 'c' + ++uid,
      i = h('input', { type: 'radio', name, id, value: v, onchange: () => change && change(v) });
    i.checked = v === o.value;
    ins.push([v, i]);
    row.append(i, h('label', { for: id }, rich(t)));
  }
  return {
    root,
    get value() {
      return (ins.find(([, i]) => i.checked) || [])[0];
    },
    set value(v) {
      ins.forEach(([q, i]) => {
        i.checked = q === v;
      });
    },
  };
}
export function toggle(label, value, change) {
  const id = 'c' + ++uid,
    i = h('input', { type: 'checkbox', id, role: 'switch', onchange: () => change && change(i.checked) });
  i.checked = value;
  return {
    root: h('div', { class: 'switch' }, i, h('label', { for: id }, rich(label))),
    get value() {
      return i.checked;
    },
    set value(b) {
      i.checked = b;
    },
  };
}
export const button = (label, fn, cls = '') => h('button', { type: 'button', class: ('btn ' + cls).trim(), onclick: fn }, rich(label));
/** A set of named values. set({key: text}) updates them. */
export function readouts(items) {
  const m = {},
    root = h('dl', { class: 'reads' });
  for (const [k, label] of items) {
    m[k] = h('dd');
    root.append(h('div', {}, h('dt', {}, rich(label)), m[k]));
  }
  return {
    root,
    set(o) {
      for (const k in o) if (m[k]) m[k].replaceChildren(rich(o[k]));
    },
  };
}
/** Scientific notation as text for rich(): 1.5e17 -> "1.5 × 10^{17}" */
export function sci(v, d = 1) {
  if (!isFinite(v)) return '–';
  if (v === 0) return '0';
  let e = Math.floor(Math.log10(Math.abs(v)) + 1e-12),
    m = v / 10 ** e;
  if (+Math.abs(m).toFixed(d) >= 10) {
    m /= 10;
    e++;
  }
  const s = m.toFixed(d).replace('-', '−');
  return e === 0 ? s : `${s} × 10^{${String(e).replace('-', '−')}}`;
}
export const num = (v, d = 2) => (Object.is(+v.toFixed(d), -0) ? 0 : v).toFixed(d).replace('-', '−');
/** Runs fn at most once per frame, with the latest call winning */
export function perFrame(fn) {
  let q = 0;
  return () => {
    if (!q)
      q = requestAnimationFrame(() => {
        q = 0;
        fn();
      });
  };
}
/** Builds a panel when it is about to scroll into view */
export function whenNear(el, fn) {
  const io = new IntersectionObserver(
    es => {
      if (es.some(e => e.isIntersecting)) {
        io.disconnect();
        fn(el);
      }
    },
    { rootMargin: '500px' },
  );
  io.observe(el);
}
