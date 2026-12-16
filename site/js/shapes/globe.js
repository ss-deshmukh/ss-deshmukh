// A dotted globe with glowing pins and arcs between them. Used by the Pala Labs chapter and page.
import { STRUCT, TAU, compose, fract } from './kit.js';

// Coarse continent outlines, [lon, lat], drawn by hand: enough to read as a map in dots.
const LAND = [
  [[-168, 66], [-162, 70], [-140, 70], [-125, 72], [-95, 72], [-80, 73], [-65, 62], [-56, 52], [-66, 45], [-70, 41], [-76, 35], [-81, 31], [-80, 25], [-82, 28], [-85, 30], [-90, 29], [-97, 27], [-97, 21], [-92, 18], [-87, 21], [-88, 16], [-83, 10], [-79, 9], [-86, 13], [-95, 16], [-105, 20], [-110, 24], [-115, 30], [-118, 34], [-124, 40], [-124, 48], [-130, 54], [-140, 60], [-152, 58], [-165, 60]],
  [[-55, 60], [-45, 60], [-20, 70], [-20, 80], [-40, 83], [-65, 80], [-70, 77], [-55, 68]],
  [[-79, 9], [-75, 11], [-62, 11], [-50, 2], [-35, -5], [-39, -15], [-48, -26], [-58, -38], [-65, -42], [-68, -55], [-74, -50], [-73, -37], [-71, -18], [-76, -14], [-81, -5], [-78, 2]],
  [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [8, 57], [5, 62], [15, 69], [28, 71], [40, 67], [40, 45], [28, 45], [26, 40], [22, 37], [20, 40], [13, 45], [16, 38], [12, 38], [8, 44], [3, 43], [-1, 37]],
  [[40, 67], [60, 70], [80, 73], [100, 77], [115, 74], [140, 72], [160, 70], [180, 68], [180, 62], [163, 58], [156, 51], [140, 53], [135, 43], [129, 35], [127, 39], [122, 40], [121, 31], [117, 24], [108, 21], [98, 22], [92, 22], [88, 26], [78, 32], [70, 33], [62, 25], [57, 25], [50, 30], [48, 30], [44, 37], [36, 37], [28, 41], [28, 45], [40, 45]],
  [[67, 25], [68, 23], [72, 21], [73, 16], [77, 8], [80, 10], [80, 15], [87, 21], [92, 22], [88, 26], [78, 32], [70, 33]],
  [[35, 28], [39, 21], [43, 13], [45, 13], [52, 16], [57, 18], [59, 22], [56, 26], [50, 26], [48, 30], [44, 30], [36, 33]],
  [[98, 16], [100, 13], [100, 8], [103, 1.5], [104, 1.5], [101, 6], [103, 10], [106, 10], [108, 16], [108, 21], [104, 22], [98, 22]],
  [[-17, 21], [-17, 14], [-12, 8], [-8, 4], [4, 6], [9, 4], [10, -2], [13, -9], [12, -18], [18, -34], [26, -34], [33, -26], [40, -15], [40, -10], [39, -4], [44, 0], [51, 11], [43, 12], [38, 18], [33, 28], [32, 31], [20, 32], [10, 37], [-1, 36], [-6, 36], [-10, 30], [-16, 24]],
  [[114, -22], [122, -18], [130, -12], [137, -12], [142, -11], [146, -19], [153, -25], [151, -34], [146, -39], [138, -35], [131, -31], [115, -34]],
  [[-5, 50], [1, 51], [0, 53], [-2, 57], [-5, 58], [-6, 55], [-3, 54], [-5, 52]],
  [[130, 31], [132, 34], [136, 34], [140, 35], [141, 39], [141, 41], [140, 40], [137, 37], [133, 35], [130, 33]],
  [[95, 5], [98, 4], [104, -2], [106, -6], [102, -4], [96, 2]],
  [[109, 1], [111, -3], [116, -4], [119, 1], [117, 7], [113, 3]],
  [[105, -6], [114, -7], [116, -8.6], [105, -7.2]],
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17]],
];

function inside(poly, lon, lat) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
const isLand = (lon, lat) => LAND.some((p) => inside(p, lon, lat));

const R = 1;
const deg = Math.PI / 180;
export const toXYZ = (lon, lat, r = R) => [r * Math.cos(lat * deg) * Math.sin(lon * deg), r * Math.sin(lat * deg), r * Math.cos(lat * deg) * Math.cos(lon * deg)];
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const fib = (i, m) => { const y = 1 - (2 * (i + 0.5)) / m, r = Math.sqrt(1 - y * y), t = i * GOLDEN; return [r * Math.cos(t), y, r * Math.sin(t)]; };
const lonLat = ([x, y, z]) => [Math.atan2(x, z) / deg, Math.asin(Math.max(-1, Math.min(1, y))) / deg];

// every group spins with the globe: base points are written once, then turned about y each frame
function turning(want, build, view) {
  return {
    want,
    make(n, r) {
      const base = new Float32Array(n * 4);
      const anim = build(n, base, r);
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          const a = view(t), c = Math.cos(a), s = Math.sin(a);
          if (anim) anim(t);
          for (let i = 0; i < n; i++) {
            const k = i * 4, o = (off + i) * 4, x = base[k], z = base[k + 2];
            d[o] = x * c + z * s; d[o + 1] = base[k + 1]; d[o + 2] = -x * s + z * c; d[o + 3] = base[k + 3];
          }
        },
      };
    },
  };
}

