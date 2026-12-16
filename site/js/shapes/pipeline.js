// Data: messy sources on the left, cleaned in the pipe, then split three ways into the companies
// I did data work for: Procurabl (white), Microsoft (largest, its own colours), Principal (blue).
import { STRUCT, TAU, Sketch, compose, spin, still, fract, smoothstep, loadPoints, loadRGB, points, rgbOf } from './kit.js';

const SRC = [[-1.75, 0.58, 0.10], [-1.85, -0.02, -0.15], [-1.70, -0.60, 0.12]];
const MERGE = [-0.85, 0, 0], T = [0.15, 0, 0], CLEAN = -0.42, SPEED = 0.35;

const custom = (share, build) => ({ want: (share * STRUCT) / 100, make: (n, r) => build(n, r) });

// three boiling balls of raw data
const sources = custom(13, (n, r) => {
  const P = new Float32Array(n * 10);
  for (let i = 0; i < n; i++) {
    // a random orthonormal pair per dot: each orbits its own axis
    let ax = r() * 2 - 1, ay = r() * 2 - 1, az = r() * 2 - 1, l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l;
    let bx = ay * 0.3 - az * 0.9, by = az * 0.1 - ax * 0.3, bz = ax * 0.9 - ay * 0.1; l = Math.hypot(bx, by, bz) || 1; bx /= l; by /= l; bz /= l;
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    const o = i * 10;
    P[o] = i % 3; P[o + 1] = bx; P[o + 2] = by; P[o + 3] = bz; P[o + 4] = cx; P[o + 5] = cy; P[o + 6] = cz;
    P[o + 7] = r() * TAU; P[o + 8] = (0.4 + r() * 0.9) * (r() < 0.5 ? -1 : 1); P[o + 9] = 0.75 + 0.25 * Math.cbrt(r());
  }
  const tints = new Float32Array(n);
  for (let i = 0; i < n; i++) tints[i] = r() < 0.08 ? 0.75 : -0.05 - r() * 0.4;
  return {
    local: new Float32Array(n * 4),
    tick(t, d, off) {
      for (let i = 0; i < n; i++) {
        const o = i * 10, s = P[o], c = SRC[s], a = P[o + 7] + P[o + 8] * t;
        const rad = 0.21 * P[o + 9] * (0.9 + 0.1 * Math.sin(1.3 * t + s * 2.1 + P[o + 7]));
        const ca = Math.cos(a) * rad, sa = Math.sin(a) * rad, k = (off + i) * 4;
        d[k] = c[0] + P[o + 1] * ca + P[o + 4] * sa; d[k + 1] = c[1] + P[o + 2] * ca + P[o + 5] * sa; d[k + 2] = c[2] + P[o + 3] * ca + P[o + 6] * sa;
        d[k + 3] = tints[i];
      }
    },
  };
});

// untidy streams from each ball to the merge point
const sourcePipes = custom(15, (n, r) => {
  const P = new Float32Array(n * 5), lens = SRC.map((s) => Math.hypot(MERGE[0] - s[0], MERGE[1] - s[1]) * 1.15);
  for (let i = 0; i < n; i++) { P[i * 5] = i % 3; P[i * 5 + 1] = r(); P[i * 5 + 2] = r() * TAU; P[i * 5 + 3] = Math.sqrt(r()); P[i * 5 + 4] = r() * TAU; }
  return {
    local: new Float32Array(n * 4),
    tick(t, d, off) {
      for (let i = 0; i < n; i++) {
        const o = i * 5, s = SRC[P[o]], u = fract(P[o + 1] + (t * SPEED) / lens[P[o]]), v = 1 - u;
        const c1x = s[0] + 0.5, c2x = MERGE[0] - 0.45;
        const x = v * v * v * s[0] + 3 * v * v * u * c1x + 3 * v * u * u * c2x + u * u * u * MERGE[0];
        const y = v * v * v * s[1] + 3 * v * v * u * s[1] + 3 * v * u * u * MERGE[1] + u * u * u * MERGE[1];
        const z = v * v * v * s[2] + 3 * v * v * u * s[2] + 3 * v * u * u * MERGE[2] + u * u * u * MERGE[2];
        const tx = 3 * v * v * (c1x - s[0]) + 6 * v * u * (c2x - c1x) + 3 * u * u * (MERGE[0] - c2x);
        const ty = 3 * v * v * 0 + 6 * v * u * (MERGE[1] - s[1]) + 0;
        const tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
        const rad = (0.21 + (0.035 - 0.21) * smoothstep(0, 0.35, u)) * P[o + 3];
        const ang = P[o + 2] + 0.6 * Math.sin(t * 1.7 + P[o + 4]), k = (off + i) * 4;
        d[k] = x + nx * Math.cos(ang) * rad; d[k + 1] = y + ny * Math.cos(ang) * rad; d[k + 2] = z + Math.sin(ang) * rad;
        d[k + 3] = -0.2 - 0.25 * (1 - u) - 0.35 * smoothstep(0.55, 1, u);
      }
    },
  };
});

