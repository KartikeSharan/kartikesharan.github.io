"""Fine-line drawings for the tiles, each made from that project's own data. Output: small JSON polylines, 0..1000 wide."""

import json, math, os, sys
import numpy as np
import cv2
from where import ASSETS, BOARDS, HERE

OUT = ASSETS + '/art/'
os.makedirs(OUT, exist_ok=True)


def save(name, lines, w, h, x0=0, y0=0, dots=(), rects=()):
    """lines: (class, [(x,y)...]) with y up; scaled to 1000 units wide."""
    k = 1000 / w
    q = lambda p: [int(round((p[0] - x0) * k)), int(round((h - (p[1] - y0)) * k))]
    L = []
    for c, pts in lines:
        o = []
        for p in pts:
            a = q(p)
            if not o or a != o[-2:]:
                o += a
        if len(o) >= 4:
            L.append([c, *o])
    D = [[c, *q((x, y)), max(1, int(round(r * k)))] for c, x, y, r in dots]
    R = [[c, *q((x, y + hh)), int(round(ww * k)), int(round(hh * k))] for c, x, y, ww, hh in rects]
    json.dump(dict(w=1000, h=int(round(h * k)), l=L, d=D, r=R), open(OUT + name + '.json', 'w'), separators=(',', ':'))
    print(
        f'{name:10s} lines {len(L):5d} dots {len(D):4d} rects {len(R):4d}  {os.path.getsize(OUT+name+".json")/1024:.0f} KB  1000x{int(round(h*k))}'
    )


# 1. the processor: placed and routed by nextpnr
a = json.load(open(HERE + '/cpu_art.json'))
save(
    'cpu',
    [(l[0], [(l[i], l[i + 1]) for i in range(1, len(l), 2)]) for l in a['lines'] if max(l[1::2]) < 10.6 and max(l[2::2]) < 11.6],
    9.7,
    10.6,
    0.95,
    0.9,
    rects=a['rects'],
)

# 2, 3. the two real boards
import modules as mo


def board(name, path, layers):
    b, P = mo.load(path)
    W, H = P.meta['size']
    L, D, R = [], [], []
    for c, k in layers:
        for x1, y1, x2, y2, w, _ in P.arr.get(k, []):
            L.append((c, [(x1 / 100, y1 / 100), (x2 / 100, y2 / 100)]))
    # join segments that share an end so the pen strokes run on
    from collections import defaultdict

    J = []
    for c in sorted({c for c, _ in L}):
        seg = [p for q, p in L if q == c]
        ends = defaultdict(list)
        for i, p in enumerate(seg):
            for e in p:
                ends[(round(e[0], 2), round(e[1], 2))].append(i)
        used = set()
        for i, p in enumerate(seg):
            if i in used:
                continue
            used.add(i)
            ch = list(p)
            for side in (0, 1):
                while True:
                    e = ch[-1] if side else ch[0]
                    nx = [j for j in ends[(round(e[0], 2), round(e[1], 2))] if j not in used]
                    if not nx:
                        break
                    j = nx[0]
                    used.add(j)
                    a_, b_ = seg[j]
                    o = b_ if (round(a_[0], 2), round(a_[1], 2)) == (round(e[0], 2), round(e[1], 2)) else a_
                    ch = ch + [o] if side else [o] + ch
            J.append((c, ch))
    for r in P.meta['rings'][:1]:
        J.append((6, [tuple(p) for p in r]))
    if 'pour.f.v' in P.arr:
        from shapely.geometry import Polygon

        for l, pts, n in b.zones:
            if l == 'F.Cu':
                x0, y0, x1, y1 = b.bounds()
                cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
                g = Polygon([(p[0] - cx, cy - p[1]) for p in pts]).simplify(0.05)
                J.append((2, list(g.exterior.coords)))
    for f in b.fps:
        x0, y0, x1, y1 = b.bounds()
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        for p in f['pads']:
            w, h = p['size']
            r = p['rot'] % 180
            if 45 < r < 135:
                w, h = h, w
            x, y = p['at'][0] - cx, cy - p['at'][1]
            if p['type'] == 'np_thru_hole':
                continue
            (D.append((1, x, y, w / 2)) if p['shape'] == 'circle' else R.append((1, x - w / 2, y - h / 2, w, h)))
    for v in b.vias:
        x0, y0, x1, y1 = b.bounds()
        D.append((3, v['at'][0] - (x0 + x1) / 2, (y0 + y1) / 2 - v['at'][1], 0.22))
    save(name, J, W + 2, H + 2, -W / 2 - 1, -H / 2 - 1, D, R)


