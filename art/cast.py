"""Dress the four desk characters and pack them for the app.

They start from VRoid Studio's CC0 sample models. Get those from
https://github.com/madjin/vrm-samples (vroid/beta), then run:

    python3 art/cast.py path/to/vrm-samples/vroid/beta [seat]

Needs numpy and Pillow. In these files the face looks along -Z and the
character's left hand is at -X. Results go to ui/cast, one per seat.
"""

import pathlib, sys
import numpy as np
from PIL import Image

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from vrm import Character, Piece, join, rgb, unit

OUT = pathlib.Path(__file__).resolve().parent.parent / "ui" / "cast"
HEAD = np.array([0.093, 0.1, 0.112])  # scalp radii


def pick(*cases):
    """np.select for colours: pairs of mask and colour, then the default."""
    out = np.array(np.broadcast_to(cases[-1], (len(cases[0][0]), 3)), float)
    for mask, c in reversed(cases[:-1]):
        out[mask] = c if np.ndim(c) == 1 else c[mask]
    return out


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


# ---- shapes ----


def loft(rows, closed=False):
    """A sheet through rows of points. U runs along a row, V down the rows."""
    rows = np.asarray(rows, float)
    r, n = rows.shape[:2]
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, r))
    T = []
    for i in range(r - 1):
        for k in range(n if closed else n - 1):
            a, b = i * n + k, i * n + (k + 1) % n
            T += [(a, a + n, b), (b, a + n, b + n)]
    return rows.reshape(-1, 3), np.stack([u.ravel(), v.ravel()], 1), T


def ball(at, r, n=14, m=9):
    a, b = np.linspace(0, 2 * np.pi, n), np.linspace(-np.pi / 2, np.pi / 2, m)
    rows = [[(at[0] + r[0] * np.cos(e) * np.cos(t), at[1] + r[1] * np.sin(e), at[2] + r[2] * np.cos(e) * np.sin(t)) for t in a] for e in b]
    return loft(rows)


def curve(points, n):
    """A smooth line through a few points."""
    p = np.asarray(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, len(p) - 3 - 1e-6, n)
    i, f = t.astype(int), (t % 1)[:, None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (3 * b - a - 3 * c + d) * f**3)


def lock(points, width, center, thick=0.35, n=11, tip=0.0, root=0.55, face=None, sharp=1.7):
    """One lock of hair: wide in the middle, pointed at the end, a soft ridge outside."""
    c = curve(points, n)
    t = np.linspace(0, 1, n)
    along = unit(np.gradient(c, axis=0))
    out = c - center if face is None else np.broadcast_to(face, c.shape)
    out = unit(out - (out * along).sum(1, keepdims=True) * along)
    side = np.cross(along, out)
    w = width * np.where(t < 0.35, root + (1 - root) * np.sin(t / 0.35 * np.pi / 2), 1 - (1 - tip) * (np.clip(t - 0.35, 0, 1) / 0.65) ** sharp)
    rows = []
    for k in range(n):
        s, o = side[k] * w[k] / 2, out[k] * w[k] * thick
        rows.append([c[k] - s, c[k] - s * 0.5 + o * 0.75, c[k] + o, c[k] + s * 0.5 + o * 0.75, c[k] + s, c[k] - o * 0.35, c[k] - s])
    P, U, T = loft(rows)
    return P, U, [(a, d, b) for a, b, d in T]


def hair(who, name, locks, img, line=1):
    """Join locks into one piece, with normals that round off over the head."""
    parts = []
    for k, (P, U, T) in enumerate(locks):
        p = who.solid(P, U, T, "head", True)
        away = unit(p.P - (who.bone("head") + [0, 0.1, 0]))
        p.N = unit(p.N * 0.7 + away * 0.6)
        parts.append(p)
    return who.add(name, join(parts), img, line=line)


def strands(stops, seed=1, streak=0.1, size=(128, 256), shine=0.0, at=0.3):
    """A hair picture: colours from root to tip with fine streaks and a shine."""
    rng = np.random.default_rng(seed)
    w, h = size
    v = np.linspace(0, 1, h)
    c = np.stack([np.interp(v, [s[0] for s in stops], [rgb(s[1])[i] for s in stops]) for i in range(3)], -1)
    a = np.repeat(c[:, None], w, 1)
    lines = np.interp(np.arange(w), np.arange(0, w + 8, 4), rng.normal(0, 1, len(np.arange(0, w + 8, 4))))
    a = a * (1 + streak * lines[None, :, None] * 0.6)
    if shine:
        edge = at + 0.035 * np.interp(np.arange(w), np.arange(0, w + 16, 8), rng.uniform(-1, 1, len(np.arange(0, w + 16, 8))))
        band = np.exp(-(((v[:, None] - edge[None]) / 0.05) ** 2))
        a = a + shine * band[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype("u1"), "RGB").convert("RGBA")


def shade_image(stops, size=(8, 128), across=False):
    im = strands(stops, streak=0, size=size)
    return im.rotate(90, expand=True) if across else im


def on_head(who, az, el, r=1.0):
    """A place on the scalp. Azimuth 0 is the face, 90 the character's left."""
    a, e = np.radians(az), np.radians(el)
    c = who.bone("head") + [0, 0.105, 0.002]
    return c + HEAD * r * np.array([-np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e)])


def weigh_like(piece, target):
    """Move a new shape with the nearest part of a garment."""
    for i in range(0, len(piece.P), 256):
        near = ((piece.P[i : i + 256, None] - target.P[None]) ** 2).sum(-1).argmin(1)
        piece.J[i : i + 256], piece.W[i : i + 256] = target.J[near], target.W[near]
    return piece


def front(piece, x, y, lift):
    """The garment's front surface at a point, lifted off a little."""
    p = piece.P[piece.P[:, 2] < 0]
    d = (p[:, 0] - x) ** 2 + (p[:, 1] - y) ** 2
    k = d.argsort()[:6]
    w = 1 / (d[k] + 1e-5)
    return np.array([x, y, (p[k, 2] * w).sum() / w.sum() - lift])


def hemmed(light, line, size=128, width=5):
    """Plain cloth with a stitched edge, for sheets."""
    a = np.tile(rgb(light), (size, size, 1))
    for cut in (np.s_[:width], np.s_[-width:], np.s_[:, :width], np.s_[:, -width:]):
        a[cut] = rgb(line)
    return Image.fromarray((a * 255).astype("u1"), "RGB").convert("RGBA")


# ---- faces ----


