// Steps a program through my revised RISC16 processor and lights up the blocks of the chip that are working.
import { h, button, perFrame } from '../lib/ui.js';
import { load } from '../art.js';
const START = `MOV R0, #0x35
MOV R1, #0x0F
MOV R2, R1
ADD R2, #0x21
ADD R0, R1
SUB R0, R2
AND R0, #0x0C
MOV R3, #0xA5
AND R3, R1
OR  R3, R0
SHL R3
SHR R1
SUB R1, R2
JMP 13`;
const CODE = { 'MOV#': 0, MOVR: 1, 'ADD#': 2, ADDR: 3, SUBR: 5, 'AND#': 6, ANDR: 7, ORR: 9, JMP: 10, SHL: 11, SHR: 12 }, hex = (v, n = 4) => v.toString(16).toUpperCase().padStart(n, '0');
/** one line of assembly -> 16-bit instruction: opcode, rd, rs, 8-bit immediate */
export function assemble(src) {
  const out = []; for (const [k, raw] of src.split('\n').entries()) {
    const t = raw.replace(/(\/\/|;).*$/, '').trim(); if (!t) continue; const bad = m => { throw new Error(`Line ${k + 1}: ${m}`); }, [op, ...rest] = t.toUpperCase().split(/[\s,]+/).filter(Boolean), reg = s => { const m = /^R([0-3])$/.exec(s || ''); return m ? +m[1] : null; }, val = s => { const v = Number(String(s).replace('#', '')); if (!Number.isInteger(v) || v < 0 || v > 255) bad('a number must be from 0 to 255'); return v; };
    if (op === 'JMP') { out.push({ w: 0xA000 | val(rest[0]), t }); continue; } const rd = reg(rest[0]); if (rd === null) bad(`${op} needs a register from R0 to R3`);
    if (op === 'SHL' || op === 'SHR') { out.push({ w: CODE[op] << 12 | rd << 10, t }); continue; } const rs = reg(rest[1]), key = op + (rs === null ? '#' : 'R'); if (rest[1] === undefined) bad(`${op} needs two operands`); if (CODE[key] === undefined) bad(`there is no instruction like “${t}”`); out.push({ w: CODE[key] << 12 | rd << 10 | (rs === null ? val(rest[1]) : rs << 8), t });
  } if (!out.length) throw new Error('The program is empty'); if (out.length > 256) throw new Error('The program is too long'); return out;
}
/** what an instruction does to the registers; the same reference model as my testbench */
export function step(m, w) { const op = w >> 12, d = w >> 10 & 3, s = w >> 8 & 3, i = w & 255, r = m.r.slice(); const f = { 0: i, 1: r[s], 2: r[d] + i, 3: r[d] + r[s], 5: r[d] - r[s], 6: r[d] & i, 7: r[d] & r[s], 9: r[d] | r[s], 11: r[d] << 1, 12: r[d] >> 1 }[op]; if (f !== undefined) r[d] = f & 0xFFFF; return { r, pc: op === 10 ? i : m.pc + 1, wrote: f !== undefined ? d : -1 }; }
const DOES = { 0: 'passes operand B through', 1: 'passes operand B through', 2: 'adds', 3: 'adds', 5: 'subtracts', 6: 'ANDs', 7: 'ANDs', 9: 'ORs', 11: 'shifts left', 12: 'shifts right' };
export function cpuLab(root) {
  let prog = assemble(START), m, w = 0, st = 0, timer = 0, old = null; const cv = h('canvas', { role: 'img', 'aria-label': 'The processor’s layout, with the active blocks lit' }), list = h('ol', { class: 'prog', tabindex: '0', 'aria-label': 'Program' }), regs = h('dl', { class: 'regs' }), fsm = h('ol', { class: 'fsm' }), say = h('p', { class: 'say', role: 'status' }), err = h('p', { class: 'err', role: 'alert', style: 'color:var(--bad);margin:6px 0 0' });
  const ST = ['Fetch', 'Decode', 'Execute', 'Write back'], run = button('Run', () => { if (timer) halt(); else { timer = setInterval(next, 420); run.textContent = 'Pause'; } }), halt = () => { clearInterval(timer); timer = 0; run.textContent = 'Run'; };
  const ta = h('textarea', { id: 'cpu-src', spellcheck: 'false', rows: '15', oninput: () => { try { prog = assemble(ta.value); err.textContent = ''; reset(); } catch (e) { err.textContent = e.message; } } }); ta.value = START;
  root.append(h('div', { class: 'lab-head' }, h('h3', { text: 'Run a program on it' }), h('p', { text: 'This follows the revised design one state at a time and lights up the part of the chip that is working. Change the program to try your own.' })), h('div', { class: 'btns' }, button('Next state', () => { halt(); next(); }, 'gold'), run, button('Start again', () => { halt(); reset(); })), h('div', { class: 'side' }, h('div', {}, fsm, regs, say, h('div', { class: 'stagebox', style: 'background:var(--deep)' }, cv)), h('div', {}, list, h('details', { style: 'margin-top:12px' }, h('summary', { text: 'Edit the program' }), h('div', { class: 'msg' }, h('label', { for: 'cpu-src', text: 'MOV, ADD and AND take a register or a number such as #0x35. SUB and OR take a register.' }), ta, err)))));
  function reset() { m = { r: [0, 0, 0, 0], pc: 0 }; old = null; st = 0; w = prog[0].w; show(); }
  function next() { if (st === 0) { w = (prog[m.pc] || { w: 0xF000 }).w; st = 1; } else if (st === 1) { const op = w >> 12; st = [0, 1, 2, 3, 5, 6, 7, 9, 10, 11, 12].includes(op) ? 2 : 0; if (!st) m = { ...m, pc: m.pc + 1 }; } else if (st === 2) { if (w >> 12 === 10) { const to = w & 255; if (to === m.pc) { halt(); say.textContent = 'The program has jumped to itself, which is how it stops.'; return; } m = step(m, w); st = 0; } else { old = m.r; m = { ...step(m, w), done: true }; st = 3; } } else { st = 0; } if (st === 0 && m.pc >= prog.length) { halt(); say.textContent = 'The program has run off its end. Start again to rerun it.'; show(true); return; } show(); }
  function show(keep) {
    const op = w >> 12, d = w >> 10 & 3, s = w >> 8 & 3, i = w & 255, at = st === 3 ? m.pc - 1 : m.pc, line = prog[Math.min(at, prog.length - 1)]; fsm.replaceChildren(...ST.map((t, k) => h('li', { class: k === st ? 'now' : '', 'aria-current': k === st ? 'step' : null, text: t }))); regs.replaceChildren(...m.r.map((v, k) => h('div', { class: st === 3 && k === m.wrote ? 'hit' : '' }, h('dt', { text: 'R' + k }), h('dd', { text: '0x' + hex(v) }))));
    list.replaceChildren(...prog.map((p, k) => h('li', { class: k === at ? 'now' : '' }, h('span', { text: k }), h('span', { text: hex(p.w) }), p.t))); const li = list.children[Math.min(at, prog.length - 1)]; if (li) list.scrollTop = Math.max(0, li.offsetTop - list.offsetTop - 110);
    const src = op === 11 || op === 12 ? '' : [1, 3, 5, 7, 9].includes(op) ? ` R${d} and R${s}` : op === 0 ? ` 0x${hex(i, 2)}` : ` R${d} and 0x${hex(i, 2)}`;
    if (!keep) say.textContent = st === 0 ? `The program counter points at instruction ${m.pc}, and the instruction register loads 0x${hex(prog[Math.min(m.pc, prog.length - 1)].w)}.` : st === 1 ? `The control unit reads opcode ${op.toString(2).padStart(4, '0')}: ${line.t}.` : st === 2 ? (op === 10 ? `The program counter is loaded with ${i}.` : `The multiplexer picks the operands and the ALU ${DOES[op]}${op === 0 ? '' : ''}${src || ` R${d} by one`}.`) : `R${m.wrote} takes the ALU’s result, 0x${hex(m.r[m.wrote])}${old && old[m.wrote] !== m.r[m.wrote] ? ` (it was 0x${hex(old[m.wrote])})` : ''}.`;
    paintChip();
  }
  const ON = () => [new Set([3, 4]), new Set([4, 5]), w >> 12 === 10 ? new Set([3, 5]) : new Set([0, 2, 1]), new Set([1, 5])][st], COL = ['#f0b84a', '#4fc39a', '#f0805a', '#5fb6e8', '#b98ae6', '#f2efe2', '#9fb2ac'], paintChip = perFrame(async () => {
    const a = await load('cpu'), W = cv.parentNode.clientWidth; if (!W) return; const dp = Math.min(devicePixelRatio || 1, 2), H = Math.round(Math.min(430, W * .8)), on = ON(); cv.width = W * dp; cv.height = H * dp; cv.style.height = H + 'px'; const g = cv.getContext('2d'), k = Math.min(cv.width / a.w, (cv.height - 26 * dp) / a.h) * .97, ox = (cv.width - a.w * k) / 2, oy = 8 * dp; g.lineCap = g.lineJoin = 'round';
    for (const pass of [0, 1]) { for (const [c, x, y, q, r] of a.r) { if (on.has(c) !== !!pass) continue; g.fillStyle = COL[c]; g.globalAlpha = pass ? .55 : .12; g.fillRect(ox + x * k, oy + y * k, q * k, r * k); } g.lineWidth = (pass ? 1.15 : .7) * dp; for (const l of a.l) { if (on.has(l[0]) !== !!pass) continue; g.globalAlpha = pass ? 1 : .2; g.strokeStyle = COL[l[0]]; g.beginPath(); g.moveTo(ox + l[1] * k, oy + l[2] * k); for (let i = 3; i < l.length; i += 2) g.lineTo(ox + l[i] * k, oy + l[i + 1] * k); g.stroke(); } }
    g.globalAlpha = 1; g.font = `${13 * dp}px "Atkinson Hyperlegible Next",sans-serif`; const N = ['ALU', 'registers', 'multiplexer', 'program counter', 'instruction register', 'control unit']; let x = 10 * dp; for (const c of on) { g.fillStyle = COL[c]; g.fillRect(x, cv.height - 16 * dp, 11 * dp, 4 * dp); g.fillStyle = '#f5f4eb'; g.fillText(N[c], x + 16 * dp, cv.height - 10 * dp); x += g.measureText(N[c]).width + 36 * dp; }
  });
  new ResizeObserver(paintChip).observe(cv.parentNode); reset();
}
