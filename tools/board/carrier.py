"""The big board the site is laid out on: parts, silkscreen, buses and routed nets (mm, y up)."""

import math, random, subprocess, os, tempfile
from geom import *

random.seed(2027)
BW, BH = 400, 270
RES = 0.4
GW, GH = int(BW / RES) + 12, int(BH / RES) + 12
gx = lambda x: int(round((x + BW / 2) / RES)) + 6
gy = lambda y: int(round((y + BH / 2) / RES)) + 6
ux = lambda i: (i - 6) * RES - BW / 2
uy = lambda j: (j - 6) * RES - BH / 2


class Carrier:
    def __init__(s):
        s.tr, s.wide, s.pads, s.silk, s.vias, s.parts, s.nets, s.rects = [], [], [], [], [], [], [], []
        s.blk = np.zeros((GH, GW), np.uint8)
        s.pour = []
        s.nopour = []
        s.ref = {}

    # ---- bookkeeping
    def block(s, x0, y0, x1, y1, m=0.4):
        s.blk[max(0, gy(y0 - m)) : gy(y1 + m) + 1, max(0, gx(x0 - m)) : gx(x1 + m) + 1] = 1

    def free(s, x0, y0, x1, y1, m=0.5):
        if x0 < -BW / 2 + 4 or x1 > BW / 2 - 4 or y0 < -BH / 2 + 4 or y1 > BH / 2 - 4:
            return False
        return not s.blk[gy(y0 - m) : gy(y1 + m) + 1, gx(x0 - m) : gx(x1 + m) + 1].any()

    def pad(s, x, y, w, h, rot=0, r=0.12, block=True):
        rr = min(w, h) * r
        g = affinity.translate(
            affinity.rotate(
                box(-w / 2 + rr, -h / 2 + rr, w / 2 - rr, h / 2 - rr).buffer(rr, 3) if rr > 0.01 else box(-w / 2, -h / 2, w / 2, h / 2),
                rot,
                origin=(0, 0),
            ),
            x,
            y,
        )
        s.pads.append(g)
        if block:
            b = g.bounds
            s.block(*b, m=0.12)

    def line(s, pts, w=0.18):
        s.silk += seg_caps([pts], w)

    def text(s, t, x, y, h=1.4, rot=0, w=None, align='c'):
        st, _ = text_strokes(t, h * 0.92, h, align)
        s.silk += seg_caps(place(st, (x, y), rot), w or h * 0.13)

    def via(s, x, y, d=0.7, block=True):
        s.vias.append((x, y, x, y, d, 0))
        if block:
            s.block(x - d / 2, y - d / 2, x + d / 2, y + d / 2, 0.2)

    def trace(s, pts, w=0.35, block=True, cls=0):
        for a, b in zip(pts, pts[1:]):
            s.tr.append((*a, *b, w, cls))
            if block:
                n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / RES * 1.5))
                r = max(1, int((w / 2 + 0.35) / RES))
                for i in range(n + 1):
                    X, Y = gx(a[0] + (b[0] - a[0]) * i / n), gy(a[1] + (b[1] - a[1]) * i / n)
                    s.blk[Y - r : Y + r + 1, X - r : X + r + 1] = 1

    def net(s, a, b, w=0.3, mg=60):
        s.nets.append((a, b, w, mg))

    # ---- parts
    KS = {
        '0402': (1, 0.5, 0.5),
        '0603': (1.6, 0.8, 0.8),
        '0805': (2, 1.25, 1.2),
        '1206': (3.2, 1.6, 1.5),
        '1812': (4.5, 3.2, 1.6),
        '2512': (6.3, 3.2, 0.6),
    }

    def chip(s, t, k, x, y, rot=0, ref=None, sk=True):
        l, w, h = s.KS[k]
        a = math.radians(rot)
        c, d = math.cos(a), math.sin(a)
        if t == 'r':
            h = min(h, 0.55)
        P = []
        for q in (-1, 1):
            px, py = x + q * c * l * 0.48, y + q * d * l * 0.48
            s.pad(px, py, l * 0.42, w * 1.12, rot)
            P.append((px, py))
        s.parts.append([t, round(x, 2), round(y, 2), rot % 360, l, w, h])
        if sk and k != '0402':
            for q in (-1, 1):
                e = w * 0.5 + 0.32
                s.line(
                    [
                        (x - c * l * 0.16 - d * e * q, y - d * l * 0.16 + c * e * q),
                        (x + c * l * 0.16 - d * e * q, y + d * l * 0.16 + c * e * q),
                    ],
                    0.13,
                )
        e = max(l, w) / 2 + 0.2
        s.block(
            x - abs(c) * l / 2 - abs(d) * w / 2,
            y - abs(d) * l / 2 - abs(c) * w / 2,
            x + abs(c) * l / 2 + abs(d) * w / 2,
            y + abs(d) * l / 2 + abs(c) * w / 2,
        )
        if ref:
            s.text(
                ref,
                x - d * (w / 2 + 1.3) if abs(d) > 0.5 else x,
                y + (w / 2 + 1.25 if abs(d) < 0.5 else 0),
                0.95,
                0 if abs(d) < 0.5 else 90,
            )
        return P

    def gull(s, ref, x, y, n, pitch, bw, bl, rot=0, sides=2, h=1.2, mark='', lead=1.0, silk=True):
        """bw: body width across the leads, bl: body length along them (2 sided); square for 4 sided."""
        a = math.radians(rot)
        c, d = math.cos(a), math.sin(a)
        R = lambda p: (x + p[0] * c - p[1] * d, y + p[0] * d + p[1] * c)
        pins = []
        for sd in range(sides):
            q = math.radians(180 * sd if sides == 2 else 90 * sd)
            cq, sq = math.cos(q), math.sin(q)
            off = (bw if sides == 2 or sd % 2 == 0 else bl) / 2 + lead * 0.62
            for i in range(n):
                t = (i - (n - 1) / 2) * pitch
                p = (off * cq - t * sq, off * sq + t * cq)
                g = R(p)
                s.pad(*g, lead * 1.15, pitch * 0.55, rot + math.degrees(q))
                pins.append((*g, math.degrees(q) + rot))
        s.parts.append(['gull', round(x, 2), round(y, 2), rot % 360, bw, bl, h, n, pitch, sides, lead, mark])
        W, L = bw / 2 + (lead * 1.3), bl / 2 + (lead * 1.3 if sides == 4 else 0.4)
        s.block(*box_rot(x, y, W, L, rot))
        if silk:
            e = 0.3
            if sides == 2:
                for q in (-1, 1):
                    s.line([R((-bw / 2 + e, q * (bl / 2 + 0.35))), R((bw / 2 - e, q * (bl / 2 + 0.35)))])
            else:
                for qx, qy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    X, Y = qx * (bw / 2 + 0.25), qy * (bl / 2 + 0.25)
                    s.line([R((X, Y - qy * 1.4)), R((X, Y)), R((X - qx * 1.4, Y))])
            dot = R((-bw / 2 - lead * 1.4 if sides == 2 else -bw / 2 - 0.9, bl / 2 + 0.7))
            s.silk.append((*dot, *dot, 0.5, 0))
            tx, ty = R((0, bl / 2 + (1.6 if sides == 2 else lead * 1.4 + 1.2)))
            s.text(ref, tx, ty, 1.15, 0 if abs(d) < 0.5 else 90)
        return pins

    def qfn(s, ref, x, y, n, pitch, b, mark='', rot=0, h=0.85):
        pins = []
        for sd in range(4):
            q = math.radians(90 * sd)
            cq, sq = math.cos(q), math.sin(q)
            for i in range(n):
                t = (i - (n - 1) / 2) * pitch
                p = (x + (b / 2 + 0.05) * cq - t * sq, y + (b / 2 + 0.05) * sq + t * cq)
                s.pad(*p, 0.75, pitch * 0.55, 90 * sd)
                pins.append((*p, 90 * sd))
        s.parts.append(['qfn', x, y, rot, b, b, h, mark])
        s.block(x - b / 2 - 0.4, y - b / 2 - 0.4, x + b / 2 + 0.4, y + b / 2 + 0.4)
        for qx, qy in ((-1, -1), (1, -1), (1, 1)):
            s.line(
                [
                    (x + qx * (b / 2 + 0.35), y + qy * (b / 2 - 0.5)),
                    (x + qx * (b / 2 + 0.35), y + qy * (b / 2 + 0.35)),
                    (x + qx * (b / 2 - 0.5), y + qy * (b / 2 + 0.35)),
                ],
                0.15,
            )
        s.silk.append((x - b / 2 - 0.6, y + b / 2 + 0.6, x - b / 2 - 0.6, y + b / 2 + 0.6, 0.45, 0))
        s.text(ref, x, y + b / 2 + 1.5, 1.1)
        return pins

    def can(s, ref, x, y, d, h, rot=0, lab=''):
        a = math.radians(rot)
        c, e = math.cos(a), math.sin(a)
        for q in (-1, 1):
            s.pad(x + q * c * d * 0.36, y + q * e * d * 0.36, d * 0.38, d * 0.2, rot)
        s.parts.append(['can', x, y, rot, d, d, h, lab])
        s.block(x - d * 0.55, y - d * 0.55, x + d * 0.55, y + d * 0.55)
        k = d * 0.56
        o = [(-k, -k), (k * 0.55, -k), (k, -k * 0.55), (k, k * 0.55), (k * 0.55, k), (-k, k), (-k, -k)]
        s.line([(x + p[0] * c - p[1] * e, y + p[0] * e + p[1] * c) for p in o], 0.16)
        s.text(ref, x, y + k + 1.2, 1.15)
        return [(x - c * d * 0.36, y - e * d * 0.36), (x + c * d * 0.36, y + e * d * 0.36)]

    def simple(s, t, x, y, rot, l, w, h, *extra, m=0.4):
        s.parts.append([t, x, y, rot % 360, l, w, h, *extra])
        s.block(*box_rot(x, y, l / 2, w / 2, rot), m)

    def outline(s, x, y, l, w, rot=0, lw=0.2):
        a = math.radians(rot)
        c, d = math.cos(a), math.sin(a)
        s.line(
            [
                (x + p[0] * c - p[1] * d, y + p[0] * d + p[1] * c)
                for p in ((-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2), (-l / 2, -w / 2))
            ],
            lw,
        )