board('fc', BOARDS['fc'], [(0, 'trk.f'), (2, 'trk.1'), (4, 'trk.3'), (5, 'trk.4')])
board('kit', BOARDS['dk'], [(0, 'trk.f'), (4, 'trk.b')])

# 4. MOS band bending, from the lecture equations in my report: NA = 5e17, 1.5 nm oxide
kT, q, e0 = 0.0259, 1.602e-19, 8.854e-14
es, eo = 11.8 * e0, 3.9 * e0


def psi_s(VG, NA, xox, VFB, ni=1.08e10):
    Co = eo / xox
    phi = kT * math.log(NA / ni)
    g = math.sqrt(2 * q * es * NA) / Co
    f = (
        lambda s: VFB
        + s
        + math.copysign(
            g * math.sqrt(max(0, kT * math.exp(-s / kT) + s - kT + math.exp(-2 * phi / kT) * (kT * math.exp(min(s, 1.6) / kT) - s - kT))), s
        )
        - VG
    )
    lo, hi = -1.0, 1.6
    for _ in range(70):
        m = (lo + hi) / 2
        if f(m) > 0:
            hi = m
        else:
            lo = m
    return (lo + hi) / 2


NA = 5e17
phi = kT * math.log(NA / 1.08e10)
L = []
for i, VG in enumerate(np.linspace(-1.5, 1.1, 30)):
    s = psi_s(VG, NA, 1.5e-7, -0.98)
    W = math.sqrt(2 * es * max(s, 1e-3) / (q * NA)) * 1e7 if s > 0 else 3.0
    xs = np.linspace(0, 60, 70)
    bend = np.where(xs < W, s * (1 - xs / W) ** 2, 0) if s > 0 else s * np.exp(-xs / 2.2)
    for off, c in ((0.56, 0), (-0.56, 2), (0, 5)):
        L.append((c if i % 6 else c + (1 if c == 0 else 0), [(x, off - b_) for x, b_ in zip(xs, bend)]))
L += [
    (6, [(0, -2.0), (0, 1.9)]),
    (6, [(-5, -2.0), (-5, 1.9)]),
    (6, [(-5, 1.9), (0, 1.9)]),
    (6, [(-5, -2.0), (0, -2.0)]),
    (3, [(5, -phi), (60, -phi)]),
]
for VG in np.linspace(-1.5, 1.1, 14):
    L.append((3, [(-16, -phi - VG), (-5, -phi - VG)]))
save('devices', [(c, [(x, y * 18) for x, y in p]) for c, p in L], 76, 74, -16, -37)

# 5. eye diagram of the 64-QAM link: 8 levels, RRC transmit and receive filters, beta = 0.35
sps, beta, span = 24, 0.35, 10
t = np.arange(-span * sps, span * sps + 1) / sps
with np.errstate(divide='ignore', invalid='ignore'):
    h = (np.sin(np.pi * t * (1 - beta)) + 4 * beta * t * np.cos(np.pi * t * (1 + beta))) / (np.pi * t * (1 - (4 * beta * t) ** 2))
h[t == 0] = 1 - beta + 4 * beta / np.pi
s_ = np.isclose(abs(t), 1 / (4 * beta))
h[s_] = beta / np.sqrt(2) * ((1 + 2 / np.pi) * np.sin(np.pi / (4 * beta)) + (1 - 2 / np.pi) * np.cos(np.pi / (4 * beta)))
rng = np.random.default_rng(3014)
sy = rng.choice(np.arange(-7, 8, 2), 420)
up = np.zeros(len(sy) * sps)
up[::sps] = sy
rx = np.convolve(np.convolve(up, h), h) / np.sum(h**2)
d0 = 2 * span * sps
L = []
for i in range(20, 260):
    a_ = d0 + i * sps - sps
    seg = rx[a_ : a_ + 2 * sps + 1 : 2]
    L.append((0 if i % 5 else 1, [(k * 2 / sps, v) for k, v in enumerate(seg)]))
save('qam', [(c, [(x, y * 0.062) for x, y in p]) for c, p in L], 2, 1.24, 0, -0.62)


