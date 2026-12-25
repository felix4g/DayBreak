// Four original characters for the desks. The bodies, hair and clothes are
// modeled in Blender by art/characters.py. This file loads them, paints the
// faces and adds stepped shading with an ink outline.
import * as T from "./three.module.min.js";
import { figures, scale, sheet } from "./figures.js";
const PI = Math.PI;
const looks = [
  { hair: "#a8441f", eye: ["#3b2a14", "#c98a1b", "#ffe28a"] },
  { hair: "#27345f", eye: ["#0d2248", "#2f7be0", "#a9e2ff"] },
  { hair: "#7a38bd", eye: ["#3b0f4d", "#d047b4", "#ffc2f0"] },
  { hair: "#1f8f7e", eye: ["#07342e", "#12a08a", "#a9ffe6"] },
];
const steps = new T.DataTexture(
  new Uint8Array([165, 215, 255]),
  3,
  1,
  T.RedFormat,
);
steps.minFilter = steps.magFilter = T.NearestFilter;
steps.needsUpdate = true;
const outline = new T.MeshBasicMaterial({ color: "#2a2036", side: T.BackSide });
outline.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace(
    "#include <project_vertex>",
    `#include <project_vertex>
    mvPosition.xyz += normalize(normalMatrix * normal) * 0.017;
    gl_Position = projectionMatrix * mvPosition;`,
  );
};
function eyes(g, n, look, shut) {
  const [deep, mid, light] = look.eye;
  for (const s of [-1, 1]) {
    g.save();
    g.translate(256 + s * 90, 214);
    g.scale(s * 0.98, 0.98);
    g.lineCap = "round";
    g.strokeStyle = "#2a1c2c";
    if (shut) {
      g.lineWidth = 11;
      g.beginPath();
      g.arc(0, -6, 42, 0.25, PI - 0.25);
      g.stroke();
    } else {
      const tall = n === 1 || n === 3 ? 50 : 60;
      g.beginPath();
      g.ellipse(0, 4, 43, tall, 0, 0, 7);
      g.fillStyle = "#fffdfb";
      g.fill();
      g.save();
      g.clip();
      const iris = g.createLinearGradient(0, -tall, 0, tall);
      iris.addColorStop(0, deep);
      iris.addColorStop(0.5, mid);
      iris.addColorStop(1, light);
      g.fillStyle = iris;
      g.beginPath();
      g.ellipse(-3, 6, 33, tall - 3, 0, 0, 7);
      g.fill();
      g.fillStyle = deep;
      g.beginPath();
      g.ellipse(-3, 4, 13, 21, 0, 0, 7);
      g.fill();
      g.fillStyle = "#1c102833";
      g.fillRect(-60, -70, 120, 34);
      g.restore();
      g.fillStyle = "#fff";
      g.beginPath();
      g.ellipse(-13 * s, -20, 12, 15, 0, 0, 7);
      g.ellipse(13 * s, 30, 6, 7, 0, 0, 7);
      g.fill();
      g.lineWidth = n === 1 || n === 3 ? 13 : 15;
      g.beginPath();
      g.moveTo(-41, -28);
      g.quadraticCurveTo(-4, -tall - 20, 46, -24);
      g.stroke();
      if (n === 0 || n === 2) {
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(43, -26);
        g.lineTo(60, -40);
        g.moveTo(45, -12);
        g.lineTo(61, -18);
        g.stroke();
      }
    }
    g.strokeStyle = look.hair;
    g.lineWidth = 9;
    g.beginPath();
    const lift = [0, 9, -4, n === 3 && s === 1 ? -14 : 8][n];
    g.moveTo(-34, -84 + lift);
    g.quadraticCurveTo(4, -98 - lift / 2, 40, -82 - lift / 2);
    g.stroke();
    const blush = g.createRadialGradient(14, 86, 2, 14, 86, 38);
    blush.addColorStop(0, "#ff6f7a77");
    blush.addColorStop(1, "#ff6f7a00");
    g.fillStyle = blush;
    g.fillRect(-40, 44, 100, 84);
    g.restore();
  }
}
function face(n, look, shut) {
  const a = document.createElement("canvas");
  a.width = a.height = 1024;
  const g = a.getContext("2d");
  g.scale(2, 2);
  g.translate(0, 46);
  eyes(g, n, look, shut);
  g.lineCap = "round";
  g.strokeStyle = "#9b4a45";
  g.lineWidth = 7;
  g.beginPath();
  if (n === 0) g.arc(256, 300, 20, 0.5, PI - 0.5);
  else if (n === 1) {
    g.moveTo(232, 322);
    g.quadraticCurveTo(262, 334, 284, 312);
  } else if (n === 2) {
    g.fillStyle = "#b23a5a";
    g.moveTo(232, 306);
    g.quadraticCurveTo(256, 312, 280, 306);
    g.quadraticCurveTo(256, 350, 232, 306);
    g.fill();
  } else {
    g.moveTo(228, 314);
    g.quadraticCurveTo(262, 330, 290, 304);
  }
  g.stroke();
  if (n === 1) {
    g.fillStyle = "#ffe9c9";
    g.save();
    g.translate(376, 300);
    g.rotate(-0.4);
    g.fillRect(-26, -9, 52, 18);
    g.fillStyle = "#e8b98a";
    g.fillRect(-9, -9, 18, 18);
    g.restore();
  }
  const map = new T.CanvasTexture(a);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}
