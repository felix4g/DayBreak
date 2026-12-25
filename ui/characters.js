// Four original characters for the desks. Drawn from simple shapes with
// stepped shading, ink outlines and painted faces.
import * as T from "./three.module.min.js";
const PI = Math.PI;
export const looks = [
  {
    // Claude, the letter-writing director.
    skin: "#ffe1cb",
    hair: "#c4562c",
    shine: "#ee8b4c",
    eye: ["#3b2a14", "#c98a1b", "#ffe28a"],
    coat: "#fff0d8",
    trim: "#2f5d50",
    legs: "#5a3a34",
    shoe: "#7a4632",
  },
  {
    // Grok Bot, the street scout.
    skin: "#f3c7a2",
    hair: "#27345f",
    shine: "#7cc4ff",
    eye: ["#0d2248", "#2f7be0", "#a9e2ff"],
    coat: "#3d4a68",
    trim: "#ff8a3c",
    legs: "#232b42",
    shoe: "#f2f5ff",
  },
  {
    // Muse, the signal artist.
    skin: "#ffdcd6",
    hair: "#8b46c9",
    shine: "#ff8fd0",
    eye: ["#3b0f4d", "#d047b4", "#ffc2f0"],
    coat: "#d9b8ff",
    trim: "#3ff0e0",
    legs: "#3a2558",
    shoe: "#ff9ad6",
  },
  {
    // Codex, the workshop inventor.
    skin: "#ffe3cd",
    hair: "#2fa893",
    shine: "#8ff2d6",
    eye: ["#07342e", "#12a08a", "#a9ffe6"],
    coat: "#c9f2e4",
    trim: "#d89a3a",
    legs: "#24424a",
    shoe: "#6d4a34",
  },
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
const paints = new Map();
const paint = (color) => {
  if (!paints.has(color))
    paints.set(
      color,
      new T.MeshToonMaterial({ color, gradientMap: steps, side: T.DoubleSide }),
    );
  return paints.get(color);
};
function eyes(g, n, look, shut) {
  const [deep, mid, light] = look.eye;
  for (const s of [-1, 1]) {
    g.save();
    g.translate(256 + s * 98, 214);
    g.scale(s, 1);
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
  a.width = a.height = 512;
  const g = a.getContext("2d");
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
// A point on the head. Zero turn faces forward, zero tilt is the crown.
const at = (turn, tilt, r = 0.62) => [
  r * Math.sin(tilt) * Math.sin(turn),
  r * Math.cos(tilt),
  r * Math.sin(tilt) * Math.cos(turn),
];
const cone = new T.ConeGeometry(1, 1, 12, 1);
const skullCap = new T.SphereGeometry(1, 28, 18, 0, 2 * PI, 0, 0.52 * PI);
const facePatch = new T.SphereGeometry(
  1,
  28,
  20,
  PI / 2 - 0.95,
  1.9,
  0.3 * PI,
  0.48 * PI,
);
export function person(n, rig, head, kit) {
  const { group, ball, box, rod, line, ring, glow, put } = kit;
  const look = looks[n],
    skin = paint(look.skin),
    hair = paint(look.hair),
    shine = paint(look.shine),
    coat = paint(look.coat),
    trim = paint(look.trim),
    legs = paint(look.legs),
    shoe = paint(look.shoe),
    dark = paint("#2b2438"),
    white = paint("#fffaf2");
  const seated = group(rig),
    feet = group(rig),
    hands = [],
    sway = [];
  feet.visible = false;
  // One lock of hair, or any pointed shape, from a to its tip at b.
  function lock(p, a, b, width, color, flat = 0.5) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      y = to.clone().sub(from),
      length = y.length(),
      mid = from.clone().add(to).multiplyScalar(0.5);
    y.normalize();
    const out = mid.clone().addScaledVector(y, -mid.dot(y));
    if (out.lengthSq() < 1e-6) out.set(0, 0, 1);
    out.normalize();
    const o = put(p, cone, color, mid.x, mid.y, mid.z);
    o.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y, out), y, out),
    );
    o.scale.set(width, length, width * flat);
    return o;
  }
  // Clothes
  rod(rig, 0, 1.12, 0, 0.27, 0.72, coat, 0.43);
  ball(rig, 0, 1.4, 0, 0.36, 0.17, 0.27, coat);
  rod(rig, 0, 1.52, 0, 0.13, 0.2, skin);
  for (const i of [-1, 1]) {
    const arm = group(rig, i * 0.37, 1.32, 0.02);
    line(arm, [0, 0, 0], [i * 0.05, -0.13, 0.43], 0.115, coat);
    ball(arm, 0, 0, 0, 0.13, 0.13, 0.13, coat);
    const cuff = line(
      arm,
      [i * 0.043, -0.11, 0.36],
      [i * 0.052, -0.134, 0.45],
      0.128,
      trim,
    );
    cuff.castShadow = false;
    ball(arm, i * 0.055, -0.145, 0.51, 0.095, 0.085, 0.11, skin);
    hands.push(arm);
    const leg = group(feet, 0.18 * i, 0.85, 0);
    rod(leg, 0, -0.33, 0, 0.13, 0.66, legs, 0.115);
    rod(leg, 0, -0.6, 0, 0.145, 0.2, shoe);
    ball(leg, 0, -0.73, 0.08, 0.15, 0.11, 0.25, shoe);
    line(seated, [0.18 * i, 0.8, 0.05], [0.2 * i, 0.76, 0.46], 0.14, legs);
    line(seated, [0.2 * i, 0.74, 0.47], [0.2 * i, 0.34, 0.52], 0.12, legs);
    ball(seated, 0.2 * i, 0.27, 0.58, 0.15, 0.11, 0.25, shoe);
  }
  // Head and face
  ball(head, 0, 0, 0, 0.58, 0.57, 0.55, skin);
  const chin = ball(head, 0, -0.27, 0.13, 0.36, 0.3, 0.36, skin);
  chin.userData.plain = true;
  for (const i of [-1, 1]) ball(head, i * 0.57, -0.07, 0, 0.08, 0.13, 0.09, skin);
  const open = put(head, facePatch, face(n, look, false), 0, 0, 0),
    shut = put(head, facePatch, face(n, look, true), 0, 0, 0);
  for (const f of [open, shut]) {
    f.scale.set(0.594, 0.584, 0.568);
    f.userData.plain = true;
    f.renderOrder = 2;
  }
  shut.visible = false;
  // Hair
  const crown = put(head, skullCap, hair, 0, 0.02, -0.02);
  crown.scale.set(0.65, 0.64, 0.63);
  crown.rotation.x = -0.5;
  ball(head, 0, 0.02, -0.16, 0.6, 0.56, 0.5, hair);
  const fringe = (list, color = hair) =>
    list.forEach(([a, b, tilt = 1.36, width = 0.15, start = 0.62]) =>
      lock(head, at(a, start, 0.6), at(b, tilt, 0.71), width, color),
    );
  if (n === 0) {
    fringe([
      [-0.2, -0.75, 1.42, 0.19],
      [0.1, -0.28, 1.2, 0.16],
      [0.25, 0.32, 1.22, 0.17],
      [0.45, 0.85, 1.5, 0.19],
      [-0.9, -1.15, 1.85, 0.17],
      [0.9, 1.2, 1.85, 0.17],
    ]);
    fringe([[0.0, -0.06, 1.14, 0.08], [-0.45, -0.62, 1.24, 0.07], [0.6, 0.72, 1.26, 0.06]], shine);
    // Loose hair behind, one long braid over the shoulder.
    for (const x of [-0.34, -0.12, 0.12, 0.34])
      lock(head, [x, 0.1, -0.5], [x * 1.25, -1.02, -0.5], 0.22, hair, 0.6);
    const braid = group(head, 0.5, -0.24, 0.16);
    for (let i = 0; i < 6; i++)
      ball(
        braid,
        (i % 2 ? 0.035 : -0.035) + i * 0.008,
        -i * 0.13,
        0.05 + i * 0.028,
        0.115 - i * 0.006,
        0.105,
        0.1,
        i % 2 ? shine : hair,
      );
    for (const i of [-1, 1])
      lock(braid, [0.03, -0.74, 0.22], [0.03 + i * 0.17, -0.7, 0.24], 0.07, trim);
    lock(braid, [0.03, -0.74, 0.19], [0.05, -1.0, 0.2], 0.09, hair);
    sway.push(braid);
    for (const i of [-1, 1])
      ring(head, i * 0.215, -0.045, 0.6, 0.165, 0.014, "#7b5a34").rotation.y =
        i * 0.3;
    line(head, [-0.05, -0.03, 0.63], [0.05, -0.03, 0.63], 0.012, "#7b5a34");
    line(head, [-0.66, 0.02, 0.18], [-0.6, 0.36, -0.12], 0.024, trim);
    lock(head, [-0.65, 0.04, 0.17], [-0.68, -0.09, 0.26], 0.03, "#e7bf62");
    // Short cape, high collar and an envelope clasp.
    rod(rig, 0, 1.33, 0, 0.23, 0.3, trim, 0.5);
    rod(rig, 0, 1.52, 0, 0.2, 0.12, coat, 0.23);
    box(rig, 0, 1.32, 0.42, 0.19, 0.13, 0.035, white, 0.012).rotation.x = -0.5;
    ball(rig, 0, 1.325, 0.44, 0.03, 0.03, 0.02, "#e7bf62");
  }
  if (n === 1) {
    fringe([
      [-0.5, -1.0, 1.3, 0.16],
      [-0.25, -0.6, 1.16, 0.15],
      [0.0, -0.2, 1.1, 0.14],
      [0.25, 0.26, 1.2, 0.14],
      [0.55, 0.9, 1.3, 0.16],
    ]);
    fringe([[0.12, 0.05, 1.14, 0.08]], shine);
    [
      [-1.2, 0.55],
      [-0.5, 0.4],
      [0.3, 0.42],
      [1.15, 0.6],
      [2.1, 0.75],
      [3.1, 0.7],
      [-2.1, 0.78],
    ].forEach(([a, tilt], i) =>
      lock(
        head,
        at(a, tilt * 0.75, 0.55),
        at(a + 0.25, tilt + 0.25, 0.94),
        0.19,
        i === 2 ? shine : hair,
        0.7,
      ),
    );
    for (const a of [-2.6, 2.6, 3.14])
      lock(head, at(a, 1.4, 0.55), at(a, 2.15, 0.74), 0.2, hair);
    // Headphones, worn down around the neck, and a bomber jacket.
    const band = ring(rig, 0, 1.5, 0.03, 0.3, 0.045, trim);
    band.rotation.x = PI / 2 - 0.25;
    for (const i of [-1, 1]) {
      ball(rig, i * 0.27, 1.45, 0.25, 0.105, 0.13, 0.1, trim);
      ball(rig, i * 0.28, 1.45, 0.33, 0.06, 0.08, 0.04, glow("#9fe4ff"));
    }
    line(rig, [0, 1.38, 0.3], [0, 0.82, 0.43], 0.022, trim);
    rod(rig, 0, 0.79, 0, 0.44, 0.1, trim);
    for (const i of [-1, 1])
      box(rig, i * 0.2, 1.1, 0.37, 0.14, 0.05, 0.03, glow("#7cc4ff"), 0.01);
  }
  if (n === 2) {
    fringe([
      [-0.55, -0.85, 1.42, 0.17],
      [-0.32, -0.42, 1.24, 0.17],
      [0, 0, 1.2, 0.17],
      [0.32, 0.42, 1.24, 0.17],
      [0.55, 0.85, 1.42, 0.17],
      [-1.0, -1.12, 1.95, 0.13],
      [1.0, 1.12, 1.95, 0.13],
    ]);
    fringe([[0.62, 0.62, 1.34, 0.08]], shine);
    // Two high tails that fade to pink, held by glowing rings.
    for (const i of [-1, 1]) {
      const tail = group(head, i * 0.5, 0.36, -0.12);
      ball(tail, 0, 0, 0, 0.17, 0.17, 0.17, hair);
      const tie = ring(tail, i * 0.1, 0.03, 0, 0.12, 0.035, glow("#58fff0"));
      tie.rotation.set(0, PI / 2, 0.3);
      ball(tail, i * 0.27, -0.12, -0.02, 0.19, 0.28, 0.17, hair).rotation.z =
        i * 0.55;
      ball(tail, i * 0.4, -0.5, -0.03, 0.18, 0.33, 0.15, hair).rotation.z =
        i * 0.12;
      lock(tail, [i * 0.42, -0.66, -0.03], [i * 0.3, -1.25, 0], 0.17, shine, 0.8);
      lock(tail, [i * 0.46, -0.6, -0.05], [i * 0.56, -1.08, 0], 0.1, shine, 0.8);
      sway.push(tail);
    }
    // Star clip and a clear visor pushed up on the hair.
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * PI) / 5 + PI / 2;
      lock(
        head,
        [-0.4, 0.33, 0.45],
        [-0.4 + Math.cos(a) * 0.12, 0.33 + Math.sin(a) * 0.12, 0.47],
        0.05,
        "#ffd65c",
      );
    }
    const visor = put(
      head,
      new T.TorusGeometry(0.62, 0.06, 8, 32, PI * 0.8),
      new T.MeshBasicMaterial({
        color: "#6ffcf0",
        transparent: true,
        opacity: 0.75,
      }),
      0,
      0.32,
      0.02,
    );
    visor.rotation.set(PI / 2 - 0.45, 0, PI * 0.1);
    visor.userData.plain = true;
    // Hooded jacket, choker and light seams.
    ball(rig, 0, 1.47, -0.2, 0.36, 0.17, 0.2, coat);
    rod(rig, 0, 1.55, 0, 0.142, 0.05, dark);
    ball(rig, 0, 1.55, 0.145, 0.03, 0.03, 0.02, glow("#58fff0"));
    for (const i of [-1, 1])
      line(
        rig,
        [i * 0.1, 1.4, 0.3],
        [i * 0.2, 0.84, 0.4],
        0.018,
        glow("#3ff0e0"),
      );
    rod(rig, 0, 0.8, 0, 0.46, 0.09, shine);
  }
  if (n === 3) {
    fringe([
      [-0.5, -1.0, 1.4, 0.2],
      [-0.3, -0.6, 1.26, 0.18],
      [-0.1, -0.2, 1.12, 0.16],
      [0.5, 0.75, 1.24, 0.2],
      [0.75, 1.15, 1.6, 0.18],
    ]);
    fringe([[-0.35, -0.42, 1.16, 0.08]], shine);
    // Soft, wavy hair that turns out at the ends.
    for (let i = 0; i < 9; i++) {
      const a = 1.25 + i * 0.47;
      ball(head, ...at(a, 1.5, 0.56), 0.2, 0.26, 0.2, hair);
      lock(head, at(a, 1.75, 0.6), at(a + 0.2, 2.2, 0.83), 0.15, hair, 0.7);
    }
    lock(head, at(0.4, 0.1, 0.6), [0.24, 0.98, 0.04], 0.08, shine);
    // Brass goggles on the hair.
    for (const i of [-1, 1]) {
      const lens = group(head, i * 0.2, 0.47, 0.44);
      lens.rotation.set(-0.72, i * 0.3, 0);
      rod(lens, 0, 0, 0, 0.17, 0.12, trim).rotation.x = PI / 2;
      rod(lens, 0, 0, 0.065, 0.125, 0.02, glow("#a6fff0")).rotation.x = PI / 2;
    }
    const strap = ring(head, 0, 0.36, -0.06, 0.6, 0.035, dark);
    strap.rotation.x = PI / 2 - 0.35;
    // Workshop coat, scarf and a pocket of tools.
    for (const i of [-1, 1]) {
      lock(rig, [i * 0.1, 1.47, 0.26], [i * 0.2, 1.05, 0.42], 0.11, white, 0.3);
      ball(rig, i * 0.13, 0.98, 0.4, 0.026, 0.026, 0.02, trim);
    }
    ball(rig, 0, 1.49, 0.03, 0.27, 0.1, 0.24, trim);
    const tail = group(rig, -0.16, 1.44, 0.22);
    box(tail, 0, -0.2, 0.06, 0.13, 0.4, 0.05, trim, 0.02).rotation.x = -0.25;
    sway.push(tail);
    box(rig, 0.24, 1.08, 0.34, 0.15, 0.15, 0.04, coat, 0.015);
    line(rig, [0.21, 1.1, 0.37], [0.21, 1.24, 0.35], 0.016, "#e85d4a");
    line(rig, [0.27, 1.1, 0.37], [0.27, 1.21, 0.35], 0.016, "#48617f");
  }
  // Ink outline on every solid part.
  for (const part of [rig]) {
    const solid = [];
    part.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = false;
      if (!o.userData.plain && !o.material.isMeshBasicMaterial) solid.push(o);
    });
    for (const o of solid) {
      const edge = new T.Mesh(o.geometry, outline);
      edge.raycast = () => {};
      o.add(edge);
    }
  }
  return { seated, feet, hands, open, shut, sway };
}