# 6. rover heading responses for a sweep of gains (my nine-state model, RK4 at 1 ms)
def rover(gc, ki, T, h=0.002, VT=0.92, rest=False):
    BS, JM, JW, KC, KD, KE, KH, KS, KT, KV, KY, Lm, R, RM, RW = (
        0.02,
        0.003,
        0.001,
        1.2,
        18.14,
        0.35,
        1.2,
        9.81,
        0.35,
        0.486,
        29.94,
        0.17,
        5.1,
        0.124,
        0.064,
    )
    VD, ref = 3.0, math.radians(55)
    w0 = 0 if rest else VD / KE
    x = np.array([0, w0, w0, 0, w0, w0, 0, 0.5, math.radians(-12), 0.0])
    x[9] = gc * (KC * ref - KH * x[8])

    def f(x):
        VL, VR, FL, FR = VD + x[9], VD - x[9], 2 * KT / RW * x[0], 2 * KT / RW * x[3]
        e = KC * ref - KH * x[8]
        return np.array(
            [
                (VL - R * x[0] - KE * x[1]) / Lm,
                (KT * x[0] - BS * (x[1] - x[2])) / JM,
                BS * (x[1] - x[2]) / JW,
                (VR - R * x[3] - KE * x[4]) / Lm,
                (KT * x[3] - BS * (x[4] - x[5])) / JM,
                BS * (x[4] - x[5]) / JW,
                KV / VT * (FL + FR) * x[6] - KS * x[6] + VT * x[7],
                KY * RM * (FL - FR) + KD * x[6] - VT * x[7],
                x[7],
                gc * (ki * e - KH * x[7]),
            ]
        )

    out = [math.degrees(x[8])]
    for _ in range(int(T / h)):
        k1 = f(x)
        k2 = f(x + h / 2 * k1)
        k3 = f(x + h / 2 * k2)
        k4 = f(x + h * k3)
        x = x + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
        out.append(math.degrees(x[8]))
    return np.array(out)


_c = rover(2.0, 0, 6)
print('check P gc=2: peak %.2f (report 85.21)' % _c.max(), 'at 6 s %.2f (69.51)' % _c[-1])
_c = rover(2.0, 0.9, 8)
print('check PI: peak %.2f (98.51) final %.2f (55.00)' % (_c.max(), _c[-1]))
L = []
for i, g in enumerate(np.linspace(0.6, 11, 30)):
    y = rover(g, 0, 4)[::8]
    L.append((0, [(k * 0.016, v / 125) for k, v in enumerate(y)]))
for i, k_ in enumerate(np.linspace(0.2, 3, 12)):
    y = rover(2.0, k_, 4)[::8]
    L.append((1 if abs(k_ - 0.9) < 0.14 else 2, [(k * 0.016, v / 125) for k, v in enumerate(y)]))
L.append((3, [(0, 55 / 125), (4, 55 / 125)]))
save('rover', [(c, [(x, y * 1.9) for x, y in p]) for c, p in L], 4, 2.35, 0, -0.3)

# 7. a six-variable Boolean cube: 64 minterms, joined where they differ by one bit
f = lambda i: (lambda x, y: (x, y))(
    sum(math.cos(math.pi * (k + 0.5) / 6) * (1 if i >> k & 1 else -1) for k in range(6)),
    sum(math.sin(math.pi * (k + 0.5) / 6) * (1 if i >> k & 1 else -1) for k in range(6)),
)
on = {i for i in range(64) if (i & 0b100100) == 0b100000 or (i & 0b001011) == 0b001010}
L = [(1 if i in on and i ^ (1 << k) in on else 6, [f(i), f(i ^ (1 << k))]) for i in range(64) for k in range(6) if i < i ^ (1 << k)]
P_ = [f(i) for i in range(64)]
xs = [p[0] for p in P_]
ys = [p[1] for p in P_]
save(
    'qm',
    L,
    max(xs) - min(xs) + 0.6,
    max(ys) - min(ys) + 0.6,
    min(xs) - 0.3,
    min(ys) - 0.3,
    [(1 if i in on else 6, *f(i), 0.075 if i in on else 0.045) for i in range(64)],
)


# 8. the logger's two buses: an I2C read of the TMP102 and an SPI read of the ADXL345
def dig(bits, y, x0=0, w=1, a=0.7, sl=0.08):
    p, x = [(x0, y + a * bits[0])], x0
    for i, b in enumerate(bits):
        if i and b != bits[i - 1]:
            p += [(x - sl, y + a * bits[i - 1]), (x + sl, y + a * b)]
        x += w
        p.append((x - sl if i + 1 < len(bits) and bits[i + 1] != b else x, y + a * b))
    return p


