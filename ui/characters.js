// The four desk characters. Each is a VRM file, the common format for anime
// avatars, packed by art/cast.py. This file reads one, shades it in two tones
// with a thin outline, and moves its skeleton: typing, sitting, walking, blinking.
import * as T from "./three.module.min.js";
import claude from "./cast/0.vrm";
import grok from "./cast/1.vrm";
import muse from "./cast/2.vrm";
import codex from "./cast/3.vrm";
const cast = [claude, grok, muse, codex];
// Standing height at each desk, in office units
const tall = [3.3, 3.06, 3.08, 3.22];
const SEAT = 0.72;
const X = new T.Vector3(1, 0, 0),
  Y = new T.Vector3(0, 1, 0),
  Z = new T.Vector3(0, 0, 1);
const turn = (axis, a) => new T.Quaternion().setFromAxisAngle(axis, a);
const kinds = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

// Files come from anywhere, so nothing in one is taken on trust.
function need(ok) {
  if (!ok) throw Error("This character file is damaged.");
}
const whole = (n) => Number.isSafeInteger(n) && n >= 0;
function parse(part) {
  try {
    return JSON.parse(new TextDecoder().decode(part));
  } catch {
    throw Error("This character file is damaged.");
  }
}
// A VRM file is a binary glTF with extra tables for bones and expressions.
function open(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 28 || v.getUint32(0, true) !== 0x46546c67)
    throw Error("This is not a VRM character file.");
  const size = v.getUint32(12, true);
  need(v.getUint32(16, true) === 0x4e4f534a && 28 + size <= bytes.byteLength);
  need(v.getUint32(24 + size, true) === 0x004e4942);
  const json = parse(bytes.subarray(20, 20 + size)),
    data = bytes.slice(28 + size),
    seen = new Map(),
    loading = [];
  for (const k of ["accessors", "bufferViews", "materials", "meshes", "nodes", "scenes"])
    need(Array.isArray(json?.[k]));
  let room = 4e7; // numbers one file may unpack to
  if ((json.extensionsRequired || []).some((x) => /draco|meshopt|basisu/i.test(x)))
    throw Error("This character is compressed in a way Daybreak cannot read. Export it as a plain .vrm file.");
  // Bytes from one view, never past its end
  const slice = (i, from = 0, length) => {
    const b = json.bufferViews[i];
    need(b && whole(b.byteOffset || 0) && whole(b.byteLength) && whole(from));
    const at = (b.byteOffset || 0) + from,
      end = length == null ? (b.byteOffset || 0) + b.byteLength : at + length;
    need(whole(end) && at <= end && end <= (b.byteOffset || 0) + b.byteLength && end <= data.length);
    return data.subarray(at, end);
  };
  function read(i) {
    if (seen.has(i)) return seen.get(i);
    const a = json.accessors[i],
      n = widths[a?.type],
      Kind = kinds[a?.componentType];
    need(n && Kind && whole(a.count) && a.count && (room -= a.count * n) >= 0);
    const out = new Kind(a.count * n);
    if (a.bufferView != null) {
      const view = json.bufferViews[a.bufferView],
        wide = Kind.BYTES_PER_ELEMENT * n,
        step = view?.byteStride || wide,
        from = slice(a.bufferView, a.byteOffset || 0, step * (a.count - 1) + wide),
        to = new Uint8Array(out.buffer);
      need(whole(step) && step >= wide);
      if (step === wide) to.set(from.subarray(0, a.count * wide));
      else
        for (let j = 0; j < a.count; j++)
          to.set(from.subarray(j * step, j * step + wide), j * wide);
    }
    if (a.sparse) {
      const { count, indices, values } = a.sparse,
        At = kinds[indices?.componentType];
      need(At && values && whole(count) && count <= a.count);
      const part = (p, length) => slice(p.bufferView, p.byteOffset || 0, length).slice().buffer,
        where = new At(part(indices, count * At.BYTES_PER_ELEMENT)),
        what = new Kind(part(values, count * n * Kind.BYTES_PER_ELEMENT));
      where.forEach((k, j) => {
        need(k >= 0 && k < a.count);
        out.set(what.subarray(j * n, j * n + n), k * n);
      });
    }
    const attribute = new T.BufferAttribute(out, n, !!a.normalized);
    seen.set(i, attribute);
    return attribute;
  }
  return { json, slice, read, loading };
}