def face(who, skin, iris, brow, lash, narrow=0.0, stern=0.0, long=0.0, extra=None, white="#ffffff"):
    """Skin tone, eyes and expression. `narrow` borrows from the blink shape."""
    hy = who.bone("head")[1]
    for name, p in who.pieces.items():
        if not p.shapes:
            continue
        if narrow and any(k in name for k in ("Eye", "Face_00", "Lash", "line")):
            p.P = p.P + p.shapes["blink"] * narrow
            p.shapes["blink"] = p.shapes["blink"] * (1 - narrow)
        if "Brow" in name and stern:
            p.P[:, 1] -= stern * np.clip(1 - np.abs(p.P[:, 0]) / 0.045, -0.6, 1)
        low = np.clip((hy + 0.035 - p.P[:, 1]) / 0.08, 0, 1)
        p.P[:, 1] -= long * low
        p.P[:, 0] *= 1 - long * 3.0 * low
    # Anime faces are lit as one smooth shape, not by every bump
    p = who.pieces[who.find("Face_00_SKIN")]
    q = p.P - [0, hy + 0.06, -0.03]
    ball_ = unit(np.stack([q[:, 0] * 0.55, q[:, 1] * 0.25 + 0.012, -np.abs(q[:, 2]) - 0.02], 1))
    ahead = np.clip((0.0 - p.P[:, 2]) / 0.06, 0, 1)[:, None]
    p.N = unit(p.N * (1 - 0.88 * ahead) + ball_ * 0.88 * ahead)
    tone = rgb(skin)

    def colour(P, N, old):
        # The old blush and lines stay, over the new tone
        c = tone * np.clip(old / np.array([1.0, 0.905, 0.85]), 0, 1.05)
        return extra(P, P[:, 1] - hy, N, c) if extra else c

    who.paint("Face_00_SKIN", colour, grain=0)
    m = who.mats[who.find("Face_00_SKIN")]
    m["shade"] = m["light"] * 0.45 + np.asarray(m["shade"]) * 0.55  # soft shadow, the face stays readable
    who.recolor("EyeIris", iris)
    for k in list(who.pieces):
        if "Brow" in k:
            who.mats[k]["light"] = who.mats[k]["shade"] = rgb(brow)
        if "Eyelash" in k or "Eyeline" in k:
            who.mats[k]["light"] = who.mats[k]["shade"] = rgb(lash)


def chest_only(hy):
    """Show the neck and throat, hide the body under a jacket."""

    def show(P):
        x, y = np.abs(P[:, 0]), P[:, 1] - hy
        return np.where((y > -0.185) & (x < 0.085) & ((P[:, 2] < 0.03) | (y > -0.09)), 1, np.where((x < 0.5) & (y > -0.7) & (y < -0.06), -1, 0))

    return show


def hairline(who, P):
    """How far a point lies above the natural hairline."""
    y = P[:, 1] - who.bone("head")[1]
    return y + who.__dict__.get("low", 0) * (P[:, 2] < -0.05) - np.interp(P[:, 2], [-0.13, -0.09, -0.06, -0.035, -0.015, 0.012, 0.04, 0.12], [0.158, 0.15, 0.128, 0.098, 0.052, 0.05, 0.02, 0.0])


def unhood(who, piece):
    """Turn the sample hoodie into a plain jacket: no hood, no strings."""
    loose = [i for n, i in who.name.items() if any(k in n for k in ("Hood", "Neck", "Head"))]
    soft = (np.isin(piece.J, loose) * piece.W).sum(1)
    top = who.bone("head")[1] - 0.105
    m = piece.mid()
    piece.keep((soft[piece.T].max(1) < 0.25) & (m[:, 1] < top + np.clip((np.abs(m[:, 0]) - 0.135) * 1.1, 0, 0.055)))
    z = piece.P[:, 2]
    back = (z > 0.094) & (piece.P[:, 1] > top - 0.13)
    piece.P[back, 2] = 0.094 + (z[back] - 0.094) * 0.12
    return piece.smooth()


def eyelet(P, hy):
    """Where the hoodie's cord holes were drawn."""
    return (np.abs(P[:, 0]) < 0.1) & (np.abs(P[:, 1] - hy + 0.155) < 0.045)


def patch(who, name, like, light, shade):
    """Fill the back of a jacket where its hood was cut away."""
    hy = who.bone("head")[1]
    rows = [[(x, y, 0.09 - 3.0 * x * x - 0.35 * max(0, y - hy + 0.14)) for x in np.linspace(-0.09, 0.09, 9)] for y in np.linspace(hy - 0.1, hy - 0.24, 7)]
    back = who.solid(*loft(rows), "chest")
    th = np.radians(np.linspace(50, 310, 33))
    side = np.abs(np.sin(th))
    rows = [np.stack([rx * np.sin(th), np.full(33, hy - drop), 0.012 - rz * np.cos(th)], 1) for rx, rz, drop in ((0.07, 0.066, 0.083), (0.1, 0.08, 0.09), (0.128, 0.086, 0.1), (0.15, 0.088, 0.122))]
    yoke = who.solid(*loft(rows), "chest")
    who.add(name, weigh_like(join([back, yoke]), like), light=light, shade=shade, line=0, double=True)


# ---- the four ----


