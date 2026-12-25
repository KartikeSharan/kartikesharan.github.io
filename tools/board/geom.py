"""Shared geometry helpers: stroke font, triangulation and a compact binary pack."""

import json, math, struct, gzip
from where import HERE
import numpy as np, mapbox_earcut as earcut
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box
from shapely.ops import polygonize, unary_union
from shapely import affinity

# ---------- KiCad's stroke font ----------
# font.json holds the letters of KiCad's Newstroke font (Vladimir Uryvaev and the KiCad developers, GPL-2.0-or-later)
FONT = {ord(c): g for c, g in json.load(open(HERE + '/font.json', encoding='utf-8')).items()}


def glyph(ch):
    s = FONT.get(ord(ch)) or FONT[0x3F]
    l, r = ord(s[0]) - 82, ord(s[1]) - 82
    strokes, cur = [], []
    for i in range(2, len(s) - 1, 2):
        if s[i] == ' ' and s[i + 1] == 'R':
            if cur:
                strokes.append(cur)
            cur = []
        else:
            cur.append(((ord(s[i]) - 82 - l) / 21, (ord(s[i + 1]) - 82 - 10) / 21))
    if cur:
        strokes.append(cur)
    return strokes, (r - l) / 21


def text_strokes(t, sx, sy=None, align='c'):
    """Polylines (y up) for text of height sy, centred on the origin."""
    sy = sy or sx
    x = 0
    out = []
    for ch in t:
        st, w = glyph(ch)
        for s in st:
            out.append([(x + p[0] * sx, -(p[1]) * sy) for p in s])
        x += w * sx
    ox = {'c': -x / 2, 'l': 0, 'r': -x}[align]
    return [[(p[0] + ox, p[1] - sy / 2) for p in s] for s in out], x


def place(polys, at, rot=0):
    a = math.radians(rot)
    c, s = math.cos(a), math.sin(a)
    return [[(at[0] + p[0] * c - p[1] * s, at[1] + p[0] * s + p[1] * c) for p in pl] for pl in polys]


# ---------- triangles ----------
def tri(g):
    """Triangulate a shapely (multi)polygon -> flat list of x,y per corner."""
    V, I = [], []
    gs = g.geoms if hasattr(g, 'geoms') else [g]
    for p in gs:
        if not isinstance(p, Polygon) or p.is_empty or p.area < 1e-5:
            continue
        rings = [np.asarray(p.exterior.coords)[:-1]] + [np.asarray(h.coords)[:-1] for h in p.interiors]
        rings = [r for r in rings if len(r) >= 3]
        v = np.vstack(rings).astype(np.float64)
        e = np.cumsum([len(r) for r in rings]).astype(np.uint32)
        idx = earcut.triangulate_float64(v, e)
        base = len(V)
        V.extend(map(tuple, v))
        I.extend(int(i) + base for i in idx)
    return V, I


class Pack:
    """x,y stored as int16 in 1/100 mm. Capsules: x1 y1 x2 y2 w(1/1000 mm) class."""

    def __init__(self):
        self.arr, self.meta = {}, {}

    def caps(self, name, items):
        a = np.array([[x1 * 100, y1 * 100, x2 * 100, y2 * 100, w * 1000, c] for x1, y1, x2, y2, w, c in items] or np.zeros((0, 6)))
        self.arr[name] = np.rint(a).astype(np.int16)

    def mesh(self, name, V, I):
        self.arr[name + '.v'] = np.rint(np.array(V or np.zeros((0, 2))) * 100).astype(np.int16)
        self.arr[name + '.i'] = np.array(I, dtype=np.uint32 if len(V) > 65535 else np.uint16)

    def raw(self, name, a):
        self.arr[name] = a

    def save(self, path):
        head, blob, off = dict(meta=self.meta, arrays={}), [], 0
        for k, a in self.arr.items():
            b = a.tobytes()
            pad = (-len(b)) % 4
            head['arrays'][k] = [
                off,
                int(a.size),
                {'int16': 'i2', 'uint16': 'u2', 'uint32': 'u4', 'uint8': 'u1', 'float32': 'f4'}[str(a.dtype)],
            ]
            blob.append(b + b'\0' * pad)
            off += len(b) + pad
        j = json.dumps(head, separators=(',', ':')).encode()
        j += b' ' * ((-len(j)) % 4)
        raw = struct.pack('<I', len(j)) + j + b''.join(blob)
        open(path, 'wb').write(gzip.compress(raw, 9, mtime=0))
        return len(raw)


def seg_caps(polys, w, cls=0):
    return [(a[0], a[1], b[0], b[1], w, cls) for pl in polys for a, b in zip(pl, pl[1:])] + [
        (pl[0][0], pl[0][1], pl[0][0], pl[0][1], w, cls) for pl in polys if len(pl) == 1
    ]
