"""Photographs the 3D board: wide pictures for people without 3D, one picture per part for phones, the map, and the link preview image.

Run from the repository root after changing the board or the cameras:  python3 tools/stills.py [name,name...]
It needs Playwright with Chromium. Names: the ids of the stops, m- names, map or og."""

import functools, http.server, io, math, os, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('STILLS', os.path.join(ROOT, 'assets/stills'))
ONLY = sys.argv[1].split(',') if len(sys.argv) > 1 else None

# Cameras for the phone pictures. x, y, z: the point looked at (mm). az, el: direction in degrees. d: distance.
# head: how far the light has run along the gold line. Dusk is 1 except for the opening picture.
PHONE = {
    'top': dict(x=-4, y=6, z=6, az=-22, el=46, d=770, head=0, dusk=0, plug=0),
    'next': dict(x=30, y=-93, z=3, az=20, el=38, d=158, head=244),
    'education': dict(x=112, y=-88, z=2, az=-28, el=36, d=118, head=326),
    'processor': dict(x=128, y=3, z=2, az=-24, el=46, d=118, head=396),
    'flight-controller': dict(x=35, y=2, z=10, az=-22, el=42, d=168, head=486),
    'drone-kit': dict(x=-52, y=2, z=10, az=20, el=42, d=178, head=566),
    'experience': dict(x=-126, y=-16, z=14, az=44, el=30, d=200, head=668),
    'lab': dict(x=-97, y=91, z=3, az=-4, el=56, d=124, head=880),
    'news': dict(x=0, y=97, z=5, az=-10, el=56, d=150, head=1012),
    'contact': dict(x=150, y=92, z=34, az=-30, el=24, d=250, head=1112),
}


def serve():
    quiet = type('H', (http.server.SimpleHTTPRequestHandler,), {'log_message': lambda *a: None})
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server.server_port


def wanted(name):
    return not ONLY or name in ONLY


with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    port = serve()

    def board(w, h, scale=1.0):
        """Opens the page with nothing showing but the board."""
        ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale)
        ctx.add_init_script("localStorage.setItem('view', '3d')")
        page = ctx.new_page()
        page.goto(f'http://127.0.0.1:{port}/index.html')
        page.wait_for_function("document.documentElement.classList.contains('live')", timeout=240000)
        page.add_style_tag(
            content='body>:not(#stage), #stage>picture {visibility: hidden !important} .home main * {visibility: hidden !important}'
        )
        return ctx, page

    def shoot(page, wait=2500):
        page.evaluate('board.snap()')
        page.wait_for_timeout(wait)
        for _ in range(3):
            page.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
        return Image.open(io.BytesIO(page.screenshot(type='png', timeout=240000))).convert('RGB')

    def pose(page, **k):
        page.evaluate('p => { board.pose = p }', {'ox': 0, 'dusk': 1, 'plug': 1, **k})

    def save(im, name, quality=76):
        im.save(os.path.join(OUT, name + '.webp'), quality=quality, method=6)
        print(name, im.size, flush=True)

    # one wide picture per stop, taken from where the page stops scrolling
    ids = [
        'top',
        'next',
        'education',
        'processor',
        'flight-controller',
        'drone-kit',
        'y2027',
        'y2026',
        'y2025',
        'y2024',
        'lab',
        'news',
        'chengdu',
        'contact',
    ]
    if any(wanted(i) for i in ids):
        ctx, page = board(1440, 900, 1.25)
        for i in filter(wanted, ids):
            page.evaluate(
                '''id => {
                    const r = document.getElementById(id).querySelector('.card, .hero-text').getBoundingClientRect();
                    scrollTo(0, id === 'top' ? 0 : Math.max(0, r.top + scrollY + Math.min(r.height, innerHeight * .8) / 2 - innerHeight / 2));
                }''',
                i,
            )
            save(shoot(page), i)
        ctx.close()

    if any(wanted('m-' + k) for k in PHONE):
        ctx, page = board(1200, 1000)
        for k, cam in PHONE.items():
            if wanted('m-' + k):
                pose(page, **cam)
                im = shoot(page, 6500 if k == 'news' else 2500)
                save(im.crop((0, 20, 1200, 980)) if k == 'top' else im.crop((0, 100, 1200, 900)), 'm-' + k)
        ctx.close()

    if wanted('map'):  # straight down through a long lens, then cut to the edges of the board (400 by 270 mm)
        ctx, page = board(1240, 860)
        page.evaluate('board.B.camera.fov = 8')
        pose(page, x=0, y=0, z=0, az=0, el=89.99, d=2130, head=1090, dusk=0.25)
        im = shoot(page, 6500)
        mm = 860 / (2 * 2130 * math.tan(math.radians(4)))  # pixels to a millimetre
        save(im.crop([round(v) for v in (620 - 200 * mm, 430 - 135 * mm, 620 + 200 * mm, 430 + 135 * mm)]), 'map', 80)
        ctx.close()

    if wanted('og'):
        ctx, page = board(1200, 630)
        pose(page, x=-86, y=-66, z=0, az=-15, el=40, d=268, head=0, dusk=0, plug=1)
        shoot(page).save(os.path.join(ROOT, 'assets/img/og.jpg'), quality=86)
        print('og', flush=True)
        ctx.close()
    browser.close()