// the main pipe before cleaning: still untidy
const messy = custom(4, (n, r) => {
  const P = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { P[i * 4] = r(); P[i * 4 + 1] = r() * TAU; P[i * 4 + 2] = r() * 0.05; P[i * 4 + 3] = r() * TAU; }
  const len = CLEAN - MERGE[0];
  return {
    local: new Float32Array(n * 4),
    tick(t, d, off) {
      for (let i = 0; i < n; i++) {
        const o = i * 4, u = fract(P[o] + (t * SPEED) / len), a = P[o + 1] + Math.sin(t * 2 + P[o + 3]), k = (off + i) * 4;
        d[k] = MERGE[0] + len * u; d[k + 1] = Math.cos(a) * P[o + 2]; d[k + 2] = Math.sin(a) * P[o + 2]; d[k + 3] = -0.4;
      }
    },
  };
});

// after cleaning: six lanes, evenly spaced
const lanes = custom(5, (n) => {
  const len = T[0] - CLEAN, L = 6, per = Math.ceil(n / L);
  return {
    local: new Float32Array(n * 4),
    tick(t, d, off) {
      const sh = (t * SPEED) / len;
      for (let i = 0; i < n; i++) {
        const l = i % L, j = Math.floor(i / L), u = fract((j + 0.5) / per + sh), a = (l / L) * TAU + 0.3, k = (off + i) * 4;
        d[k] = CLEAN + len * u; d[k + 1] = Math.cos(a) * 0.035; d[k + 2] = Math.sin(a) * 0.035; d[k + 3] = -0.25;
      }
    },
  };
});

function station(x) {
  const s = new Sketch();
  for (const dx of [-0.025, 0.025]) s.circle([x + dx, 0, 0], 0.15, { plane: 'yz' });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; s.line([x, 0.15 * Math.cos(a), 0.15 * Math.sin(a)], [x, 0.19 * Math.cos(a), 0.19 * Math.sin(a)], { tint: 0.5 }); }
  return spin(s, [x, 0, 0], (t) => t * 0.4, 'x');
}

// rows the cleaner throws away
const rejected = custom(3, (n, r) => {
  const P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { P[i * 3] = r(); P[i * 3 + 1] = (r() - 0.5) * 0.06; P[i * 3 + 2] = (r() - 0.5) * 0.06; }
  return {
    local: new Float32Array(n * 4),
    tick(t, d, off) {
      for (let i = 0; i < n; i++) {
        const life = fract(P[i * 3] + t * 0.5), k = (off + i) * 4;
        d[k] = CLEAN + P[i * 3 + 1]; d[k + 1] = -0.16 - 0.7 * life * life; d[k + 2] = P[i * 3 + 2]; d[k + 3] = -0.2 - 0.8 * life;
      }
    },
  };
});

