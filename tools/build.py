"""Builds the site: index.html, reports.html, 404.html and projects/*.html.

Run from the repository root:  python3 tools/build.py
The words are in tools/content.py. Everything this writes is plain HTML, so GitHub Pages serves it as it is.
"""

import html, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import content as T

ROOT = os.environ.get('SITE_ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://kartikesharan.github.io'
EMAIL, LINKEDIN, GITHUB = 'KartikeSharan07@gmail.com', 'https://www.linkedin.com/in/kartike-sharan/', 'https://github.com/KartikeSharan'
MASKS = [
    ('green', '#0f4a39', 'Green'),
    ('black', '#22262a', 'Black'),
    ('blue', '#123b7c', 'Blue'),
    ('purple', '#452472', 'Purple'),
    ('red', '#881a21', 'Red'),
]
VER = '20261229'  # change this with every publish, so that browsers fetch the new CSS and scripts
WIDE = '(min-width: 960px) and (min-aspect-ratio: 1/1)'  # where the 3D board is shown: the same rule is in home.css and home.js
NARROW = 'not all and ' + WIDE
BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='
ent = lambda s: ''.join(f'&#{ord(c)};' for c in s)  # writes the address as character codes, which puts off the simplest scrapers
attr = lambda s: html.escape(re.sub(r'<[^>]+>', '', s), quote=True)


class B:
    """Building blocks for the project pages."""

    def __init__(self, pre):
        self.pre = pre

    def size(self, name):
        p = os.path.join(ROOT, 'assets/img', name + '.webp')
        b = open(p, 'rb').read(64)
        if b[12:16] == b'VP8X':
            w, h = 1 + int.from_bytes(b[24:27], 'little'), 1 + int.from_bytes(b[27:30], 'little')
        elif b[12:16] == b'VP8L':
            v = int.from_bytes(b[21:25], 'little')
            w, h = (v & 0x3FFF) + 1, (v >> 14 & 0x3FFF) + 1
        else:
            w, h = int.from_bytes(b[26:28], 'little') & 0x3FFF, int.from_bytes(b[28:30], 'little') & 0x3FFF
        return w, h

    def fig(self, name, alt, cap, narrow=False, mid=False, dark=False, link=None):
        w, h = self.size(name)
        cls = 'fig' + (' narrow' if narrow else ' mid' if mid else '') + (' dark' if dark else '')
        im = f'<img src="{self.pre}assets/img/{name}.webp" alt="{attr(alt)}" width="{w}" height="{h}" loading="lazy" decoding="async">'
        return f'<figure class="{cls}"><a href="{self.pre}assets/img/{link or name}.webp">{im}</a><figcaption>{cap}</figcaption></figure>'

    def figs(self, *f):
        return '<div class="figs">' + ''.join(f) + '</div>'

    def layers(self, *items):
        def one(name, title, cap):
            w, h = self.size(name)
            im = f'<img src="{self.pre}assets/img/{name}.webp" alt="{title} copper" width="{w}" height="{h}" loading="lazy" decoding="async">'
            return f'<figure class="fig bare"><a href="{self.pre}assets/img/{name}.webp">{im}</a><figcaption><strong>{title}.</strong> {cap}</figcaption></figure>'

        return f'<div class="layers of{len(items)}">' + ''.join(one(*i) for i in items) + '</div>'

    def svg(self, name, cap, scroll=False):
        """A diagram, drawn into the page. If there is a -tall version, phones get that one."""

        def read(name):
            s = open(os.path.join(ROOT, 'assets/fig', name)).read()
            s = re.sub(r'<\?xml[^>]*>\s*|<!DOCTYPE[^>]*>\s*|<metadata>.*?</metadata>\s*', '', s, flags=re.S)
            for _ in range(2):
                s = re.sub(r'(<svg[^>]*?)\s(width|height)="[^"]*"', r'\1', s, count=1)
            return s.strip()

        tall = name.replace('.svg', '-tall.svg')
        extra = f'<div class="upright">{read(tall)}</div>' if os.path.exists(os.path.join(ROOT, 'assets/fig', tall)) else ''
        label = 'Waveform' if scroll else 'Diagram'
        swipe = '' if extra else ' <span class="swipe">Swipe it to see the rest.</span>'
        return f'<figure class="fig diagram"><div class="scroll" tabindex="0" role="group" aria-label="{label}">{read(name)}</div>{extra}<figcaption>{cap}{swipe}</figcaption></figure>'

    def lab(self, name, fallback, **data):
        return f'<div class="lab" data-lab="{name}"' + ''.join(f' data-{k}="{attr(v)}"' for k, v in data.items()) + f'><noscript>{fallback}</noscript></div>'

    def table(self, cap, head, rows):
        def cell(v, i):
            c = ' class="hot"' if v in ('Caught',) else ''
            return f'<td{c}>{v}</td>'

        return (
            f'<div class="table-wrap"><table class="data"><caption>{cap}</caption><thead><tr>'
            + ''.join(f'<th scope="col">{x}</th>' for x in head)
            + '</tr></thead><tbody>'
            + ''.join(
                (
                    f'<tr class="grp"><th scope="colgroup" colspan="{len(head)}">{r[0]}</th></tr>'
                    if len(r) == 1
                    else '<tr>' + ''.join(cell(v, i) for i, v in enumerate(r)) + '</tr>'
                )
                for r in rows
            )
            + '</tbody></table></div>'
        )

    def sec(self, title, *parts):
        return f'<section><h2>{title}</h2>' + ''.join(parts) + '</section>\n'

    def prose(self, t):
        return f'<div class="prose">{t}</div>'

    def side(self, a, b):
        return f'<div class="side">{a}{b}</div>'

    def note(self, t):
        return f'<section><div class="note">{t}</div></section>'

    def pdf(self, k):
        r = next(q for q in T.REPORTS if q[0] == k)
        return (f'{r[1]} (PDF)', f'{self.pre}assets/reports/{k}.pdf')


def head(title, desc, pre, path, cls='', image='assets/img/og.jpg', extra='', css=()):
    return f'''<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{attr(desc)}">
<meta name="author" content="Kartike Sharan">
<meta name="theme-color" content="#0a3a2d">
<link rel="canonical" href="{SITE}/{path}">
<meta property="og:type" content="website">
<meta property="og:title" content="{attr(title)}">
<meta property="og:description" content="{attr(desc)}">
<meta property="og:url" content="{SITE}/{path}">
<meta property="og:image" content="{SITE}/{image}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{pre}favicon.svg" type="image/svg+xml">
<link rel="preload" href="{pre}assets/fonts/atkinson-next.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="{pre}assets/fonts/routed-gothic.woff2" as="font" type="font/woff2" crossorigin>
{extra}{''.join(f'<link rel="stylesheet" href="{pre}assets/css/{c}.css?v={VER}">' + chr(10) for c in ('site', *css))}<script>try{{var m=matchMedia('(min-width:960px)').matches&&localStorage.getItem('mask');if(/^(black|blue|purple|red)$/.test(m))document.documentElement.setAttribute('data-mask',m)}}catch(e){{}}{"document.documentElement.classList.add('at-top')" if cls == 'home' else ''}</script>
</head>
<body class="{cls}">
<a class="skip" href="#main">Skip to content</a>
'''


def chip(pre, now='', home=False):
    h = '' if home else f'{pre or "./"}'
    links = [
        *([('map', 'Map', '#map')] if home else []),  # only on narrow screens: wide ones have the map in the corner
        ('projects', 'Projects', f'{h}#projects'),
        ('experience', 'Experience', f'{h}#experience'),
        ('reports', 'Reports', f'{pre}reports.html'),
        ('contact', 'Contact', f'{h}#contact'),
    ]
    name = f'<a class="chip-name" href="{"#top" if home else h}">Kartike Sharan</a>'
    return (
        f'<header class="chip">{name}<nav aria-label="Main">'
        + ''.join(f'<a href="{u}" data-nav="{k}"{" aria-current=page" if k == now else ""}>{t}</a>' for k, t, u in links)
        + '</nav></header>\n'
    )


def pads(extra='', cls='on-board'):
    return f'<p class="pads {cls}"><a class="pad" href="mailto:{ent(EMAIL)}">Email</a><a class="pad" href="{LINKEDIN}" rel="me">LinkedIn</a><a class="pad" href="{GITHUB}" rel="me">GitHub</a>{extra}</p>'


def foot(pre, home=False):
    sw = ''.join(
        f'<button type="button" data-mask="{k}" style="--sw:{c}" aria-pressed="false" aria-label="{n}" title="{n}"></button>'
        for k, c, n in MASKS
    )
    simple = (
        '<p class="switch"><input type="checkbox" role="switch" id="simple"><label for="simple">Simple view (pictures in place of the 3D board)</label></p>'
        if home
        else ''
    )
    about = (
        'The big board is a design made up for this site. The two boards plugged into it are real, built from my KiCad files. The pattern on the processor is real too: it’s the 16-bit CPU from my course, placed and routed.'
        if home
        else f'Questions about anything here? <a href="mailto:{ent(EMAIL)}">Email me</a>.'
    )
    return f'''<footer class="foot cover-foot"><div class="foot-in"><div><p>{about}</p><p>Set in Routed Gothic and Atkinson Hyperlegible. Last updated December 2026.</p>{simple}</div><fieldset class="masks"><legend>Solder mask colour</legend><div>{sw}</div></fieldset></div></footer>
<script type="module" src="{pre}assets/js/{"home" if home else "pages"}.js?v={VER}"></script>
</body>
</html>
'''


def tile(p, pre, cls=''):
    t = f'<span class="try">{p["tiletry"]}</span>' if p.get('tiletry') else ''
    return f'<li class="{cls}"><a class="tile" href="{pre}projects/{p["slug"]}.html"><canvas data-art="{p["art"]}" aria-hidden="true"{p.get("artopt", "")}></canvas><span class="tile-b"><h3>{p["title"]}</h3><p>{p["tile"]}</p>{t}</span></a></li>'.replace(
        '<span class="tile-b">', '<div class="tile-b">'
    ).replace(
        '</span></a>', '</div></a>'
    )


def project_page(P, i):
    p = P[i]
    pre = '../'
    prev, nxt = P[i - 1], P[(i + 1) % len(P)]
    facts = ''.join(f'<div><dt>{k}</dt><dd>{v}</dd></div>' for k, v in p['facts'])
    links = ''.join(f'<a class="pad line" href="{u}">{t}</a>' for t, u in p['links'])
    return (
        head(f'{p["title"]}: Kartike Sharan', p['desc'], pre, f'projects/{p["slug"]}.html')
        + chip(pre, 'projects')
        + f'''<div class="banner"><canvas data-art="{p["art"]}" data-at="{p.get("at", ".85 .5")}" aria-hidden="true"></canvas><div class="banner-in"><h1>{p["title"]}</h1><p class="lead">{p["lead"]}</p></div></div>
<main id="main" class="sheet doc"><dl class="facts">{facts}</dl>
{p["body"]}
{f'<p class="pads" style="margin-top:44px">{links}</p>' if links else ''}</main>
<nav class="ends" aria-label="More projects"><a href="{prev["slug"]}.html"><span>Previous</span>{prev["title"]}</a><a href="{nxt["slug"]}.html"><span>Next</span>{nxt["title"]}</a></nav>
'''
        + foot(pre)
    )


def reports_page(P):
    slugs = {p['slug']: p['title'] for p in P}
    rows = ''
    for k, title, course, when, n, what, proj in T.REPORTS:
        size = os.path.getsize(os.path.join(ROOT, 'assets/reports', k + '.pdf')) / 1e6
        more = f' <a href="projects/{proj}.html">See the project: {slugs[proj]}</a>' if proj else ''
        rows += f'<li class="report"><a class="front" href="assets/reports/{k}.pdf" tabindex="-1" aria-hidden="true"><img src="assets/img/covers/{k}.webp" alt="" width="444" height="590" loading="lazy" decoding="async"></a><div><h3><a href="assets/reports/{k}.pdf">{title}</a></h3><p class="meta">{course}, {when}. {n} pages, {size:.1f} MB PDF.</p><p>{what}{more}</p></div></li>\n'
    return (
        head(
            'Lab reports: Kartike Sharan',
            'Twelve lab and assignment reports from my electronics degree, as I submitted them.',
            '',
            'reports.html',
        )
        + chip('', 'reports')
        + f'''<div class="banner"><canvas data-art="amps" aria-hidden="true"></canvas><div class="banner-in"><h1>Lab reports</h1><p class="lead">Twelve lab and assignment reports, as I submitted them. Only my student number, email address and lecturers’ names have been taken out.</p></div></div>
<main id="main" class="sheet doc"><ul class="reports" style="margin-top:0">{rows}</ul></main>
'''
        + foot('')
    )


def board_map():
    """The map: the board seen from above, divided into named areas. Each area is x0, y0, x1, y1 in mm from the middle of the board."""
    areas = [
        ('top', 'Start', -200, -135, -12, -72),
        ('next', 'Raspberry Pi', -12, -135, 78, -72),
        ('education', 'Education', 78, -135, 200, -72),
        ('skills', 'Skills', -92, -72, 200, -42),
        ('projects', 'Projects', -92, -42, 200, 62),
        ('experience', 'Experience', -200, -72, -92, 62),
        ('lab', 'Lab reports', -200, 62, -45, 135),
        ('news', 'Newsletter', -45, 98.5, 54, 135),
        ('chengdu', 'China', -45, 62, 54, 98.5),
        ('contact', 'Contact', 54, 62, 200, 135),
    ]
    links = ''.join(
        f'<a href="#{k}" style="left:{(x0+200)/4:g}%;top:{(135-y1)/2.7:.2f}%;width:{(x1-x0)/4:g}%;height:{(y1-y0)/2.7:.2f}%"><span>{t}</span></a>'
        for k, t, x0, y0, x1, y1 in areas
    )
    return f'''<nav class="map" id="map" data-nav="map" aria-labelledby="map-t"><h2 id="map-t">Map of the board</h2><p>Each part of the board is a section of this page. Pick one to jump to it.</p>
<div class="map-b"><img src="assets/stills/map.webp" alt="" width="1200" height="810" loading="lazy" decoding="async">{links}</div></nav>
<button class="map-btn" type="button" aria-expanded="false" aria-controls="map">Map</button>
'''


def part(name, alt='', w=1200, h=800, first=False):
    """A picture of one part of the board, for narrow screens. Wide ones show the 3D board, so they are given an empty image."""
    load = 'fetchpriority="high"' if first else 'loading="lazy"'
    return f'<picture class="part"><source media="{NARROW}" srcset="assets/stills/m-{name}.webp"><img src="{BLANK}" alt="{attr(alt)}" width="{w}" height="{h}" {load} decoding="async"></picture>'


def home(P):
    by = {p['slug']: p for p in P}
    jobs = lambda J: ''.join(
        f'<li><h4>{r}</h4><p class="job-at">{o}<span>{w}</span></p><ul>' + ''.join(f'<li>{x}</li>' for x in L) + '</ul></li>'
        for r, o, w, L in J
    )
    years = ''.join(
        f'<section class="stop" id="y{y}" data-side="{"right" if i % 2 == 0 else "left"}" data-nav="experience" data-zone="experience"><div class="card"><h3 class="year">{y}</h3><p class="year-t">{t}</p><ul class="jobs">{jobs(J)}</ul></div></section>\n'
        for i, (y, t, J) in enumerate(T.YEARS)
    )
    ytiles = ''.join(
        f'<li><a class="ytile" href="#y{y}"><canvas data-art="cpu" data-zoom="{z}" data-at="{at}" aria-hidden="true"></canvas><span>{y}</span></a></li>'
        for (y, _, _), z, at in zip(T.YEARS, (2.6, 2.1, 2.4, 3), ('.1 .16', '.52 .5', '.9 .34', '.3 .92'))
    )
    order = {
        'w6': ['radio-link', 'logic-minimiser'],
        '': ['flight-controller', 'risc16-cpu', 'semiconductor-devices', 'drone-kit', 'uas-aircraft', 'rover-control'],
        'w3': [
            'cold-chain-logger',
            'amplifiers',
            'line-following-robot',
            'heart-rate-monitor',
            'stm32-labs',
            'signal-processing',
            'ring-counter',
            'year1-pcbs',
        ],
    }
    tiles = ''.join(tile(by[k], '', size) for size in order for k in order[size])
    assert tiles.count('<li') == len(P)
    grades = ''.join(
        f'<table class="data grade"><caption>{c}</caption><thead><tr><th scope="col">Module</th><th scope="col">Credits</th><th scope="col">Grade</th></tr></thead><tbody>'
        + ''.join(f'<tr><td>{m}</td><td>{k}</td><td>{g}</td></tr>' for m, k, g in R)
        + '</tbody></table>'
        for c, R in T.GRADES
    )
    bom = ''.join(f'<tr><td>{i+1}</td><th scope="row">{a}</th><td>{b}</td></tr>' for i, (a, b) in enumerate(T.SKILLS))
    reps = ''.join(
        f'<li><a href="assets/reports/{k}.pdf">{t}</a><span>{c.split(",")[0]}</span></li>'
        for k, t, c, *_ in [
            r
            for r in T.REPORTS
            if r[0] in ('electronic-devices', 'channel-simulation', 'eye-diagrams', 'rover-control-part-2', 'analogue-circuits')
        ]
    )
    screen = {
        'news': [['assets/img/kartike.webp', 'In the December newsletter']],
        'chengdu': [
            ['assets/img/china-campus.webp', 'The UESTC campus, Chengdu'],
            ['assets/img/china-park.webp', 'People’s Park, Chengdu'],
            ['assets/img/china-bridge.webp', 'Dujiangyan at night'],
            ['assets/img/china-chongqing.webp', 'Chongqing at night'],
            ['assets/img/china-chongqing-bridge.webp', 'Chongqing at night'],
        ],
    }
    desc = 'Kartike Sharan, a third-year Electronics and Electrical Engineering student at the University of Glasgow: circuit boards, firmware and digital logic, with projects you can run in the browser.'
    extra = ''.join(
        f'<link rel="preload" as="image" href="assets/stills/{n}.webp" media="{m}" fetchpriority="high">\n'
        for n, m in (('top', WIDE), ('m-top', NARROW))
    )
    return (
        head('Kartike Sharan: electronics, embedded systems and digital design', desc, '', '', 'home', extra=extra, css=['home'])
        + chip('', home=True)
        + f'''<div id="stage" aria-hidden="true" data-board="assets/board/" data-stills="assets/stills/" data-screen="{attr(json.dumps(screen, ensure_ascii=False))}"><picture><source media="{WIDE}" srcset="assets/stills/top.webp"><img class="poster" src="{BLANK}" alt=""></picture><canvas id="board"></canvas></div>
<svg id="lead" aria-hidden="true"><path/><circle r="11"/></svg>
<main id="main">
<section class="stop hero" id="top">{part('top', h=960, first=True)}<div class="hero-text on-board"><h1>Kartike Sharan</h1>
<p class="big">I design circuit boards, write firmware and build digital logic.</p>
<div><p>I’m a third-year Electronics and Electrical Engineering student at the University of Glasgow. Next summer I’m joining Raspberry Pi’s Applications team in Cambridge.</p>
{pads()}
<p class="cue">Scroll to plug in the board</p></div></div></section>
{board_map()}
<section class="stop" id="next" data-side="left">{part("next")}<div class="card"><h2>Raspberry Pi, summer 2027</h2>
<p>I’m joining Raspberry Pi in Cambridge for a summer internship with the Applications team. It comes with a two-year UKESF Scholarship. The UK Electronics Skills Foundation is a charity that connects electronics students with the companies that need them.</p>
<h3>Until then</h3>
<ul><li>Vice President of Glasgow University Drones, building an <a href="projects/uas-aircraft.html">aircraft for the 2027 UAS Challenge</a>.</li><li>Leading a six-person team on a <a href="projects/line-following-robot.html">line-following robot</a>.</li><li>Speaking up for third-year electronics students as their representative.</li></ul></div></section>

<section class="stop" id="education" data-side="right">{part("education")}<div class="card"><h2>Education</h2>
<h3>University of Glasgow</h3><p>BEng (Hons) Electronics and Electrical Engineering, 2024 to 2028. Third year, expected First Class. I averaged 20 out of 22 in the first semester of second year.</p>
<h3>UESTC, Chengdu</h3><p>An exchange semester from February to July 2026, in the first group Glasgow sent there. It was funded by a China Link Scholarship. I got 82% in Embedded Processors.</p>
<h3>Belmont House School</h3><p>Advanced Highers in Mathematics (A) and Physics (B), and six Highers at A to B.</p>
<h3>Awards</h3><p>Engineering Excellence List (2025), China Link Scholarship (2026), Passant Cup for Mathematics (2024), UKMT Best in School (2023). I represented Scotland at chess in 2020.</p>
<details><summary>Module grades</summary><p>Glasgow grades run from A1, the highest, down to A5, then B1, B2 and so on. A1 to A5 are all A grades.</p>{grades}<p><strong>This year:</strong> {", ".join(T.YEAR3[:-1])} and {T.YEAR3[-1]}.</p></details>
<p class="quiet">I speak English, Hindi, Nepali and Urdu, and some Punjabi.</p></div></section>

<section class="stop" id="processor" data-side="left" data-nav="projects" data-zone="projects">{part("processor", "The processor chip, with its layout lit up")}<div class="card"><h2>The chip is a real processor</h2>
<p>The pattern on it is RISC16, the 16-bit Verilog processor I worked on during my semester in Chengdu, placed and routed for a small FPGA.</p>
<p>I wrote its ALU and test program on the course’s framework. A review afterwards found seven problems, and the revised version has a testbench that catches every bug put into it.</p>
<p class="pads"><a class="pad" href="projects/risc16-cpu.html">See the processor</a></p></div></section>

<section class="stop" id="flight-controller" data-side="right" data-nav="projects" data-zone="projects">{part("flight-controller", "The flight controller plugged into the big board")}<div class="card"><h2>A six-layer flight controller</h2>
<p>This board is real, built from my KiCad file. I laid it out for a drone start-up, around a processor whose 169 balls sit half a millimetre apart. It took 154 blind vias to get the signals out.</p>
<p class="pads"><a class="pad" href="projects/flight-controller.html">See all six layers</a></p></div></section>

<section class="stop" id="drone-kit" data-side="left" data-nav="projects" data-zone="projects">{part("drone-kit", "The drone kit’s board plugged into the big board")}<div class="card"><h2>A drone for schools</h2>
<p>I proposed a drone that pupils could build and program without a soldering iron, and designed its electronics. The society is now moving it to through-hole parts, so our own first-years can build it too.</p>
<p class="pads"><a class="pad" href="projects/drone-kit.html">See the drone kit</a></p></div></section>

<section class="cover tiles-cover" id="projects" data-nav="projects"><div class="cover-in"><h2>Projects</h2><p class="cover-lead">The first two run in your browser. The drawings come from the projects themselves, like the processor’s layout and the radio link’s eye diagram.</p><ul class="tiles">{tiles}</ul><button class="pad more" type="button" hidden>Show all {len(P)} projects</button></div></section>

<section class="ybar" id="experience" data-nav="experience">{part("experience")}<div class="card wide"><h2>Experience</h2><p class="board-only">The four memory sticks are the last four years. Pick one, or keep scrolling.</p><ul class="ytiles board-only">{ytiles}</ul></div></section>
{years}
<section class="cover bom-cover" id="skills"><div class="cover-in"><h2>Skills</h2><p class="cover-lead">Written as a bill of materials, with where I’ve used each one.</p><div class="table-wrap"><table class="bom"><thead><tr><th scope="col">Item</th><th scope="col">Part</th><th scope="col">Where I’ve used it</th></tr></thead><tbody>{bom}</tbody></table></div></div></section>

<section class="stop" id="lab" data-side="right" data-nav="reports">{part("lab")}<div class="card"><h2>Lab reports</h2>
<p>I’ve put my lab reports online as I submitted them. These five are a good start.</p><ul class="replist">{reps}</ul>
<p class="pads"><a class="pad" href="reports.html">All twelve reports</a></p><p class="quiet">The eight red LEDs on the board are running the <a href="projects/ring-counter.html">ring counter</a> from second year.</p></div></section>

<section class="stop" id="news" data-side="left">{part("news", "Kartike, as pictured in the newsletter")}<div class="card"><h2>In the School newsletter</h2>
<p>The James Watt School of Engineering’s December 2026 newsletter ran a story about me, with my surname spelt “Shoran”.</p>
<p>In second year I visited Howden through the Engineer Your Future programme, for a factory tour, a CV review and a mock interview. A few days later I had my interview for the Sellafield placement, and many of the questions were similar. I used the feedback to fix my weaker answers, and got the place.</p>
<p>I’ve taken part in this year’s practice interviews too, and I’d tell any student to do the same.</p></div></section>

<section class="stop" id="chengdu" data-side="right">{part("chengdu", "A red bridge and city towers over a river at night")}<div class="card"><h2>A semester in Chengdu</h2>
<p>I spent the second half of second year at UESTC, studying embedded processors, digital logic, analogue circuits and electromagnetism, and learning some Chinese. People there helped me with everything from translation to errands, so I now help exchange students who come to Glasgow.</p>
<div class="photos"><img src="assets/img/china-bridge.webp" alt="A lit covered bridge over turquoise water at night" width="1000" height="1778" loading="lazy" decoding="async"><img src="assets/img/china-chongqing-bridge.webp" alt="A red bridge and city towers over a river at night" width="1500" height="1125" loading="lazy" decoding="async"><img src="assets/img/china-park.webp" alt="A wet path under paper lanterns" width="800" height="1067" loading="lazy" decoding="async"></div>
<p class="quiet">Dujiangyan, Chongqing and People’s Park in Chengdu.</p></div></section>

<section class="stop" id="contact" data-side="left" data-nav="contact">{part("contact")}<div class="card"><h2>Get in touch</h2>
<p>Email is the quickest way to reach me. I’m always happy to talk about circuit boards, FPGAs and control.</p>{pads(cls="")}</div></section>
</main>
'''
        + foot('', True)
    )


def moved(to, title):
    return f'<!doctype html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">\n<title>{title}</title>\n<link rel="canonical" href="{SITE}/projects/{to}.html">\n<meta http-equiv="refresh" content="0; url={to}.html">\n</head>\n<body><p>This page has moved to <a href="{to}.html">{title}</a>.</p></body>\n</html>\n'


def main():
    os.makedirs(os.path.join(ROOT, 'projects'), exist_ok=True)
    P = T.pages(B('../'))
    w = lambda f, s: open(os.path.join(ROOT, f), 'w', encoding='utf-8').write(s)
    w('index.html', home(P))
    w('reports.html', reports_page(P))
    for i, p in enumerate(P):
        w(f'projects/{p["slug"]}.html', project_page(P, i))
    w('projects/tcad-pn-junction.html', moved('semiconductor-devices', 'Simulating semiconductor devices'))
    w(
        '404.html',
        head('Page not found: Kartike Sharan', 'This page does not exist.', '/', '404.html')
        + chip('/')
        + '<div class="banner"><canvas data-art="fc" aria-hidden="true"></canvas><div class="banner-in"><h1>Open circuit</h1><p class="lead">There’s no page at this address. The link may be out of date, but everything starts from the <a href="/" style="color:#ffd98c">home page</a>.</p></div></div><main id="main"></main>\n'
        + foot('/'),
    )
    urls = [''] + ['reports.html'] + [f'projects/{p["slug"]}.html' for p in P]
    w(
        'sitemap.xml',
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + ''.join(f'  <url><loc>{SITE}/{u}</loc></url>\n' for u in urls)
        + '</urlset>\n',
    )
    print('built', len(P) + 4, 'pages')


if __name__ == '__main__':
    main()
