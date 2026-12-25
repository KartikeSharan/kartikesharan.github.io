// The home page. Phones and tablets held upright get a plain page with a picture beside each part.
// Wide screens also get the 3D board, which is only downloaded there.
import './pages.js';

const $ = q => document.querySelector(q);
const wide = matchMedia('(min-width: 960px) and (min-aspect-ratio: 1/1)'); // the same rule as in site.css

const stored = {
  get: k => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null; // private window
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private window */
    }
  },
};

// ---------- the 3D board
let started = false;
async function startBoard() {
  if (started || !wide.matches) return;
  started = true;
  try {
    const { start } = await import('./journey.js');
    $('#simple').checked = start(wide, stored.get('view'));
  } catch (e) {
    document.documentElement.classList.remove('at-top'); // the map stays hidden beside the opening text, so show it now
    throw e;
  }
}
startBoard();
wide.addEventListener('change', startBoard); // a tablet turned on its side
$('#simple').addEventListener('change', e => {
  stored.set('view', e.target.checked ? 'simple' : '3d');
  location.reload();
});

// ---------- the map opens from a button where there isn't room for it beside the cards
const map = $('.map');
const mapButton = $('.map-btn');
function openMap(open) {
  map.classList.toggle('open', open);
  mapButton.setAttribute('aria-expanded', String(open));
  mapButton.textContent = open ? 'Close map' : 'Map';
}
mapButton.addEventListener('click', () => openMap(!map.classList.contains('open')));
map.addEventListener('click', e => e.target.closest('a') && openMap(false));
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !map.classList.contains('open')) return;
  openMap(false);
  mapButton.focus();
});

// ---------- small screens: the first eight projects, then the rest on request
const list = $('.tiles');
const more = $('.more');
list.classList.add('short');
more.hidden = false;
more.addEventListener('click', () => {
  list.classList.remove('short');
  more.hidden = true;
  list.children[8].querySelector('a').focus({ preventScroll: true });
});

// ---------- small screens: the menu shows which section is being read (the 3D view does this for itself)
const nav = document.querySelectorAll('.chip nav a');
const reading = new Set();
const watcher = new IntersectionObserver(
  entries => {
    if (wide.matches) return;
    entries.forEach(e => reading[e.isIntersecting ? 'add' : 'delete'](e.target));
    const now = [...reading].map(el => el.dataset.nav);
    nav.forEach(a => (now.includes(a.dataset.nav) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  },
  { rootMargin: '-40% 0px -59% 0px' },
);
document.querySelectorAll('main [data-nav]').forEach(el => watcher.observe(el));