def claude(src):
    """Lab director: swept-back dark hair, stubble, an open white coat."""
    c, donor = Character(src / "Sakurada_Fumiriya.vrm"), Character(src / "HairSample_Male.vrm")
    rng = np.random.default_rng(3)
    c.drop("Tops", "Neck", "HairBack", "_Hair_")
    unhood(donor, donor.pieces[donor.find("Tops")])
    coat = c.borrow(donor, "Tops")
    hy = c.bone("head")[1]

    def opening(y):  # half width of the shirt that shows
        return np.interp(y, [hy - 0.7, hy - 0.45, hy - 0.2, hy - 0.1], [0.075, 0.055, 0.062, 0.085])

    inner = (np.abs(coat.P[:, 0]) < opening(coat.P[:, 1])) & (coat.P[:, 2] < 0)
    coat.P[inner, 2] += 0.02

    def cloth(P, N, old):
        x, y = np.abs(P[:, 0]), P[:, 1]
        w, front_ = opening(y), P[:, 2] < 0
        tee = front_ & (x < w)
        return pick(
            (tee & (x > w - 0.007), rgb("#8d929c")),
            (tee, rgb("#c5c7cd")),
            (front_ & (x < w + 0.004), rgb("#a9afba")),
            rgb("#fbfbfd"),
        )

    def neckline(P):
        x, y = np.abs(P[:, 0]), P[:, 1]
        return -1 * ((P[:, 2] < 0) & (x < opening(y)) & (y > hy - 0.128 + x * x * 5))

    c.paint("Tops", cloth, grain=0.9, show=neckline, flat=lambda P: (P[:, 2] < 0) & ((np.abs(P[:, 0]) < opening(P[:, 1])) | eyelet(P, hy)))
    c.mats[c.find("Tops")]["alpha"] = "MASK"
    tops = c.pieces[c.find("Tops")]
    patch(c, "Coat_Back_CLOTH", tops, "#fbfbfd", "#c3c7d6")
    # Coat tail to the knee, open at the front
    top, end = c.bone("hips")[1] - 0.13, c.bone("leftLowerLeg")[1] - 0.05
    rows, legs = [], []
    a = np.linspace(0, 1, 49)
    for t in np.linspace(0, 1, 9):
        gap = np.radians(20 + 6 * t)
        th = gap + a * (2 * np.pi - 2 * gap)
        fold = 1 + (0.012 + 0.05 * t) * np.cos(th * 9 + 0.6)
        rx, rz = 0.2 + 0.04 * t, 0.164 + 0.045 * t
        rows.append(np.stack([rx * np.sin(th) * fold, np.full(49, top + 0.1 + (end - top - 0.1) * t), -0.006 - rz * np.cos(th) * fold], 1))
        legs.append(0.75 * t * np.clip(0.75 + np.cos(th), 0.12, 1))
    P, U, T = loft(rows)
    leg = np.concatenate(legs)
    left = np.clip(0.5 - P[:, 0] / 0.12, 0, 1)
    c.add("Coat_Tail_CLOTH", c.solid(P, U, T, {"hips": 1 - leg, "leftUpperLeg": leg * left, "rightUpperLeg": leg * (1 - left)}), light="#fbfbfd", shade="#c3c7d6", double=True)
    # Collar and notched lapels
    ny = hy - 0.075
    th = np.radians(np.linspace(28, 332, 33))
    back = (1 - np.cos(th)) / 2
    rows = [
        np.stack([(0.066 + 0.0 * back) * np.sin(th), ny + 0.03 * back - 0.03 * (1 - back), 0.012 - 0.064 * np.cos(th)], 1),
        np.stack([0.074 * np.sin(th), ny + 0.048 * back - 0.015 * (1 - back), 0.014 - 0.073 * np.cos(th)], 1),
        np.stack([0.1 * np.sin(th), ny + 0.012 * back - 0.03 * (1 - back), 0.014 - 0.094 * np.cos(th)], 1),
        np.stack([0.118 * np.sin(th), ny - 0.03 * back - 0.04 * (1 - back), 0.012 - 0.1 * np.cos(th)], 1),
    ]
    collar = weigh_like(c.solid(*loft(rows), "chest"), tops)
    parts = [collar]
    for s in (-1, 1):
        edge = [(0.066, -0.115), (0.06, -0.17), (0.056, -0.25), (0.054, -0.33), (0.055, -0.4)]
        wide = [(0.128, -0.125), (0.142, -0.178), (0.122, -0.25), (0.09, -0.33), (0.058, -0.402)]
        rows = [[front(tops, s * (e[0] + (w[0] - e[0]) * k), hy + e[1] + (w[1] - e[1]) * k, 0.007 + 0.007 * np.sin(k * np.pi)) for k in (0, 0.3, 0.65, 1)] for e, w in zip(edge, wide)]
        parts.append(weigh_like(c.solid(*loft(rows), "chest"), tops))
    c.add("Coat_Collar_CLOTH", join(parts), hemmed("#ffffff", "#8f95a8"), shade="#c3c7d6", line=0, double=True)
    # Breast pocket with a red pen, on the character's left
    grid = lambda x0, x1, y0, y1, lift: loft([[front(tops, x, hy + y, lift) for x in np.linspace(x0, x1, 4)] for y in np.linspace(y0, y1, 4)])
    c.add("Pocket_CLOTH", weigh_like(c.solid(*grid(-0.142, -0.09, -0.255, -0.32, 0.008), "chest"), tops), hemmed("#f6f7fb", "#9aa0b2"), shade="#c3c7d6", line=0, double=True)
    c.add("Pen_CLOTH", weigh_like(c.solid(*grid(-0.112, -0.104, -0.225, -0.27, 0.014), "chest"), tops), light="#d2232f", shade="#8f1522", double=True)
    c.paint("Bottoms", lambda P, N, old: np.tile(rgb("#a98a68"), (len(P), 1)), size=512, grain=0.35)
    c.paint("Shoes", lambda P, N, old: pick((P[:, 1] < 0.018, rgb("#e8e6df")), rgb("#2f5a41")), size=512, grain=0.3)
    c.low = 0.004
    for k in ("Body_00", "Face_00_SKIN"):  # rounder ears
        p = c.pieces[c.find(k)]
        x, y = np.abs(p.P[:, 0]), p.P[:, 1] - hy
        ear = (x > 0.079) & (np.abs(y - 0.05) < 0.06)
        p.P[ear, 0] = np.sign(p.P[ear, 0]) * (0.079 + (x[ear] - 0.079) * 0.55)
        p.P[ear, 1] -= np.clip(x[ear] - 0.079, 0, 0.03) * 0.45
    skin = "#f6d6bf"
    c.paint("Body_00", lambda P, N, old: pick((hairline(c, P) > -0.004, rgb("#1d1f2b")), ((np.abs(P[:, 0]) < 0.2) & (P[:, 1] < hy - 0.128 + P[:, 0] ** 2 * 5), rgb("#c5c7cd")), rgb(skin)), grain=0, show=chest_only(hy))

    def beard(P, y, N, k):
        x, z = np.abs(P[:, 0]), P[:, 2]
        speck = np.sin(P[:, 0] * 2100 + 3 * np.sin(P[:, 1] * 900)) * np.sin(P[:, 1] * 1300 + 2 * np.sin(P[:, 0] * 700)) > 0.72
        chin = np.clip(1 - np.hypot(x / 0.024, (y + 0.028) / 0.016), 0, 1)
        jaw = np.clip(1 - np.abs(y - np.interp(x, [0.0, 0.03, 0.06, 0.08], [-0.056, -0.04, -0.012, 0.02])) / 0.012, 0, 1) * (x > 0.025)
        k = np.where((speck & (chin + jaw > 0.25))[:, None], k * 0.62, k)
        # Sideburns and the hair's own shadow on the scalp
        return pick((hairline(c, P) > 0, rgb("#1d1f2b")), k)

    face(c, skin, ["#1e150f", "#6b4a1e", "#c39a4c"], "#1d1c26", "#1d1a22", narrow=0.24, stern=0.006, long=0.009, extra=beard)
    c.smiles = False
    # Hair: thrown back from the forehead, loose at the sides, a few strands down
    at = lambda *a: on_head(c, *a)
    mid = c.bone("head") + [0, 0.1, 0]
    L = []
    for row, (el, n, reach, lift, w) in enumerate([(35, 13, 92, 1.46, 0.036), (50, 12, 92, 1.62, 0.04), (68, 10, 84, 1.7, 0.044), (88, 9, 72, 1.64, 0.044), (108, 8, 56, 1.55, 0.042)]):
        for az in np.linspace(-84, 84, n):
            e = el - 0.12 * abs(az) * (row < 2) + (6 * np.cos(np.radians(az * 5)) if row == 0 else 0) + rng.uniform(-3, 3)
            j = rng.uniform(-20, 20)
            r = reach * rng.uniform(0.55, 1.08)
            top_ = lift + rng.uniform(-0.16, 0.12)
            puff = 1 - 0.3 * (abs(az) / 84) ** 2
            L.append(lock([at(az, e, 1.015 if row == 0 else 0.98), at(az + j * 0.15, e + r * 0.2, 1 + 0.27 * puff), at(az + j * 0.6, e + r * 0.6, 1 + (0.34 + 0.04 * row) * puff), at(az + j, e + r, 1 + (top_ - 1) * puff)], w * rng.uniform(0.8, 1.25), mid, thick=0.42, sharp=1.2))
    for az in np.linspace(-80, 80, 27):  # fine roots, so the hairline is combed and not cut
        e = 31 + 5 * np.cos(np.radians(az * 4)) - 0.13 * abs(az) + rng.uniform(-4, 4)
        L.append(lock([at(az, e, 1.0), at(az + 2, e + 12, 1.05), at(az + rng.uniform(-8, 8), e + 32, 1.24), at(az * 1.1, e + 56, 1.3)], rng.uniform(0.022, 0.032), mid, root=0.02, thick=0.3))
    for s in (-1, 1):  # sides, swept past the ears, ends kicking out
        for el, a0, a1, drop_ in [(32, 60, 122, 10), (22, 66, 132, 12), (10, 74, 140, 10), (-2, 90, 146, 14), (24, 92, 158, 24), (8, 102, 164, 24)]:
            j = rng.uniform(-8, 8)
            L.append(lock([at(s * a0, el, 1.0), at(s * (a0 * 0.62 + a1 * 0.38), el + 4, 1.12), at(s * (a0 * 0.3 + a1 * 0.7), el - drop_ * 0.4, 1.2), at(s * a1, el - drop_ + j, 1.62 + rng.uniform(-0.14, 0.1))], 0.034, mid, thick=0.4, sharp=1.25))
        L.append(lock([at(s * 76, 16, 1.0), at(s * 80, 0, 1.05), at(s * 82, -24, 1.08)], 0.02, mid, tip=0.1))
        L.append(lock([at(s * 100, 10, 1.05), at(s * 108, -20, 1.14), at(s * 112, -46, 1.3)], 0.026, mid, sharp=1.2))
    for el, n, end_ in [(62, 9, 0), (40, 9, -22), (16, 9, -46)]:  # back of the head
        for az in np.linspace(112, 248, n):
            j = rng.uniform(-9, 9)
            L.append(lock([at(az, el, 1.0), at(az, el * 0.5 + end_ * 0.5 + 8, 1.14), at(az + j, end_ + rng.uniform(-8, 8), 1.36 + rng.uniform(-0.08, 0.08))], 0.04, mid, thick=0.4, sharp=1.25))
    for az, x, y, w in [(-24, 0.046, 0.07, 0.014), (-10, 0.012, 0.092, 0.01), (6, -0.012, 0.052, 0.015), (30, -0.05, 0.078, 0.012)]:
        L.append(lock([at(az, 56, 1.02), at(az * 1.1, 46, 1.3), [x * 1.25 + 0.006, hy + y + 0.045, -0.15], [x, hy + y, -0.13]], w, mid, root=0.8))
    hair(c, "F00_Hair_00_HAIR", L, strands([(0, "#1b1d2a"), (0.55, "#262a3a"), (1, "#1a1c28")], 5, 0.22, shine=0.17, at=0.42))
    return c


