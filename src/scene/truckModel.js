/**
 * Geometry for the double-trailer truck in the page header, in metres.
 * +x is the front of the truck, +y is up, and the viewer sees the -z side.
 *
 * Each vertex is position (3), normal (3), linear colour (3), surface (3:
 * reflectivity, kind and dirt) and part (2: which moving part it belongs to,
 * and that part's pivot along x).
 */

export const FLOATS_PER_VERTEX = 14;

export const WHEEL_RADIUS = 0.52;

/** Axle positions, front to rear. */
export const AXLES = [6.8, 3.15, -0.95, -2.2, -3.45, -6.25, -9.15, -10.4];

/**
 * Sprung bodies, each carried at two points along x. Sharing a point is what
 * couples them: the semi-trailer's front is the tractor's fifth wheel, and
 * the drawbar runs from the semi-trailer's tail to the second trailer.
 * `soft` scales the ride and `squat` the lean when pulling away.
 */
export const BODIES = [
  { front: 6.8, rear: 3.15, soft: 0.8, squat: 0.012 },
  { front: 6.8, rear: 3.15, soft: 1.35, squat: 0.035 },
  { front: 3.15, rear: -2.2, soft: 1, squat: 0.008 },
  { front: -6.25, rear: -9.8, soft: 1, squat: 0.008 },
  { front: -3.9, rear: -5.7, soft: 0.6, squat: 0 }
];
const CHASSIS = 0;
const CAB = 1;
const SEMI = 2;
const TRAILER = 3;
const DRAWBAR = 4;
/** Part numbers from here on are wheels, by axle; scenery is negative. */
export const FIRST_WHEEL = 10;
export const SCENERY = -1;

/** The road and roadside repeat after this distance, a whole number of lane dashes. */
export const ROAD_LOOP = 180;

/** How the fragment shader treats a surface. */
export const KIND = { plain: 0, lamp: 1, decal: 2 };

const material = (color, gloss, dirt = 0, kind = KIND.plain) => ({ color, gloss, dirt, kind });

const PAINT = material([0.006, 0.05, 0.25], 1);
const PAINT_DARK = material([0.008, 0.035, 0.14], 0.8);
const WHITE = material([0.86, 0.87, 0.88], 0.35, 0.15);
const DECAL = material([0.86, 0.87, 0.88], 0.35, 0.05, KIND.decal);
const FRAME = material([0.62, 0.65, 0.68], 0.4, 0.3);
const STEEL = material([0.1, 0.11, 0.125], 0.5, 0.6);
const PLASTIC = material([0.018, 0.02, 0.024], 0.35, 0.3);
const RUBBER = material([0.014, 0.014, 0.015], 0.12, 0.7);
const ALLOY = material([0.5, 0.52, 0.55], 1.3, 0.2);
const CHROME = material([0.55, 0.57, 0.6], 2.2);
const GLASS = material([0.004, 0.008, 0.013], 1.15);
const LAMP = material([1, 0.97, 0.9], 0, 0, KIND.lamp);
const AMBER = material([1, 0.45, 0.06], 0, 0, KIND.lamp);
const RED = material([0.7, 0.03, 0.03], 0, 0, KIND.lamp);

const FLOOR = 1.27;
const ROOF = 3.97;
const HALF_WIDTH = 1.26;

/** Cargo boxes: 30 ft on the semi-trailer, 20 ft on the drawbar trailer. */
const SEMI_BOX = { front: 5.15, rear: -3.98 };
const TRAILER_BOX = { front: -5.12, rear: -11.18 };

/** Where the logo artwork lies on the branded side, front to rear. */
export const DECAL_AREA = { front: SEMI_BOX.front, rear: TRAILER_BOX.rear, bottom: FLOOR, top: ROOF };
export const DECAL_CENTERS = [
  SEMI_BOX.front + (SEMI_BOX.rear - SEMI_BOX.front) * 0.25,
  SEMI_BOX.front + (SEMI_BOX.rear - SEMI_BOX.front) * 0.75,
  (TRAILER_BOX.front + TRAILER_BOX.rear) / 2
];

/** Bounds used to fit the truck into the page. */
export const TRUCK_BOUNDS = { x: [-11.25, 8.2], y: [0, 4], z: [-1.5, 1.5] };

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const length = Math.hypot(...v) || 1;
  return v.map((n) => n / length);
};
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