by = lambda v: [int(c) for c in f'{v:08b}']
sda = [1, 0] + by(0x91) + [0] + by(0x19) + [0] + by(0x40) + [1, 0, 1]
scl = [1, 1] + [0, 1] * 27 + [1, 1, 1]
cs = [1, 1] + [0] * 24 + [1, 1, 1]
mosi = [0, 0] + by(0xF2) + [0] * 16 + [0, 0, 0]
miso = [0, 0] + [0] * 8 + by(0x1C) + by(0xFF) + [0, 0, 0]
n = 30
L = []
rowsig = [
    (0, [b for b in sda for _ in (0, 1)][: 2 * n]),
    (2, scl[: 2 * n] + [1] * (2 * n - len(scl))),
    (4, [b for b in cs for _ in (0, 1)][: 2 * n]),
    (3, [0, 0, 0, 0] + [0, 1] * 24 + [0] * 8),
    (0, [b for b in mosi for _ in (0, 1)][: 2 * n]),
    (5, [b for b in miso for _ in (0, 1)][: 2 * n]),
]
for k in range(3):
    for i, (c, b) in enumerate(rowsig):
        b = b + [b[-1]] * (2 * n - len(b))
        L.append((c, [(x, y) for x, y in dig(b, 17 - (k * 6 + i) * 1.0, 0, 0.5)]))
for i in range(0, 31):
    L.append((6, [(i, -0.3), (i, 18)]))
save('logger', L, 30, 18.6, 0, -0.4)

# 9. pulse traces, stacked beat by beat
L = []
for r in range(26):
    xs = np.linspace(0, 6, 260)
    hr = 0.92 + 0.018 * r
    ph = (xs * hr + r * 0.13) % 1
    y = np.exp(-(((ph - 0.22) / 0.075) ** 2)) + 0.42 * np.exp(-(((ph - 0.47) / 0.09) ** 2)) + 0.12 * np.exp(-(((ph - 0.72) / 0.12) ** 2))
    L.append((1 if r % 6 == 0 else 0, list(zip(xs, (25 - r) * 0.16 + y * 0.62))))
save('pulse', L, 6, 4.8, 0, -0.1)

# 10. amplifier responses: gain and phase swept over bias, corners at 600 Hz and 330 kHz as measured
L = []
for i, g in enumerate(np.linspace(8, 67.5, 22)):
    F = np.logspace(1, 7.5, 140)
    fL, fH = 600 * (g / 67.5) ** 0.3, 330e3 * (67.5 / g) ** 0.55
    H = 20 * np.log10(g / np.sqrt(1 + (fL / F) ** 2) / np.sqrt(1 + (F / fH) ** 2))
    L.append((1 if i == 21 else 0, [(math.log10(f_), max(h_, -12) / 40) for f_, h_ in zip(F, H) if h_ > -12]))
    ph = np.degrees(np.arctan(fL / F) - np.arctan(F / fH))
    L.append((2, [(math.log10(f_), -1.0 + p_ / 240) for f_, p_ in zip(F, ph)]))
for d in range(1, 8):
    for m in range(1, 10):
        x = d + math.log10(m)
        if x <= 7.5:
            L.append((6, [(x, -1.42), (x, 1.0)]))
save('amps', L, 6.5, 2.46, 1, -1.44)

# 11. PWM at every duty cycle from 4 to 96 per cent
L = []
for r in range(24):
    du = (r + 1) / 25
    p = []
    for c in range(8):
        p += [(c, r), (c, r + 0.7), (c + du, r + 0.7), (c + du, r), (c + 1, r)]
    L.append((1 if r in (7, 17) else 0, p))
save('pwm', L, 8, 24 * 0.225, 0, 0) if False else save('pwm', [(c, [(x, y * 0.21) for x, y in p]) for c, p in L], 8, 5.1, 0, -0.05)

# 12. spectra: AM sidebands growing with depth, FM spreading with deviation
from math import factorial


def J(n_, x):
    return sum((-1) ** m * (x / 2) ** (2 * m + n_) / (factorial(m) * factorial(m + n_)) for m in range(26))


L = []
F = np.linspace(-9, 9, 420)
for r in range(24):
    b_ = r * 0.24
    y = np.zeros_like(F)
    for n_ in range(-9, 10):
        y += abs(J(abs(n_), b_)) * np.exp(-(((F - n_) / 0.09) ** 2))
    L.append((1 if r % 6 == 4 else 0, list(zip(F, (23 - r) * 0.2 + y * 1.25))))