def grok(src):
    """Scout: a pastel bob with one long lock, red liner, a cropped white jacket."""
    g, bob = Character(src / "HairSample_Female.vrm"), Character(src / "Sendagaya_Shibu.vrm")
    g.drop("_Hair_")
    hy = g.bone("head")[1]
    ink, red = rgb("#38344d"), rgb("#e6373f")
    skin = "#fde3d6"
    # Jacket: sleeves and a short back, worn off the shoulders
    j = g.pieces[g.find("Tops")]
    j.smooth()
    m = j.mid()
    x, y = np.abs(m[:, 0]), m[:, 1]
    torso = (x < 0.135) & (y > 1.04) & (y < 1.27)
    j.keep(((x > 0.15) & (y > 1.0)) | torso)
    arm = np.abs(j.P[:, 0]) > 0.15
    body_ = ~arm
    j.P[body_] += j.N[body_] * [0.014, 0, 0.014]
    cuff = np.interp(np.abs(j.P[:, 0]), [0.44, 0.5], [1.0, 0.5])
    j.P[arm, 1] = 1.297 + (j.P[arm, 1] - 1.297) * cuff[arm]
    j.P[arm, 2] = -0.012 + (j.P[arm, 2] + 0.012) * cuff[arm]

    def white(P, N, old):
        x, y = np.abs(P[:, 0]), P[:, 1]
        return pick(
            ((x > 0.512), rgb("#25222f")),
            ((x > 0.505), red),
            ((x < 0.14) & (y < 1.092), rgb("#25222f")),
            ((x > 0.3) & (x < 0.309), rgb("#b9c0dc")),
            rgb("#f4f6ff"),
        )

    def cut(P):
        x, y = np.abs(P[:, 0]), P[:, 1]
        off = ((x > 0.14) & (x < 0.172)) | ((x < 0.14) & ((y < 1.08) | (y > 1.235))) | ((P[:, 2] < 0) & (x < 0.062 + 0.1 * (y - 1.08)))
        return np.where(off, -1, 1)

    g.paint("Tops", white, grain=0.8, show=cut)
    g.mats[g.find("Tops")]["alpha"] = "MASK"
    g.mats[g.find("Tops")]["double"] = True
    # Black collar around the upper arms
    th = np.radians(np.linspace(32, 328, 41))
    b = (1 - np.cos(th)) / 2
    ring = lambda rx, k, y0, y1: np.stack([rx * np.sin(th), y1 * b + y0 * (1 - b) + 0.024 * np.sin(th) ** 2, np.where(np.cos(th) > 0, -(0.112 + k), 0.066 + k) * np.abs(np.cos(th)) ** 0.8], 1)
    rows = [ring(0.152, 0.004, 1.195, 1.205), ring(0.168, 0.016, 1.228, 1.25), ring(0.178, 0.026, 1.23, 1.256), ring(0.181, 0.028, 1.208, 1.23), ring(0.17, 0.018, 1.18, 1.19)]
    g.add("Collar_CLOTH", g.solid(*loft(rows), "chest"), light="#292636", shade="#15131e", double=True)
    # Bodysuit, leggings and boots are painted on the figure
    neck = g.bone("neck")[1]

    def suit(P, N, old):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        shoulder = 0.088 + 0.02 * np.clip((1.3 - y) / 0.1, 0, 1)
        d = x + np.abs(y - (neck - 0.028)) * 0.62  # keyhole at the throat
        hole = (z < 0.01) & (d < 0.017) & (y < neck + 0.03)
        ring_ = (z < 0.01) & (d < 0.022) & (y < neck + 0.036)
        above = y > neck + 0.036
        bare = (x > shoulder) & (y > 1.15)
        seam = (z < 0) & (np.abs(x - (0.045 + 0.25 * np.clip(1.2 - y, 0, 0.2) * 0.25)) < 0.0022) & (y > 0.95) & (y < 1.25)
        dash = (z < 0) & (np.abs(x - 0.05 - (1.2 - y) * 0.7) < 0.004) & (np.abs(y - 1.185) < 0.014)
        boot = y < 0.5 + 0.03 * np.cos(np.arctan2(z, P[:, 0]) * 1)
        cap = (z < 0) & (y > 0.5) & (y < 0.585) & (np.abs(x - 0.057) < 0.034)
        knee = (np.abs(y - 0.5) < 0.004) & (z < 0.02)
        vein = (y < 0.36) & (y > 0.2) & (np.abs(((x - 0.056) * 1.3 + (y % 0.05) - 0.025)) < 0.0035) & (z < 0.0)
        side = (np.abs(z - 0.0) < 0.003) & (y > 0.58) & (y < 0.88) & (x > 0.06)
        return pick(
            (hole | above, rgb(skin)),
            (ring_ | (y > neck + 0.03), red),
            (bare, rgb(skin)),
            ((x > shoulder - 0.006) & (y > 1.15), rgb("#1d1a29")),
            (dash | vein, red),
            (seam, rgb("#6d6788")),
            (knee, rgb("#1a1824")),
            (cap, rgb("#4a4660")),
            (boot, rgb("#2a2738")),
            (side, rgb("#4f4b63")),
            (y < 0.86, rgb("#7d7893")),
            ink,
        )

    hands = lambda P: np.ones(len(P), bool)
    body = g.pieces[g.find("Body_00")]
    g.paint("Body_00", suit, grain=0.25, show=hands)
    g.paint("Shoes", lambda P, N, old: pick((P[:, 1] < 0.02, red), (np.abs(P[:, 1] - 0.075) < 0.004, red), rgb("#23202f")), size=512, grain=0.3)

    def shell(name, inside, out, light, shade):
        """A close garment: a copy of the body moved outward, cut to shape."""
        f = body.mid()
        p = Piece(body.P + body.N * out, body.N.copy(), body.U.copy(), body.J.copy(), body.W.copy(), body.T.copy(), "", None, body.part.copy())
        p.keep((f[:, 1] > 0.76) & (f[:, 1] < 1.02) & (np.abs(f[:, 0]) < 0.24))
        g.add(name, p, light=light, shade=shade, double=True)
        c = rgb(light)
        g.paint(name, lambda P, N, old: np.tile(c, (len(P), 1)), size=512, grain=0, show=lambda P: np.where(inside(np.abs(P[:, 0]), P[:, 1]), 1, -1))
        g.mats[name] |= dict(alpha="MASK", shade=rgb(shade) / np.maximum(c, 0.05))

    shell("Shorts_CLOTH", lambda x, y: (y > 0.845 + 0.4 * np.clip(x - 0.04, 0, 0.14)) & (y < 0.957), 0.01, "#eef1ff", "#aab0d2")
    shell("Belt_CLOTH", lambda x, y: (y > 0.94) & (y < 0.966), 0.015, "#24212e", "#121019")
    P, U, T = ball([-0.178, 0.915, -0.03], [0.03, 0.045, 0.036], 5, 4)
    g.add("Pouch_CLOTH", g.solid(P, U, T, {"hips": np.ones(len(P))}), light="#2b2836", shade="#14121b")
    # Head
    iris = g.pieces[g.find("EyeIris")].P
    ex, eye = np.abs(iris[:, 0]).mean(), iris[:, 1].mean()

    def liner(P, y, N, k):
        x, z = np.abs(P[:, 0]), P[:, 2]
        u, w = x - ex, P[:, 1] - eye
        out = (u > 0.012) & (u < 0.034) & (np.abs(w - (0.004 + (u - 0.012) * 0.5)) < 0.006 * (1 - (u - 0.012) / 0.022)) & (z < 0)
        under = (w < -0.0125) & (w > -0.022) & (np.abs(u - 0.005) < 0.0085 * (1 + (w + 0.0125) / 0.0095)) & (z < -0.03)
        return pick((out | under, rgb("#f0503c")), k)

    face(g, skin, ["#1c2540", "#7f97c9", "#d5f1e4"], "#a9b7dd", "#17131f", narrow=0.2, stern=0.004, long=0.004, extra=liner)
    h = g.borrow(bob, "_Hair_00_HAIR_01", "F00_Hair_00_HAIR")
    top, low = h.P[:, 1].max(), h.P[:, 1].min()
    h.U = np.stack([h.U[:, 0] * 3 % 1, np.clip((top - h.P[:, 1]) / (top - low), 0.004, 0.996)], 1)
    tone = [(0, "#ffe3fb"), (0.41, "#fbdcfa"), (0.43, "#cfe0ff"), (0.75, "#c3d4fb"), (1, "#a9b4f0")]
    g.mats["F00_Hair_00_HAIR"] |= dict(img=strands(tone, 4, 0.05), light=np.ones(3), shade=np.array([0.72, 0.7, 0.93]), alpha="OPAQUE", line=0)
    mid = g.bone("head") + [0, 0.1, 0]
    at = lambda *a: on_head(g, *a)
    fringe = [lock([at(az, 72, 1.04), at(az * 1.15, 48, 1.13), [x, hy + 0.115, z], [x * 1.02, hy + 0.088, z]], 0.034, mid, thick=0.18, tip=0.75, root=0.9) for az, x, z in [(14, -0.018, -0.13), (26, -0.042, -0.123), (40, -0.066, -0.106)]]
    hair(g, "Fringe_Hair_HAIR", fringe, strands([(0, "#ffe3fb"), (0.8, "#fbdcfa"), (0.86, "#cfe0ff"), (1, "#cfe0ff")], 6, 0.05), line=0)
    g.mats["Fringe_Hair_HAIR"]["shade"] = np.array([0.72, 0.7, 0.93])
    rainbow = [(0, "#fbdcfa"), (0.3, "#f6dcfb"), (0.32, "#cfe0ff"), (0.52, "#c6dcff"), (0.54, "#aef3cf"), (0.72, "#b4f5c6"), (0.75, "#fdf6b0"), (0.88, "#fdeeb0"), (0.91, "#ffb0b8"), (1, "#ff9fb4")]
    long_ = [
        lock([at(30, 70, 1.06), at(47, 34, 1.17), [-0.094, hy + 0.05, -0.092], [-0.093, hy - 0.05, -0.105], [-0.078, hy - 0.165, -0.125]], 0.036, mid, thick=0.2, n=16),
        lock([at(36, 66, 1.05), at(56, 32, 1.16), [-0.104, hy + 0.05, -0.07], [-0.106, hy - 0.04, -0.08], [-0.1, hy - 0.12, -0.09]], 0.026, mid, thick=0.2, n=16),
        lock([at(-40, 60, 1.05), at(-58, 30, 1.13), [0.1, hy + 0.04, -0.07], [0.1, hy - 0.04, -0.078], [0.092, hy - 0.085, -0.085]], 0.016, mid, thick=0.25, n=14),
    ]
    hair(g, "Lock_Hair_HAIR", long_, strands(rainbow, 2, 0.03))
    g.mats["Lock_Hair_HAIR"]["shade"] = np.array([0.76, 0.74, 0.95])
    return g


