// The front hall: arcade, team stage and workshop under two blossom trees.
import * as T from "./three.module.min.js";
const PI = Math.PI,
  tau = 2 * PI;
export function hall(room, kit, sign, border) {
  const { group, put, box, ball, rod, line, ring, plane, shade } = kit;
  const { texture, glow, plant } = kit;
  const neon = [],
    lights = [];
  // Neon tubes keep their color. They are drawn brighter after dark.
  const tube = (p, a, b, color, r = 0.035) => {
    const o = line(p, a, b, r, glow(color));
    neon.push([o.material, new T.Color(color)]);
    return o;
  };
  const halo = (p, x, y, z, w, d, color, a) => {
    const o = shade(p, x, y, z, w, d, a, color);
    o.material.blending = T.AdditiveBlending;
    lights.push([o.material, a]);
    return o;
  };
  const screen = (p, x, y, z, w, h, draw) =>
    plane(
      p,
      x,
      y,
      z,
      w,
      h,
      new T.MeshBasicMaterial({ map: texture(256, 192, draw) }),
    );
  // Arcade
  const arcade = group(room, -7.35, 0, 10.15);
  border(-7.35, 10.15, 5.9, 5.5, "#2c2350");
  for (const [z, c] of [
    [-2.62, "#ff5fc4"],
    [2.62, "#46e6ff"],
  ])
    tube(arcade, [-2.8, 0.11, z], [2.8, 0.11, z], c);
  halo(arcade, 0, 0.095, 0, 6, 5.4, "#8f4dff", 0.35);
  [
    ["#ff5fa8", "#ffd15c"],
    ["#37c7ff", "#8dff9d"],
    ["#a56bff", "#ff9d5c"],
  ].forEach(([c, d], i) => {
    const m = group(arcade, -1.75 + i * 1.45, 0.08, -1.95);
    shade(m, 0, 0.01, 0.1, 1.6, 1.6);
    box(m, 0, 0.55, 0, 1.02, 1.1, 0.9, "#2b2a4c", 0.05);
    box(m, 0, 1.62, -0.16, 1.02, 1.16, 0.58, c, 0.06);
    box(m, 0, 2.3, 0.02, 1.02, 0.28, 0.72, "#232143", 0.05);
    box(m, 0, 2.3, 0.39, 0.84, 0.17, 0.02, glow(d));
    const deck = box(m, 0, 1.12, 0.35, 0.98, 0.09, 0.5, "#39386a", 0.03);
    deck.rotation.x = 0.22;
    rod(m, -0.25, 1.24, 0.36, 0.02, 0.18, "#d9dcf5");
    ball(m, -0.25, 1.34, 0.36, 0.06, 0.06, 0.06, c);
    for (let k = 0; k < 3; k++)
      ball(m, 0.08 + k * 0.13, 1.17, 0.38, 0.045, 0.03, 0.045, glow(d));
    screen(m, 0, 1.66, 0.14, 0.82, 0.72, (g, w, h) => {
      g.fillStyle = "#0c0b24";
      g.fillRect(0, 0, w, h);
      g.fillStyle = c;
      if (i === 0) {
        // A mountain road
        for (let k = 0; k < 7; k++) g.fillRect(0, 100 + k * k * 2, w, 2);
        g.fillStyle = d;
        g.beginPath();
        g.arc(w / 2, 96, 44, PI, tau);
        g.fill();
      } else if (i === 1)
        for (let k = 0; k < 14; k++) {
          const y = 40 + 34 * Math.sin(k * 1.1) + 30 * Math.cos(k * 0.45);
          g.fillStyle = k % 3 ? c : d;
          g.fillRect(12 + k * 17, y + 20, 11, h - y - 34);
        }
      else
        for (let k = 0; k < 40; k++) {
          g.fillStyle = k % 4 ? "#ffffff" : d;
          const r = 8 + k * 2.1;
          g.fillRect(
            w / 2 + Math.cos(k * 0.6) * r,
            h / 2 + Math.sin(k * 0.6) * r,
            6,
            6,
          );
        }
    });
  });
  for (const [x, z, c] of [
    [-1.65, 0.95, "#ff7fb4"],
    [0.05, 1.45, "#ffc65c"],
    [1.7, 0.75, "#58d6e8"],
  ]) {
    shade(arcade, x, 0.1, z, 1.7, 1.5);
    ball(arcade, x, 0.33, z, 0.64, 0.33, 0.6, c);
    ball(arcade, x, 0.62, z + 0.3, 0.5, 0.36, 0.28, c);
  }
  const drinks = group(arcade, 2.3, 0.08, -1.9);
  box(drinks, 0, 1.15, 0, 1.05, 2.3, 0.85, "#e8495f", 0.07);
  box(drinks, -0.12, 1.42, 0.41, 0.7, 1.45, 0.05, glow("#dff6ff"), 0.02);
  for (let i = 0; i < 12; i++)
    rod(
      drinks,
      -0.37 + (i % 4) * 0.17,
      0.95 + Math.floor(i / 4) * 0.45,
      0.46,
      0.055,
      0.2,
      ["#ff9d4d", "#5bc98a", "#6f86ff", "#ffd95c"][(i * 5) % 4],
    );
  box(drinks, 0, 0.42, 0.42, 0.7, 0.24, 0.04, "#4a1f32", 0.02);
  sign(arcade, 0, 0.42, 2.86, 2.4, "ARCADE", "#2c2350", "#ff9ae0");
  // Team stage with a slowly turning project globe
  const stage = group(room, 0, 0, 10.2);
  shade(stage, 0, 0.02, 0, 7.6, 7, 0.4);
  rod(stage, 0, 0.09, 0, 2.95, 0.18, "#3a4468", 3.05, 48);
  rod(stage, 0, 0.21, 0, 2.55, 0.08, "#53608c", 2.6, 48);
  for (const [r, y, c] of [
    [2.97, 0.19, "#5cf0ff"],
    [1.02, 0.55, "#ffb45c"],
  ]) {
    const o = ring(stage, 0, y, 0, r, 0.028, glow(c));
    o.rotation.x = PI / 2;
    neon.push([o.material, new T.Color(c)]);
  }
  rod(stage, 0, 0.4, 0, 0.98, 0.32, "#2a3353", 1.16, 40);
  halo(stage, 0, 0.27, 0, 4.6, 4.6, "#46dcff", 0.42);
  const beam = put(
    stage,
    new T.CylinderGeometry(1.15, 0.8, 1.7, 40, 1, true),
    new T.MeshBasicMaterial({
      color: "#63e6ff",
      transparent: true,
      opacity: 0.11,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    0,
    1.4,
    0,
  );
  beam.castShadow = beam.receiveShadow = false;
  const globe = group(stage, 0, 1.95, 0);
  const wire = new T.LineSegments(
    new T.WireframeGeometry(new T.IcosahedronGeometry(0.82, 2)),
    new T.LineBasicMaterial({
      color: "#8df4ff",
      transparent: true,
      opacity: 0.75,
    }),
  );
  globe.add(wire);
  ball(globe, 0, 0, 0, 0.5, 0.5, 0.5, glow("#ffe0a3"));
  const orbits = [];
  ["#ff914b", "#82afff", "#de98e8", "#4bdac1"].forEach((c, i) => {
    const o = group(stage, 0, 1.95, 0);
    o.rotation.x = 0.35 + i * 0.32;
    o.rotation.z = (i - 1.5) * 0.5;
    const turn = group(o);
    ring(o, 0, 0, 0, 1.18 + i * 0.06, 0.009, glow(c)).rotation.x = PI / 2;
    ball(turn, 1.18 + i * 0.06, 0, 0, 0.09, 0.09, 0.09, glow(c));
    turn.rotation.y = i * 1.6;
    orbits.push(turn);
  });
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (i * PI) / 2,
      seat = group(stage, Math.sin(a) * 2.05, 0.25, Math.cos(a) * 2.05);
    rod(seat, 0, 0.22, 0, 0.36, 0.42, "#6f7db0", 0.28);
    rod(seat, 0, 0.46, 0, 0.39, 0.1, ["#ff914b", "#82afff", "#4bdac1", "#de98e8"][i]);
  }
  // Workshop
  const lab = group(room, 7.35, 0, 10.15);
  border(7.35, 10.15, 5.9, 5.5, "#1f4a4f");
  halo(lab, 0, 0.095, 0, 6, 5.4, "#29e0b0", 0.24);
  const blink = [];
  for (let i = 0; i < 3; i++) {
    const rack = group(lab, -2.1 + i * 1.12, 0.08, -1.95);
    shade(rack, 0, 0.01, 0, 1.4, 1.4);
    box(rack, 0, 1.2, 0, 1, 2.4, 0.86, "#26304a", 0.05);
    for (let j = 0; j < 7; j++) {
      box(rack, 0, 0.3 + j * 0.3, 0.43, 0.84, 0.22, 0.03, "#3b4a6d", 0.01);
      for (let k = 0; k < 4; k++) {
        const o = box(
          rack,
          -0.3 + k * 0.11,
          0.3 + j * 0.3,
          0.455,
          0.05,
          0.05,
          0.012,
          glow(["#5dffc0", "#5cc8ff", "#ffc65c"][(i + j + k) % 3]),
        );
        blink.push(o);
      }
    }
  }
  // A ring gate the desk is always "almost done" building.
  const gate = group(lab, 1.75, 0.08, -1.75);
  shade(gate, 0, 0.01, 0, 2.6, 1.6);
  box(gate, 0, 0.16, 0, 1.9, 0.32, 0.9, "#44506f", 0.06);
  ring(gate, 0, 1.36, 0, 0.98, 0.13, "#8a96b8");
  const spin = group(gate, 0, 1.36, 0);
  ring(spin, 0, 0, 0.02, 0.98, 0.05, glow("#54ffd0"));
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6;
    ball(
      spin,
      Math.cos(a) * 0.98,
      Math.sin(a) * 0.98,
      0.12,
      0.09,
      0.09,
      0.06,
      "#ffb45c",
    );
  }
  const swirl = put(
    gate,
    new T.CircleGeometry(0.88, 40),
    new T.MeshBasicMaterial({
      map: texture(256, 256, (g) => {
        g.translate(128, 128);
        for (let i = 0; i < 230; i++) {
          g.fillStyle = ["#1b8f8a", "#34d6bd", "#9ffff0", "#2f64c8"][i % 4];
          g.globalAlpha = 0.6;
          const a = i * 0.31,
            r = 124 - i * 0.53;
          g.beginPath();
          g.arc(Math.cos(a) * r, Math.sin(a) * r, 13 - i * 0.045, 0, tau);
          g.fill();
        }
      }),
      transparent: true,
      opacity: 0.85,
      side: T.DoubleSide,
    }),
    0,
    1.36,
    -0.02,
  );
  swirl.castShadow = false;
  const bench = group(lab, -0.35, 0.05, 1.0);
  shade(bench, 0, 0.02, 0, 4.7, 2.1);
  box(bench, 0, 0.96, 0, 3.7, 0.14, 1.15, "#e9edf5", 0.05);
  for (const i of [-1, 1])
    box(bench, i * 1.5, 0.48, 0, 0.5, 0.9, 0.95, "#4d6b7d", 0.04);
  [
    [-1.45, "#ff7f9e"],
    [-1.08, "#6fe3ff"],
    [-0.74, "#b9ff7a"],
  ].forEach(([x, c], i) => {
    rod(bench, x, 1.13, -0.15, 0.055, 0.2, glow(c), 0.17);
    rod(bench, x, 1.3, -0.15, 0.05, 0.2, "#dff3f5");
    if (i === 1) rod(bench, x + 0.17, 1.1, 0.24, 0.09, 0.14, glow(c));
  });
  const arm = group(bench, 0.35, 1.03, -0.1);
  rod(arm, 0, 0.06, 0, 0.2, 0.12, "#33415e");
  line(arm, [0, 0.1, 0], [0.12, 0.62, 0], 0.065, "#ffb45c");
  line(arm, [0.12, 0.62, 0], [0.62, 0.78, 0.05], 0.055, "#ffb45c");
  line(arm, [0.62, 0.78, 0.05], [0.72, 0.5, 0.06], 0.04, "#33415e");
  ball(arm, 0.12, 0.62, 0, 0.09, 0.09, 0.09, "#33415e");
  box(bench, 1.12, 1.12, 0.05, 0.42, 0.18, 0.42, "#42d6b5", 0.04);
  box(bench, 1.5, 1.2, -0.3, 0.3, 0.34, 0.3, "#7f8fc0", 0.04);
  sign(lab, 0, 0.42, 2.86, 2.4, "WORKSHOP", "#1f4a4f", "#9dffe4");
  // Low rails carry the two signs and leave the middle open.
  for (const [p, c] of [
    [arcade, "#2c2350"],
    [lab, "#1f4a4f"],
  ])
    box(p, 0, 0.36, 2.78, 5.9, 0.66, 0.14, c, 0.05);
  // Blossom trees and falling petals
  function tree(x, z, s) {
    const t = group(room, x, 0, z);
    t.scale.setScalar(s);
    shade(t, 0, 0.02, 0, 3.6, 3);
    rod(t, 0, 0.3, 0, 0.95, 0.6, "#7a4a3c", 0.82, 28);
    rod(t, 0, 0.6, 0, 0.86, 0.04, "#4d6b45", 0.86, 28);
    line(t, [0, 0.55, 0], [0.12, 1.7, 0], 0.15, "#6b4138");
    const tips = [
      [-0.75, 2.35, 0.1],
      [0.85, 2.45, -0.05],
      [0.15, 2.9, 0.15],
      [0.05, 2.3, 0.6],
      [-0.2, 2.55, -0.55],
    ];
    for (const p of tips) line(t, [0.12, 1.65, 0], p, 0.075, "#6b4138");
    tips.forEach(([a, b, c], i) => {
      for (let j = 0; j < 4; j++) {
        const q = i * 1.7 + j * 1.9;
        ball(
          t,
          a + Math.cos(q) * 0.3,
          b + 0.12 + 0.13 * Math.sin(q * 2.3),
          c + Math.sin(q) * 0.3,
          0.44 - (j % 3) * 0.06,
          0.34,
          0.4,
          ["#ffb7d2", "#ff9dc4", "#ffd2e2", "#f98bb6"][(i + j) % 4],
        );
      }
    });
  }
  tree(-9.3, 14.3, 1.05);
  tree(9.3, 14.3, 1.05);
  for (const i of [-1, 1]) {
    plant(room, i * 3.45, 0, 13.2, 1.15, i < 0 ? "#6f5bd0" : "#2f9c8a");
    plant(room, i * 9.85, 0, 7.15, 1.1, "#efb054");
    tube(room, [i * 1.5, 0.05, 7.1], [i * 1.5, 0.05, 7.12], "#ffd98a", 0.05);
  }
  const count = 70,
    spots = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    spots[i * 3] = (i % 2 ? 1 : -1) * (6.8 + ((i * 37) % 50) / 14);
    spots[i * 3 + 1] = ((i * 53) % 100) / 28;
    spots[i * 3 + 2] = 12.4 + ((i * 71) % 100) / 28;
  }
  const falling = new T.BufferGeometry();
  falling.setAttribute("position", new T.BufferAttribute(spots, 3));
  const petals = new T.Points(
    falling,
    new T.PointsMaterial({
      color: "#ffb3cf",
      size: 5,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.9,
    }),
  );
  petals.frustumCulled = false;
  room.add(petals);
  // A lit walk from the desks to the stage
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1])
      tube(
        room,
        [s * 1.15, 0.03, 4.5 + i * 0.9],
        [s * 1.15, 0.03, 5.05 + i * 0.9],
        "#ffc983",
        0.03,
      );
  let before = 0;
  return {
    light(mode) {
      const v = mode === "night" ? 1 : mode === "dusk" ? 0.92 : 0.82;
      for (const [m, c] of neon) m.color.copy(c).multiplyScalar(v);
      const k = mode === "night" ? 1.6 : mode === "dusk" ? 1 : 0.45;
      for (const [m, a] of lights) m.opacity = Math.min(0.75, a * k);
    },
    move(t) {
      const dt = Math.min(0.2, t - before);
      before = t;
      globe.rotation.y = t * 0.22;
      orbits.forEach((o, i) => (o.rotation.y = i * 1.6 + t * (0.4 + i * 0.09)));
      spin.rotation.z = t * 0.35;
      swirl.rotation.z = -t * 0.5;
      blink.forEach((o, i) => (o.visible = Math.sin(t * 2.2 + i * 2.7) > -0.6));
      for (let i = 0; i < count; i++) {
        spots[i * 3 + 1] -= dt * (0.32 + (i % 5) * 0.06);
        spots[i * 3] += dt * 0.16 * Math.sin(t + i);
        if (spots[i * 3 + 1] < 0.06) spots[i * 3 + 1] = 3.5;
      }
      falling.attributes.position.needsUpdate = true;
    },
  };
}
