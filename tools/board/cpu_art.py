"""Turn nextpnr's routed iCE40 layout of the submitted RISC16 CPU into plain line art."""

import json, re, collections, sys
from where import HERE

D = json.load(open(sys.argv[1]))['modules']['top']
MODS = ['alu', 'regs', 'mux', 'pc', 'ir', 'fsm', 'io']


def mod(name):
    n = name.split('.')
    if name.startswith('data_path1'):
        k = n[1] if len(n) > 1 else ''
        if k.startswith('alu1'):
            return 0
        if k.startswith('reg_group'):
            return 1
        if k.startswith('alu_mux'):
            return 2
        if k.startswith('pc'):
            return 3
        return 2
    if name.startswith('control_unit1'):
        return 4 if (len(n) > 1 and n[1].startswith('ir')) else 5
    return 6


CX, CY = 0.44, 0.34  # routing channel inside each tile
LX, LY, LW, LH = 0.50, 0.38, 0.44, 0.58  # logic block


def lc_pos(x, y, k):
    return x + LX, y + LY + LH * (k + 0.08) / 8, LW, LH * 0.84 / 8


def hy(y, i):
    return y + 0.02 + (CY - 0.04) * ((i * 7) % 48) / 47


def vx(x, i):
    return x + 0.02 + (CX - 0.04) * ((i * 11) % 48) / 47


WR = re.compile(r'X(\d+)/Y(\d+)/(.+)')
PN = re.compile(r'(\d+)\.(\d+)\.(.+?)\.->\.(\d+)\.(\d+)\.(.+)$')
lines, dots = [], []
for name, net in D['netnames'].items():
    r = net['attributes'].get('ROUTING', '').split(';')
    if len(r) < 4 or 'glb_clk' in name:
        continue
    m = mod(name)
    taps = collections.defaultdict(list)
    pips = []
    for i in range(0, len(r) - 1, 3):
        w, p = r[i], r[i + 1]
        if not p:
            continue
        t = WR.match(p)
        if not t:
            continue
        px, py = int(t[1]), int(t[2])
        q = PN.match(t[3])
        if not q:
            continue
        a = (int(q[1]), int(q[2]), q[3])
        b = (int(q[4]), int(q[5]), q[6])
        taps[a].append((px, py))
        taps[b].append((px, py))
        pips.append((px, py, a, b))

    def idx(n):
        z = re.search(r'(\d+)$', n)
        return int(z[1]) if z else 0

    def pt(w, px, py):
        n = w[2]
        if n.startswith('sp') and ('_h_' in n or '_horz' in n):
            return ('h', hy(py, idx(n)))
        if n.startswith('sp') and ('_v_' in n or '_vert' in n):
            return ('v', vx(px, idx(n)))
        return None

    ext = {}
    for w, tp in taps.items():
        k = pt(w, *tp[0])
        if k:
            ext[w] = [k[0], k[1], [], tp]
    # connections
    for px, py, a, b in pips:
        A, B = ext.get(a), ext.get(b)
        if A and B:
            ya = hy(py, idx(a[2])) if A[0] == 'h' else (hy(py, idx(b[2])) if B[0] == 'h' else py + CY * 0.5)
            xa = vx(px, idx(a[2])) if A[0] == 'v' else (vx(px, idx(b[2])) if B[0] == 'v' else px + CX * 0.5)
            for W, w in ((A, a), (B, b)):
                W[2].append(xa if W[0] == 'h' else ya)
            dots.append((m, xa, ya))
        else:
            W, w, o = (A, a, b) if A else (B, b, a)
            if W:
                x0 = vx(px, idx(w[2])) if W[0] == 'v' else px + CX * (0.1 + 0.8 * ((idx(o[2]) * 5) % 16) / 15)
                y0 = hy(py, idx(w[2])) if W[0] == 'h' else py + CY * (0.1 + 0.8 * ((idx(o[2]) * 5) % 16) / 15)
                W[2].append(x0 if W[0] == 'h' else y0)
                z = re.match(r'lutff_(\d)', o[2])
                g = re.match(r'local_g(\d)_(\d)', o[2])
                if z:  # driver: logic cell output onto a track
                    X, Y, w_, h_ = lc_pos(px, py, int(z[1]))
                    yy = Y + h_ / 2
                    xk = px + CX + 0.015 + 0.03 * ((int(z[1]) * 3) % 8) / 8
                    lines.append((m, [X, yy, xk, yy, xk, y0, x0, y0] if W[0] == 'v' else [X, yy, xk, yy, xk, y0]))
                    if W[0] == 'h':
                        W[2].append(xk)
    # local wires into LUT inputs
    src = {}
    for px, py, a, b in pips:
        g = re.match(r'local_g(\d)_(\d)', b[2])
        if g and a in ext:
            src[b] = (px, py, a)
    for px, py, a, b in pips:
        z = re.match(r'lutff_(\d):in_(\d)$', b[2])
        g = re.match(r'local_g(\d)_(\d)', a[2])
        if z and g and a in src:
            sx, sy, w = src[a]
            W = ext[w]
            X, Y, w_, h_ = lc_pos(px, py, int(z[1]))
            yy = Y + h_ * (0.18 + 0.22 * int(z[2]))
            xk = px + 0.03 + (CX + 0.02) * (int(g[1]) * 8 + int(g[2])) / 32
            if W[0] == 'v':
                x0 = vx(sx, idx(w[2]))
                W[2].append(yy)
                lines.append((m, [x0, yy, X, yy]))
            else:
                y0 = hy(sy, idx(w[2]))
                W[2].append(xk)
                lines.append((m, [xk, y0, xk, yy, X, yy]))
    for w, (o, c, ps, tp) in ext.items():
        if len(ps) < 2:
            continue
        lo, hi = min(ps), max(ps)
        if hi - lo < 0.01:
            continue
        lines.append((m, [lo, c, hi, c] if o == 'h' else [c, lo, c, hi]))
rects = []
for name, c in D['cells'].items():
    b = c['attributes'].get('NEXTPNR_BEL', '')
    t = re.match(r'X(\d+)/Y(\d+)/lc(\d)', b)
    if t:
        rects.append((mod(name), *lc_pos(int(t[1]), int(t[2]), int(t[3]))))
used = {(int(r[1]), int(r[2])) for r in rects}
xs = [p for l in lines for p in l[1][0::2]] + [r[1] for r in rects]
ys = [p for l in lines for p in l[1][1::2]] + [r[2] for r in rects]
print(len(lines), 'lines', len(rects), 'cells', len(dots), 'dots', 'x', min(xs), max(xs), 'y', min(ys), max(ys))
print(collections.Counter(MODS[r[0]] for r in rects))
json.dump(
    dict(
        mods=MODS,
        lines=[[m, *[round(v, 4) for v in p]] for m, p in lines],
        rects=[[m, *[round(v, 4) for v in q]] for m, *q in rects],
        dots=[[m, round(x, 4), round(y, 4)] for m, x, y in dots],
    ),
    open(HERE + '/cpu_art.json', 'w'),
)