def muse(src):
    """Chief of staff: gold hair with red ribbons, navy jacket, cravat and brooch."""
    v, donor = Character(src / "Victoria_Rubin.vrm"), Character(src / "HairSample_Female.vrm")
    v.drop("HAIR")
    hy = v.bone("head")[1]
    navy, cream, brown = rgb("#2d4270"), rgb("#f8f0e0"), rgb("#5f3a38")
    d = v.pieces[v.find("Tops")]
    waist = 1.03
    low = d.P[:, 1] < waist
    side = np.abs(d.P[:, 0]) > 0.17
    sk = low & ~side | (low & (d.P[:, 1] < 1.0))
    depth = waist - d.P[sk, 1]
    d.P[sk, 1] = waist - depth * 1.75
    d.P[sk, 0] *= 1 - 0.12 * np.clip(depth / 0.35, 0, 1)
    d.P[sk, 2] *= 1 - 0.18 * np.clip(depth / 0.35, 0, 1)
    # Let the skirt drape over the legs, seated or walking
    y, knee = d.P[sk, 1], v.bone("leftLowerLeg")[1]
    thigh, calf = np.clip((0.96 - y) / 0.16, 0, 1), np.clip((knee + 0.05 - y) / 0.1, 0, 1) * 0.9
    left = np.clip(0.5 - d.P[sk, 0] / 0.16, 0, 1)
    parts = {"hips": 1 - thigh, "leftUpperLeg": thigh * (1 - calf) * left, "rightUpperLeg": thigh * (1 - calf) * (1 - left), "leftLowerLeg": thigh * calf * left, "rightLowerLeg": thigh * calf * (1 - left)}
    J, W = np.array([v.human[k] for k in parts]), np.stack(list(parts.values()), 1)
    best = np.argsort(-W, 1)[:, :4]
    d.J[sk], w = J[best], np.take_along_axis(W, best, 1)
    d.W[sk] = w / w.sum(1, keepdims=True)
    ay = v.bone("leftUpperArm")[1] - 0.005
    ax = np.abs(d.P[:, 0])
    thin = 1 - 0.5 * np.clip((ax - 0.29) / 0.05, 0, 1)
    sleeve = ax > 0.2
    d.P[sleeve & ~sk, 1] = ay + (d.P[sleeve & ~sk, 1] - ay) * thin[sleeve & ~sk]
    d.P[sleeve & ~sk, 2] = -0.004 + (d.P[sleeve & ~sk, 2] + 0.004) * thin[sleeve & ~sk]
    d.smooth()

    def dress(P, N, old):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        hem = 1.135 - 0.03 * np.cos(np.clip(x / 0.12, 0, 1) * np.pi)
        arm = (x > 0.16) & (y > 1.2)
        slit = arm & (x < 0.29) & (N[:, 1] > 0.55) & (np.abs(z + 0.004) < 0.03)
        trim = arm & (x < 0.295) & (N[:, 1] > 0.5) & (np.abs(z + 0.004) < 0.034)
        jacket = y > hem
        shirt = (z < 0) & (x < 0.034 + 0.3 * np.clip(y - 1.32, 0, 0.1)) & (y > 1.2)
        run = 0.052 + (1.05 - y) * 0.2
        strap = (~arm) & (np.abs(x - run) < 0.0085) & (y < hem) & (np.abs(z) > 0.04)
        belt = (~arm) & (np.abs(y - (1.15 + 0.12 * -P[:, 0] * (z < 0))) < 0.0) 
        pleat = (np.abs(((np.arctan2(P[:, 0], z) * 9) % 1) - 0.5) < 0.05) & (y < hem)
        gold = (z < 0) & (np.abs(y - hem) < 0.004) & ~arm
        return pick(
            (slit, cream),
            (trim, rgb("#d9b45c")),
            (arm & (np.abs(x - 0.3) < 0.006), rgb("#d9b45c")),
            (arm, navy),
            (shirt, cream),
            (gold, rgb("#22335a")),
            (jacket, navy),
            (strap | belt, brown),
            (pleat, cream * 0.88),
            cream,
        )

    v.paint("Tops", dress, grain=0.0, show=lambda P: P[:, 1] < 1.3)
    v.mats[v.find("Tops")]["double"] = True
    skin = "#fde2d2"
    boots = lambda P, N, old: pick((np.abs(P[:, 0]) > 0.5, brown), (P[:, 1] < 0.6, rgb("#6b4040")), rgb(skin))
    v.paint("Body_00", boots, grain=0.25, show=lambda P: (np.abs(P[:, 0]) > 0.45) | (P[:, 1] < 0.66) | (P[:, 1] > hy - 0.12))
    v.paint("Shoes", lambda P, N, old: pick((P[:, 1] < 0.02, rgb("#3d2424")), (np.abs(P[:, 0] - np.sign(P[:, 0]) * 0.047) < 0.003, rgb("#e3cda8")), rgb("#7a4a48")), size=512, grain=0.2)
    # Stand collar, open lapels, cravat and brooch
    ny = hy - 0.075
    th = np.radians(np.linspace(26, 334, 33))
    b = (1 - np.cos(th)) / 2
    ring = lambda rx, rz, f, k: np.stack([rx * np.sin(th), ny + f * (1 - b) + k * b, 0.012 - rz * np.cos(th)], 1)
    rows = [ring(0.052, 0.054, -0.03, 0.012), ring(0.062, 0.064, -0.012, 0.04), ring(0.09, 0.086, -0.035, 0.02), ring(0.118, 0.1, -0.062, -0.02)]
    v.add("Collar_CLOTH", weigh_like(v.solid(*loft(rows), "chest"), d), light="#2d4270", shade="#1b2a50", double=True)
    full = np.radians(np.linspace(0, 360, 25))
    wrap = lambda rx, rz, y: np.stack([rx * np.sin(full), np.full(25, y) - 0.012 * np.cos(full), 0.01 - rz * np.cos(full)], 1)
    parts = [v.solid(*loft([wrap(0.05, 0.052, ny - 0.035), wrap(0.05, 0.053, ny - 0.01), wrap(0.045, 0.047, ny + 0.016)]), "neck")]
    for w, y0, y1, lift in [(0.056, -0.088, -0.285, 0.006), (0.044, -0.085, -0.22, 0.013), (0.034, -0.082, -0.165, 0.02)]:
        rows = []
        for t in np.linspace(0, 1, 8):
            half = w * (0.28 + 0.72 * t**0.8)
            u = np.linspace(-1, 1, 25)
            y = hy + y0 + (y1 - y0) * t - 0.012 * t * np.abs(np.sin(u * np.pi * 2.5))
            base = np.array([front(d, 0, yy, 0)[2] for yy in y])
            z = np.minimum(base, -0.045 - 0.07 * t) - lift - 0.007 * (0.3 + t) * np.cos(u * np.pi * 5)
            rows.append(np.stack([u * half, y, z], 1))
        parts.append(weigh_like(v.solid(*loft(rows), "chest"), d))
    v.add("Cravat_CLOTH", join(parts), light="#fffaf0", shade="#cfc6cf", double=True)
    spot = np.array([0, hy - 0.092, -0.093])
    v.add("Brooch_Rim", weigh_like(v.solid(*ball(spot, [0.0165, 0.0215, 0.007]), "chest"), d), light="#c99a3f", shade="#7d5a20")
    v.add("Brooch_Gem", weigh_like(v.solid(*ball(spot - [0, 0, 0.005], [0.0125, 0.017, 0.007]), "chest"), d), shade_image([(0, "#0a4a39"), (0.45, "#12805c"), (0.7, "#4fe0ae"), (1, "#0f6a50")]), line=0)

    def soft(P, y, N, k):
        return pick((hairline(v, P) > 0.004, rgb("#c4a981")), k)

    face(v, skin, ["#0b2445", "#1f74a8", "#7fdcf0"], "#a5835a", "#2b1d22", narrow=0.1, stern=-0.003, long=0.003, extra=soft)
    v.smiles = False
    # Gold hair: loose fringe, locks to the shoulder, a braid into a low bun
    for name in ("_Hair_00_HAIR_01",):
        h = v.borrow(donor, name, "F00_Hair_00_HAIR")
        h.keep(~(np.isin(h.part, [0, 1, 2, 3]) | ((h.part >= 48) & (h.part <= 63))))
    gold = [(0, "#d0b48c"), (0.4, "#ead6b2"), (1, "#dcc198")]
    v.recolor("F00_Hair_00_HAIR", ["#a98d6c", "#e4cfab", "#fbf1dc"])
    v.mats["F00_Hair_00_HAIR"]["line"] = 0
    v.mats["F00_Hair_00_HAIR"]["shade"] = np.array([0.84, 0.74, 0.76])
    mid = v.bone("head") + [0, 0.1, 0]
    at = lambda *a: on_head(v, *a)
    L, R = [], []
    for s in (-1, 1):
        for x, z, end_, w in [(0.092, -0.085, -0.125, 0.034), (0.102, -0.06, -0.15, 0.036), (0.106, -0.032, -0.115, 0.03)]:
            L.append(lock([at(-s * 30, 62, 1.06), at(-s * 58, 30, 1.13), [s * x, hy + 0.045, z], [s * (x + 0.004), hy - 0.04, z - 0.008], [s * (x - 0.012), hy + end_, z - 0.02]], w, mid, thick=0.25, n=14))
        # The two raised loops at the parting
        L.append(lock([at(-s * 4, 74, 1.02), at(-s * 14, 70, 1.27), at(-s * 38, 48, 1.24), at(-s * 58, 22, 1.14)], 0.05, mid, n=14))
        L.append(lock([at(-s * 6, 80, 1.02), at(-s * 40, 72, 1.2), at(-s * 68, 44, 1.18), at(-s * 84, 14, 1.1)], 0.06, mid, n=14))
        for t in np.linspace(0, 1, 11):  # braid
            q = at(-s * (72 + 92 * t), 40 - 44 * t, 1.09)
            L.append(ball(q, [0.013, 0.016, 0.013], 8, 6))
        # Red ribbon
        k = at(-s * 140, -14, 1.12)
        for dx, dz, dy in [(0.03, -0.02, -0.12), (0.012, 0.012, -0.135)]:
            R.append(lock([k, k + [s * dx * 0.7, -0.03, dz * 0.5], k + [s * dx, dy * 0.6, dz], k + [s * dx * 1.2, dy, dz * 1.2]], 0.036, mid, thick=0.12, tip=0.8, root=0.5))
        R.append(lock([k, k + [s * 0.022, 0.026, 0.0], k + [s * 0.045, 0.01, 0.004]], 0.03, mid, thick=0.25, tip=0.4))
    for az in np.linspace(105, 255, 12):  # smooth back
        L.append(lock([at(az, 78, 1.03), at(az, 36, 1.12), at(180 + (az - 180) * 0.75, 2, 1.14), at(180 + (az - 180) * 0.4, -18, 1.12)], 0.05, mid, tip=0.3))
    bun = at(180, -10, 1.12)
    L.append(ball(bun, [0.05, 0.04, 0.034]))
    hair(v, "Locks_Hair_HAIR", L, strands(gold, 7, 0.16, shine=0.12, at=0.3))
    v.mats["Locks_Hair_HAIR"]["shade"] = np.array([0.84, 0.74, 0.76])
    hair(v, "Ribbon_CLOTH", R, None)
    v.mats["Ribbon_CLOTH"] |= dict(light=rgb("#c22a35"), shade=rgb("#7e1626"))
    return v


