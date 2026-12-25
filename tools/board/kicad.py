"""Small reader for .kicad_pcb files: footprints, pads, tracks, vias, zones, graphics."""

import math, re

TOK = re.compile(r'"(?:[^"\\]|\\.)*"|[()]|[^\s()"]+')


def parse(text):
    stack, cur = [], []
    for m in TOK.finditer(text):
        t = m.group()
        if t == '(':
            stack.append(cur)
            cur = []
        elif t == ')':
            done = cur
            cur = stack.pop()
            cur.append(done)
        elif t[0] == '"':
            cur.append(t[1:-1].replace('\\"', '"').replace('\\n', '\n').replace('\\\\', '\\'))
        else:
            cur.append(t)
    return cur[0]


def subs(n, k):
    return [c for c in n if isinstance(c, list) and c and c[0] == k]


def sub(n, k):
    for c in n:
        if isinstance(c, list) and c and c[0] == k:
            return c


def val(n, k, d=None):
    s = sub(n, k)
    return s[1] if s and len(s) > 1 else d


def xy(n, k='at'):
    s = sub(n, k)
    return (float(s[1]), float(s[2])) if s else None


def rot(n):
    s = sub(n, 'at')
    return float(s[3]) if s and len(s) > 3 and re.match(r'^-?[\d.]+$', s[3]) else 0.0


def xf(p, at, r):
    a = math.radians(-r)  # KiCad: positive angle is counter-clockwise, y points down
    c, s = math.cos(a), math.sin(a)
    return (at[0] + p[0] * c - p[1] * s, at[1] + p[0] * s + p[1] * c)


def arc_pts(a, m, b, step=12):
    ax, ay = a
    bx, by = m
    cx, cy = b
    d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
    if abs(d) < 1e-9:
        return [a, b]
    ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d
    uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d
    r = math.hypot(ax - ux, ay - uy)
    t0, tm, t1 = (math.atan2(p[1] - uy, p[0] - ux) for p in (a, m, b))

    def norm(x):
        while x < 0:
            x += 2 * math.pi
        while x >= 2 * math.pi:
            x -= 2 * math.pi
        return x

    ccw = norm(t1 - t0) > norm(tm - t0)
    sweep = norm(t1 - t0) if ccw else -norm(t0 - t1)
    n = max(2, int(abs(math.degrees(sweep)) / step) + 1)
    return [(ux + r * math.cos(t0 + sweep * i / n), uy + r * math.sin(t0 + sweep * i / n)) for i in range(n + 1)]


def stroke_w(n, d=0.12):
    s = sub(n, 'stroke')
    w = float(val(s, 'width', d)) if s else float(val(n, 'width', d))
    return w or d


def graphic(n, kind):
    """Return list of (polyline, width, filled) in local coordinates."""
    k = kind
    fill = val(n, 'fill') in ('solid', 'yes')
    if k == 'line':
        return [([xy(n, 'start'), xy(n, 'end')], stroke_w(n), False)]
    if k == 'rect':
        a, b = xy(n, 'start'), xy(n, 'end')
        return [([a, (b[0], a[1]), b, (a[0], b[1]), a], stroke_w(n), fill)]
    if k == 'circle':
        c, e = xy(n, 'center'), xy(n, 'end')
        r = math.hypot(e[0] - c[0], e[1] - c[1])
        N = 28
        return [
            (
                [(c[0] + r * math.cos(2 * math.pi * i / N), c[1] + r * math.sin(2 * math.pi * i / N)) for i in range(N + 1)],
                stroke_w(n),
                fill,
            )
        ]
    if k == 'arc':
        if sub(n, 'mid'):
            return [(arc_pts(xy(n, 'start'), xy(n, 'mid'), xy(n, 'end')), stroke_w(n), False)]
        return []
    if k == 'poly':
        pts = [(float(p[1]), float(p[2])) for p in sub(n, 'pts')[1:] if p[0] == 'xy']
        return [(pts + pts[:1], stroke_w(n, 0), fill or val(n, 'fill') is None)]
    return []


