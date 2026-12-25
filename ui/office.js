import { trip, step, conferenceTrip } from "./walks.js";
import * as T from "./three.module.min.js";
import { RoundedBoxGeometry } from "./rounded.js";
const PI = Math.PI,
  tau = 2 * PI;
let seed = 800;
function rand() {
  return (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function studio(container, labels, choose) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-8, 8, 6, -6, 0.1, 150);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const cv = renderer.domElement;
  container.prepend(cv);
  cv.setAttribute("aria-label", "Drag to orbit your office, scroll to zoom");
  const shadowLight = new T.DirectionalLight(0xffe2b6, 2);
  shadowLight.position.set(-6, 13, 5);
  shadowLight.castShadow = true;
  shadowLight.shadow.mapSize.set(1536, 1536);
  Object.assign(shadowLight.shadow.camera, {
    left: -11,
    right: 11,
    bottom: -11,
    top: 11,
    near: 1,
    far: 40,
  });
  shadowLight.shadow.bias = -0.00028;
  shadowLight.shadow.normalBias = 0.022;
  const skyLight = new T.HemisphereLight(0xfff4eb, 0xe0c2b9, 1.85),
    rim = new T.DirectionalLight(0xffce8a, 1.1);
  rim.position.set(2, 4, -8);
  scene.add(skyLight, shadowLight, rim);
  const mDark = "#253043",
    ink = "#293047",
    timber = "#9c5942",
    oak = "#da905e",
    maple = "#ffc286",
    ivory = "#fff2da",
    white = "#fff9ed",
    steel = "#3a445d",
    fern = "#267a57",
    black = "#191832";
  const cache = new Map(),
    geo = (k, f) => {
      if (!cache.has(k)) cache.set(k, f());
      return cache.get(k);
    },
    glow = (c) => new T.MeshBasicMaterial({ color: c });
  function group(p, x = 0, y = 0, z = 0) {
    let o = new T.Group();
    p.add(o);
    o.position.set(x, y, z);
    return o;
  }
  function put(p, g, c, x, y, z) {
    let o = new T.Mesh(
      g,
      typeof c === "string"
        ? geo(
            c,
            () => new T.MeshStandardMaterial({ color: c, roughness: 0.83 }),
          )
        : c,
    );
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = !o.material.isMeshBasicMaterial;
    p.add(o);
    return o;
  }
  function box(p, x, y, z, w, h, d, c, r = 0) {
    let o = put(
      p,
      r
        ? geo([w, h, d, r] + "b", () => new RoundedBoxGeometry(w, h, d, 2, r))
        : geo("b", () => new T.BoxGeometry()),
      c,
      x,
      y,
      z,
    );
    if (!r) o.scale.set(w, h, d);
    return o;
  }
  function ball(p, x, y, z, w, h, d, c) {
    let o = put(
      p,
      geo("s", () => new T.SphereGeometry(1, 20, 14)),
      c,
      x,
      y,
      z,
    );
    o.scale.set(w, h, d);
    return o;
  }
  function rod(p, x, y, z, r, h, c, base = r, n = 20) {
    return put(
      p,
      geo([r, base, h, n] + "c", () => new T.CylinderGeometry(r, base, h, n)),
      c,
      x,
      y,
      z,
    );
  }
  function line(p, a, b, r, c) {
    let va = new T.Vector3(...a),
      vb = new T.Vector3(...b),
      m = va.clone().lerp(vb, 0.5),
      axis = vb.sub(va);
    let o = rod(p, m.x, m.y, m.z, r, axis.length(), c, r, 9);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
    return o;
  }
  function ring(p, x, y, z, r, t, c) {
    return put(
      p,
      geo([r, t] + "r", () => new T.TorusGeometry(r, t, 8, 32)),
      c,
      x,
      y,
      z,
    );
  }
  function texture(w, h, f) {
    let a = document.createElement("canvas");
    a.width = w;
    a.height = h;
    f(a.getContext("2d"), w, h);
    let t = new T.CanvasTexture(a);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  function plane(p, x, y, z, w, h, c) {
    return put(
      p,
      geo([w, h] + "p", () => new T.PlaneGeometry(w, h)),
      c,
      x,
      y,
      z,
    );
  }
  function flat(p, x, y, z, w, d, c) {
    let o = plane(p, x, y, z, w, d, c);
    o.rotation.x = -PI / 2;
    return o;
  }
  let soft = texture(128, 128, (g) => {
    let d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    d.addColorStop(0, "#000");
    d.addColorStop(0.53, "#0008");
    d.addColorStop(1, "#0000");
    g.fillStyle = d;
    g.fillRect(0, 0, 128, 128);
  });
  function shade(p, x, y, z, w, d, a = 0.42, c = "#301d35") {
    return flat(
      p,
      x,
      y,
      z,
      w,
      d,
      new T.MeshBasicMaterial({
        map: soft,
        color: c,
        transparent: true,
        opacity: a,
        depthWrite: false,
      }),
    );
  }
  const room = group(scene),
    BG = group(room),
    left = group(room, -10.55, 0, 0),
    right = group(room, 10.55, 0, 0);
  const modes = {
    day: [
      "#6ebdfb",
      "#c9e9ff",
      "#fff1c5",
      "#94b4d1",
      "#769bbd",
      "#547999",
      0xfff7e5,
      0xfffaff,
      2.13,
      1.8,
    ],
    dusk: [
      "#7d84ce",
      "#ffad9e",
      "#ffcd88",
      "#bf839b",
      "#926f91",
      "#595e8a",
      0xffddb2,
      0xfff3f9,
      2.03,
      1.85,
    ],
    night: [
      "#101335",
      "#2c3886",
      "#996ca7",
      "#3f4980",
      "#292e5a",
      "#181f42",
      0xffc389,
      0xa9b6ff,
      1.42,
      1.45,
    ],
  };
  function skyline(mode) {
    let colors = modes[mode];
    seed = 373;
    return texture(2400, 900, (g, w, h) => {
      let grad = g.createLinearGradient(0, 128, 0, 527);
      [0, 0.58, 1].forEach((v, i) => grad.addColorStop(v, colors[i]));
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      const night = mode === "night";
      for (let i = 0; i < 150; i++) {
        g.fillStyle = night ? "#ffeacdaa" : "#ffffff4f";
        g.beginPath();
        g.arc(rand() * w, rand() * 490, rand() * 1.65, 0, tau);
        g.fill();
      }
      let sx = night ? 1480 : 1405,
        sy = night ? 375 : 431;
      let halo = g.createRadialGradient(sx, sy, 8, sx, sy, 202);
      halo.addColorStop(0, "#fff9d9f0");
      halo.addColorStop(1, "#ffdb9a00");
      g.fillStyle = halo;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#fff7cf";
      g.beginPath();
      g.arc(sx, sy, night ? 33 : 46, 0, tau);
      g.fill();
      for (let i = 0; i < 30; i++) {
        g.fillStyle = night ? "#ad95b41f" : "#fffadc55";
        let x = rand() * w,
          y = rand() * 200 + 220;
        g.beginPath();
        g.ellipse(x, y, rand() * 115 + 35, rand() * 6 + 2, 0, 0, tau);
        g.fill();
      }
      for (let l = 0; l < 3; l++) {
        let x = -30;
        while (x < w) {
          let bw = Math.round(35 + rand() * 60),
            y = Math.floor(460 + l * 70 + rand() * 115 - 56);
          g.fillStyle = colors[l + 3];
          g.fillRect(x, y, bw, h - y);
          if (rand() < 0.55) g.fillRect(x + bw * 0.2, y - 14, bw * 0.55, 15);
          if (rand() < 0.32) g.fillRect(x + bw * 0.45, y - 52, 2, 55);
          g.fillStyle = night ? "#ffffff09" : "#ffc7a744";
          g.fillRect(x, y, bw * 0.19, 440);
          for (let a = x + 7; a < x + bw - 7; a += 13)
            for (let b = y + 9; b < h; b += 19) {
              let v = rand();
              if (v < 0.53) continue;
              g.fillStyle =
                v > 0.88 ? (night ? "#ffe8a5" : "#fff1bca6") : "#dbdfff44";
              g.fillRect(a, b, 6, 9);
            }
          x += bw + 1;
        }
      }
    });
  }
  const bgMat = new T.MeshBasicMaterial({ side: T.DoubleSide });
  plane(BG, 0, 3.05, -6.16, 41, 15.4, bgMat);
  box(BG, 0, 0.34, -6, 33, 0.7, 0.29, "#ac6c53");
  box(BG, 0, 0.72, -5.84, 32, 0.14, 0.63, oak, 0.035);
  for (let i = -5; i <= 5; i++)
    box(BG, i * 2.61 + 0.07, 5.9, -6, 0.125, 11, 0.22, mDark);
  for (let y of [1, 4.78, 8.8]) box(BG, 0, y, -6, 33, 0.105, 0.23, mDark);
  for (let side of [left, right]) {
    box(side, 0, 2.65, -3.83, 0.2, 5.3, 4.4, "#ecc7ac");
    box(side, 0, 0.53, 2.78, 0.2, 1.06, 8.86, "#ecc7ac");
    box(side, 0, 1.08, 2.78, 0.24, 0.1, 8.86, oak);
    box(side, 0, 0.18, 0.5, 0.29, 0.36, 13.2, timber);
    box(side, 0, 5.32, -3.83, 0.36, 0.16, 4.41, oak);
  }
  let wood = texture(1536, 1536, (g, w, h) => {
    g.fillStyle = "#ad6e4a";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 46) {
      for (let x = -rand() * 420; x < w; x += 420) {
        g.fillStyle = ["#edb583", "#e9ab76", "#ecae78", "#ebb17d", "#f0b77e"][
          Math.floor(rand() * 5)
        ];
        g.fillRect(x, y, 419, 45);
        for (let k = 0; k < 9; k++) {
          g.fillStyle = rand() < 0.5 ? "#89482512" : "#ffe2af26";
          g.fillRect(x + rand() * 200, y + rand() * 43, rand() * 211, 1.2);
        }
      }
    }
  });
  flat(room, 0, 0, 5, 37, 22, new T.MeshStandardMaterial({ map: wood }));
  box(room, 0, 0.03, 0.2, 9.21, 0.058, 9.08, "#283d63", 0.026);
  let rug = texture(1024, 800, (g, w, h) => {
    g.fillStyle = "#385b7c";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#9bb6bc8f";
    g.lineWidth = 3;
    g.strokeRect(11, 11, w - 22, h - 22);
    g.lineWidth = 1;
    g.strokeRect(17, 17, w - 34, h - 34);
    for (let i = 0; i < 44000; i++) {
      g.fillStyle = rand() < 0.5 ? "#15203e1c" : "#e7f1ff16";
      g.fillRect(rand() * w, rand() * h, 2.2, 2.2);
    }
    for (let i = 0; i < 25; i++)
      for (let j = 0; j < 19; j++) {
        let x = i * 45,
          y = j * 45;
        g.strokeStyle = "#b6d6fb12";
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 22.5, y - 22.5);
        g.lineTo(x + 45, y);
        g.lineTo(x + 22.5, y + 22.5);
        g.closePath();
        g.stroke();
      }
  });
  flat(
    room,
    0,
    0.061,
    0.2,
    9.17,
    9.04,
    new T.MeshStandardMaterial({ map: rug }),
  );
  function plant(p, x, y, z, s = 1, bowl = ivory) {
    let o = group(p, x, y, z);
    o.scale.setScalar(s);
    shade(o, 0, 0.009, 0, 1.16, 0.93);
    rod(o, 0, 0.23, 0, 0.315, 0.45, bowl, 0.226);
    rod(o, 0, 0.425, 0, 0.33, 0.09, bowl);
    rod(o, 0, 0.476, 0, 0.296, 0.012, "#5c3d32");
    for (let i = 0; i < 10; i++) {
      let a = i * 2.4,
        h = 0.67 + rand() * 0.42,
        R = rand() * 0.25 + 0.12;
      let leaf = group(o, 0, 0, 0);
      leaf.rotation.y = a;
      line(leaf, [0, 0.45, 0], [R, h, 0], 0.013, fern);
      let c = ["#4caa67", "#26795d", "#6eae50", "#21654a"][i % 4];
      ball(leaf, R, h, 0, 0.135, 0.304, 0.072, c).rotation.z =
        -0.37 - i * 0.072;
    }
    return o;
  }
  function books(p, x, y, z, n, s = 1) {
    let o = group(p, x, y, z);
    o.scale.setScalar(s);
    let colors = [
      "#f2b04d",
      "#ef8773",
      "#46527a",
      "#58968b",
      "#ffe2b7",
      "#6a75bd",
    ];
    for (let i = 0; i < n; i++) {
      let h = 0.36 + rand() * 0.22,
        c = colors[Math.floor(rand() * colors.length)];
      box(o, i * 0.132, h / 2, 0, 0.122, h, 0.34, c, 0.012);
      box(o, i * 0.132, 0.109, 0.173, 0.097, 0.025, 0.01, ivory);
    }
  }
  function shelf(x, z) {
    let p = group(room, x, 0, z);
    shade(p, 0, 0.008, 0, 3.83, 1.5);
    box(p, 0, 1.55, -0.277, 2.25, 3.08, 0.095, "#894936");
    for (let i of [-1, 1])
      box(p, 1.115 * i, 1.56, 0, 0.1, 3.12, 0.76, timber, 0.035);
    for (let i = 0; i < 5; i++) {
      box(p, 0, 0.13 + i * 0.746, 0, 2.31, 0.105, 0.8, oak, 0.018);
      if (i < 4) {
        books(p, -0.95, 0.2 + i * 0.746, 0, 3 + (i % 2) * 4, 1.04);
        if (i === 2) plant(p, 0.54, 1.69, 0, 0.52);
        else if (i === 0)
          box(p, 0.49, 0.433, 0, 0.76, 0.5, 0.55, "#efc692", 0.046);
        else books(p, 0.27, 0.2 + i * 0.746, 0, 5);
      }
    }
    plant(p, 0.35, 3.172, 0, 0.8, "#f09c65");
    books(p, -0.88, 3.172, 0.02, 4);
  }
  shelf(-9.08, -5.17);
  shelf(-3.38, -5.1);
  shelf(3.38, -5.1);
  let couch = group(room, -9.53, 0.08, 4.03);
  couch.rotation.y = PI / 2;
  shade(couch, 0, 0.009, 0, 4.3, 2.2);
  box(couch, 0, 0.41, 0, 3, 0.47, 1.25, "#b95a3c", 0.135);
  box(couch, 0, 0.89, -0.5, 3, 1.15, 0.33, "#de7244", 0.14);
  for (let i of [-1, 1]) {
    box(couch, i * 1.45, 0.67, 0, 0.36, 0.93, 1.36, "#ef8550", 0.15);
    box(couch, i * 0.637, 0.68, 0.1, 1.26, 0.27, 1, "#ff9962", 0.119);
    box(
      couch,
      i * 0.65,
      1.1,
      -0.321,
      1.27,
      0.84,
      0.3,
      "#f88854",
      0.14,
    ).rotation.x = -0.13;
    let a = box(
      couch,
      i * 0.94,
      1.119,
      0.03,
      0.63,
      0.62,
      0.25,
      i == 1 ? "#ffd577" : "#fff0c6",
      0.116,
    );
    a.rotation.z = 0.19 * i;
    a.rotation.x = -0.24;
  }
  let cred = group(room, -7.78, 0.081, 1.08);
  box(cred, 0, 0.7, 0, 3.5, 1.25, 0.94, timber, 0.04);
  box(cred, 0, 1.36, 0, 3.61, 0.13, 1.01, maple, 0.035);
  for (let x of [-1.12, 0, 1.12]) {
    box(cred, x, 0.71, 0.485, 1.06, 1.12, 0.065, oak, 0.025);
    ball(cred, x, 1.08, 0.54, 0.063, 0.063, 0.07, ink);
  }
  plant(cred, 1.14, 1.43, 0, 0.68);
  box(cred, -0.73, 1.83, 0, 0.92, 0.8, 0.63, steel, 0.05);
  box(cred, -0.73, 1.72, 0.32, 0.65, 0.51, 0.04, black);
  rod(cred, -0.73, 1.58, 0.43, 0.1, 0.18, ivory);
  function hanging(x, z, h) {
    let a = group(room, x, h, z);
    rod(a, 0, 3.34, 0, 0.022, 6.65, ink);
    rod(a, 0, 0, 0, 0.085, 0.24, timber);
    rod(a, 0, -0.2, 0, 0.12, 0.35, "#257474", 0.47);
    rod(a, 0, -0.388, 0, 0.465, 0.043, glow("#ffdf92"));
    ball(a, 0, -0.41, 0, 0.17, 0.13, 0.17, glow("#fff5c2"));
  }
  for (let x of [-6.6, -2.0, 2.0, 5.39])
    hanging(x, -4.5, Math.abs(x) > 4 ? 5.22 : 5.99);
  let cabinet = group(room, 0, 0, -5.13);
  box(cabinet, 0, 0.435, 0, 4.2, 0.86, 0.65, timber, 0.05);
  box(cabinet, 0, 0.92, 0, 4.3, 0.13, 0.78, maple, 0.033);
  for (let i = -1; i <= 1; i++) {
    box(cabinet, 1.37 * i, 0.465, 0.324, 1.29, 0.695, 0.055, oak, 0.025);
    box(cabinet, i * 1.37, 0.62, 0.361, 0.26, 0.045, 0.04, ink);
  }
  plant(cabinet, -1.56, 0.99, 0, 0.64);
  books(cabinet, 0.97, 0.99, 0, 6);
  let clock = group(cabinet, -0.995, 1.39, 0);
  rod(clock, 0, 0, 0, 0.409, 0.2, ink).rotation.x = PI / 2;
  rod(clock, 0, 0, 0.106, 0.345, 0.03, ivory).rotation.x = PI / 2;
  clock.scale.setScalar(1.32);
  clock.position.y = 1.61;
  const hourHand = group(clock),
    minuteHand = group(clock);
  line(hourHand, [0, 0, 0.145], [0, 0.188, 0.145], 0.026, ink);
  line(minuteHand, [0, 0, 0.155], [0, 0.291, 0.155], 0.017, ink);
  ball(clock, 0, 0, 0.161, 0.037, 0.037, 0.037, "#c45a48");
  const chars = [],
    desks = [],
    tints = ["#ff914b", "#82afff", "#de98e8", "#4bdac1"];
  function worker(n, parent) {
    let rig = group(parent, 0, 0, -0.63),
      head = group(rig, 0, 1.92, 0),
      tone = tints[n],
      hands = [],
      eyes = [];
    let coat = ["#29496e", "#2665ad", "#9458ba", "#168e89"][n];
    const seat = group(parent, 0, 0, -0.63),
      seated = group(rig),
      feet = group(rig);
    feet.visible = false;
    box(seat, 0, 0.61, -0.06, 1.02, 0.22, 0.95, ink, 0.1);
    box(seat, 0, 1.14, -0.5, 1.075, 1.11, 0.19, steel, 0.09);
    rod(seat, 0, 0.36, -0.1, 0.103, 0.52, mDark);
    for (let j = 0; j < 5; j++) {
      let s = group(seat, 0, 0, -0.1);
      s.rotation.y = (j * tau) / 5;
      box(s, 0, 0.182, 0.2, 0.086, 0.085, 0.5, mDark, 0.03);
      ball(s, 0, 0.119, 0.44, 0.072, 0.058, 0.072, black);
    }
    ball(rig, 0, 1.101, 0, 0.52, 0.544, 0.41, coat);
    for (let i of [-1, 1]) {
      let a = group(rig, i * 0.431, 1.22, 0.011);
      line(a, [0, 0, 0], [i * 0.018, -0.057, 0.449], 0.134, coat);
      ball(
        a,
        i * 0.018,
        -0.057,
        0.457,
        0.139,
        0.127,
        0.163,
        n === 1 ? "#33405b" : white,
      );
      hands.push(a);
      const leg = group(feet, 0.231 * i, 0.85, 0);
      rod(leg, 0, -0.346, 0, 0.157, 0.669, ink);
      ball(leg, 0, -0.721, 0.1, 0.193, 0.134, 0.274, white);
      ball(seated, 0.23 * i, 0.74, 0.29, 0.164, 0.173, 0.324, ink);
      ball(seated, 0.232 * i, 0.57, 0.47, 0.168, 0.27, 0.17, ink);
      ball(seated, 0.232 * i, 0.286, 0.55, 0.183, 0.132, 0.27, white);
    }
    let dark = "#2b2630",
      outer = ["#f4803b", "#2e3754", "#f4d0ff", "#daf9ef"][n];
    if (n === 3) {
      box(head, 0, 0, 0, 1.35, 1.03, 1.04, outer, 0.35);
      box(head, 0, 0, 0.403, 1.17, 0.786, 0.34, "#102c43", 0.169);
      rod(head, 0, 0.626, 0, 0.038, 0.4, ink);
      ball(head, 0, 0.853, 0, 0.125, 0.125, 0.125, glow("#39ffcf"));
      for (let i of [-1, 1]) {
        box(head, i * 0.67, -0.006, 0, 0.213, 0.466, 0.473, tone, 0.095);
        eyes.push(
          box(
            head,
            i * 0.219,
            0.04,
            0.58,
            0.095,
            0.249,
            0.04,
            glow("#72ffde"),
            0.019,
          ),
        );
        box(
          head,
          i * 0.32,
          -0.129,
          0.581,
          0.117,
          0.026,
          0.022,
          glow("#f8a488"),
          0.009,
        );
      }
    } else {
      ball(head, 0, 0, 0, 0.678, 0.61, 0.606, outer);
      if (n === 0) {
        for (let i of [-1, 1]) {
          let e = group(head, 0.447 * i, 0.449, -0.08);
          e.rotation.z = -0.31 * i;
          rod(e, 0, 0.053, 0, 0.03, 0.538, outer, 0.25, 4).rotation.y = PI / 4;
          ball(e, 0, 0.071, 0.102, 0.113, 0.161, 0.069, "#ffbab0");
          ball(head, i * 0.21, -0.159, 0.411, 0.336, 0.268, 0.213, "#fff0cd");
        }
        ball(head, 0, -0.114, 0.647, 0.077, 0.05, 0.045, dark);
      }
      if (n === 1) {
        ball(head, 0, -0.104, 0.323, 0.513, 0.437, 0.31, "#fff3de");
        ball(head, 0, -0.135, 0.644, 0.154, 0.084, 0.103, "#ffb24f");
        for (let i of [-1, 1])
          ball(
            head,
            i * 0.076,
            0.576,
            -0.005,
            0.095,
            0.164,
            0.094,
            outer,
          ).rotation.z = i * -0.53;
        let b = ring(head, 0, 0.05, 0, 0.66, 0.051, tone);
        b.scale.y = 0.93;
        for (let i of [-1, 1]) {
          ball(head, 0.65 * i, -0.035, 0, 0.126, 0.263, 0.228, tone);
          ball(head, 0.729 * i, -0.035, 0.013, 0.077, 0.17, 0.154, "#414f80");
        }
      }
      if (n === 2) {
        for (let i of [-1, 1]) {
          let e = group(head, 0.315 * i, 0.5, -0.055);
          e.rotation.z = -i * 0.24;
          ball(e, 0, 0.182, 0, 0.178, 0.408, 0.171, outer);
          ball(e, 0, 0.174, 0.092, 0.108, 0.31, 0.09, "#f59abd");
        }
        ball(head, 0, -0.12, 0.595, 0.06, 0.045, 0.041, "#a4556a");
        for (let j = 0; j < 5; j++)
          ball(
            head,
            0.467 + Math.cos((j * tau) / 5) * 0.108,
            0.358 + Math.sin((j * tau) / 5) * 0.108,
            0.292,
            0.087,
            0.087,
            0.079,
            white,
          );
        ball(head, 0.467, 0.358, 0.355, 0.082, 0.082, 0.068, "#ffc143");
      }
      for (let i of [-1, 1]) {
        eyes.push(
          ball(head, 0.223 * i, 0.038, 0.582, 0.052, 0.083, 0.044, dark),
        );
        ball(
          head,
          i * 0.342,
          -0.088,
          0.555,
          0.09,
          0.046,
          0.03,
          n === 1 ? "#f2a27b" : "#ff9390",
        );
        if (n === 0) ring(head, i * 0.226, 0.035, 0.628, 0.178, 0.018, dark);
      }
      if (n === 0)
        line(head, [-0.056, 0.052, 0.63], [0.056, 0.052, 0.63], 0.015, dark);
      if (n !== 1) {
        for (let i of [-1, 1]) {
          let smile = ring(head, i * 0.052, -0.148, 0.618, 0.055, 0.012, dark);
          smile.scale.y = 0.62;
          smile.geometry = new T.TorusGeometry(0.055, 0.012, 8, 16, PI);
          smile.rotation.z = PI;
        }
      }
    }
    chars.push({
      feet,
      seated,
      head,
      hands,
      eyes,
      rig,
      blink: rand() * 4,
      active: false,
      n,
    });
  }
  function desk(n, x, z, angle) {
    let d = group(room, x, 0.069, z);
    d.rotation.y = angle;
    desks.push(d);
    d.userData.seat = n;
    let accent = tints[n];
    shade(d, 0, 0.011, 0, 4.64, 3.26, 0.46);
    shade(d, 0, 0.018, -0.65, 1.97, 1.55, 0.59);
    worker(n, d);
    box(d, 0, 1, 0.44, 3.36, 0.153, 1.21, oak, 0.044);
    box(d, 0, 1.071, 0.44, 3.373, 0.057, 1.217, maple, 0.023);
    for (let i of [-1, 1]) {
      box(d, i * 1.407, 0.513, 0.44, 0.107, 1, 0.963, "#794534", 0.017);
      box(d, i * 1.407, 0.507, 0.44, 0.117, 0.885, 0.805, timber);
      shade(d, i * 1.4, 0.013, 0.44, 0.54, 1.6, 0.52);
    }
    box(d, 0, 0.779, 0.04, 2.94, 0.29, 0.125, timber);
    box(d, 0.83, 0.84, 0.549, 0.957, 0.242, 0.869, timber, 0.025);
    box(d, 0.83, 0.84, 0.989, 0.891, 0.193, 0.04, oak, 0.022);
    box(d, 0.83, 0.85, 1.02, 0.256, 0.042, 0.044, ink, 0.012);
    box(d, 0, 1.108, 0.235, 1.55, 0.021, 0.693, "#55617a", 0.01);
    box(d, 0.027, 1.15, 0.065, 0.873, 0.058, 0.284, white, 0.015);
    for (let i = -4; i <= 4; i++)
      for (let j = 0; j < 3; j++)
        box(
          d,
          i * 0.087,
          1.185,
          0.01 + j * 0.072,
          0.074,
          0.026,
          0.058,
          i === 4 ? accent : "#bdc1c9",
        );
    ball(d, -0.584, 1.154, 0.105, 0.088, 0.052, 0.121, white);
    let mon = group(d, 0.32, 1.1, 0.69);
    mon.rotation.y = 0.195;
    box(mon, 0, 0.037, 0, 0.588, 0.062, 0.355, steel, 0.03);
    box(mon, 0, 0.198, 0, 0.142, 0.37, 0.115, steel, 0.019);
    box(mon, 0, 0.572, 0, 1.53, 0.881, 0.125, mDark, 0.062);
    box(mon, 0, 0.574, 0.066, 0.641, 0.434, 0.043, steel, 0.021);
    let monitor = texture(384, 216, (g) => {
      g.fillStyle = "#18253e";
      g.fillRect(0, 0, 384, 216);
      g.fillStyle = "#354a68";
      g.fillRect(0, 0, 384, 21);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = ["#ff9475", "#f3e567", "#5fffd2"][i];
        g.fillRect(9 + i * 14, 7, 7, 7);
      }
      for (let i = 0; i < 11; i++) {
        g.fillStyle = i % 3 === 1 ? "#94aacc" : accent;
        g.fillRect((i % 3) * 12 + 19, 36 + i * 15, rand() * 148 + 42, 6);
      }
      for (let i = 0; i < 5; i++) {
        g.fillStyle = accent;
        let h = rand() * 85 + 43;
        g.fillRect(216 + i * 31, 190 - h, 22, h);
      }
    });
    let panel = plane(
      mon,
      0,
      0.57,
      -0.065,
      1.43,
      0.77,
      new T.MeshBasicMaterial({ map: monitor }),
    );
    panel.rotation.y = PI;
    if (n === 0) {
      for (let i = 0; i < 8; i++) {
        let ray = box(
          mon,
          0,
          0.574,
          0.095,
          0.037,
          0.237,
          0.012,
          glow(accent),
          0.005,
        );
        ray.rotation.z = (PI * i) / 8;
      }
    }
    if (n === 1) {
      ring(mon, 0, 0.574, 0.097, 0.105, 0.019, glow(accent));
      box(mon, 0, 0.574, 0.098, 0.033, 0.339, 0.011, glow(accent)).rotation.z =
        -0.68;
    }
    if (n === 2) {
      for (let i = -1; i <= 1; i++)
        box(
          mon,
          0.079 * i,
          0.575,
          0.097,
          0.053,
          i === 0 ? 0.21 : 0.13,
          0.014,
          glow(accent),
          0.006,
        );
    }
    if (n === 3) {
      for (let i of [-1, 1])
        for (let j of [-1, 1])
          box(
            mon,
            0.097 * i,
            0.577 + 0.046 * j,
            0.098,
            0.035,
            0.132,
            0.012,
            glow(accent),
          ).rotation.z = i * j * -0.706;
    }
    let lamp = group(d, -1.313, 1.11, 0.672);
    rod(lamp, 0, 0.032, 0, 0.19, 0.056, ink);
    line(lamp, [0, 0.05, 0], [0, 0.534, 0], 0.029, ink);
    line(lamp, [0, 0.534, 0], [0.23, 0.766, -0.125], 0.03, ink);
    ball(lamp, 0, 0.535, 0, 0.066, 0.066, 0.066, accent);
    let cap = group(lamp, 0.247, 0.745, -0.132);
    cap.rotation.z = 0.61;
    rod(cap, 0, -0.052, 0, 0.089, 0.229, accent, 0.188);
    rod(cap, 0, -0.169, 0, 0.174, 0.019, glow("#ffffce"));
    shade(d, -0.893, 1.103, 0.423, 1.12, 0.912, 0.54, "#ffda78");
    let mug = group(d, -0.953, 1.103, 0.174);
    rod(mug, 0, 0.124, 0, 0.111, 0.245, ivory, 0.099);
    rod(mug, 0, 0.249, 0, 0.092, 0.006, "#7d3822");
    ring(mug, -0.105, 0.132, 0, 0.067, 0.016, ivory);
    if (n === 2) {
      let pot = group(d, 1.39, 1.11, 0.6);
      rod(pot, 0, 0.135, 0, 0.148, 0.27, ivory, 0.112);
      for (let j = 0; j < 6; j++)
        line(
          pot,
          [0, 0.095, 0],
          [
            0.17 * Math.cos(j * 1.09),
            0.47 + 0.09 * rand(),
            0.1 * Math.sin(j * 1.09),
          ],
          0.029,
          tints[j % 4],
        );
    } else plant(d, 1.37, 1.106, 0.659, 0.448, n == 1 ? "#e0925a" : ivory);
    for (let j = 0; j < 2; j++) {
      let b = box(
        d,
        -0.768,
        1.14 + j * 0.066,
        0.779,
        0.516,
        0.066,
        0.35,
        j === 0 ? "#564c70" : accent,
        0.01,
      );
      b.rotation.y = j * -0.148;
    }
  }
  // The middle corridor stays clear, with openings between the four wings.
  desk(0, -7.62, -2.45, 0.11);
  desk(1, 0.36, -2.4, -0.08);
  desk(2, -2.32, 2.74, 0.1);
  desk(3, 2.28, 2.74, -0.115);
  function sign(p, x, y, z, w, text, bg = ink, fg = white) {
    const map = texture(560, 112, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = fg;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "bold 56px sans-serif";
      g.fillText(text, w / 2, h / 2 + 3, w - 32);
    });
    const panel = plane(p, x, y, z, w, w / 5, new T.MeshBasicMaterial({ map }));
    return panel;
  }
  function border(x, z, w, d, c, h = 0.045) {
    box(room, x, h, z, w, 0.07, d, c, 0.034);
    for (let i of [-1, 1]) {
      box(
        room,
        x,
        h + 0.038,
        z + i * (d / 2 - 0.15),
        w - 0.27,
        0.008,
        0.035,
        ivory,
      );
      box(
        room,
        x + i * (w / 2 - 0.15),
        h + 0.038,
        z,
        0.035,
        0.008,
        d - 0.27,
        ivory,
      );
    }
  }
  function wall(x, z, len, turn = false, height = 1.65) {
    let wall = group(room, x, 0, z);
    if (turn) wall.rotation.y = PI / 2;
    let glass = new T.MeshPhysicalMaterial({
      color: 0xa7e6e5,
      opacity: 0.22,
      transparent: true,
      depthWrite: false,
      roughness: 0.18,
    });
    let pane = box(wall, 0, height / 2, 0, len, height, 0.06, glass);
    pane.castShadow = false;
    box(wall, 0, 0.13, 0, len, 0.23, 0.14, timber, 0.025);
    box(wall, 0, height, 0, len, 0.077, 0.125, ink, 0.02);
    box(wall, 0, height * 0.48, 0, len, 0.048, 0.085, ivory);
    for (let i = 0, m = Math.ceil(len / 2.4); i <= m; i++)
      box(
        wall,
        len * (i / m - 0.5),
        height / 2,
        0,
        0.085,
        height + 0.07,
        0.125,
        ink,
        0.017,
      );
  }
  // Director's office, walnut return, reading corner and brass desk plate.
  border(-7.55, -2.85, 5.48, 5.48, "#386863");
  wall(-4.8, -3.91, 3.97, true, 2.71);
  wall(-7.6, 0.04, 5.55, false, 1.16);
  sign(room, -7.18, 2.2, -5.4, 2.77, "DIRECTOR", "#324937", "#ffdf99");
  plant(room, -9.65, 0, -1.0, 1.38, "#efb054");
  plant(room, -5.45, 0, -5.16, 1.16);
  const boss = desks[0];
  box(boss, 0, 0.56, 0.952, 3.54, 0.92, 0.183, "#814332", 0.04);
  for (let i = -9; i <= 9; i++)
    box(boss, i * 0.178, 0.56, 1.05, 0.052, 0.84, 0.032, "#a86445", 0.009);
  box(boss, 0, 1.04, 0.44, 3.78, 0.161, 1.29, "#a85c3b", 0.052);
  box(boss, 0, 0.77, 1.09, 1.45, 0.35, 0.05, "#edb055", 0.02);
  sign(boss, 0, 0.77, 1.123, 1.39, "CLAUDE", "#6f3929", "#fff2ca");
  // A glass meeting room, planning board and four visitor chairs.
  border(7.68, -2.9, 5.4, 5.41, "#8b7cab");
  wall(4.84, -3.97, 3.86, true, 2.71);
  wall(7.68, 0.04, 5.57, false, 1.16);
  sign(room, 7.48, 3.79, -5.45, 3.28, "MEETING ROOM", "#524472");
  const mt = group(room, 7.65, 0, -2.73);
  box(mt, 0, 1.035, 0, 3.46, 0.18, 1.57, maple, 0.086);
  for (let i of [-1, 1]) {
    box(mt, i * 1.17, 0.5, 0, 0.14, 0.98, 1.17, timber, 0.03);
    for (let j of [-1, 1]) {
      let c = group(mt, i * 0.87, 0, j * 1.21);
      c.rotation.y = j > 0 ? PI : 0;
      let tint = j === 1 ? "#3d5573" : "#597090";
      shade(c, 0, 0.087, 0, 1.3, 1.24);
      rod(c, 0, 0.23, 0, 0.11, 0.37, ink);
      rod(c, 0, 0.12, 0, 0.365, 0.07, steel);
      box(c, 0, 0.55, 0, 0.91, 0.18, 0.79, tint, 0.087);
      box(c, 0, 0.98, -0.37, 0.92, 1, 0.155, tint, 0.074);
      box(c, 0, 1.12, -0.28, 0.65, 0.062, 0.024, "#abc4d7");
      box(
        mt,
        i * 1.03,
        1.14,
        j * 0.45,
        0.43,
        0.042,
        0.45,
        ivory,
        0.017,
      ).rotation.y = 0.13 * i * j;
    }
  }
  rod(mt, 0, 1.19, 0, 0.25, 0.13, steel);
  rod(mt, 0, 1.26, 0, 0.188, 0.02, glow("#88faff"));
  let whiteboard = group(room, 7.47, 2.25, -5.49);
  box(whiteboard, 0, 0, 0, 4, 2.39, 0.107, ink, 0.05);
  box(whiteboard, 0, 0, 0.052, 3.87, 2.23, 0.05, white, 0.025);
  for (let i = 0; i < 3; i++) {
    box(whiteboard, -1.22 + i * 1.28, 0.81, 0.095, 0.88, 0.08, 0.02, steel);
    for (let j = 0; j < 5 - i; j++)
      box(
        whiteboard,
        -1.52 + i * 1.28 + (j % 2) * 0.48,
        0.42 - Math.floor(j / 2) * 0.47,
        0.103,
        0.37,
        0.36,
        0.025,
        ["#ffba63", "#e69ddb", "#77ceb8"][i],
      ).rotation.z = 0.22 * (rand() - 0.5);
  }
  box(whiteboard, 0, -1.23, 0.07, 3.68, 0.08, 0.29, timber);
  plant(room, 9.83, 0, -4.8, 1.58);
  // Coffee counter and lounge.
  border(-7.76, 3.5, 5.0, 5.55, "#b96c61");
  wall(-5.11, 4.74, 3.27, true, 1.2);
  box(room, -7.7, 0.36, 6.19, 5.21, 0.72, 0.163, "#924b3d", 0.054);
  sign(room, -7.7, 0.379, 6.277, 2.94, "BREAK ROOM", "#924b3d");
  let low = group(room, -7.57, 0, 4.05);
  rod(low, 0, 0.58, 0, 0.811, 0.145, maple);
  rod(low, 0, 0.31, 0, 0.255, 0.49, timber, 0.381);
  plant(low, 0.25, 0.673, 0, 0.51);
  box(
    low,
    -0.295,
    0.681,
    0.16,
    0.471,
    0.054,
    0.57,
    "#6380be",
    0.026,
  ).rotation.y = -0.22;
  box(low, -0.25, 0.74, 0.16, 0.431, 0.059, 0.57, ivory, 0.026).rotation.y =
    0.14;
  for (let i of [0, 1]) {
    rod(
      cred,
      0.16 + i * 0.34,
      1.56,
      0.1,
      0.12,
      0.24,
      i ? "#ffcf4f" : "#ffffff",
    );
    rod(cred, 0.16 + i * 0.34, 1.682, 0.1, 0.1, 0.01, "#452325");
  }
  plant(room, -5.91, 0, 5.61, 1.36, "#dfaa7f");
  // Tile, washbasin, mirrors and two privacy stalls. A closed stall hides the visitor.
  const wash = group(room, 7.96, 0, 3.6);
  const tileMap = texture(512, 512, (g, w, h) => {
    g.fillStyle = "#80a8ac";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++)
      for (let k = 0; k < 8; k++) {
        g.fillStyle = (i + k) % 2 ? "#c3ddd4" : "#e2e9dc";
        g.fillRect(i * 64, k * 64, 62, 62);
      }
  });
  flat(
    wash,
    0,
    0.072,
    0,
    5.01,
    5.24,
    new T.MeshStandardMaterial({ map: tileMap }),
  );
  box(wash, 0, 1.08, -2.64, 5.04, 2.16, 0.138, "#558888", 0.04);
  box(wash, 0, 2.2, -2.64, 5.07, 0.1, 0.195, "#30576b", 0.026);

  box(wash, -1.31, 0.54, -1.96, 1.9, 1.05, 0.84, "#447d77", 0.067);
  box(wash, -1.31, 1.06, -1.96, 2.04, 0.16, 0.97, ivory, 0.063);
  for (let x of [-1.78, -0.84]) {
    ball(wash, x, 1.124, -1.92, 0.372, 0.058, 0.283, "#8fbfc1");
    rod(wash, x, 1.278, -2.29, 0.033, 0.3, steel);
    line(wash, [x, 1.43, -2.29], [x, 1.43, -2.08], 0.035, steel);
    box(wash, x, 1.746, -2.51, 0.72, 0.82, 0.091, "#a1cfdf", 0.043);
  }
  for (let i = 0; i < 2; i++) {
    let stall = group(wash, 1.29, 0, -1.41 + i * 2.41);
    for (let j of [-1, 1])
      box(stall, 0, 0.97, j * 1.16, 2.36, 1.85, 0.084, "#689691", 0.03);
    box(stall, 0.934, 0.641, 0, 0.313, 1.115, 0.87, white, 0.068);
    box(stall, 0.93, 1.223, 0, 0.394, 0.09, 0.92, ivory, 0.04);
    rod(stall, 0.235, 0.355, 0, 0.39, 0.55, ivory, 0.298);
    ball(stall, 0.235, 0.642, 0, 0.612, 0.167, 0.456, white);
    ball(stall, 0.225, 0.796, 0, 0.421, 0.036, 0.286, "#86b4c8");
    const gate = box(stall, -1.15, 1, 0, 0.102, 1.73, 2.19, "#327173", 0.047);
    box(stall, -1.217, 1.18, 0.71, 0.074, 0.175, 0.251, "#d6efd9");
    ball(stall, -1.25, 1.08, 0.71, 0.089, 0.09, 0.095, maple);
  }
  box(wash, 0, 0.36, 2.58, 5.03, 0.72, 0.17, "#3a6870", 0.038);
  sign(wash, 0, 0.38, 2.67, 2.94, "RESTROOMS", "#3a6870");
  box(wash, -2.47, 0.61, 1.67, 0.12, 1.17, 1.87, "#609390", 0.04);
  plant(wash, -1.62, 0.09, 1.74, 1.08);
  // Low planters along the entry, with a clear central aisle.
  for (let i of [-1, 1]) {
    const bed = group(room, i * 3.6, 0, 5.75);
    box(bed, 0, 0.39, 0, 3.5, 0.77, 0.78, "#87452d", 0.052);
    box(bed, 0, 0.756, 0, 3.62, 0.114, 0.83, oak, 0.04);
    for (let j = -8; j <= 8; j++)
      box(bed, j * 0.198, 0.39, 0.4, 0.12, 0.667, 0.052, "#be7650", 0.02);
    for (let j = -2; j <= 2; j++)
      plant(bed, j * 0.637, 0.52, 0, 0.72 + rand() * 0.34, "#97654d");
  }
  let currentMode;
  function setTime(mode, now = new Date()) {
    minuteHand.rotation.z = (-now.getMinutes() * tau) / 60;
    hourHand.rotation.z =
      (-((now.getHours() % 12) + now.getMinutes() / 60) * tau) / 12;
    if (mode === currentMode) return;
    currentMode = mode;
    let a = modes[mode];
    if (!a) return;
    skyLight.color.setHex(a[7]);
    skyLight.intensity = a[8];
    shadowLight.color.setHex(a[6]);
    shadowLight.intensity = a[9];
    rim.intensity = mode === "night" ? 0.48 : 1.22;
    bgMat.map?.dispose();
    bgMat.map = skyline(mode);
    bgMat.needsUpdate = true;
    scene.background = new T.Color(a[0]);
    renderer.shadowMap.needsUpdate = true;
  }
  let def = { angle: -0.096, pitch: 0.684, zoom: 1, x: 0, z: -0.07, y: 2.02 },
    cur = { ...def },
    goal = { ...def };
  let w = 0,
    h = 0,
    drag = null,
    point = new T.Vector3(),
    ray = new T.Raycaster(),
    last = 0,
    held = 0;
  let reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // One visitor in the hall at a time leaves clear paths and readable labels.
  const turns = [1, 2, 3, 0],
    stops = [0, 1, 2, 1, 3, 2, 0, 2, 1, 0, 3];
  let nextBreak = 12,
    idle = 0,
    turn = 0,
    visitor = null;
  chars.forEach((c) => {
    room.attach(c.rig);
    c.rig.userData.seat = c.n;
    c.home = c.rig.position.clone();
    c.facing = desks[c.n].rotation.y;
    c.shadow = shade(room, 0, 0.095, 0, 1.57, 1.07, 0.46);
    c.shadow.visible = false;
    c.rig.traverse((obj) => {
      obj.castShadow = false;
    });
  });
  let meeting = false,
    meetingTime = 0,
    returningTime = 0;
  function gather(dt) {
    if (!meeting && !chars.some((c) => c.conference)) return false;
    if (meeting) meetingTime += dt;
    else returningTime += dt;
    chars.forEach((c) => {
      const n = c.n;
      if (!c.conference) {
        if (!meeting || meetingTime < [0, 0.17, 0.36, 0.05][n]) return;
        c.conference = conferenceTrip(n, [c.home.x, c.home.z]);
      }
      const t = c.conference;
      const exit = !meeting && returningTime >= [0.42, 0.78, 0, 0.27][n];
      if (meeting && t.returning) t.returning = false;
      if (t.rest > 0 && !exit) t.rest = 30;
      let v = step(t, dt, exit);
      if (reduced) {
        for (let j = 0; j < 150 && !v.done && !v.waiting; j++)
          v = step(t, 0.12, exit);
      }
      const atTable = !!v.waiting && !v.done;
      c.seated.visible = atTable || v.done;
      c.feet.visible = !c.seated.visible;
      c.shadow.visible = !c.seated.visible;
      c.walk = c.feet.visible;
      c.wave = c.walk ? Math.sin(t.stride) : 0;
      c.feet.children[0].rotation.x = c.wave * 0.5;
      c.feet.children[1].rotation.x = -c.wave * 0.5;
      c.shadow.position.set(t.x, 0.095, t.z);
      if (v.done) {
        c.rig.position.copy(c.home);
        c.rig.rotation.y = c.facing;
        c.rig.scale.setScalar(1);
        c.conference = null;
      } else {
        c.rig.position.set(t.x, 0.095 + Math.abs(c.wave) * 0.055, t.z);
        const dy = v.heading - c.rig.rotation.y;
        c.rig.rotation.y +=
          Math.atan2(Math.sin(dy), Math.cos(dy)) *
          (reduced ? 1 : Math.min(1, dt * 14));
        c.rig.scale.setScalar(1 - 0.135 * clamp(t.x - 4.8, 0, 1));
      }
    });
    return true;
  }
  function stroll(dt) {
    if (!visitor && gather(dt)) return;
    if (reduced) return;
    if (!visitor) {
      idle += dt;
      if (idle < nextBreak) return;
      const c = chars[turns[turn % 4]];
      if (c.active) {
        turn++;
        idle = 0;
        nextBreak = 2;
        return;
      }
      c.trip = trip(c.n, [c.home.x, c.home.z], stops[turn % stops.length]);
      visitor = c;
      turn++;
    }
    const c = visitor,
      t = c.trip,
      v = step(t, dt, meeting || c.active || c.recalled);
    const { rig, feet, seated, shadow, n } = c;
    c.walk = !v.waiting && !v.done;
    c.wave = c.walk ? Math.sin(t.stride) : 0;
    seated.visible = v.done;
    feet.visible = !v.done;
    shadow.visible = rig.visible = !v.hidden;
    if (v.done) {
      rig.position.copy(c.home);
      rig.rotation.y = c.facing;
      shadow.visible = false;
      visitor = null;
      c.trip = null;
      c.recalled = false;
      nextBreak = 11 + (turn % 4) * 2.5;
      idle = 0;
      labels[n].removeAttribute("data-away");
    } else {
      rig.position.set(t.x, 0.116 + 0.053 * Math.abs(c.wave), t.z);
      const diff = v.heading - rig.rotation.y;
      rig.rotation.y +=
        Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 12);
      feet.children[0].rotation.x = c.wave * 0.55;
      feet.children[1].rotation.x = -c.wave * 0.55;
      shadow.position.set(t.x, 0.095, t.z);
      const status = c.active
        ? ""
        : t.returning
          ? "Returning"
          : v.waiting
            ? t.place.label
            : "Walking";
      if (labels[n].dataset.away !== status) labels[n].dataset.away = status;
    }
    const status = document.getElementById("status" + n);
    if (status && status.dataset.work === "Idle")
      status.textContent = visitor
        ? v.hidden
          ? "Break"
          : v.waiting
            ? t.place.label
            : t.returning
              ? "Returning"
              : "Walking"
        : "Idle";
  }
  function resize() {
    if (!container.clientWidth || !container.clientHeight) return;
    w = container.clientWidth;
    h = container.clientHeight;
    renderer.setSize(w, h, false);
    updateView();
  }
  function updateView() {
    let dist = 32,
      ca = Math.cos(cur.angle),
      sa = Math.sin(cur.angle),
      el = Math.cos(cur.pitch);
    let W = Math.max(22.12, (12.26 * w) / h) / cur.zoom,
      H = (W * h) / w;
    Object.assign(camera, {
      left: -W / 2,
      right: W / 2,
      top: H / 2,
      bottom: -H / 2,
    });
    camera.position.set(
      cur.x + dist * sa * el,
      cur.y + dist * Math.sin(cur.pitch),
      cur.z + dist * ca * el,
    );
    camera.lookAt(cur.x, cur.y, cur.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    left.visible = sa > -0.33;
    right.visible = sa < 0.33;
    BG.visible = ca > -0.05;
    let boxes = [];
    chars.forEach(({ n, rig }) => {
      let b = labels[n];
      rig.getWorldPosition(point);
      const nearSeat = n >= 2 && chars[n].conference?.rest > 0;
      b.classList.toggle("near-seat", nearSeat);
      point.y = nearSeat ? 0.52 : [3.05, 3, 3.22, 3.1][n] * rig.scale.x;
      point.project(camera);
      let x = (point.x + 1) * 0.5 * w,
        y = (1 - point.y) * 0.5 * h + (nearSeat ? 40 : 0);
      let outside =
        !rig.visible || x < -20 || x > w + 20 || y > h + 30 || y < -40;
      x = Math.min(w - 46, Math.max(46, x));
      y = Math.max(50, y);
      for (let v of boxes)
        if (!outside && Math.abs(v.x - x) < 97 && Math.abs(v.y - y) < 42)
          y = v.y + 45;
      if (!outside) boxes.push({ x, y });
      b.hidden = outside;
      b.style.left = x + "px";
      b.style.top = y + "px";
    });
  }
  function animate(ms) {
    requestAnimationFrame(animate);
    if (document.hidden) return;
    if (document.querySelector("dialog[open]") && ms - last < 700) return;
    let moving = false;
    for (let k in goal)
      if (Math.abs(goal[k] - cur[k]) > 0.00016) {
        moving = true;
        cur[k] += (goal[k] - cur[k]) * (reduced ? 1 : 0.22);
      }
    if (!moving && ms - last < (reduced ? 650 : 1000 / 20) && !drag) return;
    stroll(Math.min(0.255, (ms - last) * 0.001));
    last = ms;
    let t = ms / 1000;
    chars.forEach(
      ({ n, hands, eyes, head, blink, active, trip, walk, wave }) => {
        let v = t * 1.5 + n * 1.8;
        head.rotation.y = -0.078 + 0.106 * Math.sin(v * 0.6);
        head.rotation.x = 0.066 + (active ? 0.13 : 0) + 0.045 * Math.cos(v);
        head.rotation.z = 0.026 * Math.sin(v * 1.34);
        head.position.y =
          1.989 + (active ? 0.054 : 0.026) * Math.sin(active ? v * 2 : v);
        for (let i = 0; i < 2; i++)
          hands[i].rotation.x =
            trip || walk
              ? 1.21 + (i ? 1 : -1) * wave * 0.48
              : (active ? 0.099 : 0.021) *
                Math.sin((active ? 15 : 3) * t + i * PI + n);
        for (let e of eyes)
          e.scale.y =
            ((t + blink) % 4.7 < 0.115 ? 0.09 : 1) * (n === 3 ? 1 : 0.083);
      },
    );
    updateView();
    renderer.render(scene, camera);
  }
  function clamp(v, l, h) {
    return Math.max(l, Math.min(h, v));
  }
  function zoom(v) {
    goal.zoom = clamp(goal.zoom * v, 0.79, 3.42);
  }
  cv.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.001));
  };
  let pts = new Map(),
    pinch = 0;
  cv.onpointerdown = (e) => {
    cv.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    drag = {
      x: e.clientX,
      y: e.clientY,
      a: goal.angle,
      p: goal.pitch,
      dist: 0,
    };
    if (pts.size > 1) {
      let [a, b] = [...pts.values()];
      pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
      drag.dist = 10;
    }
  };
  cv.onpointermove = (e) => {
    if (!drag || !pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size > 1) {
      let [a, b] = [...pts.values()],
        v = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoom(v / Math.max(pinch, 1));
      pinch = v;
      return;
    }
    let dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    drag.dist = Math.max(drag.dist, Math.hypot(dx, dy));
    goal.angle = clamp(drag.a - dx * 0.006, -1.49, 1.49);
    goal.pitch = clamp(drag.p + dy * 0.005, 0.23, 1.27);
  };
  cv.onpointerup = (e) => {
    pts.delete(e.pointerId);
    if (drag && drag.dist < 6) {
      let b = cv.getBoundingClientRect();
      ray.setFromCamera(
        {
          x: ((e.clientX - b.left) / w) * 2 - 1,
          y: 1 - ((e.clientY - b.top) / h) * 2,
        },
        camera,
      );
      let hit = ray.intersectObjects(
        [...desks, ...chars.map((c) => c.rig)],
        true,
      )[0]?.object;
      if (hit) {
        while (hit && hit.userData.seat == null) hit = hit.parent;
        if (hit) choose(hit.userData.seat);
      }
    }
    drag = null;
  };
  cv.onpointercancel = () => {
    pts.clear();
    drag = null;
  };
  new ResizeObserver(resize).observe(container);

  resize();
  requestAnimationFrame(animate);
  return {
    setTime,
    zoom,
    home() {
      goal = { ...def };
    },
    visit(i) {
      if (i === 0) {
        goal = { ...def };
        return;
      }
      const [x, z, zoom] = [
        null,
        [-7.5, -2.7, 2.5],
        [0, 0.24, 1.57],
        [7.55, -2.94, 2.23],
        [-7.6, 3.44, 2.48],
        [7.85, 3.56, 2.6],
      ][i];
      goal = {
        ...def,
        x,
        z,
        zoom,
        angle: i === 5 ? -0.42 : -0.16,
        y: i === 3 ? 1.65 : 1.22,
      };
    },
    focus(n) {
      let d = desks[n];
      goal = {
        ...def,
        angle: -0.24 + d.rotation.y,
        pitch: 0.32,
        zoom: 2.69,
        x: d.position.x,
        z: d.position.z,
        y: 1.53,
      };
    },
    orbit(a) {
      goal.angle = clamp(goal.angle + a, -1.49, 1.49);
    },
    meeting(on) {
      if (meeting === on) return;
      meeting = on;
      idle = 0;
      if (on) {
        meetingTime = 0;
        if (!reduced)
          goal = {
            ...def,
            angle: -0.195,
            pitch: 0.78,
            x: 7.55,
            z: -2.69,
            y: 1.87,
            zoom: 2.15,
          };
        chars.forEach((c) => {
          if (c.conference?.returning) {
            c.conference.index++;
            c.conference.returning = false;
          }
        });
      } else {
        returningTime = 0;
        if (!reduced) goal = { ...def };
      }
    },
    active(n, a) {
      chars[n].active = a;
      if (a && chars[n].trip) chars[n].recalled = true;
    },
    helpers(counts) {
      desks.forEach((d, n) => {
        let hold = d.getObjectByName("helpers");
        if (!hold) {
          hold = group(d, 1.15, 0.12, 0.85);
          hold.name = "helpers";
        }
        const want = Math.max(0, Math.min(3, counts?.[n] || 0));
        while (hold.children.length > want) hold.remove(hold.children[0]);
        while (hold.children.length < want) {
          const fig = group(hold, hold.children.length * 0.28, 0, 0);
          box(fig, 0, 0.22, 0, 0.18, 0.28, 0.16, tints[n], 0.04);
          ball(fig, 0, 0.42, 0, 0.09, 0.09, 0.09, tints[n]);
        }
      });
    },
  };
}
