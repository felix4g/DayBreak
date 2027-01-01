"""Read, reshape, repaint and write VRM characters. Used by cast.py."""

import io, json, struct
import numpy as np
from PIL import Image, ImageFilter

TYPES = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def rgb(text):
    return np.array([int(text[i : i + 2], 16) / 255 for i in (1, 3, 5)])


def linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Piece:
    """Triangles that share one material."""

    def __init__(s, P, N, U, J, W, T, mat, shapes=None, part=None):
        s.P, s.N, s.U, s.J, s.W, s.T, s.mat = P, N, U, J, W, T, mat
        s.shapes = shapes or {}
        s.part = np.zeros(len(T), int) if part is None else part  # hair strand

    def keep(s, faces):
        """Drop triangles, then the vertices nothing uses."""
        s.T, s.part = s.T[faces], s.part[faces]
        used = np.unique(s.T)
        to = np.zeros(len(s.P), int)
        to[used] = np.arange(len(used))
        s.T = to[s.T]
        for k in "PNUJW":
            setattr(s, k, getattr(s, k)[used])
        s.shapes = {k: v[used] for k, v in s.shapes.items()}
        return s

    def mid(s):
        return s.P[s.T].mean(1)

    def smooth(s):
        """Fresh normals, shared by vertices at one place."""
        a, b, c = (s.P[s.T[:, i]] for i in range(3))
        n = np.cross(b - a, c - a)
        _, where = np.unique(np.round(s.P, 5), axis=0, return_inverse=True)
        where = where.ravel()
        total = np.zeros((where.max() + 1, 3))
        for i in range(3):
            np.add.at(total, where[s.T[:, i]], n)
        s.N = unit(total[where])
        return s


def join(pieces):
    P, N, U, J, W, T, part, at, no = [], [], [], [], [], [], [], 0, 0
    for p in pieces:
        P.append(p.P), N.append(p.N), U.append(p.U), J.append(p.J), W.append(p.W)
        T.append(p.T + at), part.append(p.part + no)
        at += len(p.P)
        no += p.part.max() + 1
    c = np.concatenate
    return Piece(c(P), c(N), c(U), c(J), c(W), c(T), pieces[0].mat, None, c(part))


