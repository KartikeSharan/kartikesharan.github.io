// Runs on every page: fine-line artwork, interactive panels and the solder mask picker.
import { watchArt, paint } from './art.js';
import { whenNear } from './lib/ui.js';
const LABS = {
  junction: () => import('./labs/devices.js').then(m => m.junctionLab), mos: () => import('./labs/devices.js').then(m => m.mosLab), mosfet: () => import('./labs/devices.js').then(m => m.mosfetLab),
  link: () => import('./labs/qam.js').then(m => m.linkLab), qm: () => import('./labs/qm.js').then(m => m.qmLab), rover: () => import('./labs/rover.js').then(m => m.roverLab), cpu: () => import('./labs/cpu.js').then(m => m.cpuLab), xray: () => import('./xray.js').then(m => m.xray),
};
watchArt();
document.querySelectorAll('[data-lab]').forEach(el => whenNear(el, async () => { const f = await LABS[el.dataset.lab](); if (el.dataset.lab !== 'xray') el.replaceChildren(); await f(el); el.dataset.ready = '1'; }));
document.querySelectorAll('.tile').forEach(t => t.addEventListener('pointerenter', e => { const c = t.querySelector('canvas'); if (e.pointerType === 'mouse' && c && c.dataset.done) { delete c.dataset.done; paint(c); } }));
const root = document.documentElement, bs = [...document.querySelectorAll('.masks button')];
const show = m => { if (m === 'green') root.removeAttribute('data-mask'); else root.setAttribute('data-mask', m); bs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mask === m))); };
bs.forEach(b => b.addEventListener('click', () => { const m = b.dataset.mask; show(m); try { localStorage.setItem('mask', m); } catch { /* private window */ } dispatchEvent(new CustomEvent('mask', { detail: m })); })); show(root.getAttribute('data-mask') || 'green');