export function buildTruck() {
  const meshes = { body: [], wheels: [], scenery: [] };
  let mesh = meshes.body;
  let part = CHASSIS;
  let pivot = 0;

  const vertex = (p, n, m) => mesh.push(...p, ...n, ...m.color, m.gloss, m.kind, m.dirt, part, pivot);

  const tri = (a, b, c, m) => {
    const n = unit(cross(sub(b, a), sub(c, a)));
    [a, b, c].forEach((p) => vertex(p, n, m));
  };

  const quad = (a, b, c, d, m) => {
    tri(a, b, c, m);
    tri(a, c, d, m);
  };

  /** Eight corners: 0-3 one end, 4-7 the other, in matching order. */
  const hexa = (c, m) => {
    quad(c[0], c[1], c[2], c[3], m);
    quad(c[7], c[6], c[5], c[4], m);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(c[i], c[i + 4], c[j + 4], c[j], m);
    }
  };

  const box = (x0, y0, z0, x1, y1, z1, m) =>
    hexa(
      [
        [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
        [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]
      ],
      m
    );

  const bar = (p, q, w, m) => {
    const along = unit(sub(q, p));
    const side = unit(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const up = cross(side, along);
    const corner = (o, s, u) => o.map((n, i) => n + (side[i] * s + up[i] * u) * (w / 2));
    const ring = (o) => [corner(o, -1, -1), corner(o, 1, -1), corner(o, 1, 1), corner(o, -1, 1)];
    hexa([...ring(p), ...ring(q)], m);
  };

  /** A smooth surface through `shape(u, v)`, with u and v running 0 to 1. */
  const surface = (shape, nu, nv, m) => {
    const e = 0.002;
    const at = (u, v) => {
      const du = sub(shape(Math.min(1, u + e), v), shape(Math.max(0, u - e), v));
      const dv = sub(shape(u, Math.min(1, v + e)), shape(u, Math.max(0, v - e)));
      return [shape(u, v), unit(cross(du, dv))];
    };
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const c = [at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv)];
        [0, 1, 2, 0, 2, 3].forEach((k) => vertex(c[k][0], c[k][1], m));
      }
    }
  };

  /**
   * A box with rounded edges. `bend` may move each point afterwards, which is
   * how the cab gets its raked windscreen; shading follows the bent shape.
   */
  const roundedBox = (low, high, r, m, bend = (p) => p) => {
    const center = low.map((n, i) => (n + high[i]) / 2);
    const half = low.map((n, i) => (high[i] - n) / 2);
    const lines = (h) => {
      const edge = [0, 0.2, 0.42, 0.68, 1].map((t) => -h + r * t);
      const flat = Array.from({ length: 11 }, (_, i) => -h + r + ((2 * (h - r)) / 12) * (i + 1));
      return [...edge, ...flat, ...edge.map((n) => -n).reverse()];
    };
    for (let axis = 0; axis < 3; axis++) {
      const b = (axis + 1) % 3;
      const c = (axis + 2) % 3;
      for (const sign of [-1, 1]) {
        const place = (s, t) => {
          const p = [0, 0, 0];
          p[axis] = sign * half[axis];
          p[b] = s;
          p[c] = t;
          const inner = p.map((n, i) => clamp(n, -(half[i] - r), half[i] - r));
          const n = unit(sub(p, inner));
          const rest = inner.map((v, i) => center[i] + v + n[i] * r);
          const t1 = unit(cross(n, Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
          const t2 = cross(n, t1);
          const moved = bend(rest);
          const slope = (t) => sub(bend(add(rest, t.map((v) => v * 0.002))), moved);
          const normal = unit(cross(slope(t1), slope(t2)));
          const facing = normal[0] * n[0] + normal[1] * n[1] + normal[2] * n[2];
          return [moved, facing < 0 ? normal.map((v) => -v) : normal];
        };
        const S = lines(half[b]);
        const T = lines(half[c]);
        const grid = S.map((s) => T.map((t) => place(s, t)));
        for (let i = 0; i < S.length - 1; i++) {
          for (let j = 0; j < T.length - 1; j++) {
            const q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
            [0, 1, 2, 0, 2, 3].forEach((k) => vertex(q[k][0], q[k][1], m));
          }
        }
      }
    }
  };

  /** Revolves a [z, radius] outline around an axle, over `from`..`to` turns. */
  const lathe = (cx, cy, cz, side, outline, m, segments = 48, from = 0, to = 1) => {
    for (let k = 0; k < outline.length - 1; k++) {
      const [za, ra] = outline[k];
      const [zb, rb] = outline[k + 1];
      const angle = (i) => (from + ((to - from) * i) / segments) * Math.PI * 2;
      const point = (z, r, t) => [cx + Math.cos(t) * r, cy + Math.sin(t) * r, cz + side * z];
      const normal = (t) => unit([Math.cos(t) * (zb - za), Math.sin(t) * (zb - za), side * (ra - rb)]);
      for (let i = 0; i < segments; i++) {
        const t0 = angle(i);
        const t1 = angle(i + 1);
        const c = [[point(za, ra, t0), normal(t0)], [point(za, ra, t1), normal(t1)], [point(zb, rb, t1), normal(t1)], [point(zb, rb, t0), normal(t0)]];
        [0, 1, 2, 0, 2, 3].forEach((n) => vertex(c[n][0], c[n][1], m));
      }
    }
  };

  const R = WHEEL_RADIUS;

  /** `side` is the direction the outer face points; `dish` shapes the rim. */
  const wheel = (cx, cz, side, dish) => {
    lathe(cx, R, cz, side, [[-0.15, 0.3], [-0.165, 0.42], [-0.145, 0.5], [-0.12, R], [0.12, R], [0.145, 0.5], [0.165, 0.42], [0.158, 0.33], [0.14, 0.305]], RUBBER);
    // Tread grooves
    for (const z of [-0.075, -0.025, 0.025, 0.075]) {
      lathe(cx, R, cz, side, [[z - 0.006, R + 0.0015], [z + 0.006, R + 0.0015]], PLASTIC, 40);
    }
    const rim = dish === "front"
      ? [[0.145, 0.305], [0.12, 0.29], [0.09, 0.275], [0.1, 0.2], [0.13, 0.15], [0.135, 0.11], [0.19, 0.1], [0.2, 0.07], [0.2, 0]]
      : [[0.145, 0.305], [0.12, 0.29], [-0.02, 0.275], [-0.05, 0.19], [-0.03, 0.14], [0.1, 0.125], [0.12, 0.09], [0.12, 0]];
    lathe(cx, R, cz, side, rim, ALLOY);
    const holeZ = dish === "front" ? 0.099 : -0.032;
    // Six wide windows: few enough that the rolling reads forwards, not
    // backwards, at cruising speed.
    for (let i = 0; i < 6; i++) {
      const window = (u, v) => {
        const t = (i / 6) * Math.PI * 2 + (u - 0.5) * 0.52;
        const r = 0.236 + (v - 0.5) * 0.062 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 4));
        return [cx + Math.cos(t) * r, R + Math.sin(t) * r, cz + side * (holeZ + 0.014)];
      };
      surface(window, 8, 1, PLASTIC);
    }
    // Valve
    bar([cx + 0.2, R + 0.02, cz + side * (holeZ + 0.02)], [cx + 0.285, R + 0.02, cz + side * (holeZ + 0.035)], 0.014, CHROME);
    for (let i = 0; i < 10; i++) {
      const t = (i / 10) * Math.PI * 2;
      const nut = [cx + Math.cos(t + 0.31) * 0.165, R + Math.sin(t + 0.31) * 0.165];
      lathe(nut[0], nut[1], cz + side * (dish === "front" ? 0.118 : -0.04), side, [[0, 0.015], [0.035, 0.013], [0.036, 0]], CHROME, 6);
    }
  };

  const arch = (cx, side, from = 0.02, to = 0.48, z = 1.24) =>
    lathe(cx, R, 0, side, [[z - 0.36, 0.61], [z, 0.61], [z + 0.012, 0.6], [z, 0.575], [z - 0.36, 0.575]], PLASTIC, 28, from, to);

  // ---- Wheels ----
  const [FRONT_AXLE, DRIVE_AXLE, ...TRAILER_AXLES] = AXLES;
  mesh = meshes.wheels;
  AXLES.forEach((x, axle) => {
    part = FIRST_WHEEL + axle;
    pivot = x;
    for (const side of [-1, 1]) {
      wheel(x, side * (x === DRIVE_AXLE ? 1.08 : 1.05), side, x === FRONT_AXLE ? "front" : "rear");
      if (x === DRIVE_AXLE) wheel(x, side * 0.72, side, "rear");
    }
  });
  mesh = meshes.body;
  pivot = 0;

  /** Axle beam, air bags, trailing arms and mudguards around one axle. */
  const suspension = (x, guard = [0.06, 0.44]) => {
    box(x - 0.07, R - 0.07, -0.9, x + 0.07, R + 0.07, 0.9, STEEL);
    for (const side of [-1, 1]) {
      const z = side * 0.62;
      bar([x + 0.62, 0.86, z], [x - 0.3, R - 0.02, z], 0.09, STEEL);
      box(x - 0.42, R - 0.05, z - 0.11, x - 0.16, 0.92, z + 0.11, RUBBER);
      box(x - 0.44, 0.7, z - 0.125, x - 0.14, 0.73, z + 0.125, STEEL);
      bar([x + 0.1, R, side * 0.8], [x + 0.26, 0.96, side * 0.8], 0.05, STEEL);
      if (guard) arch(x, side, ...guard);
    }
  };
  part = CHASSIS;
  suspension(FRONT_AXLE, null);
  suspension(DRIVE_AXLE, [0.02, 0.48]);
  part = SEMI;
  TRAILER_AXLES.slice(0, 3).forEach((x) => suspension(x));
  part = TRAILER;
  TRAILER_AXLES.slice(3).forEach((x) => suspension(x));
  part = CHASSIS;

  // ---- Tractor chassis ----
  for (const side of [-1, 1]) {
    box(2.1, 0.72, side * 0.36, 7.6, 0.98, side * 0.46, STEEL);
    // Side fairing between the axles, with the tank behind it
    roundedBox([3.86, 0.3, side > 0 ? 0.95 : -1.23], [6.1, 1.12, side > 0 ? 1.23 : -0.95], 0.06, PAINT);
    box(3.92, 0.24, side * 0.98, 6.06, 0.31, side * 1.2, PLASTIC);
    box(4.45, 0.33, side * 1.225, 4.465, 1.09, side * 1.236, PAINT_DARK);
    box(5.3, 0.33, side * 1.225, 5.315, 1.09, side * 1.236, PAINT_DARK);
    // Air deflector behind the cab
    part = CAB;
    roundedBox([5.2, 1.14, side > 0 ? 1.16 : -1.24], [5.86, 3.72, side > 0 ? 1.24 : -1.16], 0.035, PAINT, ([x, y, z]) => [x, y, z * (1 - 0.012 * (y - 1))]);
    part = CHASSIS;
  }
  box(2.4, 1.0, -0.5, 4, 1.12, 0.5, PLASTIC);
  box(2.0, 0.55, -1.15, 2.08, 0.95, 1.15, PLASTIC);

  // ---- Cab ----
  part = CAB;
  const NOSE = 8.05;
  /** Rakes the screen back above the dashboard and rounds the nose in plan. */
  const cabBend = ([x, y, z]) => {
    const forward = clamp((x - 6.7) / (NOSE - 6.7), 0, 1);
    const rise = Math.max(0, y - 2.02);
    const lean = 0.17 * rise + 0.05 * rise * rise;
    const bow = 0.11 * (z / 1.25) ** 2;
    return [x - forward * (lean + bow), y, z * (1 - 0.02 * rise * forward)];
  };
  const front = (y, z, out = 0) => cabBend([NOSE + out, y, z]);

  roundedBox([5.82, 1.02, -1.25], [NOSE, 3.42, 1.25], 0.13, PAINT, cabBend);
  // High roof, sweeping back from the top of the screen
  roundedBox([5.8, 3.2, -1.21], [7.86, 3.95, 1.21], 0.14, PAINT, ([x, y, z]) => {
    const forward = clamp((x - 5.9) / 1.96, 0, 1) ** 1.4;
    const rise = Math.max(0, y - 3.25);
    return [x - forward * (0.2 + rise * 1.15 + 0.1 * (z / 1.2) ** 2), y - 0.1 * forward * rise, z * (1 - 0.05 * rise)];
  });

  // Windscreen, wrapping towards the pillars
  surface((u, v) => front(2.13 + v * 0.98, (u - 0.5) * 2.2, 0.012), 24, 10, GLASS);
  // Sun visor and wipers
  roundedBox([7.86, 3.13, -1.1], [8.06, 3.31, 1.1], 0.03, PLASTIC, ([x, y, z]) => [front(y, z)[0] + (x - 7.9), y, z]);
  for (const z of [-0.75, 0.15]) bar(add(front(2.12, z), [0.035, 0, 0]), add(front(2.56, z + 0.62), [0.035, 0, 0]), 0.022, PLASTIC);

  // Front panel: upper trim, badge bar and grille
  surface((u, v) => front(1.93 + v * 0.13, (u - 0.5) * 2.1, 0.014), 20, 2, PLASTIC);
  surface((u, v) => front(1.14 + v * 0.7, (u - 0.5) * (1.62 + v * 0.18), 0.014), 20, 6, PLASTIC);
  for (let i = 0; i < 5; i++) {
    const y = 1.2 + i * 0.125;
    surface((u, v) => {
      const p = front(y + v * 0.075, (u - 0.5) * (1.52 + i * 0.03), 0.02);
      return [p[0] + 0.03 * Math.sin(v * Math.PI), p[1], p[2]];
    }, 18, 4, i === 4 ? CHROME : PAINT_DARK);
  }

  // Bumper, intake and lamps
  roundedBox([7.25, 0.3, -1.25], [8.12, 1.08, 1.25], 0.09, PAINT, ([x, y, z]) => {
    const forward = clamp((x - 7.25) / 0.87, 0, 1);
    return [x - forward * (0.12 * (z / 1.25) ** 2 + 0.12 * Math.max(0, 0.55 - y)), y, z];
  });
  const bumper = (y, z, out) => [8.12 + out - 0.12 * (z / 1.25) ** 2 - 0.12 * Math.max(0, 0.55 - y), y, z];
  surface((u, v) => bumper(0.4 + v * 0.27, (u - 0.5) * 1.36, 0.008), 16, 3, PLASTIC);
  for (const y of [0.47, 0.54, 0.61]) surface((u, v) => bumper(y + v * 0.02, (u - 0.5) * 1.32, 0.016), 16, 2, STEEL);
  box(8.12, 0.78, -0.27, 8.135, 0.9, 0.27, WHITE);
  for (const side of [-1, 1]) {
    // Swept headlamp units
    surface((u, v) => bumper(0.72 + v * (0.27 + u * 0.05), side * (0.66 + u * 0.5), 0.01), 12, 5, GLASS);
    for (const [z, w] of [[0.72, 0.15], [0.92, 0.13]]) {
      surface((u, v) => bumper(0.77 + v * 0.13, side * (z + u * w), 0.018), 5, 3, LAMP);
    }
    surface((u, v) => bumper(0.965 + v * 0.022, side * (0.7 + u * 0.44), 0.018), 8, 2, LAMP);
    surface((u, v) => bumper(0.45 + v * 0.1, side * (0.78 + u * 0.2), 0.012), 5, 3, LAMP);
  }

  // Cab sides
  for (const side of [-1, 1]) {
    const skin = (x, y, out = 0.008) => {
      const p = cabBend([x, y, side * 1.25]);
      return [p[0], p[1], p[2] + side * out];
    };
    // Door glass, with its front edge following the screen
    surface((u, v) => skin(6.42 + u * (1.2 - v * 0.1), 2.16 + v * (0.84 - u * 0.05)), 10, 8, GLASS);
    // Door outline and handle
    const line = (points) => points.slice(1).forEach((p, i) => bar(skin(...points[i], 0.001), skin(...p, 0.001), 0.014, PAINT_DARK));
    line([[6.3, 1.12], [6.3, 3.1], [7.55, 3.1], [7.72, 2.1], [7.72, 1.5], [7.46, 1.14]]);
    box(6.4, 1.92, side * 1.25, 6.62, 1.97, side * 1.285, PLASTIC);
    surface((u, v) => skin(5.98 + u * 0.22, 2.3 + v * 0.62), 3, 4, GLASS);
    // Wheel arch, steps
    lathe(FRONT_AXLE, R, 0, side, [[0.86, 0.66], [1.262, 0.66], [1.275, 0.63], [1.262, 0.59], [0.86, 0.59]], PLASTIC, 30, -0.02, 0.52);
    box(5.95, 0.34, side * 0.98, 6.12, 1.05, side * 1.22, PLASTIC);
    box(7.42, 0.62, side * 1.23, 7.86, 0.66, side * 1.262, PLASTIC);
    // Mirrors on their arms
    const reach = side * 1.47;
    bar(skin(7.62, 3.08), [7.78, 3.06, reach], 0.05, PLASTIC);
    bar(skin(7.66, 2.24), [7.78, 2.28, reach], 0.05, PLASTIC);
    roundedBox([7.68, 2.46, reach - 0.12], [7.84, 3.12, reach + 0.12], 0.045, PAINT_DARK);
    roundedBox([7.68, 2.16, reach - 0.12], [7.84, 2.42, reach + 0.12], 0.045, PAINT_DARK);
    box(7.67, 2.5, reach - 0.1, 7.679, 3.08, reach + 0.1, CHROME);
    // Roof marker lamps
    box(7.2, 3.56, side * 0.8, 7.27, 3.6, side * 0.95, AMBER);
  }

  // ---- Trailers ----
  const cargoBox = ({ front: x1, rear: x0 }) => {
    const W = HALF_WIDTH;
    const POST = 0.13;
    box(x0 + 0.03, FLOOR + 0.03, -W + 0.03, x1 - 0.03, ROOF - 0.03, W - 0.03, WHITE);
    // Branded panel, set just inside the frame
    quad([x1 - POST, FLOOR + 0.12, -W + 0.004], [x0 + POST, FLOOR + 0.12, -W + 0.004], [x0 + POST, ROOF - 0.1, -W + 0.004], [x1 - POST, ROOF - 0.1, -W + 0.004], DECAL);
    for (const side of [-1, 1]) {
      const z0 = side * (W - 0.09);
      const z1 = side * W;
      box(x0, FLOOR, z0, x1, FLOOR + 0.12, z1, WHITE);
      box(x0, ROOF - 0.1, z0, x1, ROOF, z1, WHITE);
      for (const x of [x0, x1 - POST]) box(x, FLOOR, z0, x + POST, ROOF, z1, WHITE);
      for (const x of [x0 - 0.004, x1 - 0.156]) {
        for (const y of [FLOOR - 0.004, ROOF - 0.116]) box(x, y, side * (W - 0.16), x + 0.16, y + 0.12, side * (W + 0.006), FRAME);
      }
    }
    for (const x of [x0, x1 - 0.09]) {
      box(x, FLOOR, -W, x + 0.09, FLOOR + 0.12, W, WHITE);
      box(x, ROOF - 0.1, -W, x + 0.09, ROOF, W, WHITE);
    }
    box(x0, 1.16, -1.25, x1, 1.26, 1.25, FRAME);
  };

  const tail = (x) => {
    for (const side of [-1, 1]) {
      box(x - 0.03, 0.85, side * 0.8, x, 0.97, side * 1.2, RED);
      box(x, 0.45, side * 0.1, x + 0.1, 0.55, side * 1.2, STEEL);
      box(x + 0.02, 0.5, side * 0.5, x + 0.08, 1.1, side * 0.58, STEEL);
    }
  };

  const sideGuard = (x0, x1) => {
    for (const side of [-1, 1]) {
      for (const y of [0.5, 0.82]) box(x0, y, side * 1.19, x1, y + 0.11, side * 1.225, FRAME);
      for (const x of [x0 + 0.1, x1 - 0.17]) box(x, 0.5, side * 1.15, x + 0.07, 1.2, side * 1.19, STEEL);
    }
  };

  const markers = (positions) => {
    for (const side of [-1, 1]) {
      for (const x of positions) box(x, 1.19, side * 1.25, x + 0.12, 1.225, side * 1.272, AMBER);
    }
  };

  // Semi-trailer
  part = SEMI;
  cargoBox(SEMI_BOX);
  for (const side of [-1, 1]) {
    box(SEMI_BOX.rear, 0.92, side * 0.42, 4.7, 1.18, side * 0.54, STEEL);
    box(1.85, 0.3, side * 0.78, 1.98, 1.15, side * 0.91, STEEL);
    box(1.78, 0.24, side * 0.72, 2.05, 0.3, side * 0.97, STEEL);
  }
  sideGuard(-0.2, 1.62);
  box(0.1, 0.6, -0.7, 1.3, 0.98, 0.7, PLASTIC);
  markers([4.4, 2.2, 0.6, -3.8]);
  tail(SEMI_BOX.rear);

  // Drawbar trailer, with its front axle on a turntable
  part = TRAILER;
  cargoBox(TRAILER_BOX);
  for (const side of [-1, 1]) box(TRAILER_BOX.rear, 0.96, side * 0.42, -5.3, 1.18, side * 0.54, STEEL);
  box(-6.85, 0.98, -0.72, -5.65, 1.14, 0.72, STEEL);
  sideGuard(-8.42, -7.0);
  box(-8.2, 0.62, -0.7, -7.3, 1.0, 0.7, PLASTIC);
  markers([-5.5, -7.7, -11.0]);
  tail(TRAILER_BOX.rear);

  // Drawbar and the air and power lines beside it
  part = DRAWBAR;
  for (const side of [-1, 1]) bar([-4.35, 0.78, side * 0.05], [-5.75, 0.84, side * 0.55], 0.12, STEEL);
  bar([-3.85, 0.78, 0], [-4.45, 0.78, 0], 0.14, STEEL);
  box(-4.02, 0.68, -0.16, -3.84, 0.9, 0.16, FRAME);
  [[-0.3, PAINT], [-0.36, RED], [-0.42, RUBBER]].forEach(([z, m]) => {
    const line = (u) => [-3.98 - u * 1.3, 1.12 - 0.26 * Math.sin(u * Math.PI), z];
    for (let i = 0; i < 6; i++) bar(line(i / 6), line((i + 1) / 6), 0.028, { ...m, kind: KIND.plain });
  });

  // ---- Roadside, which streams past ----
  mesh = meshes.scenery;
  part = SCENERY;
  const random = (() => {
    let seed = 41;
    return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  })();
  const POST_WHITE = material([0.7, 0.7, 0.68], 0.1, 0.4);
  const CONCRETE = material([0.33, 0.32, 0.3], 0.05);
  // Marker posts along the far shoulder
  for (let x = 0; x < ROAD_LOOP; x += 22.5) {
    pivot = x;
    box(x - 0.05, 0, 8.95, x + 0.05, 1, 9.09, POST_WHITE);
    box(x - 0.052, 0.72, 8.945, x + 0.052, 0.86, 9.095, PLASTIC);
    box(x - 0.053, 0.76, 8.94, x + 0.053, 0.82, 8.96, RED);
  }
  // Power line
  for (let x = 9; x < ROAD_LOOP; x += 45) {
    pivot = x;
    bar([x, 0, 30], [x, 8.6, 30], 0.24, CONCRETE);
    bar([x, 8, 28.9], [x, 8, 31.1], 0.14, CONCRETE);
    for (const z of [29, 30, 31]) box(x - 0.05, 8.06, z - 0.05, x + 0.05, 8.3, z + 0.05, FRAME);
  }
  // Scrub and stones on both verges
  for (let i = 0; i < 190; i++) {
    const x = random() * ROAD_LOOP;
    const near = random() < 0.4;
    const z = near ? -7.2 - random() * 7 : 11 + random() ** 1.5 * 45;
    const size = (near ? 0.12 : 0.2) + random() * 0.24;
    pivot = x;
    if (random() < 0.24) {
      const grey = 0.16 + random() * 0.12;
      const stone = material([grey, grey * 0.94, grey * 0.84], 0.03);
      const lump = Array.from({ length: 6 }, (_, k) => {
        const t = (k / 6) * Math.PI * 2;
        const r = size * (0.6 + random() * 0.4);
        return [x + Math.cos(t) * r, 0, z + Math.sin(t) * r];
      });
      const peak = [x, size * 0.75, z];
      lump.forEach((p, k) => tri(p, lump[(k + 1) % 6], peak, stone));
    } else {
      const dry = 0.75 + random() * 0.5;
      const grass = material([0.2 * dry, 0.17 * dry, 0.075 * dry], 0);
      for (let k = 0; k < 9; k++) {
        const t = random() * Math.PI * 2;
        const r = size * random() * 0.5;
        const root = [x + Math.cos(t) * r, 0, z + Math.sin(t) * r];
        const w = size * 0.13;
        tri(add(root, [-w * Math.sin(t), 0, w * Math.cos(t)]), add(root, [w * Math.sin(t), 0, -w * Math.cos(t)]), add(root, [Math.cos(t) * size * 0.55, size * (0.7 + random() * 0.5), Math.sin(t) * size * 0.55]), grass);
      }
    }
  }

  return meshes;
}