class Character:
    def __init__(s, path):
        raw = path.read_bytes()
        size = struct.unpack("<I", raw[12:16])[0]
        j, data = json.loads(raw[20 : 20 + size]), raw[28 + size :]
        s.vrm = v = j["extensions"]["VRM"]
        assert v["meta"]["licenseName"] == "CC0", path
        s.meta, s.source = v["meta"], path.stem
        s.nodes = [{k: n[k] for k in ("name", "translation", "children") if k in n} for n in j["nodes"]]
        s.roots = j["scenes"][j.get("scene", 0)]["nodes"]
        s.human = {b["bone"]: b["node"] for b in v["humanoid"]["humanBones"]}
        s.name = {n["name"]: i for i, n in enumerate(s.nodes)}
        s.at = np.zeros((len(s.nodes), 3))
        s.up = [-1] * len(s.nodes)

        def walk(i, p):
            s.at[i] = p + np.array(s.nodes[i].get("translation", [0, 0, 0]))
            for c in s.nodes[i].get("children", []):
                s.up[c] = i
                walk(c, s.at[i])

        for r in s.roots:
            walk(r, np.zeros(3))

        def view(i):
            b = j["bufferViews"][i]
            return data[b.get("byteOffset", 0) :][: b["byteLength"]]

        def read(i):
            a = j["accessors"][i]
            n, kind = WIDTH[a["type"]], np.dtype(TYPES[a["componentType"]])
            if "bufferView" not in a:
                return np.zeros((a["count"], n), kind)
            b = np.frombuffer(view(a["bufferView"]), kind, a["count"] * n, a.get("byteOffset", 0))
            return b.reshape(-1, n)

        s.mats, pictures = {}, {}
        for m, p in zip(j["materials"], v["materialProperties"]):
            f, c = p["floatProperties"], p["vectorProperties"]
            tex = p["textureProperties"].get("_MainTex")
            img = None
            if tex is not None:
                img = Image.open(io.BytesIO(view(j["images"][j["textures"][tex]["source"]]["bufferView"]))).convert("RGBA")
            s.mats[m["name"].split(" (")[0]] = dict(
                light=np.array(c["_Color"][:3]),
                shade=np.array(c["_ShadeColor"][:3]),
                img=img,
                alpha=["OPAQUE", "MASK", "BLEND", "BLEND"][int(f["_BlendMode"])],
                double=f.get("_CullMode", 2) == 0,
                line=f["_OutlineWidthMode"],
                queue=p["renderQueue"],
            )
        groups = {g["presetName"]: g["binds"] for g in v["blendShapeMaster"]["blendShapeGroups"]}
        s.pieces = {}
        for mi, mesh in enumerate(j["meshes"]):
            skin = next(n["skin"] for n in j["nodes"] if n.get("mesh") == mi)
            joints = np.array(j["skins"][skin]["joints"])
            by = {}
            for k, p in enumerate(mesh["primitives"]):
                by.setdefault((p["material"], p["attributes"]["POSITION"]), []).append((k, p))
            for (mat, _), prims in by.items():
                a = prims[0][1]["attributes"]
                T = [read(p["indices"]).reshape(-1, 3).astype(int) for _, p in prims]
                part = np.concatenate([np.full(len(t), i) for i, t in enumerate(T)])
                shapes = {}
                for key in ("blink", "fun"):
                    for b in groups[key]:
                        if b["mesh"] == mi:
                            shapes[key] = read(prims[0][1]["targets"][b["index"]]["POSITION"]).astype(float) * b["weight"] / 100
                W = read(a["WEIGHTS_0"]).astype(float)
                name = j["materials"][mat]["name"].split(" (")[0]
                s.pieces[name] = Piece(
                    read(a["POSITION"]).astype(float),
                    unit(read(a["NORMAL"]).astype(float)),
                    read(a["TEXCOORD_0"]).astype(float),
                    joints[read(a["JOINTS_0"]).astype(int)],
                    W / W.sum(1, keepdims=True),
                    np.concatenate(T),
                    name,
                    shapes,
                    part,
                ).keep(slice(None))

    def find(s, text):
        return next(k for k in s.pieces if text in k)

    def bone(s, k):
        return s.at[s.human[k]]

    def drop(s, *texts):
        for t in texts:
            for k in [k for k in s.pieces if t in k]:
                del s.pieces[k]

    def borrow(s, other, text, name=None):
        """Take a garment or hair from another model and fit it to this skeleton."""
        key = other.find(text)
        p, name = other.pieces[key], name or key
        ids = np.zeros(len(other.nodes), int)
        for i, n in enumerate(other.nodes):
            k = i
            while k >= 0 and other.nodes[k]["name"] not in s.name:
                k = other.up[k]
            ids[i] = s.name[other.nodes[k]["name"]] if k >= 0 else s.human["hips"]
        J = ids[p.J]
        from_ = np.array([other.at[other.name[s.nodes[i]["name"]]] if s.nodes[i]["name"] in other.name else s.at[i] for i in range(len(s.nodes))])
        shift = ((s.at - from_)[J] * p.W[..., None]).sum(1)
        s.pieces[name] = Piece(p.P + shift, p.N.copy(), p.U.copy(), J, p.W.copy(), p.T.copy(), name, dict(p.shapes), p.part.copy())
        s.mats[name] = dict(other.mats[key])
        return s.pieces[name]

    def add(s, name, piece, img=None, light="#ffffff", shade=None, line=1, double=False):
        piece.mat = name
        s.pieces[name] = piece
        light = rgb(light)
        s.mats[name] = dict(light=light, shade=light * 0.78 if shade is None else rgb(shade), img=img, alpha="OPAQUE", double=double, line=line, queue=2000)
        return piece

    def solid(s, P, U, T, weights, closed=False):
        """A new shape. `weights` is a bone name, or {bone: weight per vertex}."""
        P = np.asarray(P, float)
        J, W = np.zeros((len(P), 4), int), np.zeros((len(P), 4))
        if isinstance(weights, str):
            weights = {weights: np.ones(len(P))}
        for i, (k, w) in enumerate(weights.items()):
            J[:, i], W[:, i] = s.human[k], w
        W /= W.sum(1, keepdims=True)
        p = Piece(P, np.zeros_like(P), np.asarray(U, float), J, W, np.asarray(T, int), "").smooth()
        # Face away from the middle of the body, or out of a closed shape
        away = P - P.mean(0) if closed else P * [1, 0, 1]
        if (p.N * away).sum() < 0:
            p.T, p.N = p.T[:, ::-1], -p.N
        return p

    def paint(s, text, color, size=1024, grain=1.0, pad=6, show=None, flat=None):
        """Repaint a piece. `color(P, N, old)` gets the place on the body of each
        texel, so a stripe or a lapel lands where it should whatever the UV map.
        `grain` keeps that much of the folds in the old picture."""
        key = s.find(text)
        p, m = s.pieces[key], s.mats[key]
        old = np.ones((size, size, 4)) if m["img"] is None else np.asarray(m["img"].resize((size, size), Image.LANCZOS)) / 255.0
        where = np.zeros((size, size, 3))
        face = np.zeros((size, size, 3))
        hit = np.zeros((size, size), bool)
        uv = p.U * size - 0.5
        for t in p.T:
            a = uv[t]
            lo = np.floor(a.min(0)).astype(int) - 1
            hi = np.ceil(a.max(0)).astype(int) + 2
            if (hi - lo).max() > size:
                continue
            x, y = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1]))
            d = (a[1, 1] - a[2, 1]) * (a[0, 0] - a[2, 0]) + (a[2, 0] - a[1, 0]) * (a[0, 1] - a[2, 1])
            if abs(d) < 1e-9:
                continue
            u = ((a[1, 1] - a[2, 1]) * (x - a[2, 0]) + (a[2, 0] - a[1, 0]) * (y - a[2, 1])) / d
            v = ((a[2, 1] - a[0, 1]) * (x - a[2, 0]) + (a[0, 0] - a[2, 0]) * (y - a[2, 1])) / d
            near = 0.8 / max(np.sqrt(abs(d)), 1)
            ok = (u >= -near) & (v >= -near) & (u + v <= 1 + near)
            if not ok.any():
                continue
            b = np.stack([u[ok], v[ok], 1 - u[ok] - v[ok]], 1)
            X, Y = x[ok] % size, y[ok] % size
            where[Y, X], face[Y, X], hit[Y, X] = b @ p.P[t], b @ p.N[t], True
        light = old[..., :3] @ [0.3, 0.59, 0.11]
        out = old.copy()
        c = np.asarray(color(where[hit], unit(face[hit]), old[hit][:, :3]))
        if grain:
            base = np.percentile(light[hit], 75)
            fold = np.clip(light[hit] / max(base, 0.05), 0.35, 1.12) ** grain
            if flat is not None:
                fold = np.where(flat(where[hit]), 1.0, fold)
            c = c * fold[:, None]
        out[hit, :3] = np.clip(c, 0, 1)
        if show is not None:  # skin the first outfit had hidden
            a = out[..., 3]
            want = np.asarray(show(where[hit])).astype(int)  # 1 show, -1 hide, 0 as it was
            a[hit] = np.where(want > 0, 1.0, np.where(want < 0, 0.0, a[hit]))
        # Bleed colours past the seams so no old paint shows at the edges
        for _ in range(pad):
            grown = np.zeros_like(hit)
            for ax, sh in ((0, 1), (0, -1), (1, 1), (1, -1)):
                take = np.roll(hit, sh, ax) & ~hit & ~grown
                out[take] = np.roll(out, sh, ax)[take]
                grown |= take
            hit = hit | grown
        m["img"] = Image.fromarray((out * 255).round().astype("u1"), "RGBA")
        m["light"], m["shade"] = np.ones(3), np.array([0.8, 0.77, 0.84])

    def recolor(s, text, ramp, size=256):
        """Map a picture's light and dark onto a colour ramp, dark first."""
        for key in [k for k in s.pieces if text in k]:
            m = s.mats[key]
            a = np.asarray(m["img"].resize((min(size, m["img"].width),) * 2, Image.LANCZOS)) / 255.0
            l = a[..., :3] @ [0.3, 0.59, 0.11]
            seen = l[a[..., 3] > 0.5]
            lo, hi = np.percentile(seen, [2, 98]) if len(seen) else (0, 1)
            t = np.clip((l - lo) / max(hi - lo, 0.02), 0, 1)
            stops = np.linspace(0, 1, len(ramp))
            c = np.stack([np.interp(t, stops, [rgb(r)[i] for r in ramp]) for i in range(3)], -1)
            m["img"] = Image.fromarray((np.dstack([c, a[..., 3]]) * 255).round().astype("u1"), "RGBA")
            m["light"], m["shade"] = np.ones(3), np.array([0.84, 0.82, 0.88])

    def write(s, path, limit=1024):
        blob, views, accessors = bytearray(), [], []

        def put(b):
            blob.extend(b"\0" * (-len(blob) % 4))
            views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(b)})
            blob.extend(b)
            return len(views) - 1

        def add(a, kind, norm=False, bounds=False):
            out = np.asarray(a).astype(kind)
            n = out.shape[1]
            if n == 3 and out.itemsize < 4:
                out = np.hstack([out, np.zeros((len(out), 1), kind)])
            i = put(out.tobytes())
            if out.shape[1] != n:
                views[i]["byteStride"] = out.itemsize * 4
            item = {"bufferView": i, "componentType": next(k for k, v in TYPES.items() if v == kind), "count": len(out), "type": {1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4", 16: "MAT4"}[n]}
            if norm:
                item["normalized"] = True
            if bounds:
                item["min"], item["max"] = out.min(0).tolist(), out.max(0).tolist()
            accessors.append(item)
            return len(accessors) - 1

        joints = sorted({int(i) for p in s.pieces.values() for i in np.unique(p.J[p.W > 0])} | set(s.human.values()))
        to = np.zeros(len(s.nodes), int)
        to[joints] = np.arange(len(joints))
        assert len(joints) < 256
        materials, props, images, prims, faces = [], [], [], [], []
        for name, p in s.pieces.items():
            m = s.mats[name]
            item = {"name": name, "pbrMetallicRoughness": {"baseColorFactor": [linear(c) for c in m["light"]] + [1]}, "alphaMode": m["alpha"], "doubleSided": bool(m["double"])}
            if m["img"] is not None:
                small = any(k in name for k in ("Eye", "Mouth", "Brow"))
                most = min(limit, 256 if small else 1024 if any(k in name for k in ("Tops", "Face_00")) else 512)
                img = m["img"]
                if max(img.size) > most:
                    img = img.resize([max(1, round(x * most / max(img.size))) for x in img.size], Image.LANCZOS)
                if m["alpha"] == "OPAQUE" or img.getextrema()[3][0] == 255:
                    img = img.convert("RGB")
                f = io.BytesIO()
                img.save(f, "WEBP", quality=88, method=4)
                item["pbrMetallicRoughness"]["baseColorTexture"] = {"index": len(images)}
                images.append({"bufferView": put(f.getvalue()), "mimeType": "image/webp"})
            materials.append(item)
            props.append({"name": name, "renderQueue": m["queue"], "floatProperties": {"_OutlineWidthMode": m["line"]}, "vectorProperties": {"_ShadeColor": [float(x) for x in m["shade"]] + [1]}, "textureProperties": {}})
            W = np.round(p.W / p.W.sum(1, keepdims=True) * 255)
            W[np.arange(len(W)), W.argmax(1)] += 255 - W.sum(1)
            prim = {
                "attributes": {
                    "POSITION": add(p.P, "<f4", bounds=True),
                    "NORMAL": add(np.round(unit(p.N) * 127), "i1", True),
                    "TEXCOORD_0": add(p.U, "<f4"),
                    "JOINTS_0": add(np.where(p.W > 0, to[p.J], 0), "u1"),
                    "WEIGHTS_0": add(W, "u1", True),
                },
                "indices": add(p.T.reshape(-1, 1), "<u2" if len(p.P) < 65536 else "<u4"),
                "material": len(materials) - 1,
            }
            if p.shapes:
                prim["targets"] = [{"POSITION": add(np.round(p.shapes[k] * 32767), "<i2", True)} for k in ("blink", "fun")]
                faces.append(prim)
            else:
                prims.append(prim)
        skin = {"joints": joints, "inverseBindMatrices": add(np.stack([np.concatenate([np.eye(4)[:3].ravel(), -s.at[i], [1]]) for i in joints]), "<f4")}
        nodes = s.nodes + [{"name": "Face", "mesh": 0, "skin": 0}, {"name": "Body", "mesh": 1, "skin": 0}]
        out = {
            "asset": {"version": "2.0", "generator": "DayBreak art/cast.py"},
            "scene": 0,
            "scenes": [{"nodes": s.roots + [len(nodes) - 2, len(nodes) - 1]}],
            "nodes": nodes,
            "meshes": [{"name": "Face", "primitives": faces}, {"name": "Body", "primitives": prims}],
            "skins": [skin],
            "materials": materials,
            "textures": [{"source": i} for i in range(len(images))],
            "images": images,
            "extensionsUsed": ["VRM"],
            "extensions": {
                "VRM": {
                    "specVersion": "0.0",
                    "meta": s.meta | {"texture": None, "title": "Daybreak desk character " + path.stem},
                    "humanoid": {"humanBones": [{"bone": k, "node": n} for k, n in s.human.items()]},
                    "materialProperties": props,
                    "blendShapeMaster": {"blendShapeGroups": [{"name": k, "presetName": k, "binds": [{"mesh": 0, "index": i, "weight": 100}]} for i, k in enumerate(("blink", "fun")) if k != "fun" or s.smiles]},
                }
            },
            "accessors": accessors,
            "bufferViews": views,
            "buffers": [{"byteLength": 0}],
        }
        blob.extend(b"\0" * (-len(blob) % 4))
        out["buffers"][0]["byteLength"] = len(blob)
        text = json.dumps(out, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        path.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(blob)) + struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob))
        print(path.name, path.stat().st_size, "bytes", sum(len(p.T) for p in s.pieces.values()), "triangles")

    smiles = True
