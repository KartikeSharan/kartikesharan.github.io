// Runs on every page: fine-line artwork, the two interactive panels and the solder mask picker.
import { watchArt, paint } from './art.js';

watchArt();

// The two panels that run in the browser. They are small, so they load straight away.
const PANELS = {
  link: async () => (await import('./labs/qam.js')).linkLab,
  qm: async () => (await import('./labs/qm.js')).qmLab,
};
document.querySelectorAll('[data-lab]').forEach(async el => {
  try {
    const build = await PANELS[el.dataset.lab]();
    el.replaceChildren();
    build(el);
  } catch (e) {
    el.textContent = 'This part didn’t load. Reload the page to try again.';
    throw e;
  }
  el.dataset.ready = '1';
});

// A project's drawing traces itself again when the mouse moves onto its tile.
document.querySelectorAll('.tile').forEach(tile =>
  tile.addEventListener('pointerenter', e => {
    const c = tile.querySelector('canvas');
    if (e.pointerType !== 'mouse' || !c.dataset.done) return;
    delete c.dataset.done;
    paint(c);
  }),
);

// The solder mask picker. The choice is remembered, and the 3D board listens for the 'mask' event.
const root = document.documentElement;
const swatches = [...document.querySelectorAll('.masks button')];
function showMask(name) {
  if (name === 'green') root.removeAttribute('data-mask');
  else root.setAttribute('data-mask', name);
  swatches.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mask === name)));
}
swatches.forEach(b =>
  b.addEventListener('click', () => {
    const name = b.dataset.mask;
    showMask(name);
    try {
      localStorage.setItem('mask', name);
    } catch {
      /* private window */
    }
    dispatchEvent(new CustomEvent('mask', { detail: name }));
  }),
);
showMask(root.getAttribute('data-mask') || 'green');