function texture(file, index) {
  const from = file.json.textures?.[index],
    image = file.json.images?.[from?.source ?? from?.extensions?.EXT_texture_webp?.source];
  need(image && /^image\/(png|jpeg|webp)$/.test(image.mimeType));
  const bytes = file.slice(image.bufferView),
    map = new T.Texture(),
    img = new Image();
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768)
    text += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  file.loading.push(new Promise((done) => (img.onerror = img.onload = () => {
    if (!img.width) return done();
    const most = Math.max(img.width, img.height);
    map.image = img;
    if (most > 1024) {
      // Characters from other tools often carry 4K textures
      const c = document.createElement("canvas");
      c.width = Math.max(1, (img.width * 1024) / most);
      c.height = Math.max(1, (img.height * 1024) / most);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      map.image = c;
    }
    map.needsUpdate = true;
    done();
  })));
  img.src = "data:" + image.mimeType + ";base64," + btoa(text);
  map.flipY = false;
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

const toned = T.ShaderChunk.gradientmap_pars_fragment.replace(
  "vec3( texture2D( gradientMap, coord ).r )",
  "texture2D( gradientMap, coord ).rgb",
);
function tones(light, shade) {
  const c = ["r", "g", "b"].map((k) =>
    Math.round(255 * Math.min(1, Math.max(0.5, shade[k] / Math.max(light[k], 0.01)))),
  );
  const map = new T.DataTexture(
    new Uint8Array([...c, 255, ...c, 255, 255, 255, 255, 255]),
    3,
    1,
  );
  map.minFilter = map.magFilter = T.NearestFilter;
  map.needsUpdate = true;
  return map;
}
// The office lights are warm. This keeps whites white and hair its own colour.
const balance = new T.Color().setRGB(0.84, 0.93, 1.16);
function materials(file, made) {
  const vrm = file.json.extensions.VRM;
  return file.json.materials.map((m, i) => {
    const old = vrm?.materialProperties?.[i],
      now = m.extensions?.VRMC_materials_mtoon,
      pbr = m.pbrMetallicRoughness || {},
      color = new T.Color(...(pbr.baseColorFactor || [1, 1, 1]).slice(0, 3)),
      shade = color.clone(),
      cut = m.alphaMode === "MASK",
      clear = m.alphaMode === "BLEND",
      dark = old?.vectorProperties?._ShadeColor;
    if (dark) shade.setRGB(...dark.slice(0, 3), T.SRGBColorSpace);
    else if (now?.shadeColorFactor) shade.setRGB(...now.shadeColorFactor);
    const map = pbr.baseColorTexture ? texture(file, pbr.baseColorTexture.index) : null;
    if (map) made.push(map);
    const      shared = { map, alphaTest: cut ? (m.alphaCutoff ?? 0.5) : clear ? 0.02 : 0, transparent: clear };
    const paint = new T.MeshToonMaterial({
      ...shared,
      color,
      gradientMap: tones(color, shade),
      side: m.doubleSided ? T.DoubleSide : T.FrontSide,
      depthWrite: !clear || /Hair/.test(m.name),
    });
    paint.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <gradientmap_pars_fragment>", toned);
    };
    const lined = old
      ? old.floatProperties?._OutlineWidthMode
      : !now || now.outlineWidthMode !== "none";
    let edge = null;
    if (lined && !clear) {
      edge = new T.MeshBasicMaterial({
        ...shared,
        color: color.clone().multiplyScalar(/HAIR/.test(m.name) ? 0.4 : 0.2),
        side: T.BackSide,
      });
      edge.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          mvPosition.xyz += normalize(transformedNormal) * 0.006;
          gl_Position = projectionMatrix * mvPosition;`,
        );
      };
    }
    paint.color.multiply(balance);
    made.push(paint, paint.gradientMap, ...(edge ? [edge] : []));
    return { paint, edge, order: clear ? 2 + (old?.renderQueue || 3000) / 10000 : 0 };
  });
}

// Bones in one shared language, whichever VRM version the file uses
function bones(json) {
  const v0 = json.extensions?.VRM?.humanoid?.humanBones,
    v1 = json.extensions?.VRMC_vrm?.humanoid?.humanBones;
  if (!v0 && !v1) throw Error("This file has no VRM skeleton.");
  return v0
    ? Object.fromEntries(v0.map((b) => [b.bone, b.node]))
    : Object.fromEntries(Object.entries(v1).map(([k, b]) => [k, b.node]));
}
function shapes(json) {
  const out = { blink: [], smile: [] },
    groups = json.extensions.VRM?.blendShapeMaster?.blendShapeGroups,
    presets = json.extensions.VRMC_vrm?.expressions?.preset;
  for (const [key, a, b] of [
    ["blink", "blink", "blink"],
    ["smile", "fun", "relaxed"],
  ])
    if (groups)
      for (const g of groups.filter((g) => g.presetName === a))
        for (const x of g.binds || []) out[key].push([x.mesh, x.index, x.weight / 100]);
    else
      for (const x of presets?.[b]?.morphTargetBinds || [])
        out[key].push([json.nodes[x.node].mesh, x.index, x.weight]);
  return out;
}

// Every bone hangs from one parent, with no loops, inside the scene
function checkTree(json) {
  const parent = new Map(),
    count = json.nodes.length,
    top = json.scenes[json.scene || 0]?.nodes;
  need(count <= 5000 && Array.isArray(top));
  json.nodes.forEach((d, i) =>
    (d.children || []).forEach((c) => {
      need(whole(c) && c < count && !parent.has(c));
      parent.set(c, i);
    }),
  );
  const seen = new Set();
  const walk = [...top];
  while (walk.length) {
    const i = walk.pop();
    need(whole(i) && i < count && !seen.has(i));
    seen.add(i);
    walk.push(...(json.nodes[i].children || []));
  }
  return seen;
}

// Draws a character, or throws and leaves the desk as it was
export function person(n, rig, bytes) {
  const before = new Set(rig.children),
    made = [];
  try {
    return build(n, rig, bytes || cast[n], made);
  } catch (e) {
    rig.remove(...rig.children.filter((o) => !before.has(o)));
    made.forEach((x) => x.dispose());
    throw e;
  }
}
function build(n, rig, bytes, made) {
  const file = open(bytes),
    { json, read } = file,
    names = bones(json),
    placed = checkTree(json);
  for (const [k, i] of Object.entries(names)) if (!placed.has(i)) delete names[k];
  for (const k of ["hips", "spine", "head", ...["left", "right"].flatMap((s) => ["UpperArm", "LowerArm", "Hand", "UpperLeg", "LowerLeg", "Foot"].map((b) => s + b))])
    if (names[k] == null) throw Error("This character is missing a bone: " + k + ".");
  const faces = shapes(json),
    looks = materials(file, made),
    body = new T.Group(),
    front = new T.Group(),
    root = new T.Group();
  rig.add(body);
  body.add(front);
  front.add(root);
  // Older files face backwards
  if (json.extensions.VRM) root.rotation.y = Math.PI;
  const nodes = json.nodes.map((d) => {
    const o = new T.Bone();
    if (d.matrix) new T.Matrix4().fromArray(d.matrix).decompose(o.position, o.quaternion, o.scale);
    if (d.translation) o.position.fromArray(d.translation);
    if (d.rotation) o.quaternion.fromArray(d.rotation);
    if (d.scale) o.scale.fromArray(d.scale);
    o.name = d.name || "";
    return o;
  });
  json.nodes.forEach((d, i) => d.children?.forEach((c) => nodes[i].add(nodes[c])));
  json.scenes[json.scene || 0].nodes.forEach((i) => root.add(nodes[i]));
  front.updateWorldMatrix(true, true);
  const world = front.matrixWorld.clone().invert(),
    place = (o) => o.getWorldPosition(new T.Vector3()).applyMatrix4(world),
    facing = new T.Quaternion().setFromRotationMatrix(front.matrixWorld).invert(),
    joint = {};
  for (const [k, i] of Object.entries(names)) {
    const o = nodes[i];
    joint[k] = {
      o,
      at: place(o),
      up: facing.clone().multiply(o.parent.getWorldQuaternion(new T.Quaternion())),
      rest: o.quaternion.clone(),
    };
  }
  need(Object.values(joint).every((j) => j.at.toArray().every((v) => Math.abs(v) < 1000) && j.up.toArray().every(Number.isFinite)));
  // Turn a bone about the character's own axes, whatever its axes in the file
  const set = (k, q) => {
    const j = joint[k];
    if (j) j.o.quaternion.copy(j.up).invert().multiply(q).multiply(j.up).multiply(j.rest);
  };

  // Meshes: one drawing per material
  const moving = [],
    skeletons = (json.skins || []).map((s) => {
      const inverse = s.inverseBindMatrices != null && read(s.inverseBindMatrices).array;
      need(s.joints?.length && s.joints.every((i) => nodes[i]) && (!inverse || inverse.length >= s.joints.length * 16));
      const skeleton = new T.Skeleton(
        s.joints.map((i) => nodes[i]),
        s.joints.map((_, i) => {
          const m = new T.Matrix4();
          return inverse ? m.fromArray(inverse, i * 16) : m;
        }),
      );
      made.push(skeleton);
      return skeleton;
    });
  json.nodes.forEach((d, i) => {
    if (d.mesh == null) return;
    need(json.meshes[d.mesh] && (d.skin == null || skeletons[d.skin]));
    const used = [...faces.blink, ...faces.smile].filter((b) => b[0] === d.mesh).map((b) => b[1]),
      keep = [...new Set(used)],
      groups = new Map();
    for (const p of json.meshes[d.mesh].primitives) {
      const key = p.attributes.POSITION + "/" + p.material;
      groups.set(key, [...(groups.get(key) || []), p]);
    }
    for (const list of groups.values()) {
      const p = list[0],
        g = new T.BufferGeometry(),
        look = looks[p.material ?? 0];
      need(look && json.accessors[p.attributes.POSITION]?.type === "VEC3");
      made.push(g);
      for (const [from, to] of [
        ["POSITION", "position"],
        ["NORMAL", "normal"],
        ["TEXCOORD_0", "uv"],
        ["JOINTS_0", "skinIndex"],
        ["WEIGHTS_0", "skinWeight"],
      ])
        if (p.attributes[from] != null) {
          g.setAttribute(to, read(p.attributes[from]));
          need(g.attributes[to].count === g.attributes.position.count);
        }
      need(d.skin == null || (g.attributes.skinIndex?.itemSize === 4 && g.attributes.skinWeight?.itemSize === 4));
      const index = list.map((q) =>
        q.indices != null
          ? read(q.indices).array
          : Uint32Array.from({ length: g.attributes.position.count }, (_, k) => k),
      );
      if (index.length === 1) g.setIndex(new T.BufferAttribute(index[0], 1));
      else {
        const all = new Uint32Array(index.reduce((sum, a) => sum + a.length, 0));
        let at = 0;
        for (const a of index) {
          all.set(a, at);
          at += a.length;
        }
        g.setIndex(new T.BufferAttribute(all, 1));
      }
      need(g.index.array.every((k) => k < g.attributes.position.count));
      if (!g.attributes.normal) g.computeVertexNormals();
      if (d.skin != null) {
        const most = skeletons[d.skin].bones.length;
        need(g.attributes.skinIndex.array.every((k) => k < most));
      }
      if (p.targets && keep.length && keep.every((k) => p.targets[k]?.POSITION != null)) {
        g.morphAttributes.position = keep.map((k) => read(p.targets[k].POSITION));
        need(g.morphAttributes.position.every((m) => m.count === g.attributes.position.count));
        g.morphTargetsRelative = true;
      }
      for (const material of [look.paint, look.edge]) {
        if (!material) continue;
        const skin = d.skin != null,
          o = new (skin ? T.SkinnedMesh : T.Mesh)(g, material);
        nodes[i].add(o);
        if (skin) {
          o.bind(skeletons[d.skin], new T.Matrix4());
        }
        o.frustumCulled = false;
        o.raycast = () => {};
        o.renderOrder = look.order;
        if (o.morphTargetInfluences)
          moving.push([o, ...["blink", "smile"].map((k) => faces[k].filter((b) => b[0] === d.mesh).map((b) => [keep.indexOf(b[1]), b[2]]))]);
      }
    }
  });

  // Size and seat
  const box = new T.Box3();
  json.nodes.forEach((d, i) => {
    if (d.mesh == null) return;
    for (const p of json.meshes[d.mesh].primitives) {
      const a = json.accessors[p.attributes.POSITION];
      if (a.min) box.expandByPoint(new T.Vector3(...a.min)).expandByPoint(new T.Vector3(...a.max));
    }
  });
  const { hips, head, leftUpperLeg, leftLowerLeg, leftFoot } = joint;
  const height = box.isEmpty() ? head.at.y * 1.16 : box.max.y - Math.min(0, box.min.y),
    size = tall[n] / height,
    thigh = leftUpperLeg.at.distanceTo(leftLowerLeg.at),
    shin = leftLowerLeg.at.distanceTo(leftFoot.at);
  need(height > 0.01 && height < 1000 && thigh > 0 && shin > 0);
  for (const s of ["left", "right"])
    need(joint[s + "UpperArm"].at.distanceTo(joint[s + "LowerArm"].at) > 0 && joint[s + "LowerArm"].at.distanceTo(joint[s + "Hand"].at) > 0);
  body.scale.setScalar(size);
  const drop = (SEAT + 0.13) / size - leftUpperLeg.at.y;

  // Something simple to click, since the drawn body moves
  const touch = new T.Mesh(new T.BoxGeometry(1.1, 1, 0.9));
  touch.visible = false;
  rig.add(touch);

  // Reach a point with the wrist: shoulder and elbow from the arm's lengths
  function reach(side, to, lean, elbow) {
    const s = side === "left" ? 1 : -1,
      upper = joint[side + "UpperArm"],
      lower = joint[side + "LowerArm"],
      hand = joint[side + "Hand"],
      from = upper.at.clone().sub(hips.at).applyQuaternion(lean).add(hips.at),
      a = upper.at.distanceTo(lower.at),
      b = lower.at.distanceTo(hand.at),
      way = to.clone().sub(from),
      far = Math.max(1e-4, Math.min(way.length(), (a + b) * 0.995));
    way.normalize();
    const along = (a * a - b * b + far * far) / (2 * far),
      out = Math.sqrt(Math.max(0, a * a - along * along)),
      side2 = elbow.clone().addScaledVector(way, -elbow.dot(way)).normalize(),
      mid = from.clone().addScaledVector(way, along).addScaledVector(side2, out),
      end = from.clone().addScaledVector(way, far),
      rest = X.clone().multiplyScalar(s),
      one = new T.Quaternion().setFromUnitVectors(rest, mid.clone().sub(from).normalize()),
      two = new T.Quaternion().setFromUnitVectors(rest, end.clone().sub(mid).normalize()),
      flat = new T.Quaternion().setFromUnitVectors(rest, new T.Vector3(-s * 0.12, -0.12, 1).normalize());
    set(side + "UpperArm", lean.clone().invert().multiply(one));
    set(side + "LowerArm", one.clone().invert().multiply(two));
    return two.clone().invert().multiply(flat);
  }
  const wrists = { left: null, right: null };
  function curl(amount) {
    for (const side of ["left", "right"])
      for (const f of ["Index", "Middle", "Ring", "Little"])
        ["Proximal", "Intermediate", "Distal"].forEach((part, i) =>
          set(side + f + part, turn(Z, (side === "left" ? -1 : 1) * amount * [1, 1.1, 0.7][i])),
        );
  }
  const strands = nodes
    .filter((o) => o.parent && /J_Sec_Hair/.test(o.name) && !/J_Sec_Hair/.test(o.parent.name))
    .map((o) => ({ o, rest: o.quaternion.clone() }));
  const skirt = nodes.filter((o) => /Skirt.*0$/.test(o.name)).map((o) => ({ o, rest: o.quaternion.clone() }));

  const me = {
    up: null,
    height: tall[n],
    eyes: head.at.y * size + 0.2,
    ready: Promise.all(file.loading),
    stand(up) {
      if (me.up === up) return;
      me.up = up;
      const s = up ? 0 : 1;
      front.position.set(0, up ? 0 : drop, up ? 0 : -0.16 / size);
      touch.scale.y = up ? tall[n] : 2.2;
      touch.position.y = touch.scale.y / 2 + s * 0.4;
      for (const side of ["left", "right"]) {
        const o = side === "left" ? 1 : -1;
        set(side + "UpperLeg", up ? new T.Quaternion() : turn(Y, o * 0.1).multiply(turn(X, -1.5)));
        set(side + "LowerLeg", turn(X, s * 1.42));
        set(side + "Foot", turn(X, s * 0.08));
      }
      const lean = turn(X, s * 0.1);
      set("spine", lean);
      if (up) curl(0.28);
      else {
        curl(0.3);
        // Keyboard, from the seat's place behind the desk
        for (const side of ["left", "right"]) {
          const o = side === "left" ? 1 : -1;
          wrists[side] = reach(
            side,
            new T.Vector3((o * 0.27) / size, 1.33 / size - drop, (0.5 + 0.16) / size),
            lean,
            new T.Vector3(o * 0.75, -1, -0.25),
          );
          set(side + "Hand", wrists[side]);
        }
      }
    },
    // One frame. `t` seconds, `wave` the stride from -1 to 1.
    move({ t, active, walk, wave = 0, shut, look, nod, tilt }) {
      set("neck", turn(Y, look * 0.4).multiply(turn(X, nod * 0.4)));
      set("head", turn(Y, look * 0.6).multiply(turn(X, nod * 0.6)).multiply(turn(Z, tilt)));
      set("chest", turn(X, 0.012 * Math.sin(t * 1.6 + n)));
      for (const side of ["left", "right"]) {
        const o = side === "left" ? 1 : -1;
        if (me.up) {
          const w = o * wave;
          set(side + "UpperLeg", turn(X, -w * 0.5));
          set(side + "LowerLeg", turn(X, walk ? 0.12 + Math.max(0, -w) * 0.6 : 0));
          set(side + "UpperArm", turn(X, 0.04 + w * 0.42).multiply(turn(Z, -o * 1.27)));
          set(side + "LowerArm", turn(Y, -o * (0.18 + (walk ? 0.2 : 0))));
          set(side + "Hand", new T.Quaternion());
        } else {
          const tap = (active ? 0.13 : 0.02) * Math.sin((active ? 15 : 3) * t + o * 1.6 + n);
          set(side + "Hand", wrists[side].clone().multiply(turn(Z, o * tap)));
        }
      }
      strands.forEach(({ o, rest }, i) => {
        o.quaternion.copy(rest).multiply(
          turn(i % 2 ? X : Z, 0.018 * Math.sin(t * 1.7 + i * 0.7) + wave * 0.03),
        );
      });
      skirt.forEach(({ o, rest }, i) => {
        o.quaternion.copy(rest).multiply(turn(X, me.up ? wave * 0.05 * (i % 2 ? 1 : -1) : 0));
      });
      for (const [o, blink, smile] of moving) {
        o.morphTargetInfluences.fill(0);
        for (const [k, w] of smile) if (!shut) o.morphTargetInfluences[k] += w * (active ? 0.15 : 0.45);
        for (const [k, w] of blink) if (shut) o.morphTargetInfluences[k] += w;
      }
    },
    remove() {
      rig.remove(body, touch);
      body.traverse((o) => o.geometry?.dispose());
      for (const { paint, edge } of looks) {
        paint.map?.dispose();
        paint.gradientMap.dispose();
        paint.dispose();
        edge?.dispose();
      }
      skeletons.forEach((s) => s.dispose());
    },
  };
  me.stand(false);
  me.move({ t: 0, look: 0, nod: 0, tilt: 0 });
  return me;
}

// A small picture of a character's face for the chat
export async function headshot(n, bytes) {
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }),
    scene = new T.Scene(),
    rig = new T.Group(),
    sun = new T.DirectionalLight(0xffe2b6, 2);
  try {
    r.setSize(128, 128, false);
    scene.background = new T.Color(["#ffd9b8", "#c4d8fb", "#ecd0f8", "#a9ecdf"][n]);
    sun.position.set(-4, 9, 8);
    scene.add(rig, sun, new T.HemisphereLight(0xfff4eb, 0xe0c2b9, 1.85));
    rig.rotation.y = 0.22;
    const who = person(n, rig, bytes);
    who.stand(true);
    who.move({ t: 1, look: 0, nod: 0, tilt: 0 });
    await who.ready;
    const view = new T.OrthographicCamera(-0.36, 0.36, 0.36, -0.36, 0.1, 60);
    view.position.set(0, who.eyes, 20);
    r.render(scene, view);
    const picture = r.domElement.toDataURL("image/png");
    who.remove();
    return picture;
  } finally {
    r.dispose();
    r.forceContextLoss();
  }
}