// pins: [lon, lat, home?]; arcs: pairs of pin indices
export function makeGlobe(seed, { pins, arcs, sway = 0.45, speed = 0.12 }) {
  // face the middle of the pins toward the camera, then sway around it
  let sx = 0, sz = 0;
  for (const [lon, lat] of pins) { const p = toXYZ(lon, lat); sx += p[0]; sz += p[2]; }
  const face = -Math.atan2(sx, sz);
  const view = (t) => face + sway * Math.sin(t * speed);

  const land = turning(STRUCT * 0.5, (n, base) => {
    let m = Math.round(n / 0.3), kept = [];
    for (let tries = 0; tries < 8; tries++) {
      kept = [];
      for (let i = 0; i < m; i++) { const p = fib(i, m); const [lo, la] = lonLat(p); if (isLand(lo, la)) kept.push(p); }
      if (kept.length >= n) break;
      m = Math.ceil((m * n * 1.05) / Math.max(1, kept.length));
    }
    for (let i = 0; i < n; i++) {
      const p = kept[Math.min(kept.length - 1, Math.floor(((i + 0.5) * kept.length) / n))];
      base.set([p[0] * R, p[1] * R, p[2] * R, -0.3], i * 4);
    }
  }, view);

  const sea = turning(STRUCT * 0.12, (n, base) => {
    for (let i = 0; i < n; i++) { const p = fib(i, n); base.set([p[0] * R, p[1] * R, p[2] * R, -0.78], i * 4); }
  }, view);

  const grid = turning(STRUCT * 0.08, (n, base) => {
    const rings = [];
    for (let la = -60; la <= 60; la += 30) rings.push((u) => toXYZ(u * 360 - 180, la, R * 1.004));
    for (let lo = -180; lo < 180; lo += 30) rings.push((u) => toXYZ(lo, u * 180 - 90, R * 1.004));
    for (let i = 0; i < n; i++) { const p = rings[i % rings.length](((i / rings.length) | 0) / Math.ceil(n / rings.length)); base.set([...p, -0.68], i * 4); }
  }, view);

  // each pin: a bright cap and a pulse ring spreading over the surface
  const pinDots = turning(STRUCT * 0.08, (n, base, r) => {
    const info = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const cap = i % 3 !== 0;
      const rad = cap ? 0.035 * Math.sqrt(r()) : 1, ang = r() * TAU;
      info.set([i % pins.length, cap ? 1 : 0, rad, ang], i * 4);
    }
    return (t) => {
      for (let i = 0; i < n; i++) {
        const [pi, cap, rad, ang] = info.subarray(i * 4, i * 4 + 4), [lon, lat, home] = pins[pi];
        const life = fract(t * 0.3 + pi * 0.17), rr = cap ? rad : 0.03 + 0.11 * life;
        const p = toXYZ(lon + (rr * Math.cos(ang)) / deg / Math.max(0.2, Math.cos(lat * deg)), lat + (rr * Math.sin(ang)) / deg, R * (cap ? 1.012 : 1.006));
        base[i * 4] = p[0]; base[i * 4 + 1] = p[1]; base[i * 4 + 2] = p[2];
        base[i * 4 + 3] = cap ? (home ? 0.25 : 0.9) : 0.9 - 1.6 * life;
      }
    };
  }, view);

  // arcs: dots flying along raised great circles between pins
  const arcPts = turning(arcs.length ? STRUCT * 0.16 : 0, (n, base, r) => {
    const seg = arcs.map(([a, b]) => [toXYZ(pins[a][0], pins[a][1]), toXYZ(pins[b][0], pins[b][1])]);
    const P = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { P[i * 2] = i % Math.max(1, seg.length); P[i * 2 + 1] = r(); }
    return (t) => {
      for (let i = 0; i < n; i++) {
        const [a, b] = seg[P[i * 2]], u = fract(P[i * 2 + 1] + t * 0.18);
        let x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u;
        const l = Math.hypot(x, y, z) || 1, lift = R * (1 + 0.22 * Math.sin(Math.PI * u) * Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
        x = (x / l) * lift; y = (y / l) * lift; z = (z / l) * lift;
        base[i * 4] = x; base[i * 4 + 1] = y; base[i * 4 + 2] = z;
        base[i * 4 + 3] = P[i * 2 + 1] < 0.5 ? 0.55 : -0.2;
      }
    };
  }, view);

  return compose(seed, STRUCT, [land, sea, grid, pinDots, arcPts], (x, y) => -y);
}

// PLACEHOLDER pins until Sid sends the JAM World Tour cities.
export const JAM = [[-3.7, 40.4], [2.35, 48.85], [13.4, 52.5], [14.4, 50.1], [21.0, 52.2], [28.9, 41.0], [55.3, 25.2], [103.8, 1.35], [139.7, 35.7]];

export const jamGlobe = () => makeGlobe(52, { pins: JAM, arcs: JAM.slice(1).map((_, i) => [i, i + 1]), sway: 0.6 });