def codex(src):
    """Builder: a tall spiked crop with shaved sides, yellow work jacket, lit collar."""
    d = Character(src / "HairSample_Male.vrm")
    rng = np.random.default_rng(8)
    d.drop("_Hair_")
    hy = d.bone("head")[1]
    yellow, grey, pale = rgb("#ffd91a"), rgb("#a9acb4"), rgb("#e4fbfa")
    j = d.pieces[d.find("Tops")]
    unhood(d, j)

    def opening(y):
        return np.interp(y, [hy - 0.7, hy - 0.45, hy - 0.2, hy - 0.1], [0.04, 0.045, 0.058, 0.08])

    inner = (np.abs(j.P[:, 0]) < opening(j.P[:, 1])) & (j.P[:, 2] < 0)
    j.P[inner, 2] += 0.02

    def cloth(P, N, old):
        x, y, z = np.abs(P[:, 0]), P[:, 1] - hy, P[:, 2]
        w, f = opening(P[:, 1]), z < 0
        tee = f & (x < w)
        arm = x > 0.205
        band = (~arm) & (np.abs(y + 0.3) < 0.019)
        cuff = arm & (np.abs(x - 0.29) < 0.021)
        yoke = f & ~arm & (np.abs(y + 0.155 + (x - 0.1) * 0.9) < 0.009) & (x > 0.09)
        pocket = f & (np.abs(x - 0.12) < 0.043) & (np.abs(y + 0.49) < 0.05)
        rim = pocket & ((np.abs(np.abs(x - 0.12) - 0.04) < 0.003) | (np.abs(np.abs(y + 0.49) - 0.047) < 0.003))
        flap = pocket & (np.abs(y + 0.455) < 0.004)
        chain = tee & (np.abs(y + 0.158 - x * x * 14) < 0.0032)
        return pick(
            (chain, rgb("#f0c040")),
            (tee, rgb("#2b2c35")),
            (f & (x < w + 0.014), grey),
            (band | cuff | yoke, pale),
            (rim | flap, rgb("#b98d08")),
            ((y < -0.67) | (x > 0.6), rgb("#3a3d48")),
            yellow,
        )

    def neckline(P):
        x, y = np.abs(P[:, 0]), P[:, 1] - hy
        return -1 * ((P[:, 2] < 0) & (x < opening(P[:, 1])) & (y > -0.142 + x * x * 6))

    d.paint("Tops", cloth, grain=1.0, show=neckline, flat=lambda P: (P[:, 2] < 0) & ((np.abs(P[:, 0]) < opening(P[:, 1]) + 0.014) | eyelet(P, hy)))
    d.mats[d.find("Tops")]["alpha"] = "MASK"
    d.mats[d.find("Tops")]["shade"] = np.array([0.8, 0.68, 0.6])
    patch(d, "Jacket_Back_CLOTH", j, "#ffd91a", "#cc9410")
    # The collar stands up and flares: grey rim, blue to violet inside
    ny = hy - 0.12
    th = np.radians(np.linspace(30, 330, 41))
    b = (1 - np.cos(th)) / 2
    wing = np.exp(-(((np.abs(np.degrees(th) - 180) - 125) / 34) ** 2))
    rise = 0.128 + 0.016 * b
    steps = [(0.098, 0.094, -0.035 + 0.02 * b), (0.104, 0.097, 0.02 + 0.01 * b), (0.12, 0.107, rise * 0.62), (0.136, 0.12, rise)]
    ring = lambda rx, rz, y: np.stack([rx * np.sin(th) * (1 + 0.1 * wing), ny + y, 0.018 - rz * np.cos(th) * (1 - 0.12 * wing)], 1)
    outer = [ring(*k) for k in steps]
    inside = [ring(rx - 0.013, rz - 0.013, y - 0.002) for rx, rz, y in steps[::-1]]
    outer.append(inside[0])
    P, U, T = loft(outer)
    d.add("Collar_Outer_CLOTH", weigh_like(d.solid(P, U, [(a, c, b_) for a, b_, c in T], "chest"), j), shade_image([(0, "#ffd91a"), (0.6, "#ffd91a"), (0.62, "#a9acb4"), (1, "#a9acb4")]), double=True)
    P, U, T = loft(inside)
    lit = np.zeros((64, 256, 3))
    u = np.abs(np.linspace(-1, 1, 256))
    lit[:] = mix(rgb("#22c6f2")[None], rgb("#7c86f0")[None], np.clip((u - 0.45) / 0.4, 0, 1))
    lit[:9] = rgb("#a9acb4")
    lit[9:16] = rgb("#34444c")
    lit[:, :6] = lit[:, -6:] = rgb("#a9acb4")
    d.add("Collar_Lit", weigh_like(d.solid(P, U, [(a, c, b_) for a, b_, c in T], "chest"), j), Image.fromarray((lit * 255).astype("u1"), "RGB").convert("RGBA"), shade="#c4ccf2", line=0, double=True)
    full = np.radians(np.linspace(0, 360, 41))
    skin_ = d.pieces[d.find("Body_00")].P
    path_ = []
    for a in full:  # lie on the neck and collarbones
        y = hy - 0.108 - 0.034 * ((1 + np.cos(a)) / 2) ** 2
        near = skin_[(np.abs(skin_[:, 1] - y) < 0.014) & (np.abs(skin_[:, 0]) < 0.1)] - [0, 0, 0.012]
        away = near[:, 0] * np.sin(a) - near[:, 2] * np.cos(a)
        path_.append((min(away.max(), 0.115) + 0.004, y))
    R, Y = np.array(path_).T
    turn = lambda k: np.stack([(R + 0.003 * np.cos(k)) * np.sin(full), Y + 0.003 * np.sin(k), 0.012 - (R + 0.003 * np.cos(k)) * np.cos(full)], 1)
    d.add("Chain", d.solid(*loft([turn(k) for k in np.linspace(0, 2 * np.pi, 7)]), "chest"), light="#f5c84a", shade="#a87416", line=0, double=True)
    # Loose trousers with a pale stripe, high trainers
    q = d.pieces[d.find("Bottoms")]
    foot = np.clip(1 - np.abs(q.P[:, 1] - 0.3) / 0.28, 0, 1)
    q.P += q.N * (0.018 * foot)[:, None]
    d.paint("Bottoms", lambda P, N, old: pick((P[:, 1] < 0.13, rgb("#2c3040")), ((np.abs(P[:, 0]) > 0.0) & (np.abs(np.abs(P[:, 0]) - 0.058) < 0.008) & (P[:, 2] < 0) & (P[:, 1] < 0.78), pale), rgb("#5a6b84")), size=512, grain=0.4)
    d.paint("Shoes", lambda P, N, old: pick((P[:, 1] < 0.022, rgb("#4a4e58")), (np.abs(P[:, 1] - 0.06) < 0.007, rgb("#8ff0e6")), rgb("#d3d8de")), size=512, grain=0.3)
    skin, brown = "#f1c6ab", "#3b2d2f"
    plate = rgb("#8f979f")
    d.low = 0.012

    def shaved(P):
        y, z, x = P[:, 1] - hy, P[:, 2], np.abs(P[:, 0])
        over = hairline(d, P) > 0
        wave = (y * 1.0 + z * 0.55 + 0.012 * np.sin(z * 60)) % 0.03
        line = (wave < 0.0055) & (x > 0.055)
        over &= ~((x > 0.083) & (y < 0.1) & (np.abs(z - 0.0) < 0.045))  # ears stay skin
        return over, line, y

    def head_paint(P, base):
        over, line, y = shaved(P)
        front_ = P[:, 2] < -0.075
        return pick((over & front_ & (y > 0.14), rgb(brown)), (over & ~front_ & (y > 0.15), rgb(brown)), (over & ~front_ & line, rgb(skin) * 0.97), (over & ~front_, plate), base)

    d.paint("Body_00", lambda P, N, old: head_paint(P, pick(((np.abs(P[:, 0]) < 0.2) & (P[:, 1] < hy - 0.142 + P[:, 0] ** 2 * 5), rgb("#2b2c35")), rgb(skin))), grain=0, show=chest_only(hy))
    face(d, skin, ["#1f0e08", "#6b3417", "#b8713a"], "#33262a", "#241a1c", narrow=0.16, stern=0.009, long=0.005, extra=lambda P, y, N, k: head_paint(P, k))
    d.smiles = False
    at = lambda *a: on_head(d, *a)
    mid = d.bone("head") + [0, 0.1, 0]
    L = []
    # Rows from the hairline back. Each lock climbs, then throws its tip back.
    for el, n, up, back, w in [(41, 7, 0.13, 0.0, 0.066), (60, 7, 0.15, 0.03, 0.07), (82, 6, 0.145, 0.055, 0.07), (100, 5, 0.12, 0.08, 0.068), (120, 5, 0.07, 0.095, 0.062)]:
        for az in np.linspace(-60, 60, n):
            e = el - 0.1 * abs(az) if el < 90 else el + 0.1 * abs(az)
            p = at(az, e, 0.98)
            k = rng.uniform(0.72, 1.2) * (1 - 0.38 * (abs(az) / 60) ** 2)
            out = unit(p - mid)
            fan = -np.sign(az) * abs(az) / 60 * 0.03
            tip = p + np.array([fan + rng.uniform(-0.012, 0.012), up * k, back + 0.02 * k + out[2] * 0.03])
            L.append(lock([p, p + out * 0.026 + [0, up * k * 0.3, -0.008], p + out * 0.026 + [fan * 0.3, up * k * 0.66, back * 0.35 - 0.004], tip], w * rng.uniform(0.85, 1.1), mid, thick=0.4, root=0.9, sharp=1.05))
    # The point that drops onto the forehead
    for x, y, w in [(0.0, 0.1, 0.05), (0.03, 0.122, 0.044), (-0.028, 0.118, 0.044), (0.055, 0.128, 0.038), (-0.055, 0.126, 0.038)]:
        az = -np.degrees(np.arctan2(x, 0.11))
        L.append(lock([at(az, 74, 1.04), at(az, 56, 1.2), [x * 1.1, hy + y + 0.03, -0.142 + abs(x) * 0.45], [x, hy + y, -0.128 + abs(x) * 0.4]], w, mid, thick=0.3, root=0.8))
    hair(d, "F00_Hair_00_HAIR", L, strands([(0, "#33262a"), (0.6, "#4a3936"), (1, "#392b2d")], 9, 0.14, shine=0.07, at=0.4))
    return d


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    src = pathlib.Path(sys.argv[1])
    for seat, make in enumerate([claude, grok, muse, codex]):
        if len(sys.argv) < 3 or sys.argv[2] == str(seat):
            make(src).write(OUT / f"{seat}.vrm")
