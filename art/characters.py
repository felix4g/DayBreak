"""Builds the four original Daybreak characters in Blender.

    python art/characters.py            writes ui/figures.js and art/characters.blend
    python art/characters.py --render   also renders art/preview.png

Needs Blender's Python module (pip install bpy) or run it inside Blender with
blender -b -P art/characters.py. Y is up and Z faces forward, as in the app.
"""
import base64
import json
import math
import os
import struct
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
PI, TAU = math.pi, 2 * math.pi


def rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], float)


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)


class Part:
    """One moving piece of a character, made of many small meshes."""

    def __init__(self):
        self.solid, self.glow = [], []

    def add(self, v, f, c, glow=False, at=(0, 0, 0)):
        v = np.asarray(v, float) + np.asarray(at, float)
        c = rgb(c) if isinstance(c, str) else np.asarray(c, float)
        if c.ndim == 1:
            c = np.repeat(c[None], len(v), 0)
        (self.glow if glow else self.solid).append((v, [tuple(q) for q in f], c))


def grid(rows, cols, close=True):
    f = []
    n = cols if close else cols - 1
    for i in range(rows - 1):
        for j in range(n):
            k = (j + 1) % cols
            f.append((i * cols + j, i * cols + k, (i + 1) * cols + k, (i + 1) * cols + j))
    return f


def spline(points, steps):
    p = np.asarray(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for u in np.linspace(0, len(p) - 3 - 1e-6, steps):
        i = int(u)
        t = u - i
        a, b, c, d = p[i : i + 4]
        out.append(
            0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)
        )
    return np.array(out)


def tube(points, radii, steps=10, sides=8, flat=1.0, out=None, caps=True):
    """A swept tube. With flat < 1 it lies against the surface around `out`."""
    steps = max(3, round(steps * 0.8))
    sides = max(5, round(sides * 0.75))
    c = spline(points, steps)
    r = np.interp(np.linspace(0, 1, steps), np.linspace(0, 1, len(radii)), radii)
    v = []
    side = np.array([1.0, 0, 0])
    for i in range(steps):
        t = c[min(i + 1, steps - 1)] - c[max(i - 1, 0)]
        t /= np.linalg.norm(t) + 1e-9
        n = c[i] - np.asarray(out) if out is not None else np.cross(side, t)
        n = n - t * n.dot(t)
        if np.linalg.norm(n) < 1e-5:
            n = np.cross(t, [0.3, 0.5, 0.8])
        n /= np.linalg.norm(n)
        b = np.cross(t, n)
        side = b
        for j in range(sides):
            a = TAU * j / sides
            v.append(c[i] + r[i] * (math.cos(a) * b + math.sin(a) * n * flat))
    f = [q[::-1] for q in grid(steps, sides)]
    if caps:
        v += [c[0], c[-1]]
        a, z = len(v) - 2, len(v) - 1
        for j in range(sides):
            k = (j + 1) % sides
            f.append((a, j, k))
            f.append((z, (steps - 1) * sides + k, (steps - 1) * sides + j))
    return np.array(v), f


def ball(size, seg=16, rings=10):
    seg, rings = max(6, round(seg * 0.72)), max(4, round(rings * 0.72))
    v = [(0, 1, 0)]
    for i in range(1, rings):
        p = PI * i / rings
        for j in range(seg):
            a = TAU * j / seg
            v.append((math.sin(p) * math.sin(a), math.cos(p), math.sin(p) * math.cos(a)))
    v.append((0, -1, 0))
    f = [(0, 1 + j, 1 + (j + 1) % seg) for j in range(seg)]
    for i in range(rings - 2):
        for j in range(seg):
            a, b = 1 + i * seg + j, 1 + i * seg + (j + 1) % seg
            f.append((a, a + seg, b + seg, b))
    z = len(v) - 1
    s = 1 + (rings - 2) * seg
    f += [(s + j, z, s + (j + 1) % seg) for j in range(seg)]
    return np.array(v) * np.asarray(size, float), f


def loft(rings, seg=36, a0=0.0, a1=TAU, steps=None, pleats=0, depth=0.0):
    """Cloth around the body. rings: (height, half width, half depth, z shift)."""
    keys = np.asarray(rings, float)
    seg = seg if pleats else round(seg * 0.62)
    c = spline(keys, steps or max(4, len(rings) * 2))
    whole = abs(a1 - a0 - TAU) < 1e-6
    cols = seg if whole else seg + 1
    v = []
    for i, (y, rx, rz, cz) in enumerate(c):
        t = i / (len(c) - 1)
        for j in range(cols):
            a = a0 + (a1 - a0) * j / seg
            k = 1 + depth * t * math.cos(a * pleats) if pleats else 1
            v.append((rx * k * math.sin(a), y, cz + rz * k * math.cos(a)))
    return np.array(v), grid(len(c), cols, whole)


def moved(shape, at=(0, 0, 0), turn=(0, 0, 0), scale=1):
    v, f = shape
    m = Matrix.Rotation(turn[2], 3, "Z") @ Matrix.Rotation(turn[1], 3, "Y") @ Matrix.Rotation(turn[0], 3, "X")
    return (np.asarray(v) * scale) @ np.array(m).T + np.asarray(at, float), f


# Blender does the smoothing, thickness and joining.
def through(shape, *mods):
    v, f = shape
    mesh = bpy.data.meshes.new("work")
    mesh.from_pydata([tuple(p) for p in v], [], f)
    mesh.update()
    o = bpy.data.objects.new("work", mesh)
    bpy.context.collection.objects.link(o)
    for kind, opts in mods:
        m = o.modifiers.new(kind, kind)
        for k, x in opts.items():
            setattr(m, k, x)
    deps = bpy.context.evaluated_depsgraph_get()
    e = o.evaluated_get(deps)
    r = e.to_mesh()
    out = (
        np.array([p.co[:] for p in r.vertices]),
        [tuple(p.vertices) for p in r.polygons],
    )
    e.to_mesh_clear()
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(mesh)
    return out


def thick(shape, t=0.025):
    return through(shape, ("SOLIDIFY", {"thickness": t, "offset": 1.0}))


def melt(shapes, voxel=0.02, faces=0.35, smooth=6):
    v, f, n = [], [], 0
    for a, b in shapes:
        v.append(a)
        f += [tuple(i + n for i in q) for q in b]
        n += len(a)
    return through(
        (np.vstack(v), f),
        ("REMESH", {"mode": "VOXEL", "voxel_size": voxel}),
        ("SMOOTH", {"factor": 0.5, "iterations": smooth}),
        ("DECIMATE", {"ratio": faces * 0.6}),
    )