// where each branch ends, chronological from the top; Microsoft sits in the middle and is the biggest
const RED = [0.95, 0.31, 0.13], GREEN = [0.50, 0.73, 0.0], BLUE = [0.0, 0.64, 0.94], YELLOW = [1.0, 0.73, 0.0];
const PROCURABL = [1.0, 0.97, 0.92], GREY = [0.78, 0.78, 0.80], PRINCIPAL = [0.12, 0.48, 1.0];
const ENDS = [[0.95, 0.66, 0], [0.80, 0, 0], [0.95, -0.66, 0]];
const BRANCH_COLS = [[PROCURABL], [RED, GREEN, BLUE, YELLOW], [PRINCIPAL]];
const WORD_H = 0.42;   // height the lettering was written at

// dots streaming from the end of the pipe into each company, tinted on the way
const branches = custom(13, (n, r) => {
  const P = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { P[i * 4] = i % 4 === 0 || i % 4 === 2 ? 1 : i % 4 === 1 ? 0 : 2; P[i * 4 + 1] = r(); P[i * 4 + 2] = (r() - 0.5) * 0.05; P[i * 4 + 3] = (r() - 0.5) * 0.05; }
  return {
    local: new Float32Array(n * 4),
    colors: (() => {
      const c = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        const set = BRANCH_COLS[P[i * 4]], col = set[Math.floor(r() * set.length)];
        c[i * 4] = col[0] * 200; c[i * 4 + 1] = col[1] * 200; c[i * 4 + 2] = col[2] * 200; c[i * 4 + 3] = 255;
      }
      return c;
    })(),
    tick(t, d, off) {
      for (let i = 0; i < n; i++) {
        const o = i * 4, e = ENDS[P[o]], len = Math.hypot(e[0] - T[0], e[1]) + 0.2;
        const u = fract(P[o + 1] + (t * SPEED) / len), v = 1 - u, cx = T[0] + 0.35, k = (off + i) * 4;
        d[k] = v * v * v * T[0] + 3 * v * v * u * cx + 3 * v * u * u * (e[0] - 0.35) + u * u * u * (e[0] - 0.06);
        d[k + 1] = 3 * v * u * u * e[1] + u * u * u * e[1] + P[o + 2];
        d[k + 2] = P[o + 3];
        d[k + 3] = 0;
      }
    },
  };
});

// a name or logo in dots, `h` tall, its left edge at `x`; logos with an .rgb file keep their own colours
function word(name, x, y, h, color) {
  const pts = points(name), sc = h / WORD_H;
  let lo = Infinity;
  for (let i = 0; i < pts.length; i += 3) lo = Math.min(lo, pts[i]);
  return new Sketch().dots(pts, { at: [x - lo * sc, y, 0], scale: sc, color, rgb: rgbOf(name), want: pts.length / 3 });
}

function logos() {
  const s = new Sketch();
  // Microsoft: four squares and the name, the largest of the three
  const q = 0.15, g = 0.022, [mx, my] = ENDS[1];
  [[RED, 0, 1], [GREEN, 1, 1], [BLUE, 0, 0], [YELLOW, 1, 0]].forEach(([col, i, j]) => {
    s.quad([mx + i * (q + g), my - q - g / 2 + j * (q + g), 0], [q, 0, 0], [0, q, 0], { pitch: 0.011, color: col, jitter: 0 });
  });
  const groups = [still(s)];
  groups.push(still(word('word-microsoft', mx + 2 * q + g + 0.08, my, 0.17, GREY)));
  groups.push(still(word('logo-procurabl', ENDS[0][0], ENDS[0][1], 0.13, PROCURABL)));
  groups.push(still(word('logo-principal', ENDS[2][0], ENDS[2][1], 0.22, PRINCIPAL)));
  return groups;
}

export function pipeline() {
  return compose(41, STRUCT, [sources, sourcePipes, messy, lanes, station(MERGE[0]), station(CLEAN), station(T[0] - 0.2), rejected, branches, ...logos()], (x) => x);
}
pipeline.load = () => Promise.all([...['logo-procurabl', 'word-microsoft', 'logo-principal'].map(loadPoints), loadRGB('logo-principal')]);
