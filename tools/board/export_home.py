"""Write the two files the home page's 3D scene loads: the big board, and the two real boards plugged into it."""

import json, os, sys
from carrier import *
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from where import ASSETS, BOARDS, HERE

OUT = ASSETS + '/board/'
os.makedirs(OUT, exist_ok=True)


def font_poly(path, text, size, x=0, y=0, track=0):
    f = TTFont(path)
    gs = f.getGlyphSet()
    cm = f.getBestCmap()
    u = f['head'].unitsPerEm
    k = size / u
    geo = []
    X = x
    for ch in text:
        g = cm.get(ord(ch), '.notdef')
        pen = DecomposingRecordingPen(gs)
        gs[g].draw(pen)
        rings, cur = [], []
        for op, a in pen.value:
            if op == 'moveTo':
                cur = [a[0]]
            elif op == 'lineTo':
                cur.append(a[0])
            elif op == 'qCurveTo':
                pts = [cur[-1]] + list(a)
                on = [pts[0]]
                seg = []
                for i in range(1, len(pts) - 1):
                    c = pts[i]
                    e = pts[i + 1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
                    seg.append((on[-1], c, e))
                    on.append(e)
                for p0, c, e in seg:
                    for t in (0.2, 0.4, 0.6, 0.8, 1):
                        cur.append(
                            (
                                (1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * c[0] + t * t * e[0],
                                (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * c[1] + t * t * e[1],
                            )
                        )
            elif op == 'curveTo':
                p0 = cur[-1]
                c1, c2, e = a
                for t in (0.2, 0.4, 0.6, 0.8, 1):
                    cur.append(
                        tuple(
                            (1 - t) ** 3 * p0[i] + 3 * t * (1 - t) ** 2 * c1[i] + 3 * t * t * (1 - t) * c2[i] + t**3 * e[i] for i in (0, 1)
                        )
                    )
            elif op in ('closePath', 'endPath'):
                if len(cur) > 2:
                    rings.append(cur)
        P = None
        for r in sorted((Polygon(r).buffer(0) for r in rings), key=lambda p: -p.area):
            P = r if P is None else (P.difference(r) if P.contains(r.representative_point()) else P.union(r))
        if P is not None and not P.is_empty:
            geo.append(affinity.translate(affinity.scale(P, k, k, origin=(0, 0)), X, y))
        X += gs[g].width * k + track
    return unary_union(geo), X - x


C, M = build()
R = run_router(C)
P = Pack()
outline = box(-BW / 2 + 4, -BH / 2 + 4, BW / 2 - 4, BH / 2 - 4).buffer(4, 8).union(box(140.6, -142.4, 189.4, -130).buffer(0))
holes = unary_union([Point(x, y).buffer(1.7, 16) for x, y in M['holes']])
solid = outline.difference(holes)
P.mesh('base', *tri(solid))
P.meta['rings'] = [[[round(a, 2), round(b, 2)] for a, b in r.coords] for r in [solid.exterior] + list(solid.interiors)]
pour = (
    box(-BW / 2 + 5, -BH / 2 + 5, BW / 2 - 5, BH / 2 - 5)
    .buffer(4, 6)
    .difference(unary_union([Point(x, y).buffer(4.7, 16) for x, y in M['holes']]))
    .difference(box(146, 88, 196, 132).buffer(2))
)
P.mesh('pour', *tri(pour))
P.caps('trk', [t for t in C.tr if t[5] != 3] + R)
P.caps('via', C.vias)
P.mesh('pads', *tri(MultiPolygon([p for g in C.pads for p in (g.geoms if hasattr(g, 'geoms') else [g])])))
P.caps('silk', C.silk)
# journey line, with distance along it so the light can run down it
route = M['route']
L = 0
J = []
D = []
for r in route:
    for a, b in zip(r, r[1:]):
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        J.append((*a, *b, 1.0, 0))
        D.append((L, L + d))
        L += d
    L += 0
P.caps('jrn', J)
P.raw('jrn.d', np.array(D, np.float32).ravel())
P.meta['route'] = route
P.meta['routeLen'] = round(L, 2)
# name in silkscreen: one line for wide screens, two for narrow
f = ASSETS + '/fonts/routed-gothic-wide.woff2'
g, w = font_poly(f, 'Kartike Sharan', 21.5)
g = g.buffer(0.42, 4)
k = 146 / w
g = affinity.scale(g, k, k, origin=(0, 0))
P.mesh('name1', *tri(affinity.translate(g, -158, -98.6).simplify(0.02)))
a, wa = font_poly(f, 'Kartike', 18)
b, wb = font_poly(f, 'Sharan', 18)
g2 = unary_union([affinity.translate(a, 0, 21), b]).buffer(0.36, 4)
P.mesh('name2', *tri(affinity.translate(g2, -157, -102).simplify(0.02)))
P.meta['name1'] = [-158, round(-158 + 146, 1), -98.6]
P.meta['name2'] = [-157, round(-157 + max(wa, wb), 1), -102]
P.meta['parts'] = [[(round(v, 3) if isinstance(v, float) else v) for v in p] for p in C.parts]
# the processor's die: the course CPU, placed and routed
art = json.load(open(HERE + '/cpu_art.json'))
x0, x1, y0, y1 = 1.0, 10.3, 1.0, 11.2
S = 18.4 / max(x1 - x0, y1 - y0)
ox, oy = (x0 + x1) / 2, (y0 + y1) / 2
T = lambda x, y: ((x - ox) * S, (y - oy) * S)
lim = 9.2
dc = []
for l in art['lines']:
    q = [T(l[i], l[i + 1]) for i in range(1, len(l), 2)]
    for a, b in zip(q, q[1:]):
        a = (max(-lim, min(lim, a[0])), max(-lim, min(lim, a[1])))
        b = (max(-lim, min(lim, b[0])), max(-lim, min(lim, b[1])))
        if math.hypot(a[0] - b[0], a[1] - b[1]) > 0.02:
            dc.append((*a, *b, 0.035, l[0]))
P.caps('die', dc)
cells = []
for m, x, y, w, h in art['rects']:
    c = T(x + w / 2, y + h / 2)
    cells += [round(c[0] * 100), round(c[1] * 100), round(w * S * 100), round(h * S * 100), m]
P.raw('cells', np.array(cells, np.int16))
n = P.save(OUT + 'home.bin.gz')
print('home', n, os.path.getsize(OUT + 'home.bin.gz'), {k: v.shape for k, v in P.arr.items()}, 'route', L)

import modules as mo

for k, p in BOARDS.items():
    b, Q = mo.load(p)
    for a in list(Q.arr):
        if (
            a.split('.')[-1] in '1234b'
            and a[0] in 'tp'
            or a.startswith(('trk.1', 'trk.2', 'trk.3', 'trk.4', 'trk.b', 'pour.b', 'pour.2', 'padsb'))
        ):
            del Q.arr[a]
    Q.meta.pop('vias', None)
    n = Q.save(OUT + k + '.bin.gz')
    print(k, n, os.path.getsize(OUT + k + '.bin.gz'), list(Q.arr))
G = {}
for c in range(32, 127):
    st, w = glyph(chr(c))
    G[chr(c)] = [round(w * 100), *[[round(v * 100) for p in s for v in p] for s in st]]
json.dump(G, open(OUT + 'strokes.json', 'w'), separators=(',', ':'))
print('strokes', os.path.getsize(OUT + 'strokes.json'))
