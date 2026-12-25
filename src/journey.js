// The 3D board behind the home page on wide screens: scrolling flies the camera round it and powers it up, one part at a time.
// If 3D isn't possible or wanted, the same journey is shown with still pictures.
const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const root = document.documentElement;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// One camera position per stop. t: the point looked at (mm). az, el: direction in degrees. d: distance.
// head: how far the light has run along the gold line. at: the part the card points to.
const SHOTS = {
  top: { t: [-112, -114, 0], az: -14, el: 38, d: 338, head: 0 },
  next: { t: [26, -84, 3], az: 20, el: 33, d: 176, head: 244, at: [25, -82, 6] },
  education: { t: [112, -86, 2], az: -30, el: 30, d: 128, head: 326, at: [112, -84, 4] },
  processor: { t: [128, 4, 2], az: -24, el: 44, d: 128, head: 396, at: [128, 4, 3] },
  'flight-controller': { t: [34, 4, 10], az: -22, el: 40, d: 176, head: 486, at: [47.7, -0.5, 11] },
  'drone-kit': { t: [-52, 4, 10], az: 20, el: 38, d: 184, head: 566, at: [-52, 22, 12] },
  y2027: { t: [-116, -14, 14], az: 40, el: 30, d: 190, head: 668, at: [-112, -28, 33] },
  y2026: { t: [-124, -10, 14], az: 47, el: 34, d: 182, head: 690, at: [-125, -28, 33] },
  y2025: { t: [-136, -6, 14], az: 54, el: 37, d: 176, head: 712, at: [-138, -28, 33] },
  y2024: { t: [-146, 0, 14], az: 62, el: 40, d: 172, head: 734, at: [-151, -28, 33] },
  lab: { t: [-108, 92, 4], az: 8, el: 38, d: 172, head: 880, at: [-99, 90, 3] },
  news: { t: [0, 97, 5], az: -14, el: 48, d: 172, head: 1012, at: [-39, 104, 7] },
  chengdu: { t: [4, 97, 5], az: 12, el: 56, d: 156, head: 1046, at: [39, 92, 7] },
  contact: { t: [138, 97, 34], az: -30, el: 21, d: 268, head: 1112, at: [166, 98, 50] },
};
// How far along the gold line each status light comes on.
const LAMPS = { S0: 4, S1: 232, S2: 318, S3: 390, fc: 474, dkD1: 548, dkD2: 554, dkD3: 560, S4: 1080 };

const stops = $$('.stop').map(el => ({ el, id: el.id, card: $('.card,.hero-text', el), shot: SHOTS[el.id], side: el.dataset.side }));
const sheets = $$('.cover');
const stage = $('#stage');
const canvas = $('#board');
const leaderLine = $('#lead');
const hero = $('.hero-text');
const zones = $$('.map a');
const nav = $$('.chip nav a');

let wide; // the media query that says the screen is wide enough
let mode = ''; // 'live' or 'stills'
let vw = 0;
let vh = 0;
let ranges = []; // for each stop, the scroll range over which its card holds the camera still

const pageTop = el => el.getBoundingClientRect().top + scrollY;

function layout() {
  vw = root.clientWidth;
  vh = innerHeight;
  ranges = stops.map((s, i) => {
    const a = pageTop(s.card);
    return i ? [a - vh * 0.6, a + s.card.offsetHeight - vh * 0.42] : [-1e9, vh * 0.16];
  });
  for (let i = 1; i < ranges.length; i++) {
    const before = ranges[i - 1];
    const here = ranges[i];
    // a sheet between two stops hides the board, so the camera waits until it has gone past
    const sheet = sheets.find(q => pageTop(q) > before[1] && pageTop(q) < here[0] + vh);
    if (sheet) before[1] = Math.max(before[1], pageTop(sheet) + sheet.offsetHeight - vh * 1.05);
    here[0] = Math.max(here[0], before[1] + 40);
    here[1] = Math.max(here[1], here[0] + 1);
  }
  const end = root.scrollHeight - vh;
  const last = ranges[ranges.length - 1];
  if (last[0] > end - 60) last[0] = Math.max(ranges[ranges.length - 2][1] + 40, end - 60);
}

