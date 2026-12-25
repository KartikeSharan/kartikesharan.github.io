"""KiCad boards -> geometry for the 3D scene (y up, origin at the board centre, mm)."""

import math, sys, re
from geom import *
from kicad import Board


def rect(w, h):
    return box(-w / 2, -h / 2, w / 2, h / 2)


def pad_poly(p):
    w, h = p['size']
    s = p['shape']
    if s == 'circle':
        g = Point(0, 0).buffer(w / 2, 10)
    elif s == 'oval':
        g = (
            LineString([(-(w - h) / 2, 0), ((w - h) / 2, 0)]).buffer(h / 2, 8)
            if w > h
            else (LineString([(0, -(h - w) / 2), (0, (h - w) / 2)]).buffer(w / 2, 8) if h > w else Point(0, 0).buffer(w / 2, 10))
        )
    elif s == 'roundrect':
        r = min(w, h) * p['rr']
        g = rect(w - 2 * r, h - 2 * r).buffer(r, 4) if min(w, h) > 2 * r else rect(w * 0.999 - 2 * r, h * 0.999 - 2 * r).buffer(r, 4)
    else:
        g = rect(w, h)
    return g


def load(path):
    b = Board(path)
    x0, y0, x1, y1 = b.bounds()
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    T = lambda p: (p[0] - cx, cy - p[1])
    P = Pack()
    # outline
    ls = [LineString([T(p) for p in pl]) for pl, w in b.edge() if len(pl) > 1]
    polys = list(polygonize(unary_union([l.buffer(0) if False else l for l in ls])))
    if not polys:  # close small gaps between edge segments
        pts = [l for l in ls]
        polys = list(polygonize(unary_union([LineString([tuple(round(c, 2) for c in q) for q in l.coords]) for l in pts])))
    out = max(polys, key=lambda p: p.area) if polys else box(-(x1 - x0) / 2, -(y1 - y0) / 2, (x1 - x0) / 2, (y1 - y0) / 2)
    holes = [Point(T(p['at'])).buffer(max(p['drill']) / 2, 12) for f in b.fps for p in f['pads'] if p['drill'] and max(p['drill']) >= 0.8]
    solid = out.difference(unary_union(holes)) if holes else out
    P.mesh('base', *tri(solid))
    rings = [list(solid.exterior.coords)] + [list(h.coords) for h in solid.interiors]
    P.meta['rings'] = [[[round(x, 2), round(y, 2)] for x, y in r] for r in rings]
    P.meta['size'] = [round(x1 - x0, 2), round(y1 - y0, 2)]
    P.meta['t'] = b.thickness
    # copper
    layers = {'F.Cu': 'f', 'B.Cu': 'b', 'In1.Cu': '1', 'In2.Cu': '2', 'In3.Cu': '3', 'In4.Cu': '4'}
    for ln, k in layers.items():
        z = [Polygon([T(p) for p in pts]).buffer(0) for l, pts, n in b.zones if l == ln and len(pts) > 2]
        if z:
            P.mesh('pour.' + k, *tri(unary_union(z).simplify(0.01)))
        tr = [(*T(a), *T(c), w, 0) for a, c, w, l, n in b.segs if l == ln]
        if tr:
            P.caps('trk.' + k, tr)
        # copper pads on this layer
    fp = b.fps
    gold, goldb = [], []
    for f in fp:
        for p in f['pads']:
            L = ' '.join(p['layers'])
            g = affinity.translate(affinity.rotate(pad_poly(p), p['rot'], origin=(0, 0)), *T(p['at']))
            if p['drill'] and p['type'] != 'smd':
                g = g.difference(Point(T(p['at'])).buffer(max(p['drill']) / 2, 12))
            if p['type'] == 'np_thru_hole':
                continue
            if 'F.Mask' in L or '*.Mask' in L:
                gold.append(g)
            if 'B.Mask' in L or '*.Mask' in L:
                goldb.append(g)
    P.mesh('pads', *tri(MultiPolygon([p for g in gold for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.area > 1e-4])))
    if goldb:
        P.mesh('padsb', *tri(MultiPolygon([p for g in goldb for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.area > 1e-4])))
    via = [(*T(v['at']), *T(v['at']), v['size'], round(v['drill'] * 100)) for v in b.vias]
    P.caps('via', via)
    # how deep each via goes: down to the lowest layer with a track ending on it
    order = ['F.Cu', 'In1.Cu', 'In2.Cu', 'In3.Cu', 'In4.Cu', 'B.Cu']
    ends = {}
    for a, c, w, l, n in b.segs:
        for q in (a, c):
            ends.setdefault((round(q[0], 2), round(q[1], 2)), set()).add(l)

    def bottom(v):
        if not v['blind']:
            return v['layers'][-1]
        got = ends.get((round(v['at'][0], 2), round(v['at'][1], 2)), set()) | {v['layers'][-1]}
        if b.nets.get(v['net']) == 'GND':
            got |= {l for l, p, n in b.zones}
        return max(got, key=order.index)

    P.meta['vias'] = [
        [round(T(v['at'])[0], 2), round(T(v['at'])[1], 2), v['size'], v['drill'], 'F', bottom(v).split('.')[0]] for v in b.vias
    ]
    # silkscreen
    silk, fill = [], []

    def gfx(items):
        for l, pl, w, fl in items:
            if l not in ('F.SilkS', 'F.Silkscreen'):
                continue
            q = [T(p) for p in pl]
            if fl and len(q) > 3:
                fill.append(Polygon(q).buffer(0))
            if w:
                silk.extend(seg_caps([q], w))

    gfx([(l, pl, w, fl) for l, pl, w, fl in b.gfx])
    for f in fp:
        gfx(f['gfx'])
    texts = [t for f in fp for t in f['texts']] + b.texts
    for t in texts:
        if t['layer'] not in ('F.SilkS', 'F.Silkscreen'):
            continue
        if t['text'] in ('REF**', 'G***'):
            continue
        lines = t['text'].split('\n')
        sx, sy, th = t['size']
        for i, s in enumerate(lines):
            st, w = text_strokes(s, sx, sy)
            st = [[(p[0], p[1] + sy / 2 + sy * 0.0 - (i - (len(lines) - 1) / 2) * sy * 1.6) for p in q] for q in st]
            a = t['rot'] % 180
            a = a - 180 if a > 90 else a
            silk.extend(seg_caps(place(st, T(t['at']), a), th))
    P.caps('silk', silk)
    if fill:
        P.mesh('silkf', *tri(unary_union(fill)))
    parts = []
    for f in fp:
        x, y = T(f['at'])
        parts.append([f['lib'].split(':')[-1], round(x, 2), round(y, 2), f['rot'] % 360, f['ref'], f['value']])
    P.meta['parts'] = parts
    return b, P