class Board:
    def __init__(self, path):
        r = parse(open(path, encoding='utf-8').read())
        self.thickness = float(val(sub(r, 'general'), 'thickness', 1.6))
        self.nets = {n[1]: n[2] for n in subs(r, 'net') if len(n) > 2}
        self.segs, self.vias, self.zones, self.gfx, self.texts, self.fps = [], [], [], [], [], []
        for s in subs(r, 'segment'):
            self.segs.append((xy(s, 'start'), xy(s, 'end'), float(val(s, 'width')), val(s, 'layer'), val(s, 'net')))
        for s in subs(r, 'arc'):
            p = arc_pts(xy(s, 'start'), xy(s, 'mid'), xy(s, 'end'))
            for a, b in zip(p, p[1:]):
                self.segs.append((a, b, float(val(s, 'width')), val(s, 'layer'), val(s, 'net')))
        for v in subs(r, 'via'):
            self.vias.append(
                dict(
                    at=xy(v),
                    size=float(val(v, 'size')),
                    drill=float(val(v, 'drill', 0.3)),
                    layers=sub(v, 'layers')[1:],
                    net=val(v, 'net'),
                    blind='blind' in v,
                )
            )
        for z in subs(r, 'zone'):
            for fp in subs(z, 'filled_polygon'):
                pts = [(float(p[1]), float(p[2])) for p in sub(fp, 'pts')[1:] if p[0] == 'xy']
                self.zones.append((val(fp, 'layer'), pts, val(z, 'net_name', '')))
        for c in r:
            if isinstance(c, list) and c and isinstance(c[0], str) and c[0].startswith('gr_'):
                k = c[0][3:]
                if k == 'text':
                    self.texts.append(dict(text=c[1], at=xy(c), rot=rot(c), layer=val(c, 'layer'), size=self._tsize(c)))
                else:
                    for pl, w, f in graphic(c, k):
                        self.gfx.append((val(c, 'layer'), pl, w, f))
        for f in subs(r, 'footprint') + subs(r, 'module'):
            self.fps.append(self._fp(f))

    @staticmethod
    def _tsize(n):
        e = sub(n, 'effects')
        f = sub(e, 'font') if e else None
        s = sub(f, 'size') if f else None
        t = float(val(f, 'thickness', 0.15)) if f else 0.15
        return (float(s[1]), float(s[2]), t) if s else (1.0, 1.0, 0.15)

    def _fp(self, f):
        at, r = xy(f), rot(f)
        o = dict(lib=f[1], at=at, rot=r, layer=val(f, 'layer'), pads=[], gfx=[], texts=[], ref='', value='', model='')
        for p in subs(f, 'property'):
            if p[1] == 'Reference':
                o['ref'] = p[2]
            if p[1] == 'Value':
                o['value'] = p[2]
            if p[1] in ('Reference',) and val(p, 'hide') != 'yes' and 'hide' not in p:
                o['texts'].append(dict(text=p[2], at=xf(xy(p), at, r), rot=rot(p), layer=val(p, 'layer'), size=self._tsize(p)))
        for t in subs(f, 'fp_text'):
            if t[1] == 'reference':
                o['ref'] = o['ref'] or t[2]
            if t[1] == 'value':
                o['value'] = o['value'] or t[2]
            if 'hide' in t or val(t, 'hide') == 'yes' or t[1] == 'value':
                continue
            txt = t[2].replace('%R', o['ref']).replace('${REFERENCE}', o['ref'])
            o['texts'].append(dict(text=txt, at=xf(xy(t), at, r), rot=rot(t), layer=val(t, 'layer'), size=self._tsize(t)))
        for c in f:
            if isinstance(c, list) and c and c[0] in ('fp_line', 'fp_rect', 'fp_circle', 'fp_arc', 'fp_poly'):
                for pl, w, fl in graphic(c, c[0][3:]):
                    o['gfx'].append((val(c, 'layer'), [xf(p, at, r) for p in pl], w, fl))
        for p in subs(f, 'pad'):
            s = sub(p, 'size')
            d = sub(p, 'drill')
            dr = None
            if d:
                nums = [float(x) for x in d[1:] if isinstance(x, str) and re.match(r'^[\d.]+$', x)]
                dr = (nums[0], nums[1] if len(nums) > 1 else nums[0]) if nums else None
            o['pads'].append(
                dict(
                    num=p[1],
                    type=p[2],
                    shape=p[3],
                    at=xf(xy(p), at, r),
                    rot=rot(p),
                    size=(float(s[1]), float(s[2])),
                    drill=dr,
                    layers=sub(p, 'layers')[1:],
                    rr=float(val(p, 'roundrect_rratio', 0.25)),
                    net=(sub(p, 'net') or [0, '', ''])[-1],
                )
            )
        m = sub(f, 'model')
        if m:
            o['model'] = m[1]
        return o

    def edge(self):
        return [(pl, w) for l, pl, w, f in self.gfx if l == 'Edge.Cuts'] + [
            (pl, w) for fp in self.fps for l, pl, w, f in fp['gfx'] if l == 'Edge.Cuts'
        ]

    def bounds(self):
        P = [p for pl, w in self.edge() for p in pl]
        return min(p[0] for p in P), min(p[1] for p in P), max(p[0] for p in P), max(p[1] for p in P)