function bytes(text) {
  const raw = atob(text),
    out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}
const linear = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return Math.round(
    65535 * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
  );
});
function shape(data, [start, count, corners]) {
  const g = new T.BufferGeometry(),
    where = new Float32Array(count * 3),
    from = new Int16Array(data, start, count * 3);
  for (let i = 0; i < from.length; i++) where[i] = from[i] / scale;
  const index = new Uint16Array(data, start + count * 6, corners),
    rest = start + count * 6 + corners * 2,
    normal = new Int8Array(data, rest, count * 3),
    color = new Uint16Array(count * 3),
    tint = new Uint8Array(data, rest + count * 3, count * 3);
  for (let i = 0; i < tint.length; i++) color[i] = linear[tint[i]];
  g.setAttribute("position", new T.BufferAttribute(where, 3));
  g.setAttribute("normal", new T.BufferAttribute(normal, 3, true));
  g.setAttribute("color", new T.BufferAttribute(color, 3, true));
  g.setIndex(new T.BufferAttribute(index, 1));
  return g;
}
const cloth = new T.MeshToonMaterial({
    vertexColors: true,
    gradientMap: steps,
  }),
  shining = new T.MeshBasicMaterial({ vertexColors: true });
const mask = new T.BufferGeometry();
mask.setAttribute("position", new T.Float32BufferAttribute(sheet.position, 3));
mask.setAttribute("uv", new T.Float32BufferAttribute(sheet.uv, 2));
mask.setIndex(sheet.index);
// Where hair and scarves swing from, relative to the head or the body.
const swings = [
  { swayA: [0.44, -0.36, 0.2] },
  {},
  { swayA: [-0.52, 0.37, -0.13], swayB: [0.52, 0.37, -0.13] },
  { swayA: [-0.13, 1.47, 0.25], body: true },
];
export function person(n, rig, head) {
  const { parts, data } = figures[n],
    store = bytes(data);
  const group = (p, x = 0, y = 0, z = 0) => {
    const o = new T.Group();
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  function attach(name, parent) {
    if (parts[name]) {
      const g = shape(store, parts[name]),
        edge = new T.Mesh(g, outline);
      edge.raycast = () => {};
      parent.add(new T.Mesh(g, cloth), edge);
    }
    if (parts[name + "Glow"])
      parent.add(new T.Mesh(shape(store, parts[name + "Glow"]), shining));
    return parent;
  }
  attach("body", group(rig));
  attach("head", head);
  const seated = attach("seated", group(rig)),
    feet = group(rig),
    hands = [
      attach("armL", group(rig, -0.35, 1.36, 0)),
      attach("armR", group(rig, 0.35, 1.36, 0)),
    ];
  attach("legL", group(feet, -0.18, 0.86, 0));
  attach("legR", group(feet, 0.18, 0.86, 0));
  feet.visible = false;
  const { body, ...points } = swings[n],
    sway = Object.entries(points).map(([name, at]) =>
      attach(name, group(body ? rig : head, ...at)),
    );
  const [open, shut] = [false, true].map((closed) => {
    const o = new T.Mesh(mask, face(n, looks[n], closed));
    o.renderOrder = 2;
    head.add(o);
    return o;
  });
  shut.visible = false;
  return { seated, feet, hands, open, shut, sway };
}