def box_rot(x, y, w, l, rot):
    a = math.radians(rot)
    c, d = abs(math.cos(a)), abs(math.sin(a))
    X, Y = w * c + l * d, w * d + l * c
    return x - X, y - Y, x + X, y + Y


def offset_bus(pts, n, pitch, jog=0):
    """n parallel copies of a polyline, mitred at the corners."""
    out = []
    for k in range(n):
        o = (k - (n - 1) / 2) * pitch
        q = []
        for i, p in enumerate(pts):

            def nrm(a, b):
                L = math.hypot(b[0] - a[0], b[1] - a[1])
                return (-(b[1] - a[1]) / L, (b[0] - a[0]) / L)

            if i == 0:
                m = nrm(pts[0], pts[1])
            elif i == len(pts) - 1:
                m = nrm(pts[-2], pts[-1])
            else:
                a, b = nrm(pts[i - 1], p), nrm(p, pts[i + 1])
                d = 1 + a[0] * b[0] + a[1] * b[1]
                m = ((a[0] + b[0]) / d, (a[1] + b[1]) / d)
            q.append((p[0] + m[0] * o, p[1] + m[1] * o))
        out.append(q)
    return out


def serp(x0, x1, y, amp, step, up=1):
    """length-matching wiggle along x."""
    pts, x, d = [(x0, y)], x0, 1 if x1 > x0 else -1
    c = step * 0.3
    st = 0
    while (x1 - x) * d > step * 2.2:
        pts += [
            (x + d * c * 0.0, y),
            (x + d * c, y + up * c),
            (x + d * c, y + up * (amp - c)),
            (x + d * 2 * c, y + up * amp),
            (x + d * (step), y + up * amp),
            (x + d * (step + c), y + up * (amp - c)),
            (x + d * (step + c), y + up * c),
            (x + d * (step + 2 * c), y),
        ]
        x += d * (2 * step)
    pts.append((x1, y))
    return pts