def box(w, h, d, bevel=0.02):
    x, y, z = w / 2, h / 2, d / 2
    v = [(a, b, c) for a in (-x, x) for b in (-y, y) for c in (-z, z)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return through((np.array(v), f), ("BEVEL", {"width": bevel, "segments": 1}))


def hoop(r, t, seg=32, sides=8, squash=1.0, arc=TAU, start=0.0):
    seg, sides = round(seg * 0.75), max(5, round(sides * 0.7))
    whole = abs(arc - TAU) < 1e-6
    n = seg if whole else seg + 1
    v = []
    for i in range(n):
        a = start + arc * i / seg
        for j in range(sides):
            b = TAU * j / sides
            q = r + t * math.cos(b)
            v.append((q * math.cos(a), q * math.sin(a), t * squash * math.sin(b)))
    f = []
    for i in range(seg):
        for j in range(sides):
            k, m = (j + 1) % sides, (i + 1) % n
            f.append((i * sides + j, m * sides + j, m * sides + k, i * sides + k))
    return np.array(v), f


# Head: a rounded skull, soft cheeks, a small chin and nose.
def skull(p, grow=0.0):
    d = np.asarray(p, float)
    d = d / np.linalg.norm(d, axis=-1, keepdims=True)
    x, y, z = d[..., 0], d[..., 1], d[..., 2]
    low = np.clip(-y, 0, 1)
    X = x * (0.575 + grow) * (1 - 0.36 * low**1.9)
    Y = y * (0.575 + grow) * (1 + 0.05 * low)
    Z = z * (0.55 + grow)
    Z = np.where(z > 0, Z * (0.955 - 0.03 * low), Z * (1 - 0.2 * low))
    cheek = np.exp(-(((np.abs(x) - 0.52) / 0.24) ** 2) - ((y + 0.36) / 0.2) ** 2) * (z > 0)
    X = X * (1 + 0.045 * cheek)
    nose = np.exp(-((x / 0.055) ** 2) - ((y + 0.2) / 0.075) ** 2) * (z > 0)
    Z = Z + 0.034 * nose
    return np.stack([X, Y, Z], -1)


def on(turn, tilt, lift=0.0):
    """A point on the head. Turn 0 faces forward, tilt 0 is the crown."""
    d = (math.sin(tilt) * math.sin(turn), math.cos(tilt), math.sin(tilt) * math.cos(turn))
    return skull(np.array(d), lift)


def head(part, skin):
    v, f = ball((1, 1, 1), 50, 38)
    part.add(skull(v), f, skin)
    for s in (-1, 1):
        ear = moved(ball((0.055, 0.12, 0.085), 12, 8), (s * 0.565, -0.09, -0.02), (0.15, 0, s * 0.12))
        part.add(*ear, skin)


def face_sheet():
    """The painted face lies just above the skin and is mapped from the front."""
    cols, rows = 24, 22
    v, uv = [], []
    for i in range(rows):
        for j in range(cols):
            x = -0.88 + 1.76 * j / (cols - 1)
            y = 0.52 - 1.28 * i / (rows - 1)
            l = math.hypot(x, y)
            k = min(1.0, 0.985 / l) if l else 1
            x, y = x * k, y * k
            p = skull(np.array([x, y, math.sqrt(max(1e-6, 1 - x * x - y * y))]), 0.006)
            v.append(p)
            uv.append((0.5 + p[0] / 1.16, 0.5 + (p[1] + 0.075) / 1.16))
    f = [q[::-1] for q in grid(rows, cols, False)]
    return np.array(v), f, np.array(uv)


class Hair:
    def __init__(self, part, root, tip, light):
        self.part, self.root, self.tip, self.light = part, rgb(root), rgb(tip), rgb(light)

    def paint(self, v, steps, sides, a, b):
        t = np.repeat(np.linspace(0, 1, steps), sides)
        t = np.append(t, [0, 1])
        # A soft band of light where the crown turns.
        band = np.exp(-(((v[:, 1] - 0.36) / 0.09) ** 2)) * 0.5
        c = a + (b - a) * (t[:, None] ** 1.6)
        return c + (self.light - c) * band[:, None]

    def lock(self, pts, width, flat=0.42, tip=None, root=None, steps=10, sides=8, part=None, shape=None, at=(0, 0, 0), light=True):
        w = np.array(shape or [0.35, 0.86, 1, 0.92, 0.6, 0.02]) * width
        v, f = tube(pts, w, steps, sides, flat, out=(0, 0.02, -0.03) if part is None else None)
        steps, sides = max(3, round(steps * 0.8)), max(5, round(sides * 0.75))
        a = self.root if root is None else rgb(root)
        b = self.tip if tip is None else rgb(tip)
        c = self.paint(v, steps, sides, a, b)
        if not light:
            t = np.append(np.repeat(np.linspace(0, 1, steps), sides), [0, 1])
            c = a + (b - a) * (t[:, None] ** 1.2)
        (part or self.part).add(v, f, c, at=at)

    def cap(self, front=1.05, back=2.05, lift=0.045):
        """The scalp. It follows the hairline from the forehead to the neck."""
        v, f = [], []
        seg, rings = 34, 9
        for i in range(rings):
            for j in range(seg):
                a = TAU * j / seg - PI
                end = front + (back - front) * (1 - math.cos(a)) / 2
                v.append(on(a, 0.02 + (end - 0.02) * i / (rings - 1), lift * (1 if i < rings - 1 else 0.2)))
        f = grid(rings, seg)
        v = np.array(v)
        band = np.exp(-(((v[:, 1] - 0.36) / 0.09) ** 2)) * 0.45
        c = self.root + (self.light - self.root) * band[:, None]
        self.part.add(v, f, c)

    def sweep(self, start, end, tilt, width, lift=0.075, kick=0.0, whorl=(PI, 0.25), **k):
        """A lock that leaves the whorl and falls to one point of the hairline."""
        pts = [on(whorl[0], whorl[1], lift * 0.6)]
        for t in (0.3, 0.55, 0.8):
            pts.append(on(start + (end - start) * t, whorl[1] + (tilt - whorl[1]) * t, lift))
        pts.append(on(end, tilt, lift + kick))
        self.lock(pts, width, **k)


def hand(side):
    s = side
    shapes = [ball((0.075, 0.045, 0.085), 12, 8)]
    for i in range(4):
        x = s * (-0.052 + i * 0.035)
        l = [0.1, 0.125, 0.12, 0.095][i]
        shapes.append(tube([(x, 0.005, 0.04), (x * 1.1, 0.0, 0.05 + l * 0.6), (x * 1.12, -0.035, 0.05 + l)], [0.024, 0.024, 0.017], 7, 7))
    shapes.append(tube([(-s * 0.05, 0, 0), (-s * 0.095, -0.008, 0.045), (-s * 0.09, -0.02, 0.09)], [0.027, 0.025, 0.017], 7, 7))
    return melt(shapes, 0.0125, 0.32, 3)


def arm(part, side, sleeve, cuff, skin, puff=1.0, wide=0.0):
    s = side
    path = [(0, 0.02, 0), (s * 0.075, -0.13, 0.05), (s * 0.085, -0.215, 0.17), (s * 0.05, -0.17, 0.33), (s * 0.042, -0.145, 0.44)]
    r = np.array([0.115, 0.13, 0.122, 0.108, 0.118 + wide]) * puff
    part.add(*tube(path, r, 14, 14), sleeve)
    part.add(*tube([(s * 0.044, -0.149, 0.405), (s * 0.041, -0.143, 0.468)], np.array([0.128, 0.13]) * puff + wide, 3, 16), cuff)
    v, f = moved(hand(s), (s * 0.04, -0.15, 0.525), (0.12, 0, 0), 1.12)
    part.add(v, f, skin)


def leg_parts(fig, n, cloth, shoe, sole, sock=None):
    for s, name in ((-1, "legL"), (1, "legR")):
        p = fig[name]
        p.add(*tube([(0, 0.02, 0), (0, -0.3, 0.012), (0, -0.62, 0)], [0.142, 0.118, 0.1], 9, 14), cloth)
        shoes(p, (0, -0.8, 0.02), shoe, sole, sock)
        q = fig["seated"]
        x = s * 0.18
        q.add(*tube([(x, 0.8, 0.02), (x * 1.08, 0.79, 0.3), (x * 1.1, 0.72, 0.47), (x * 1.1, 0.5, 0.51), (x * 1.1, 0.33, 0.5)], [0.15, 0.142, 0.132, 0.113, 0.1], 16, 14), cloth)
        shoes(q, (x * 1.1, 0.14, 0.52), shoe, sole, sock)


def shoes(p, at, shoe, sole, sock):
    top = melt(
        [ball((0.112, 0.092, 0.2), 14, 10), moved(ball((0.1, 0.12, 0.105), 14, 10), (0, 0.06, -0.09)), moved(ball((0.108, 0.07, 0.1), 14, 10), (0, -0.015, 0.12))],
        0.02, 0.4, 3,
    )
    p.add(*top, shoe, at=np.array(at) + (0, 0.075, 0.075))
    p.add(*moved(loft([(0, 0.118, 0.212, 0), (0.03, 0.12, 0.216, 0), (0.05, 0.112, 0.2, 0)], 24)), sole, at=np.array(at) + (0, 0, 0.085))
    p.add(*tube([(0, 0.15, -0.012), (0, 0.235, -0.015)], [0.112, 0.112], 3, 14), sock or shoe, at=at)


def neck(p, skin):
    p.add(*tube([(0, 1.36, 0), (0, 1.62, 0.0)], [0.125, 0.115], 3, 14), skin)


def new():
    return {k: Part() for k in ("body", "head", "armL", "armR", "legL", "legR", "seated", "swayA", "swayB")}


# Claude, the letter-writing director: copper hair and one long braid, round
# glasses, a green cape with an envelope clasp over a cream coat.
def claude():
    g = new()
    skin, cream, green, gold = "#ffe0ca", "#fff1da", "#2f6a58", "#e3b558"
    b, h = g["body"], g["head"]
    head(h, skin)
    neck(b, skin)
    b.add(*loft([(1.5, 0.15, 0.14, 0), (1.42, 0.27, 0.2, 0), (1.25, 0.33, 0.25, 0.01), (1.04, 0.285, 0.235, 0.02), (0.9, 0.345, 0.3, 0.02), (0.73, 0.475, 0.42, 0.02)], 44, pleats=12, depth=0.045), cream)
    b.add(*moved(loft([(0.99, 0.302, 0.25, 0.02), (0.94, 0.325, 0.275, 0.02)], 36)), "#7b4a36")
    b.add(*moved(box(0.085, 0.075, 0.03, 0.01), (0, 0.965, 0.3)), gold)
    b.add(*thick(loft([(1.6, 0.158, 0.15, 0), (1.53, 0.168, 0.158, 0), (1.47, 0.2, 0.18, 0)], 30, 0.24, TAU - 0.24), 0.02), cream)
    cape = thick(loft([(1.5, 0.185, 0.17, 0), (1.43, 0.33, 0.25, 0), (1.32, 0.44, 0.34, 0), (1.17, 0.505, 0.4, 0.01)], 60, 0.09, TAU - 0.09, pleats=11, depth=0.05), 0.022)
    b.add(*cape, green)
    rim = loft([(1.182, 0.505, 0.4, 0.01), (1.166, 0.515, 0.41, 0.01), (1.15, 0.51, 0.405, 0.01)], 60, 0.09, TAU - 0.09, steps=4)
    v, f = rim
    a = np.arctan2(v[:, 0], v[:, 2] - 0.01)
    v = v.copy()
    v[:, 0] *= 1 + 0.05 * np.cos(a * 11)
    v[:, 2] = 0.01 + (v[:, 2] - 0.01) * (1 + 0.05 * np.cos(a * 11))
    b.add(*thick((v, f), 0.03), gold)
    b.add(*moved(box(0.17, 0.115, 0.03, 0.012), (0, 1.4, 0.265), (-0.5, 0, 0)), "#fffaf0")
    for s in (-1, 1):
        b.add(*tube([(s * 0.078, 1.446, 0.262), (0, 1.392, 0.29)], [0.006, 0.006], 3, 5), "#b98d5a")
        # Ribbon at the throat
        b.add(*moved(ball((0.075, 0.045, 0.03), 12, 8), (s * 0.075, 1.5, 0.205), (0, 0, s * 0.35)), "#e06a3c")
        b.add(*tube([(0, 1.49, 0.215), (s * 0.05, 1.42, 0.275), (s * 0.085, 1.32, 0.345)], [0.018, 0.03, 0.03], 7, 8, 0.35), "#e06a3c")
    b.add(*moved(ball((0.032, 0.032, 0.03), 10, 8), (0, 1.5, 0.215)), "#b84d26")
    b.add(*moved(ball((0.022, 0.022, 0.015), 10, 8), (0, 1.392, 0.293)), "#d9482b")
    for s, k in ((-1, "armL"), (1, "armR")):
        arm(g[k], s, cream, green, skin, 0.92, 0.012)
    leg_parts(g, 0, "#6a4238", "#8a4f34", "#3e2a28", "#fff1da")
    hr = Hair(h, "#b5481f", "#d9662c", "#ffb072")
    hr.cap(0.98, 2.2)
    # Long hair down the back
    for i, a in enumerate(np.linspace(1.75, TAU - 1.75, 9)):
        x, _, z = on(a, 1.6, 0.05)
        hr.lock([on(PI, 0.3, 0.05), on(a, 1.0, 0.075), on(a, 1.65, 0.07), (x * 1.02, -0.62, z * 0.98 - 0.02), (x * 0.95, -0.98 - 0.05 * (i % 2), z * 0.9 - 0.06)], 0.165, 0.5, steps=12)
    for a, e, t, w in [(-2.4, -1.72, 1.95, 0.15), (2.4, 1.72, 1.95, 0.15), (-2.0, -1.35, 1.9, 0.12), (2.0, 1.35, 1.9, 0.12)]:
        hr.sweep(a, e, t, w)
    # Side-swept fringe
    part_at = (0.42, 0.62)
    for e, t, w, k in [(-1.18, 1.5, 0.135, 0.01), (-0.86, 1.42, 0.13, 0.02), (-0.55, 1.33, 0.125, 0.025), (-0.24, 1.24, 0.115, 0.025), (0.05, 1.14, 0.095, 0.02), (0.72, 1.22, 0.12, 0.02), (1.0, 1.42, 0.13, 0.015)]:
        pts = [on(PI, 0.1, 0.05), on(part_at[0] * 0.9, 0.4, 0.075), on(part_at[0] + (e - part_at[0]) * 0.45, 0.75, 0.09), on(e * 0.92 + 0.03, (t + 0.75) / 2 + 0.05, 0.085), on(e, t, 0.05 + k)]
        hr.lock(pts, w)
    for s in (-1, 1):
        hr.lock([on(s * 1.15, 0.9, 0.07), on(s * 1.2, 1.4, 0.075), (s * 0.55, -0.32, 0.2), (s * 0.5, -0.6, 0.23)], 0.062, 0.6, steps=9)
    # Braid over the shoulder, woven from two crossing rows
    br = g["swayA"]
    bh = Hair(br, "#b5481f", "#d9662c", "#ffb072")
    for i in range(7):
        y, z = -i * 0.118, 0.03 + 0.17 * math.sin(min(1, i / 5) * 1.5)
        w = 0.098 - i * 0.0055
        for s in (-1, 1):
            v, f = moved(ball((w * 0.78, w * 0.98, w * 0.72), 14, 10), (s * w * 0.42, y - (0.055 if s > 0 else 0), z), (0, 0, s * 0.62))
            br.add(v, f, mix(rgb("#b5481f"), rgb("#ee8543"), (i % 2) * 0.35 + 0.25 * (s > 0)))
    y = -0.86
    br.add(*moved(hoop(0.052, 0.024, 18, 8), (0, y + 0.02, 0.2), (PI / 2, 0, 0)), green)
    for s in (-1, 1):
        br.add(*moved(ball((0.085, 0.05, 0.03), 12, 8), (s * 0.085, y + 0.03, 0.225), (0, 0, s * 0.4)), green)
    for x in (-0.03, 0, 0.03):
        bh.lock([(x * 0.6, y, 0.2), (x * 1.6, y - 0.1, 0.215), (x * 0.8, y - 0.24, 0.2)], 0.045, 0.8, part=br, steps=7, light=False)
    # Glasses and a fountain pen behind the ear
    for s in (-1, 1):
        h.add(*moved(hoop(0.142, 0.0125, 30, 8), (s * 0.2, -0.085, 0.565), (0.02, s * 0.3, 0)), "#6b4a2c")
        h.add(*tube([(s * 0.335, -0.07, 0.52), (s * 0.5, -0.05, 0.36), (s * 0.575, -0.05, 0.05)], [0.011, 0.011, 0.011], 7, 6), "#6b4a2c")
    h.add(*tube([(-0.065, -0.07, 0.6), (0, -0.058, 0.612), (0.065, -0.07, 0.6)], [0.011] * 3, 5, 6), "#6b4a2c")
    h.add(*tube([(-0.63, -0.0, 0.2), (-0.655, 0.2, -0.05)], [0.022, 0.024], 3, 10), "#24463c")
    h.add(*tube([(-0.63, -0.0, 0.2), (-0.617, -0.09, 0.31)], [0.018, 0.002], 3, 10), gold)
    return g


# Grok Bot, the street scout: wind-blown navy hair with one ice-blue streak,
# headphones at the neck and a padded two-tone jacket.
def grok():
    g = new()
    skin, navy, orange, ice = "#f3c6a0", "#35425f", "#ff8a3c", "#8fd8ff"
    b, h = g["body"], g["head"]
    head(h, skin)
    neck(b, skin)
    b.add(*loft([(1.5, 0.14, 0.13, 0), (1.4, 0.26, 0.2, 0), (1.15, 0.31, 0.25, 0.01), (0.78, 0.33, 0.29, 0.01)], 32), "#eef3ff")
    jacket = [(1.49, 0.2, 0.18, -0.02), (1.41, 0.335, 0.25, -0.01), (1.22, 0.405, 0.315, 0.0), (1.02, 0.43, 0.35, 0.01), (0.88, 0.43, 0.365, 0.01), (0.82, 0.385, 0.325, 0.01)]
    b.add(*thick(loft(jacket, 44, 0.3, TAU - 0.3), 0.045), navy)
    b.add(*thick(loft([(0.835, 0.4, 0.338, 0.01), (0.78, 0.405, 0.345, 0.01), (0.735, 0.395, 0.335, 0.01)], 66, 0.24, TAU - 0.24, pleats=33, depth=0.012), 0.04), orange)
    b.add(*thick(loft([(1.57, 0.215, 0.2, -0.03), (1.51, 0.225, 0.205, -0.02), (1.45, 0.255, 0.215, -0.01)], 40, 0.55, TAU - 0.55), 0.045), "#28334e")
    for s in (-1, 1):
        pts = [(s * 0.115, 1.44, 0.2), (s * 0.135, 1.22, 0.315), (s * 0.145, 0.98, 0.36), (s * 0.13, 0.75, 0.355)]
        b.add(*tube(pts, [0.014] * 4, 10, 7), orange)
        b.add(*moved(box(0.15, 0.028, 0.02, 0.008), (s * 0.27, 1.17, 0.29), (-0.05, s * 0.75, 0)), ice, glow=True)
        b.add(*moved(ball((0.098, 0.115, 0.062), 18, 12), (s * 0.235, 1.445, 0.245), (0.25, s * 0.55, 0)), "#28334e")
        b.add(*moved(hoop(0.08, 0.026, 22, 8), (s * 0.26, 1.445, 0.29), (0.25, s * 0.55, 0)), orange)
        b.add(*moved(ball((0.055, 0.062, 0.02), 14, 8), (s * 0.268, 1.445, 0.302), (0.25, s * 0.55, 0)), ice, glow=True)
    b.add(*tube([(-0.25, 1.52, 0.2), (-0.31, 1.58, 0.0), (-0.18, 1.62, -0.24), (0.18, 1.62, -0.24), (0.31, 1.58, 0.0), (0.25, 1.52, 0.2)], [0.032] * 6, 24, 9), orange)
    # Tag on a cord
    b.add(*tube([(-0.09, 1.44, 0.21), (0, 1.27, 0.262), (0.09, 1.44, 0.21)], [0.007] * 3, 9, 5), "#28334e")
    b.add(*moved(box(0.055, 0.09, 0.016, 0.01), (0, 1.22, 0.278)), "#c9d6ee")
    for s, k in ((-1, "armL"), (1, "armR")):
        arm(g[k], s, navy, orange, skin, 1.08)
        g[k].add(*tube([(s * 0.066, -0.2, 0.22), (s * 0.06, -0.19, 0.265)], [0.1235, 0.121], 3, 16), "#eef3ff")
    leg_parts(g, 1, "#252e47", "#f3f6ff", orange, "#8fd8ff")
    hr = Hair(h, "#1f2b55", "#34488a", "#6f8fe0")
    hr.cap(0.92, 2.1)
    w0 = (2.7, 0.3)
    # Back and sides, layered from the nape up
    for a in np.linspace(1.5, TAU - 1.5, 9):
        hr.lock([on(a, 0.9, 0.05), on(a, 1.45, 0.075), on(a + 0.06, 1.95, 0.09), on(a + 0.12, 2.35, 0.19)], 0.15, 0.55, steps=8)
    for a, t, k in [(1.25, 1.05, 0.33), (1.8, 0.95, 0.36), (2.4, 0.9, 0.38), (3.05, 0.85, 0.4), (3.75, 0.9, 0.38), (4.4, 0.95, 0.36), (5.0, 1.02, 0.33), (5.5, 0.8, 0.27), (0.75, 0.78, 0.27)]:
        hr.lock([on(a, 0.15, 0.03), on(a, t * 0.6, 0.09), on(a + 0.08, t * 0.9, 0.17), on(a + 0.22, t + 0.18, k)], 0.17, 0.6, steps=9)
    for a, t, k in [(0.1, 0.42, 0.27), (1.6, 0.36, 0.29), (3.3, 0.4, 0.3), (4.9, 0.36, 0.29)]:
        hr.lock([on(a, 0.05, 0.03), on(a, t * 0.6, 0.13), on(a + 0.3, t + 0.25, k)], 0.15, 0.65, steps=8)
    # Fringe blown to one side
    for e, t, w, c in [(-1.2, 1.5, 0.12, None), (-0.9, 1.4, 0.125, None), (-0.6, 1.3, 0.125, None), (-0.3, 1.26, 0.12, None), (0.02, 1.2, 0.115, None), (0.32, 1.27, 0.115, None), (0.64, 1.34, 0.12, None), (0.94, 1.42, 0.12, None), (1.22, 1.52, 0.115, None)]:
        hr.lock([on(e + 0.55, 0.22, 0.05), on(e + 0.42, 0.62, 0.1), on(e + 0.2, 0.98, 0.115), on(e, t, 0.06)], w, 0.5, steps=9)
    hr.lock([on(0.75, 0.3, 0.08), on(0.62, 0.66, 0.13), on(0.42, 1.0, 0.14), on(0.17, 1.33, 0.085)], 0.082, 0.55, root="#5fbdf5", tip="#c9f0ff", steps=9, light=False)
    for s in (-1, 1):
        hr.lock([on(s * 1.3, 1.1, 0.06), on(s * 1.33, 1.5, 0.065), on(s * 1.24, 1.86, 0.05)], 0.07, 0.55, steps=7)
        h.add(*moved(ball((0.02, 0.02, 0.02), 8, 6), (s * 0.6, -0.19, 0.02)), ice)
    return g


# Muse, the signal artist: violet twin tails that fade to pink, a clear visor,
# a star clip and a cropped hooded jacket over a pleated skirt.
def muse():
    g = new()
    skin, lilac, mint, plum = "#ffdcd3", "#dcc0ff", "#3ff0e0", "#4a2f73"
    b, h = g["body"], g["head"]
    head(h, skin)
    neck(b, skin)
    b.add(*loft([(1.5, 0.135, 0.125, 0), (1.4, 0.25, 0.19, 0), (1.1, 0.28, 0.23, 0.01), (0.9, 0.3, 0.26, 0.01)], 32), "#2f2148")
    b.add(*thick(loft([(0.93, 0.3, 0.26, 0.01), (0.85, 0.37, 0.325, 0.01), (0.72, 0.485, 0.43, 0.015)], 72, pleats=18, depth=0.05), 0.012), plum)
    b.add(*loft([(0.725, 0.487, 0.432, 0.015), (0.712, 0.492, 0.437, 0.015), (0.7, 0.487, 0.432, 0.015)], 72, steps=4, pleats=18, depth=0.05), mint, glow=True)
    b.add(*thick(loft([(1.49, 0.2, 0.175, -0.01), (1.41, 0.33, 0.245, 0), (1.22, 0.395, 0.305, 0.0), (1.06, 0.41, 0.33, 0.01), (0.98, 0.385, 0.31, 0.01)], 44, 0.2, TAU - 0.2), 0.04), lilac)
    b.add(*thick(loft([(0.995, 0.39, 0.315, 0.01), (0.95, 0.395, 0.32, 0.01), (0.915, 0.385, 0.31, 0.01)], 60, 0.18, TAU - 0.18, pleats=30, depth=0.012), 0.035), "#ff9ad6")
    # Hood lying on the shoulders
    b.add(*thick(moved(loft([(0.0, 0.25, 0.2, -0.02), (0.08, 0.34, 0.27, -0.06), (0.15, 0.33, 0.27, -0.08), (0.19, 0.26, 0.2, -0.06)], 40, 0.62, TAU - 0.62), (0, 1.38, 0)), 0.045), lilac)
    b.add(*moved(ball((0.23, 0.17, 0.13), 20, 12), (0, 1.4, -0.27), (-0.25, 0, 0)), lilac)
    b.add(*tube([(-0.21, 1.42, 0.17), (-0.33, 1.52, -0.02), (-0.2, 1.57, -0.27), (0.2, 1.57, -0.27), (0.33, 1.52, -0.02), (0.21, 1.42, 0.17)], [0.018] * 6, 24, 8), "#ff9ad6")
    b.add(*tube([(0, 1.555, 0), (0, 1.6, 0)], [0.131, 0.129], 3, 20), "#2b2038")
    b.add(*moved(ball((0.026, 0.026, 0.016), 10, 8), (0, 1.575, 0.132)), mint, glow=True)
    for s in (-1, 1):
        b.add(*tube([(s * 0.1, 1.42, 0.215), (s * 0.11, 1.28, 0.3), (s * 0.095, 1.17, 0.338)], [0.011] * 3, 8, 6), "#ffffff")
        b.add(*tube([(s * 0.095, 1.175, 0.338), (s * 0.094, 1.125, 0.342)], [0.017, 0.017], 3, 8), mint, glow=True)
        b.add(*tube([(s * 0.225, 1.33, 0.262), (s * 0.27, 1.16, 0.3), (s * 0.27, 1.02, 0.305)], [0.009] * 3, 8, 6), mint, glow=True)
    for s, k in ((-1, "armL"), (1, "armR")):
        arm(g[k], s, lilac, "#ff9ad6", skin, 1.03, 0.008)
        g[k].add(*tube([(s * 0.075, -0.205, 0.2), (s * 0.072, -0.2, 0.218)], [0.127, 0.1265], 3, 18), mint, glow=True)
    leg_parts(g, 2, "#33254d", "#ff9ad6", "#ffffff", "#ffffff")
    hr = Hair(h, "#7a38bd", "#9d55dc", "#d79bff")
    hr.cap(0.95, 2.12)
    for s in (-1, 1):
        # Combed back into the tails
        for a, t in [(0.5, 0.5), (0.95, 0.8), (1.5, 1.35), (2.0, 1.6), (2.5, 1.75), (2.95, 1.7)]:
            hr.lock([on(s * a, t, 0.045), on(s * (a * 0.6 + 0.68), t * 0.72 + 0.2, 0.085), np.array([s * 0.5, 0.37, -0.12])], 0.15, 0.5, shape=[0.3, 0.9, 1, 0.9, 0.6, 0.35], steps=8)
        hr.lock([on(s * 0.95, 0.95, 0.07), on(s * 1.06, 1.4, 0.08), (s * 0.545, -0.3, 0.23), (s * 0.49, -0.52, 0.28)], 0.07, 0.6, steps=9, tip="#e070d0")
        tail = g["swayA" if s < 0 else "swayB"]
        th = Hair(tail, "#8340c6", "#ff86cc", "#c88bff")
        tail.add(*ball((0.13, 0.13, 0.13), 14, 10), rgb("#8340c6"))
        tail.add(*moved(hoop(0.115, 0.034, 26, 9), (s * 0.085, 0.02, 0), (0, PI / 2, 0.32 * s)), "#58fff0", glow=True)
        for i in range(6):
            a = TAU * i / 6
            ox, oz = 0.085 * math.cos(a), 0.105 * math.sin(a)
            l = 1.18 + 0.1 * math.sin(i * 2.1)
            pts = [(s * 0.07, 0.02, 0), (s * 0.27 + ox * 0.8, 0.06, oz), (s * 0.43 + ox * 1.3, -0.3, oz * 1.5), (s * 0.4 + ox * 1.35, -0.74, oz * 1.5), (s * (0.5 + 0.05 * (i % 3)) + ox, -l, oz * 0.7 + 0.03)]
            th.lock(pts, 0.125, 0.8, part=tail, shape=[0.5, 0.95, 1, 1, 0.75, 0.02], steps=13, light=False)
    for e, t, w in [(-1.02, 1.5, 0.12), (-0.72, 1.36, 0.125), (-0.42, 1.27, 0.125), (-0.13, 1.23, 0.12), (0.16, 1.24, 0.12), (0.45, 1.28, 0.125), (0.75, 1.37, 0.125), (1.04, 1.5, 0.12)]:
        hr.lock([on(e * 0.35, 0.18, 0.04), on(e * 0.7, 0.6, 0.085), on(e * 0.95, 0.95, 0.1), on(e, t, 0.055)], w, 0.5, steps=9)
    hr.lock([on(0.24, 0.4, 0.085), on(0.42, 0.78, 0.122), on(0.56, 1.05, 0.122), on(0.6, 1.33, 0.08)], 0.05, 0.6, root="#ff8fd2", tip="#ffc4ea", steps=8, light=False)
    # Visor pushed up, and a five-point star clip
    pts = [on(a, 0.86, 0.15) for a in np.linspace(-1.42, 1.42, 9)]
    h.add(*tube(pts, [0.058] * 9, 30, 10, 0.35, out=(0, 0, 0)), "#7ff7ee", glow=True)
    for s in (-1, 1):
        h.add(*moved(ball((0.045, 0.07, 0.07), 12, 8), on(s * 1.45, 0.88, 0.15)), "#2b2038")
    star = []
    for i in range(10):
        r = 0.095 if i % 2 == 0 else 0.045
        a = PI / 2 + i * PI / 5
        star.append((r * math.cos(a), r * math.sin(a), 0))
    v = np.array(star + [(0, 0, 0.03), (0, 0, -0.02)])
    f = [(10, i, (i + 1) % 10) for i in range(10)] + [(11, (i + 1) % 10, i) for i in range(10)]
    h.add(*moved((v, f), on(-0.62, 1.02, 0.14), (-0.35, -0.6, 0.2)), "#ffd65c")
    return g


# Codex, the workshop inventor: a soft wavy teal cut, brass goggles, an open
# mint coat with rolled lapels, a mustard scarf and a pocket full of tools.
def codex():
    g = new()
    skin, mint, deep, brass = "#ffe2cc", "#c6f0e2", "#23474c", "#d99b3c"
    b, h = g["body"], g["head"]
    head(h, skin)
    neck(b, skin)
    b.add(*loft([(1.56, 0.142, 0.132, 0), (1.47, 0.16, 0.145, 0), (1.4, 0.26, 0.2, 0), (1.12, 0.3, 0.245, 0.01), (0.76, 0.33, 0.29, 0.01)], 32), deep)
    b.add(*thick(loft([(1.5, 0.2, 0.18, -0.02), (1.42, 0.335, 0.25, 0), (1.2, 0.385, 0.305, 0.0), (1.0, 0.37, 0.305, 0.01), (0.84, 0.42, 0.36, 0.01), (0.66, 0.5, 0.42, 0.0)], 48, 0.36, TAU - 0.36, pleats=5, depth=0.03), 0.032), mint)
    b.add(*moved(loft([(0.99, 0.32, 0.275, 0.012), (0.93, 0.325, 0.28, 0.012)], 36)), "#6d4a34")
    b.add(*moved(box(0.095, 0.085, 0.03, 0.012), (0, 0.96, 0.29)), brass)
    for s in (-1, 1):
        lapel = np.array([(s * 0.1, 1.47, 0.2), (s * 0.235, 1.44, 0.21), (s * 0.27, 1.3, 0.285), (s * 0.19, 1.12, 0.335), (s * 0.125, 1.07, 0.335), (s * 0.12, 1.28, 0.3)])
        b.add(*thick((lapel, [(0, 1, 2, 3, 4, 5)][::1] if s < 0 else [(5, 4, 3, 2, 1, 0)]), 0.03), "#f4fffa")
        for y in (0.99, 0.87):
            b.add(*moved(ball((0.024, 0.024, 0.014), 10, 8), (s * 0.19, y, 0.362 + (0.99 - y) * 0.3)), brass)
        b.add(*moved(box(0.155, 0.13, 0.03, 0.014), (s * 0.31, 0.9, 0.3), (-0.12, s * 0.72, 0)), "#aee3d1")
    b.add(*moved(box(0.13, 0.12, 0.028, 0.014), (0.265, 1.2, 0.285), (-0.1, 0.62, 0)), "#aee3d1")
    for x, c, l in ((0.235, "#e85d4a", 0.1), (0.268, "#f2c14e", 0.075), (0.3, "#48617f", 0.09)):
        z = 0.31 - (x - 0.235) * 0.65
        b.add(*tube([(x, 1.22, z), (x, 1.26 + l, z - 0.012)], [0.012, 0.011], 3, 8), c)
    for k, (y, r) in enumerate(((1.5, 0.225), (1.555, 0.205))):
        v, f = moved(hoop(r, 0.062, 34, 12, 1.0), (0, y, 0.0), (PI / 2 - 0.12 + 0.2 * k, 0, 0.1 * k))
        v[:, 2] *= 0.94
        b.add(v, f, brass if k else "#c98a2f")
    t = g["swayA"]
    t.add(*thick(moved(loft([(0, 0.055, 0.03, 0), (-0.15, 0.075, 0.035, 0.05), (-0.38, 0.085, 0.032, 0.09)], 20), (0, 0, 0.0)), 0.004), brass)
    for x in np.linspace(-0.065, 0.065, 5):
        t.add(*tube([(x, -0.37, 0.09), (x * 1.1, -0.44, 0.095)], [0.014, 0.008], 3, 6), "#f2c14e")
    for s, k in ((-1, "armL"), (1, "armR")):
        arm(g[k], s, mint, "#f4fffa", skin, 1.0, 0.012)
    leg_parts(g, 3, "#2b4c55", "#7b5236", "#3a2a24", "#d99b3c")
    hr = Hair(h, "#1f8f7e", "#41c4a8", "#a4ffe6")
    hr.cap(0.95, 2.15)

    def wave(a, t0, t1, w, lift=0.08, flip=0.13, amp=0.12):
        s = 1 if a < PI else -1
        hr.lock([on(a, t0, 0.05), on(a + s * amp, (t0 * 2 + t1) / 3, lift + 0.02), on(a - s * amp, (t0 + 2 * t1) / 3, lift + 0.045), on(a + s * amp * 0.5, t1, lift + flip)], w, 0.6, steps=11, shape=[0.4, 0.95, 1, 1, 0.75, 0.04])

    for i, a in enumerate(np.linspace(1.3, TAU - 1.3, 11)):
        wave(a, 0.7, 2.28 + 0.07 * (i % 2), 0.15)
    for i, a in enumerate(np.linspace(1.2, TAU - 1.2, 9)):
        wave(a, 0.25, 1.75 + 0.08 * (i % 2), 0.16, 0.1, 0.09)
    for e, t, w in [(-1.22, 1.62, 0.13), (-0.92, 1.47, 0.135), (-0.6, 1.34, 0.135), (-0.27, 1.24, 0.13), (0.07, 1.22, 0.12), (0.42, 1.3, 0.13), (0.78, 1.44, 0.135), (1.14, 1.6, 0.13)]:
        hr.lock([on(e * 0.4 - 0.3, 0.2, 0.04), on(e * 0.75 - 0.25, 0.62, 0.095), on(e - 0.02, 0.98, 0.115), on(e + 0.12, t, 0.055)], w, 0.55, steps=9)
    # Two stray curls on top
    hr.lock([on(0.2, 0.1, 0.04), (0.06, 0.78, 0.02), (0.2, 0.9, 0.05), (0.27, 0.8, 0.09)], 0.05, 0.7, steps=10, tip="#a4ffe6", light=False)
    hr.lock([on(3.6, 0.12, 0.04), (-0.05, 0.74, -0.12), (-0.17, 0.82, -0.1), (-0.21, 0.74, -0.06)], 0.042, 0.7, steps=9, light=False)
    # Goggles
    strap = [on(a, 0.92 + 0.34 * (1 - math.cos(a)) / 2, 0.14) for a in np.linspace(0, TAU, 17)]
    h.add(*tube(strap, [0.036] * 17, 44, 8, 0.4, out=(0, 0, 0), caps=False), "#4a3428")
    for s in (-1, 1):
        at = on(s * 0.37, 0.92, 0.17)
        turn = (-0.66, s * 0.4, 0)
        h.add(*moved(hoop(0.128, 0.036, 28, 10), at, turn), brass)
        h.add(*moved(ball((0.118, 0.118, 0.035), 20, 10), at, turn), "#9dfff0", glow=True)
        h.add(*moved(tube([(-0.055, 0.03, 0.037), (0.0, 0.065, 0.036)], [0.013, 0.013], 3, 6), at, turn), "#ffffff", glow=True)
    h.add(*moved(ball((0.055, 0.03, 0.035), 10, 8), on(0, 0.92, 0.18)), brass)
    return g


CAST = [("claude", claude), ("grok", grok), ("muse", muse), ("codex", codex)]


def joined(pieces):
    """One mesh per part, welded per piece, with outward normals."""
    V, N, C, I, n = [], [], [], [], 0
    for v, f, c in pieces:
        mesh = bpy.data.meshes.new("m")
        mesh.from_pydata([tuple(p) for p in v], [], f)
        mesh.validate()
        import bmesh

        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        nm = np.array([x.normal[:] for x in mesh.vertices])
        tri = np.array([p.vertices[:] for p in mesh.polygons], int)
        V.append(np.array([x.co[:] for x in mesh.vertices]))
        N.append(nm)
        C.append(c)
        I.append(tri + n)
        n += len(v)
        bpy.data.meshes.remove(mesh)
    return np.vstack(V), np.vstack(N), np.clip(np.vstack(C), 0, 255), np.vstack(I)


SCALE = 12000  # Units per app unit in the packed file


def pack(parts):
    table, blob = {}, bytearray()
    for name, part in parts.items():
        for kind in ("solid", "glow"):
            pieces = getattr(part, kind)
            if not pieces:
                continue
            v, n, c, i = joined(pieces)
            assert len(v) < 65536 and np.abs(v).max() * SCALE < 32767, (name, len(v), np.abs(v).max())
            start = len(blob)
            blob += (v * SCALE).round().astype("<i2").tobytes()
            blob += i.astype("<u2").tobytes()
            blob += (n * 127).round().astype("i1").tobytes()
            blob += c.round().astype("u1").tobytes()
            blob += b"\0" * (-len(blob) % 4)
            table[name + ("" if kind == "solid" else "Glow")] = [start, len(v), len(i) * 3]
    return table, bytes(blob)


def export(cast):
    fv, ff, fuv = face_sheet()
    tri = [t for a, b, c, d in ff for t in ((a, b, c), (a, c, d))]
    out = ["// Built by art/characters.py in Blender. Do not edit by hand.\n"]
    total = 0
    figures = []
    for (name, _), parts in zip(CAST, cast):
        table, blob = pack(parts)
        total += sum(t[2] // 3 for t in table.values())
        figures.append({"parts": table, "data": base64.b64encode(blob).decode()})
        print(name, {k: v[2] // 3 for k, v in table.items()}, len(blob))
    sheet = {
        "position": [round(float(x), 4) for p in fv for x in p],
        "uv": [round(float(x), 4) for p in fuv for x in p],
        "index": [int(i) for t in tri for i in t],
    }
    out.append("export const scale = %d;\n" % SCALE)
    out.append("export const sheet = " + json.dumps(sheet, separators=(",", ":")) + ";\n")
    out.append("export const figures = " + json.dumps(figures, separators=(",", ":")) + ";\n")
    path = os.path.join(HERE, "..", "ui", "figures.js")
    with open(path, "w") as fh:
        fh.write("".join(out))
    print("triangles", total, "file", os.path.getsize(path))


PLACE = {"head": (0, 1.965, 0), "armL": (-0.35, 1.36, 0), "armR": (0.35, 1.36, 0), "legL": (-0.18, 0.86, 0), "legR": (0.18, 0.86, 0)}
SWAY = [{"swayA": (0.44, -0.36, 0.2)}, {}, {"swayA": (-0.52, 0.37, -0.13), "swayB": (0.52, 0.37, -0.13)}, {"swayA": (-0.13, 1.47, 0.25)}]
ON_BODY = {3}  # Codex's scarf hangs from the body, the rest from the head


def scene(cast, render):
    """Lay the cast out as normal Blender objects for editing by hand."""
    mat = {}
    for kind in ("Solid", "Glow"):
        m = mat[kind] = bpy.data.materials.new(kind)
        m.use_nodes = True
        nodes, links = m.node_tree.nodes, m.node_tree.links
        col = nodes.new("ShaderNodeVertexColor")
        col.layer_name = "Color"
        bsdf = nodes["Principled BSDF"]
        links.new(col.outputs[0], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.62
        if kind == "Glow":
            links.new(col.outputs[0], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = 1.2
    for n, ((name, _), parts) in enumerate(zip(CAST, cast)):
        top = bpy.data.objects.new(name.title(), None)
        bpy.context.collection.objects.link(top)
        top.rotation_euler = (PI / 2, 0, 0)
        top.location = ((n - 1.5) * 1.75, 0, 0)
        for part, data in parts.items():
            if part == "seated":
                continue
            at = np.array(PLACE.get(part, (0, 0, 0)), float)
            if part.startswith("sway"):
                at = np.array(SWAY[n].get(part, (0, 0, 0)), float) + (0 if n in ON_BODY else np.array(PLACE["head"]))
            for kind in ("solid", "glow"):
                if not getattr(data, kind):
                    continue
                v, _, c, i = joined(getattr(data, kind))
                me = bpy.data.meshes.new(name + " " + part)
                me.from_pydata([tuple(p) for p in v], [], [tuple(int(k) for k in t) for t in i])
                att = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
                lin = np.where(c / 255 <= 0.04045, c / 255 / 12.92, ((c / 255 + 0.055) / 1.055) ** 2.4)
                att.data.foreach_set("color", np.hstack([lin, np.ones((len(c), 1))]).ravel())
                me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
                me.materials.append(mat[kind.title()])
                o = bpy.data.objects.new(name + " " + part + (" glow" if kind == "glow" else ""), me)
                bpy.context.collection.objects.link(o)
                o.parent = top
                o.location = at
        paint = os.path.join(HERE, "face-%s.png" % name)
        if os.path.exists(paint):
            v, f, uv = face_sheet()
            me = bpy.data.meshes.new(name + " face")
            me.from_pydata([tuple(p) for p in v], [], f)
            layer = me.uv_layers.new(name="UV")
            for loop in me.loops:
                layer.data[loop.index].uv = uv[loop.vertex_index]
            me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
            m = bpy.data.materials.new(name + " face")
            m.use_nodes = True
            image = m.node_tree.nodes.new("ShaderNodeTexImage")
            image.image = bpy.data.images.load(paint)
            image.image.pack()
            bsdf = m.node_tree.nodes["Principled BSDF"]
            m.node_tree.links.new(image.outputs[0], bsdf.inputs["Base Color"])
            m.node_tree.links.new(image.outputs[1], bsdf.inputs["Alpha"])
            me.materials.append(m)
            o = bpy.data.objects.new(name + " face", me)
            bpy.context.collection.objects.link(o)
            o.parent, o.location = top, PLACE["head"]
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "characters.blend"), compress=True)
    if not render:
        return
    s = bpy.context.scene
    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    s.collection.objects.link(cam)
    cam.data.type, cam.data.ortho_scale = "ORTHO", 7.4
    cam.location, cam.rotation_euler = (0, -10, 2.4), (PI / 2 - 0.12, 0, 0)
    s.camera = cam
    for loc, power, size in (((-4, -6, 7), 900, 5), ((6, -5, 3), 260, 6), ((0, 6, 6), 500, 5)):
        l = bpy.data.objects.new("Light", bpy.data.lights.new("Light", "AREA"))
        l.data.energy, l.data.size, l.location = power, size, loc
        s.collection.objects.link(l)
        l.rotation_euler = (Vector((0, 0, 1.3)) - l.location).to_track_quat("-Z", "Y").to_euler()
    s.world = s.world or bpy.data.worlds.new("World")
    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.6, 0.75, 1)
    s.render.engine, s.cycles.samples, s.cycles.use_denoising = "CYCLES", 24, False
    s.view_settings.view_transform = "Standard"
    s.render.resolution_x, s.render.resolution_y = 1480, 640
    s.render.filepath = os.path.join(os.environ.get("PREVIEW", HERE), "preview.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cast = [build() for _, build in CAST]
    export(cast)
    scene(cast, "--render" in sys.argv)