// Which stop the page is at. Between two stops, t runs from 0 to 1. At a stop, u does.
function where(y) {
  let i = 0;
  while (i < ranges.length - 1 && y > ranges[i][1]) i++;
  if (i && y < ranges[i][0]) return { i: i - 1, j: i, t: (y - ranges[i - 1][1]) / (ranges[i][0] - ranges[i - 1][1]), u: 0 };
  const [a, b] = ranges[i];
  return { i, j: i, t: 0, u: i ? clamp((y - a) / (b - a), 0, 1) : clamp(y / Math.max(1, b), 0, 1) };
}

// Lights up the current place on the map and in the menu, and hides the map where it would be in the way.
let nowId = '';
function showPlace(id) {
  hero.style.opacity = 1 - smooth(vh * 0.08, vh * 0.3, scrollY);
  hero.style.visibility = scrollY > vh * 0.34 && !hero.contains(document.activeElement) ? 'hidden' : 'visible';
  root.classList.toggle('at-top', scrollY < vh * 0.22);
  const over = (q, a, b) => q.getBoundingClientRect().top < vh * a && q.getBoundingClientRect().bottom > vh * b;
  root.classList.toggle('covered', sheets.some(q => over(q, 0.7, 0.55)) || scrollY > root.scrollHeight - vh * 1.25);
  id = sheets.find(q => over(q, 0.5, 0.5))?.id || id;
  if (id === nowId) return;
  nowId = id;
  const mark = (a, on) => (on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  const place = document.getElementById(id)?.dataset;
  zones.forEach(a => mark(a, a.hash === '#' + (place?.zone || id)));
  nav.forEach(a => mark(a, place?.nav && a.dataset.nav === place.nav));
}

// ---------- still pictures: for reduced motion, data saver, no WebGL, slow machines or by choice
const shown = new Map();
let front = '';
function picture(id) {
  if (front === id) return;
  front = id;
  let im = shown.get(id);
  if (!im) {
    im = new Image();
    im.alt = '';
    im.decoding = 'async';
    im.src = `${stage.dataset.stills}${id}.webp`;
    stage.append(im);
    shown.set(id, im);
  }
  const reveal = () => front === id && shown.forEach((q, k) => q.classList.toggle('on', k === id));
  if (im.complete) reveal();
  else im.onload = reveal;
}

function stills() {
  mode = 'stills';
  root.classList.add('stills');
  root.classList.remove('live');
  leaderLine.style.opacity = 0;
  const cue = $('.cue');
  if (cue) cue.textContent = 'Scroll to follow the board';
  let waiting = 0;
  const draw = () => {
    waiting = 0;
    if (mode !== 'stills' || !wide.matches) return;
    const w = where(scrollY);
    const { id } = stops[w.t > 0.5 ? w.j : w.i];
    picture(id);
    showPlace(id);
  };
  const ask = () => (waiting ||= requestAnimationFrame(draw));
  addEventListener('scroll', ask, { passive: true });
  new ResizeObserver(() => {
    layout();
    ask();
  }).observe(document.body);
  addEventListener('resize', () => {
    layout();
    ask();
  });
  layout();
  draw();
}

// ---------- the live 3D board
async function live(patient) {
  mode = 'live';
  layout();
  const { createBoard } = await import('./scene.js');
  const small = navigator.maxTouchPoints > 1 && vw < 1100;
  const B = await createBoard({ canvas, base: stage.dataset.board, mobile: small, mask: root.getAttribute('data-mask') || 'green' });
  if (mode !== 'live') return;
  const T = B.THREE;
  const cam = B.camera;
  const colour = c => new T.Color(c);
  const day = { back: colour('#245b7e'), bench: colour('#245b7e') };
  const dusk = { back: colour('#0f2c40'), bench: colour('#17405a') };
  B.scene.background = new T.Color();
  const lines = B.bench.material.userData.lines;

  const cur = {}; // the camera and lights as drawn, always easing towards where the scroll position wants them
  let last = 0;
  let seen = 0;
  let busy = 0; // keep drawing until this time
  let dirty = true;
  let jump = false; // skip the easing once
  let running = true;
  let sharp = Math.min(devicePixelRatio || 1, 1.75);
  let slow = 0;
  let frames = 0;

  let drawn = '';
  const size = () => {
    if (!wide.matches) return;
    layout();
    const want = [vw, vh, sharp].join();
    if (want === drawn) return;
    drawn = want;
    B.renderer.setPixelRatio(sharp);
    B.renderer.setSize(vw, vh, false);
    cam.aspect = vw / vh;
    dirty = true;
  };
  size();
  addEventListener('resize', size);
  new ResizeObserver(() => {
    if (wide.matches) layout();
    dirty = true;
  }).observe(document.body);
  addEventListener('mask', e => {
    B.setMask(e.detail);
    B.renderer.shadowMap.needsUpdate = true;
    dirty = true;
  });

  // the camera, light and power for this scroll position
  function aim(w) {
    const from = stops[w.i];
    const to = stops[w.j];
    const [A, Z] = [from.shot, to.shot];
    const still = w.i === w.j;
    const e = ease(w.t);
    const drift = w.i ? 3 : 1.5; // a slow turn while a card is being read
    const far = Math.hypot(A.t[0] - Z.t[0], A.t[1] - Z.t[1]);
    const lift = Math.sin(Math.PI * e);
    // the board part sits in the middle of the space beside the card
    const aside = s => {
      if (s.id === 'top') return 0;
      const r = s.card.getBoundingClientRect();
      return (s.side === 'left' ? (r.right + vw) / 2 : r.left / 2) / vw - 0.5;
    };
    return {
      x: mix(A.t[0], Z.t[0], e),
      y: mix(A.t[1], Z.t[1], e),
      z: mix(A.t[2], Z.t[2], e),
      az: still ? A.az + (w.u - 0.5) * 2 * drift : mix(A.az + drift, Z.az - drift, e),
      el: mix(A.el, Z.el, e) + lift * Math.min(9, far * 0.06),
      d: Math.exp(mix(Math.log(A.d), Math.log(Z.d), e)) * (1 + lift * Math.min(0.55, 0.12 + far / 420)),
      head: mix(A.head, Z.head, smooth(0, 0.86, w.t)),
      ox: mix(aside(from), aside(to), e),
      dusk: w.i ? 1 : still ? 0 : smooth(0.05, 0.8, w.t),
      plug: smooth(0, 1, scrollY / (vh * 0.3)),
    };
  }

  // what the little display shows: a photo, or several in turn
  const lcd = document.createElement('canvas');
  lcd.width = 1024;
  lcd.height = 712;
  const ink = lcd.getContext('2d');
  const tex = new T.CanvasTexture(lcd);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const albums = JSON.parse(stage.dataset.screen || '{}');
  const photos = {};
  let lcdKey = '';
  const photo = src => {
    if (!photos[src]) {
      const im = (photos[src] = new Image());
      im.decoding = 'async';
      im.src = src;
      im.onload = () => {
        lcdKey = '';
        busy = performance.now() + 500;
      };
    }
    return photos[src];
  };
  function screen(id, now) {
    const album = albums[id];
    if (!album) return;
    const k = Math.floor(now / 3800) % album.length;
    const fade = album.length > 1 ? smooth(0.86, 1, (now % 3800) / 3800) : 0;
    const key = id + k + fade.toFixed(2);
    const next = album[(k + 1) % album.length];
    const first = photo(album[k][0]);
    const second = photo(next[0]);
    if (key === lcdKey || !first.complete) return;
    lcdKey = key;
    const cover = (im, alpha) => {
      if (!alpha || !im.complete || !im.naturalWidth) return;
      const s = Math.max(1024 / im.naturalWidth, 712 / im.naturalHeight);
      ink.globalAlpha = alpha;
      ink.drawImage(im, (1024 - im.naturalWidth * s) / 2, (712 - im.naturalHeight * s) * 0.4, im.naturalWidth * s, im.naturalHeight * s);
      ink.globalAlpha = 1;
    };
    ink.fillStyle = '#0a0d0f';
    ink.fillRect(0, 0, 1024, 712);
    cover(first, 1);
    cover(second, fade);
    ink.fillStyle = 'rgba(6,18,24,.74)';
    ink.fillRect(0, 628, 1024, 84);
    ink.fillStyle = '#f5f4eb';
    ink.font = '40px "Atkinson Hyperlegible Next",sans-serif';
    const right = id === 'chengdu';
    ink.textAlign = right ? 'right' : 'left';
    ink.fillText((fade > 0.5 ? next : album[k])[1], right ? 996 : 28, 683);
    tex.needsUpdate = true;
    if (B.lcdMat.map !== tex) {
      B.lcdMat.map = tex;
      B.lcdMat.color.set('#ffffff');
      B.lcdMat.needsUpdate = true;
    }
  }

  // a line from the card to its part, as on an assembly drawing
  const point = new T.Vector3();
  function leader(w) {
    const line = w.i === w.j && leaderPath(stops[w.i]);
    if (line) {
      $('path', leaderLine).setAttribute('d', line.d);
      $('circle', leaderLine).setAttribute('cx', line.x);
      $('circle', leaderLine).setAttribute('cy', line.y);
    }
    leaderLine.style.opacity = line ? 1 : 0;
  }
  function leaderPath({ shot, card, side }) {
    if (!shot.at) return null;
    point.set(...shot.at).project(cam);
    const x = ((point.x + 1) / 2) * vw;
    const y = ((1 - point.y) / 2) * vh;
    const r = card.getBoundingClientRect();
    const left = side === 'left';
    const startX = left ? r.right : r.left;
    const startY = clamp(y, Math.max(r.top + 40, 90), Math.min(r.bottom - 40, vh - 60));
    const cardGone = r.bottom < 120 || r.top > vh - 80;
    const partHidden = left ? x < startX + 24 || x > vw - 12 : x > startX - 24 || x < 12;
    if (cardGone || partHidden) return null;
    const bendX = startX + (left ? 1 : -1) * Math.max(14, Math.abs(x - startX) - Math.max(11, Math.abs(y - startY)));
    const length = Math.hypot(x - bendX, y - startY) || 1;
    const stop = 1 - 11 / length; // the line ends at the edge of the ring, which is 11 px in radius
    return { x, y, d: `M${startX} ${startY}H${bendX}L${bendX + (x - bendX) * stop} ${startY + (y - startY) * stop}` };
  }

  // power: the light runs along the gold line, and each part comes on as it goes past
  function power(c, now, k, w) {
    const plugged = c.plug > 0.985;
    B.flow.uHead.value = mix(B.flow.uHead.value, plugged ? Math.max(c.head, 14) : -20, k || (plugged ? 0.35 : 0.6));
    B.flow.uTime.value = now / 1000;
    const head = B.flow.uHead.value;
    const fade = (lamp, on, rate) => lamp && (lamp.material.opacity = mix(lamp.material.opacity, on, k || rate));
    for (const id in LAMPS) fade(B.lamps[id], head > LAMPS[id] ? 0.92 : 0, 0.16);
    const step = Math.floor(now / 260) % 8; // the ring counter: one lit LED running round eight
    for (let i = 0; i < 8; i++) fade(B.lamps['R' + i], head > 852 && i === step ? 1 : 0, 0.4);
    const chip = B.die.userData.u.uPow;
    chip.value = mix(chip.value, head > 392 ? 0.86 + 0.14 * Math.sin(now / 420) : 0, k || 0.06);
    const id = stops[w.t > 0.5 ? w.j : w.i].id;
    for (const year in B.bars) {
      fade(B.bars[year], 'y' + year === id ? 1 : 0, 0.12);
      B.bars[year].visible = B.bars[year].material.opacity > 0.01;
    }
    const china = stops[w.j].id === 'chengdu' || (stops[w.i].id === 'chengdu' && w.t < 0.5) || stops[w.i].id === 'contact';
    if (head > 960) screen(china ? 'chengdu' : 'news', now);
    B.waves.forEach((m, i) => {
      const p = (now / 2600 + i / 3) % 1;
      m.visible = head > 1095;
      m.scale.setScalar(4 + p * 74);
      m.material.opacity = (1 - p) * 0.75;
    });
  }

  function frame(now) {
    if (mode !== 'live') return;
    requestAnimationFrame(frame);
    if (!running || !wide.matches) {
      last = now;
      return;
    }
    const w = where(scrollY);
    const want = window.board.pose || aim(w);
    const sheet = sheets.find(q => {
      const r = q.getBoundingClientRect();
      return r.top <= 0 && r.bottom >= vh;
    });
    if (sheet) {
      // the board is completely hidden, so there is nothing to draw
      last = now;
      Object.assign(cur, want);
      dirty = true;
      showPlace(sheet.id);
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    const rate = 1 - Math.exp(-dt * 7.5);
    const fine = { ox: 0.002, dusk: 0.002, plug: 0.002, d: 0.3 };
    let motion = 0;
    for (const n in want) {
      cur[n] ??= want[n];
      const gap = want[n] - cur[n];
      cur[n] += gap * rate;
      motion = Math.max(motion, Math.abs(gap) / (fine[n] || 0.06));
    }
    const moving = motion > 1 || dirty || now < busy;
    if (now - last < 6 || (!moving && now - seen < 31)) return;
    const gap = now - seen;
    seen = last = now;
    dirty = false;
    const at = jump ? 1 : 0;
    jump = false;

    const c = cur;
    const el = (c.el * Math.PI) / 180;
    const az = (c.az * Math.PI) / 180;
    cam.position.set(c.x + c.d * Math.cos(el) * Math.sin(az), c.y - c.d * Math.cos(el) * Math.cos(az), c.z + c.d * Math.sin(el));
    cam.lookAt(c.x, c.y, c.z);
    cam.setViewOffset(vw, vh, -c.ox * vw, 0, vw, vh);
    cam.updateProjectionMatrix();
    B.scene.background.lerpColors(day.back, dusk.back, c.dusk);
    B.bench.material.color.lerpColors(day.bench, dusk.bench, c.dusk);
    B.key.intensity = mix(2.5, 1.15, c.dusk);
    B.hemi.intensity = mix(0.22, 0.12, c.dusk);
    B.scene.environmentIntensity = mix(1, 0.52, c.dusk);
    if (lines) lines.value = mix(0.07, 0.2, c.dusk);
    const usb = B.usbHome - (1 - c.plug) * 34;
    if (Math.abs(B.usb.position.x - usb) > 0.01) {
      B.usb.position.x = usb;
      B.renderer.shadowMap.needsUpdate = true;
    }
    power(c, now, at, w);
    B.renderer.render(B.scene, cam);
    leader(w);
    showPlace(stops[w.t > 0.5 ? w.j : w.i].id);
    root.classList.add('live');

    // too slow for this machine: draw fewer pixels, and if that isn't enough, use pictures
    if (patient || !moving || gap >= 400) return;
    slow = slow * 0.94 + gap * 0.06;
    if (++frames > 70 && slow > 27) {
      frames = 0;
      slow = 16;
      if (sharp > 0.8) {
        sharp = Math.max(0.75, sharp * 0.78);
        size();
      } else stills();
    }
  }
  document.addEventListener('visibilitychange', () => (running = !document.hidden));
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    stills();
  });
  // for the script that takes the still pictures: board.pose holds the camera where it is told
  window.board = {
    B,
    stops,
    where,
    pose: null,
    snap() {
      for (const k in cur) delete cur[k];
      jump = dirty = true;
    },
  };
  requestAnimationFrame(frame);
}

const canDraw3D = () => 'DecompressionStream' in window && !!document.createElement('canvas').getContext('webgl2');

// view: '3d' or 'simple' if the visitor has chosen one with the switch in the footer
export function start(query, view) {
  wide = query;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
  const flat = view === 'simple' || (view !== '3d' && calm) || !canDraw3D();
  if (flat) stills();
  else
    live(view === '3d').catch(e => {
      console.warn('3D view unavailable, showing pictures instead:', e);
      stills();
    });
  return flat;
}
