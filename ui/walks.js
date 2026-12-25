// Corridor centerlines are in world coordinates (x, z). Walk back along
// the visited points on interruption instead of cutting across furniture.
const exits = [
  [
    [-5.58, -3.14],
    [-5.58, -0.88],
    [-3.87, -0.88],
    [-3.87, 0.23],
  ],
  [
    [2.38, -3.18],
    [2.38, 0.23],
  ],
  [
    [-0.94, 2.09],
    [-0.94, 0.23],
  ],
  [
    [0.93, 2.09],
    [0.93, 0.23],
  ],
];
const places = [
  {
    label: "Coffee break",
    path: [
      [-4.32, 0.23],
      [-4.32, 2.41],
      [-7.04, 2.41],
    ],
    yaw: -2.7,
  },
  {
    label: "Meeting room",
    path: [
      [3.93, 0.23],
      [3.93, -1.03],
      [5.66, -1.03],
      [5.66, -2.8],
    ],
    yaw: 1.5,
  },
  {
    label: "In the lounge",
    path: [
      [-4.32, 0.23],
      [-4.32, 2.49],
      [-6.19, 2.49],
      [-6.19, 3.91],
    ],
    yaw: -1.45,
  },
  {
    label: "On break",
    path: [
      [4.6, 0.23],
      [4.6, 3.71],
      [6.48, 3.71],
      [6.48, 4.57],
    ],
    yaw: 1.6,
    private: true,
  },
  {
    label: "At the arcade",
    path: [
      [0, 0.23],
      [0, 6.9],
      [-3.7, 6.9],
      [-3.7, 9.4],
      [-7.62, 9.4],
    ],
    yaw: 3.14,
  },
  {
    label: "In the workshop",
    path: [
      [0, 0.23],
      [0, 6.9],
      [3.7, 6.9],
      [3.7, 9.7],
      [7.1, 9.7],
    ],
    yaw: 0,
  },
];
export function trip(seat, home, destination) {
  const place = places[destination];
  return {
    place,
    route: [home, ...exits[seat], ...place.path],
    index: 1,
    x: home[0],
    z: home[1],
    returning: false,
    rest: 0,
    stride: 0,
  };
}
export function step(t, dt, called) {
  if (called && !t.returning) {
    t.returning = true;
    t.index--;
    t.rest = 0;
  }
  if (t.rest > 0) {
    t.rest -= dt;
    if (t.rest <= 0) {
      t.returning = true;
      t.index--;
    } else
      return { waiting: true, hidden: !!t.place.private, heading: t.place.yaw };
  }
  const next = t.route[t.index];
  if (!next) return { done: true };
  const dx = next[0] - t.x,
    dz = next[1] - t.z,
    length = Math.hypot(dx, dz);
  const distance = Math.min(length, dt * (called ? 8.8 : t.speed || 1.85));
  if (length > 0) {
    t.x += (dx * distance) / length;
    t.z += (dz * distance) / length;
    t.stride += distance * 5.8;
  }
  if (distance === length) {
    if (t.returning) t.index--;
    else if (t.index === t.route.length - 1) t.rest = 5.8;
    else t.index++;
  }
  return { heading: Math.atan2(dx, dz), done: t.index < 0 };
}

// Back seats enter along the window side. Near seats use the aisle by the
// glass. Stage arrivals to keep co-workers from stacking at the doorway.
export function conferenceTrip(seat, home) {
  const x = seat === 0 || seat === 2 ? 6.78 : 8.52;
  const far = seat < 2,
    z = far ? -3.94 : -1.52;
  const t = trip(seat, home, 1);
  t.route = [
    home,
    ...exits[seat],
    [3.87, 0.23],
    [3.87, -0.96],
    [5.54, -0.96],
    [5.54, far ? -4.12 : -0.76],
    [x, far ? -4.12 : -0.76],
    [x, z],
  ];
  t.place = {
    yaw: far ? (seat === 0 ? 0.28 : -0.28) : seat === 2 ? 2.85 : -2.85,
    label: "In meeting",
  };
  t.speed = 4.8;
  return t;
}