save('spectrum', L, 18, 11.6, -9, -0.2) if False else save('spectrum', [(c, [(x, y * 1.6) for x, y in p]) for c, p in L], 18, 9.8, -9, -0.3)

# 13. one sine, sampled at a sweep of rates
L = []
xs = np.linspace(0, 1, 300)
L.append((6, []))
for r, fs in enumerate(range(6, 54, 2)):
    k = np.arange(0, fs + 1) / fs
    y = np.sin(2 * np.pi * 5 * k)
    L.append((1 if fs < 10 else 0, [(a_, (23 - r) * 0.32 + b_ * 0.42) for a_, b_ in zip(k, y)]))
save('sampling', [(c, [(x * 8, y * 0.58) for x, y in p]) for c, p in L if p], 8, 5.0, 0, -0.3)

# 14. ring counter: eight outputs, one hot, three revolutions
L = []
for r in range(8):
    L.append((1 if r == 0 else 0, dig([1 if i % 8 == r else 0 for i in range(26)], 8 - r, 0, 1, 0.7, 0.06)))
L.append((2, dig([0, 1] * 26, 9.1, 0, 0.5, 0.7, 0.04)))
for i in range(27):
    L.append((6, [(i, 0.8), (i, 10)]))
save('ring', L, 26, 16, 0, -2.6)

# 15. dice faces and their seven-LED pattern
L, D = [], []
pat = {1: [3], 2: [0, 6], 3: [0, 3, 6], 4: [0, 2, 4, 6], 5: [0, 2, 3, 4, 6], 6: [0, 1, 2, 4, 5, 6]}
pos = [(-0.6, 0.6), (-0.6, 0), (-0.6, -0.6), (0, 0), (0.6, 0.6), (0.6, 0), (0.6, -0.6)]
for gx_ in range(6):
    for gy_ in range(4):
        cx, cy = gx_ * 2.3, gy_ * 2.3
        n_ = (gx_ + gy_ * 2) % 6 + 1
        r = [
            (cx + x, cy + y)
            for x, y in ((-0.95, -1), (0.95, -1), (1, -0.95), (1, 0.95), (0.95, 1), (-0.95, 1), (-1, 0.95), (-1, -0.95), (-0.95, -1))
        ]
        L.append((6, r))
        for i, (x, y) in enumerate(pos):
            D.append((1 if i in pat[n_] else 6, cx + x, cy + y, 0.2 if i in pat[n_] else 0.1))
            L.append(
                (
                    0 if i in pat[n_] else 6,
                    [(cx + x + 0.28 * math.cos(k * math.pi / 9), cy + y + 0.28 * math.sin(k * math.pi / 9)) for k in range(19)],
                )
            )
        if gx_ < 5:
            L += [(2, [(cx + 1, cy + 0.45 * k), (cx + 1.3, cy + 0.45 * k)]) for k in (-1, 0, 1)]
        if gy_ < 3:
            L += [(2, [(cx + 0.45 * k, cy + 1), (cx + 0.45 * k, cy + 1.3)]) for k in (-1, 0, 1)]
save('dice', L, 13.7, 9.1, -1.1, -1.1, D)


# 16. the aircraft, traced from the CAD top and perspective views
def trace(path, x0=0, y0=0, s=1.0, cls=0):
    g = cv2.imread(path, 0)
    g = cv2.resize(g, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
    e = cv2.inRange(g, 0, 95)
    e = cv2.ximgproc.thinning(e) if hasattr(cv2, 'ximgproc') else cv2.Canny(g, 60, 160)
    cs, _ = cv2.findContours(e, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    o = []
    H = g.shape[0]
    for c in cs:
        if len(c) < 14:
            continue
        c = cv2.approxPolyDP(c, 1.1, False)[:, 0, :]
        o.append((cls, [(x0 + p[0] * s, y0 + (H - p[1]) * s) for p in c]))
    return o, g.shape[1] * s, H * s


V = os.environ.get('AIRCRAFT')  # a folder with the society's CAD views, which aren't in this repo
if V:
    o, w_, h_ = trace(V + '/aircraft-perspective.png')
    save('uas', o, w_ * 1.04, h_ * 1.06, -w_ * 0.02, -h_ * 0.03)
    o, w_, h_ = trace(V + '/aircraft-top-view.png')
    save('uas-top', o, w_ * 1.04, h_ * 1.06, -w_ * 0.02, -h_ * 0.03)