def build():
    C = Carrier()
    # ================= mounting holes, fiducials, edges
    holes = (
        [(-190, 125), (190, 125), (-190, -125), (196 - 6, -121), (-76, -128 + 6)]
        if False
        else [(-190, 125), (190, 125), (-190, -127), (-60, -108) if False else (76, 126)]
    )
    for x, y in holes:
        C.pads.append(Point(x, y).buffer(4.1, 24).difference(Point(x, y).buffer(1.7, 24)))
        C.block(x - 5, y - 5, x + 5, y + 5)
        for i in range(12):
            C.vias.append(
                (
                    x + 3 * math.cos(i * math.pi / 6),
                    y + 3 * math.sin(i * math.pi / 6),
                    x + 3 * math.cos(i * math.pi / 6),
                    y + 3 * math.sin(i * math.pi / 6),
                    0.55,
                    1,
                )
            )
    for x, y in ((-176, 128), (178, -128), (178, 128)):
        C.pads.append(Point(x, y).buffer(0.6, 12))
        C.silk += seg_caps([[(x + 2 * math.cos(t * math.pi / 14), y + 2 * math.sin(t * math.pi / 14)) for t in range(29)]], 0.15)
        C.block(x - 2.4, y - 2.4, x + 2.4, y + 2.4)
    for k in range(-196, 197, 4):
        for y in (-132.6, 132.6):
            if not (138 < k < 192 and y < 0) and min(abs(k - h[0]) for h in holes) > 6:
                C.vias.append((k, y, k, y, 0.5, 0))
    for k in range(-128, 129, 4):
        for x in (-197.4, 197.4):
            if not (x < 0 and -108 < k < -84) and not (x > 0 and 92 < k < 108):
                C.vias.append((x, k, x, k, 0.5, 0))
    # ================= J1: power in
    C.simple('usbc', -193.6, -95, 0, 13.2, 15.4, 5.4, m=0.8)
    for i in range(12):
        C.pad(-185.6, -95 + (i - 5.5) * 0.95, 1.7, 0.5)
    for q in (-1, 1):
        C.pad(-190.4, -95 + q * 7.4, 3, 1.7, r=0.5)
        C.pad(-196.4, -95 + q * 7.4, 2.6, 1.7, r=0.5)
    C.outline(-193.2, -95, 13.6, 17.6)
    C.text('J1', -188, -83.8, 2)
    esd = C.gull('U7', -175.4, -90.6, 3, 0.95, 1.7, 3, 0, 2, 1.1, 'ESD', 0.7)
    r1 = C.chip('r', '0603', -178, -97.6, 90, 'R1')
    r2 = C.chip('r', '0603', -175.2, -97.6, 90, 'R2')
    f1 = C.chip('fuse', '1812', -174.5, -104.4, 0, 'F1')
    c1 = C.can('C1', -164.8, -96, 6.6, 6, 0, '100')
    led = C.chip('led', '1206', -176, -113, 0, 'D1')
    r3 = C.chip('r', '0603', -170, -113, 0, 'R3')
    C.text('PWR', -176, -116.6, 1.7)
    C.net((-185.6, -92.6), esd[4][:2])
    C.net((-185.6, -91.7), esd[3][:2])
    C.net((-185.6, -96.4), r1[1])
    C.net((-185.6, -97.4), r2[1])
    C.net(led[1], r3[0])
    # name on the board
    C.block(-160, -112, -12, -76)
    C.nopour = []
    C.text('Electronics and Electrical Engineering, University of Glasgow', -157.6, -108.2, 2.5, align='l', w=0.3)
    # ================= PS1: regulator (what's next)
    for i, x in enumerate((16.5, 33.5)):
        C.simple('ind', x, -82, 0, 13.4, 12.6, 6.2, ('4R7', '2R2')[i])
        C.pad(x - 6, -82, 3.2, 9, block=False)
        C.pad(x + 6, -82, 3.2, 9, block=False)
        C.outline(x, -82, 14.6, 13.8)
        C.text('L%d' % (i + 1), x, -73.6, 1.5)
    ctl = C.qfn('U2', 25, -99, 8, 0.5, 5.2, 'PMIC')
    fets = []
    for i, x in enumerate((8.5, 15.2, 35, 41.7)):
        fets.append(C.gull('Q%d' % (i + 1), x, -98.6, 4, 1.27, 5, 5.6, 90, 2, 1, 'N30', 0.6))
    cans = [C.can('C%d' % (i + 2), 56 + (i // 3) * 11.6, -80 - (i % 3) * 11.4, 9, 9, 0, '470') for i in range(6)]
    for i in range(7):
        C.chip('c', '1206', 10 + i * 5.2, -111.4, 90, None)
    for i in range(6):
        C.chip('c', '0603', 14 + i * 3.6, -106.2, 90, None)
    led2 = C.chip('led', '1206', 58, -117, 0, 'D2')
    C.text('3V3', 58, -120.6, 1.7)
    C.chip('r', '0603', 64, -117, 0, 'R4')
    for i, (x, n) in enumerate(((74, '5V'), (82, '3V3'), (90, 'GND'))):
        C.pads.append(Point(x, -120).buffer(1.6, 18))
        C.block(x - 2, -122, x + 2, -118)
        C.text(n, x, -116.6, 1.4)
    for p in ctl[8:16]:
        C.net(p[:2], (p[0] + random.uniform(-2, 2), -90.4), 0.3, 20)
    for f in (0, 1, 2, 3):
        C.net(fets[f][1][:2], ctl[(24, 28, 4, 7)[f]][:2], 0.5, 40)
    # ================= Y1: clock
    C.simple('hc49', 112, -84, 0, 11.4, 4.8, 3.7, '16.000')
    C.pad(104.4, -84, 4.4, 1.6)
    C.pad(119.6, -84, 4.4, 1.6)
    C.outline(112, -84, 21, 6.6)
    C.text('Y1', 112, -78.8, 1.6)
    cg = C.gull('U3', 112, -99, 10, 0.65, 4.4, 6.5, 90, 2, 1.1, 'CLK', 0.9)
    xa = C.chip('c', '0603', 102.6, -91.4, 90, 'C10')
    xb = C.chip('c', '0603', 121.6, -91.4, 90, 'C11')
    C.net((104.4, -84), xa[1])
    C.net((119.6, -84), xb[1])
    C.net(xa[1], cg[12][:2], 0.3, 40)
    C.net(xb[1], cg[17][:2], 0.3, 40)
    C.outline(112, -91.5, 32, 32, 0, 0.15)
    led3 = C.chip('led', '1206', 91, -100, 90, 'D3')
    C.text('CLK', 91, -105, 1.5)
    for i in range(6):
        C.chip('r', '0402', 105 + i * 2.8, -108, 90)
    # sine to square wave drawn in silkscreen
    s0 = [(99 + i * 0.45, -112.5 + 1.5 * math.sin(i * 0.45 * 1.4)) for i in range(28)]
    C.line(s0, 0.22)
    sq, x = [], 113
    for i in range(6):
        sq += [(x, -114 if i % 2 else -111), (x + 2.2, -114 if i % 2 else -111)]
        x += 2.2
    C.line(sq, 0.22)
    # ================= U1: processor with its die showing
    UX, UY, US = 128, 4, 46
    C.simple('cpu', UX, UY, 0, US, US, 2.4, m=1)
    C.outline(UX, UY, US + 2.4, US + 2.4, 0, 0.22)
    C.text('U1', UX - US / 2 - 1, UY + US / 2 + 3, 2.4, align='l')
    C.silk += seg_caps(
        [
            [
                (UX - US / 2 - 3.4, UY + US / 2 + 1),
                (UX - US / 2 - 1.6, UY + US / 2 + 2.8),
                (UX - US / 2 - 3.4, UY + US / 2 + 2.8),
                (UX - US / 2 - 3.4, UY + US / 2 + 1),
            ]
        ],
        0.3,
    )
    led4 = C.chip('led', '1206', UX + US / 2 + 6, UY + US / 2 + 8, 0, 'D4')
    C.text('RUN', UX + US / 2 + 6, UY + US / 2 + 4.4, 1.7)
    # decoupling around it, leaving room for the buses
    for i in range(15):
        t = -18 + i * 2.6
        if abs(t) < 17:
            C.chip('c', '0603', UX + US / 2 + 4, UY + t * 0.9, 0)
    for i in range(10):
        C.chip('c', '0805', UX + US / 2 + 9.4, UY - 15 + i * 3.4, 0)
    for i in range(5):
        C.can('C%d' % (20 + i), UX + US / 2 + 18.4, UY - 19 + i * 9.2, 6.6, 6, 90, '220')
    # ================= plugged-in modules: headers and standoffs under them
    C.simple('modslot', 34, 4, 0, 62, 69, 0, 'fc')
    C.simple('modslot', -52.5, 4, 0, 73.5, 73.5, 0, 'dk')
    C.outline(34, 4, 62, 69)
    C.outline(-52.5, 4, 73.5, 73.5)
    C.text('M1', 6, 41, 2)
    C.text('M2', -86.5, 43.2, 2)
    # ================= memory: one stick per year
    SX = [-112, -125, -138, -151]
    for i, x in enumerate(SX):
        C.simple('dimm', x, 2, 90, 108, 7.4, 0, str(2027 - i))
        C.text(str(2027 - i), x, -56.8, 1.9)
        for k in range(44):
            if k != 24:
                for q in (-1, 1):
                    C.pad(x + q * 3.1, 2 - 49 + k * 2.27, 1.5, 0.9, block=False)
        C.outline(x, 2, 9.4, 112)
    # ================= J5: test bench corner
    C.simple('hdr', -160, 103, 0, 33, 9, 9, 10, 2)
    C.outline(-160, 103, 34, 10.4)
    C.text('J5  DEBUG', -176.6, 110.6, 1.9, align='l')
    C.simple('dip', -160, 84, 0, 21.4, 9.8, 4, 8)
    C.outline(-160, 84, 22.4, 11.6)
    C.text('SW1', -160, 91.8, 1.5)
    for i in range(8):
        C.pad(-160 + (i - 3.5) * 2.54, 84 - 6.2, 1.2, 2)
        C.pad(-160 + (i - 3.5) * 2.54, 84 + 6.2, 1.2, 2)
    C.simple('tact', -135.5, 84, 0, 8, 8, 5)
    C.outline(-135.5, 84, 9.4, 9.4)
    C.text('SW2', -135.5, 90.6, 1.5)
    ring = []
    for i in range(8):
        p = C.chip('ledr', '1206', -118 + i * 5.4, 104, 90)
        ring.append(p)
        q = C.chip('r', '0603', -118 + i * 5.4, 97.6, 90)
        C.net(p[0], q[1], 0.3, 20)
        C.text('Q%d' % i, -118 + i * 5.4, 107.6, 1.1)
    sh = C.gull('U5', -99, 85.6, 8, 1.27, 7.4, 10.2, 90, 2, 1.7, '74HC164', 1.1)
    for i in range(8):
        C.net((-118 + i * 5.4, 97.6 - 0.77), sh[(7 - i)][:2] if i < 8 else sh[0][:2], 0.3, 60)
    C.text('RING COUNTER', -99.1, 111.6, 1.6)
    for i, n in enumerate(('TP1', 'TP2', 'TP3', 'TP4')):
        x = -70.5
        y = 104 - i * 6
        C.pads.append(Point(x, y).buffer(1.3, 16))
        C.block(x - 1.7, y - 1.7, x + 1.7, y + 1.7)
        C.text(n, x + 4.2, y, 1.3)
    C.simple('probe', -70.5, 104, 0, 2, 2, 2)
    # ================= DS1: display
    C.simple('lcd', 0, 98, 0, 84, 56, 7)
    C.outline(0, 98, 86, 58)
    C.text('DS1', -42, 128.6, 2, align='l')
    fpc = [C.pad(45.6, 98 + (i - 11.5) * 1, 2.4, 0.5) for i in range(24)]
    C.simple('fpc', 48, 98, 90, 27, 4.6, 2.4)
    # ================= ANT1: radio
    C.simple('rfcan', 112, 98, 0, 30, 23, 3.4, 'RF')
    C.outline(112, 98, 32, 25)
    C.text('U6', 98, 112.4, 1.8)
    for i in range(12):
        C.pad(112 + (i - 5.5) * 2.2, 98 - 12.2, 0.9, 1.4)
        C.pad(112 + (i - 5.5) * 2.2, 98 + 12.2, 0.9, 1.4)
    C.simple('sma', 166, 98, 0, 9, 9, 9)
    for qx in (-1, 1):
        for qy in (-1, 1):
            C.pads.append(Point(166 + qx * 3.4, 98 + qy * 3.4).buffer(1.2, 14))
    C.outline(166, 98, 12, 12)
    C.text('ANT1', 166, 107, 1.9)
    led5 = C.chip('led', '1206', 142, 113, 0, 'D5')
    C.text('TX', 142, 109.6, 1.7)
    C.trace([(127.8, 98), (161, 98)], 1.1, cls=2)  # 50 ohm feed
    for i in range(16):
        C.via(129.5 + i * 2, 100.3)
        C.via(129.5 + i * 2, 95.7)

    # ================= buses: 32 lines to the memory, 18 to the display, 10 to the radio, 20 to the edge
    top = UY + US / 2 + 1.6
    mem = offset_bus([(115.4, top), (115.4, 38), (101.4, 52), (-84, 52)], 32, 0.62)
    for j, l in enumerate(sorted(mem, key=lambda l: l[-1][1])):
        yt, ye = -45 + j * 2.92, l[-1][1]
        x1 = -92.4 - j * 0.42
        dr = ye - yt
        if dr > 6:
            pts = l[:-1] + [(x1, ye), (x1 - 3, ye - 3), (x1 - 3, yt + 3), (x1 - 6, yt), (-153, yt)]
        else:
            pts = l[:-1] + [(x1, ye), (x1 - abs(dr), yt), (-153, yt)]
        C.trace(pts, 0.3, cls=1)
        for x in SX:
            C.vias.append((x + 3.1, yt, x + 3.1, yt, 0.6, 0))
    dsp = offset_bus([(133.3, top), (133.3, 60), (122.8, 70.5), (72, 70.5), (60, 82.5), (60, 90)], 18, 0.7)
    for i, l in enumerate(sorted(dsp, key=lambda l: l[-1][0])):
        yt = 98 + (8.5 - i) * 1.0 if False else 98 - (8.5 - i) * 1.0
        C.trace(l[:-1] + [(l[-1][0], yt), (47, yt)], 0.3, cls=1)
    rad = offset_bus([(146, top), (146, 68), (134, 80), (112, 80)], 10, 0.8)
    for i, l in enumerate(sorted(rad, key=lambda l: l[-1][1])):
        X = 112 + (i - 4.5) * 2.2
        C.trace(l[:3] + [(X, l[-1][1]), (X, 85.4)], 0.3, cls=1)
    edge = offset_bus([(139, UY - US / 2 - 1.6), (139, -40), (151, -52), (151, -70), (165, -84), (165, -100)], 20, 0.8)
    for i, l in enumerate(sorted(edge, key=lambda l: l[-1][0])):
        X = 165 + (i - 9.5) * 2.4
        e = l[-1]
        ye = -122 + abs(X - e[0]) + 4 - abs(i - 9.5) * 0.8 + 8
        C.trace(l[:-1] + [(e[0], ye), (X, ye - abs(X - e[0])), (X, -134)], 0.34, cls=1)
        C.pads.append(box(X - 0.8, -141.6, X + 0.8, -133))
    C.block(139, -135, 191, -128)
    for i in range(18):
        C.trace([(UX - US / 2 - 1.6, -10 + i * 1.5), (71, -10 + i * 1.5)], 0.3, cls=1)
        C.vias.append((71, -10 + i * 1.5, 71, -10 + i * 1.5, 0.62, 0))
    for i in range(16):
        C.trace([(0, -12 + i * 2), (-12.4, -12 + i * 2)], 0.3, cls=1)
        C.vias += [(0, -12 + i * 2, 0, -12 + i * 2, 0.62, 0), (-12.4, -12 + i * 2, -12.4, -12 + i * 2, 0.62, 0)]

    # ================= the journey line: one fat net that visits every stop in order
    route = [
        [(-186, -101.6), (-186, -117.5), (-182.5, -121), (-6, -121), (3, -112), (3, -88.5), (9.5, -82)],
        [(39.5, -82), (43.5, -82), (47.5, -78), (47.5, -72), (50.5, -69), (82, -69), (93, -80), (93, -84), (104.4, -84)],
        [(119.6, -84), (125, -84), (128, -81), (128, -20.6)],
        [
            (103.4, -16),
            (95, -16),
            (85, -26),
            (85, -38),
            (81, -42),
            (-93, -42),
            (-101, -50),
            (-101, -58),
            (-105, -62),
            (-161, -62),
            (-168, -55),
            (-168, 68),
            (-164, 72),
            (-93, 72),
            (-86.4, 65.4),
            (52, 65.4),
        ],
        [(80, 84), (86, 90), (86, 95), (89, 98), (97, 98)],
        [(127, 98), (163, 98)],
    ]
    for r in route:
        C.trace(r, 1.0, cls=3)
    for p in ((52, 65.4), (80, 84), (128, -20.6), (103.4, -16)):
        C.vias.append((*p, *p, 1.6, 2))

    # ================= filler circuits so the board reads as a working design
    def cluster(x, y, ref, mark, kind='soic', n=4):
        if kind == 'soic':
            p = C.gull(ref, x, y, n, 1.27, 3.9, n * 1.27, 0, 2, 1.5, mark, 1.0)
        elif kind == 'tssop':
            p = C.gull(ref, x, y, n, 0.65, 4.4, n * 0.65 + 0.5, 0, 2, 1.1, mark, 0.9)
        elif kind == 'lqfp':
            p = C.gull(ref, x, y, n, 0.5, 7, 7, 0, 4, 1.4, mark, 0.9)
        else:
            p = C.qfn(ref, x, y, n, 0.5, n * 0.5 + 1.2, mark)
        q = list(p)
        random.shuffle(q)
        k = 0
        for t in range(60):
            if k >= min(len(p) // 2 + 2, 12):
                break
            an = random.uniform(0, 2 * math.pi)
            d = random.uniform(5.5, 11) + n * 0.35
            X, Y = round((x + math.cos(an) * d) / 1.3) * 1.3, round((y + math.sin(an) * d) / 1.3) * 1.3
            z = random.choice(['0402', '0402', '0603'])
            r = random.choice([0, 90])
            if C.free(X - 1.8, Y - 1.8, X + 1.8, Y + 1.8, 0.3):
                a = C.chip(random.choice('ccr'), z, X, Y, r)
                C.net(a[0], q[k][:2], 0.3, 30)
                k += 1
                vx, vy = a[1][0] + random.choice((-1.6, 1.6)) * (r == 90), a[1][1] + random.choice((-1.6, 1.6)) * (r == 0)
                if C.free(vx - 0.4, vy - 0.4, vx + 0.4, vy + 0.4, 0.1):
                    C.trace([a[1], (vx, vy)], 0.3)
                    C.via(vx, vy, 0.6)
        return p

    IC = {}
    for a in (
        (-60, -62, 'U8', 'FLASH', 'soic', 4),
        (-28, -58, 'U9', 'STM32', 'lqfp', 12),
        (12, -56, 'U10', 'I2C', 'tssop', 8),
        (44, -56, 'U11', 'SPI', 'soic', 4),
        (72, -54, 'U12', 'ADC', 'qfn', 6),
        (102, -56, 'U13', 'DAC', 'tssop', 8),
        (-80, -92, 'U14', 'ESD', 'tssop', 4) if False else (174, 40, 'U14', 'USB', 'lqfp', 12),
        (174, 70, 'U15', 'PHY', 'qfn', 8),
        (180, 6, 'U16', 'PMU', 'qfn', 6),
        (178, -40, 'U17', 'EEPROM', 'soic', 4),
        (185, -66, 'U18', 'BUF', 'tssop', 7),
        (92, 118, 'U19', 'AUDIO', 'qfn', 8),
        (62, 118, 'U20', 'AMP', 'soic', 4),
        (150, 122, 'U21', 'LNA', 'qfn', 4),
        (-184, 40, 'U22', 'TEMP', 'soic', 4),
        (-184, 0, 'U23', 'RTC', 'soic', 4),
        (-184, -40, 'U24', 'LDO', 'soic', 4),
        (-60, 86, 'U25', 'DRV', 'tssop', 8),
        (-122, 126, 'U26', 'MUX', 'tssop', 7) if False else (-60, 116, 'U26', 'MUX', 'tssop', 7),
        (76, -98, 'U27', 'FG', 'qfn', 5),
    ):
        IC[a[2]] = cluster(*a)

    # longer nets between the filler circuits and the processor's right-hand side
    def link(a, b, n, w=0.3):
        A, B = list(IC[a]), list(IC[b])
        random.shuffle(A)
        random.shuffle(B)
        for i in range(min(n, len(A), len(B))):
            C.net(A[i][:2], B[i][:2], w, 90)

    for a, b, n in (
        ('U14', 'U15', 7),
        ('U14', 'U16', 6),
        ('U16', 'U17', 4),
        ('U17', 'U18', 5),
        ('U8', 'U9', 4),
        ('U9', 'U10', 6),
        ('U10', 'U11', 4),
        ('U11', 'U12', 4),
        ('U12', 'U13', 5),
        ('U25', 'U26', 6),
        ('U19', 'U20', 4),
        ('U22', 'U23', 3),
        ('U23', 'U24', 3),
    ):
        link(a, b, n)
    for i in range(9):
        C.net((UX + US / 2 + 1.4, UY + 18 - i * 1.1), list(IC['U14'])[i][:2], 0.3, 80)
    for p in ((-100, 122), (-70, 126), (120, 124), (-20, -72), (28, -64), (90, -108)):
        pass
    # stitching vias wherever there's room
    for i in range(5200):
        X, Y = random.uniform(-194, 194), random.uniform(-128, 128)
        if C.free(X - 0.5, Y - 0.5, X + 0.5, Y + 0.5, 1.2):
            C.via(X, Y, 0.5)
        if len(C.vias) > 1500:
            break
    return C, dict(U=(UX, UY, US), SX=SX, holes=holes, route=route)


def run_router(C):
    f = os.path.join(tempfile.gettempdir(), 'route.in')
    exe = os.path.join(tempfile.gettempdir(), 'route')
    subprocess.run(['gcc', '-O3', '-o', exe, HERE + '/route.c', '-lm'], check=True)
    open(f, 'wb').write(
        b'%d %d\n' % (GW, GH)
        + C.blk.tobytes()
        + b'%d\n' % len(C.nets)
        + b''.join(b'%d %d %d %d %d %d\n' % (gx(a[0]), gy(a[1]), gx(b[0]), gy(b[1]), 1, mg) for a, b, w, mg in C.nets)
    )
    out = subprocess.run([exe], stdin=open(f, 'rb'), capture_output=True, text=True).stdout.strip().split('\n')
    ok = 0
    tr = []
    for (a, b, w, mg), l in zip(C.nets, out):
        v = list(map(int, l.split()))
        if v[0] < 0:
            continue
        p = [(ux(v[1 + 2 * i]), uy(v[2 + 2 * i])) for i in range(v[0])][::-1]
        p = [a] + p[1:-1] + [b] if len(p) > 1 else [a, b]
        ok += 1
        tr += [(*q, *r, w, 0) for q, r in zip(p, p[1:])]
    print('routed', ok, 'of', len(C.nets))
    return tr


if __name__ == '__main__':
    C, M = build()
    print('parts', len(C.parts), 'tr', len(C.tr), 'nets', len(C.nets), 'pads', len(C.pads))
