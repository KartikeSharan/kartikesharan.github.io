"""Draws the copper layers of the flight controller and the drone kit for their project pages, straight from the KiCad files."""

import os, sys
import cairocffi as cairo, numpy as np
from PIL import Image
from modules import load
from where import ASSETS, BOARDS

GOLD, PALE, BOARD = (0.910, 0.737, 0.384), (1.0, 0.925, 0.745), (0.047, 0.251, 0.196)
ORDER = ['F', 'In1', 'In2', 'In3', 'In4', 'B']


def tracks(b, layer):
    """Every track on a layer as x0, y0, x1, y1, width, net, with y up and the origin at the middle of the board."""
    x0, y0, x1, y1 = b.bounds()
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return [(p[0] - cx, cy - p[1], q[0] - cx, cy - q[1], w, b.nets.get(n, n)) for p, q, w, l, n in b.segs if l == layer]


def draw(pack, name, lines=(), pour=None, pads=None, vias=(), px=1000):
    meta, arr = pack.meta, pack.arr
    w, h = meta['size']
    scale = px / (w + 2.4)
    height = round((h + 2.4) * scale)
    surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, px, height)
    c = cairo.Context(surface)
    c.translate(px / 2, height / 2)
    c.scale(scale, -scale)
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.set_line_join(cairo.LINE_JOIN_ROUND)

    def outline():
        for ring in meta['rings']:
            c.move_to(*ring[0])
            for p in ring[1:]:
                c.line_to(*p)
            c.close_path()

    def mesh(key, colour):  # copper areas are stored as triangles. A thin line round each one hides the joins
        v, i = arr[key + '.v'].reshape(-1, 2) / 100, arr[key + '.i'].reshape(-1, 3)
        c.set_source_rgb(*colour)
        c.set_line_width(0.07)
        for t in i:
            c.move_to(*v[t[0]])
            c.line_to(*v[t[1]])
            c.line_to(*v[t[2]])
            c.close_path()
            c.fill_preserve()
            c.stroke()

    def stroke(items, least=0.0):
        c.set_source_rgb(*GOLD)
        for x0, y0, x1, y1, width, net in items:
            c.set_line_width(max(width, least))
            c.move_to(x0, y0)
            c.line_to(x1, y1)
            c.stroke()

    c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    outline()
    c.set_source_rgb(*BOARD)
    c.fill()
    outline()
    c.clip()
    c.set_fill_rule(cairo.FILL_RULE_WINDING)
    if pour:  # ground tracks join the ground pour, so they are drawn as part of it
        c.push_group()
        mesh(pour, GOLD)
        stroke([t for t in lines if t[5] == 'GND'])
        c.pop_group_to_source()
        c.paint_with_alpha(0.5)
        lines = [t for t in lines if t[5] != 'GND']
    stroke(lines, 0.16)
    if pads:
        mesh(pads, PALE)
    for x, y, size, drill in vias:
        c.set_source_rgb(*GOLD)
        c.arc(x, y, size / 2, 0, 7)
        c.fill()
        c.set_source_rgb(*BOARD)
        c.arc(x, y, drill / 2, 0, 7)
        c.fill()

    # cairo stores blue, green, red and alpha, with the colours already multiplied by alpha
    bgra = np.ndarray((height, px, 4), np.uint8, surface.get_data()).astype(np.float32)
    rgb = bgra[..., 2::-1] * 255 / np.maximum(bgra[..., 3:], 1)
    out = os.path.join(ASSETS, 'img', name + '.webp')
    Image.fromarray(np.dstack([rgb.clip(0, 255), bgra[..., 3]]).astype(np.uint8), 'RGBA').save(out, quality=86, method=6)
    print(name, (px, height), os.path.getsize(out))


b, p = load(BOARDS['fc'])
through = lambda layer: [v[:4] for v in p.meta['vias'] if ORDER.index(layer) <= ORDER.index(v[5])]
draw(p, 'fc-layer-top', tracks(b, 'F.Cu'), pads='pads', vias=through('F'))
draw(p, 'fc-layer-in1', tracks(b, 'In1.Cu'), vias=through('In1'))
draw(p, 'fc-layer-in2', pour='pour.2')  # every track here is ground, so it is all one plane
draw(p, 'fc-layer-in3', tracks(b, 'In3.Cu'), vias=through('In3'))
draw(p, 'fc-layer-in4', tracks(b, 'In4.Cu'), vias=through('In4'))
draw(p, 'fc-layer-bottom', pads='padsb')
b, p = load(BOARDS['dk'])
through = [v[:4] for v in p.meta['vias']]
draw(p, 'dk-layer-top', tracks(b, 'F.Cu'), 'pour.f', 'pads', through, 1200)
draw(p, 'dk-layer-bottom', tracks(b, 'B.Cu'), 'pour.b', 'padsb', through, 1200)
