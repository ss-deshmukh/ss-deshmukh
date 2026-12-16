// Scene 1: three meshing gears and a coil-over suspension strut taking a bump.
import { STRUCT, TAU, Sketch, compose, spin, moving } from './kit.js';

const M = 0.0442;          // module
const HALF = 0.05;         // half the gear thickness
const deg = Math.PI / 180;

function toothOutline(teeth, R) {
  const P = TAU / teeth, tip = R + M, root = R - 1.25 * M, pts = [], corners = [];
  const arc = (r, a0, a1, steps) => { for (let s = 0; s < steps; s++) { const a = a0 + ((a1 - a0) * s) / steps; pts.push([r * Math.cos(a), r * Math.sin(a)]); } };
  for (let k = 0; k < teeth; k++) {
    const c = k * P;
    arc(root, c - 0.5 * P, c - 0.27 * P, 4);
    arc(tip, c - 0.15 * P, c + 0.15 * P, 6);
    arc(root, c + 0.27 * P, c + 0.5 * P, 4);
    for (const [a, r] of [[-0.27, root], [-0.15, tip], [0.15, tip], [0.27, root]]) corners.push([r * Math.cos(c + a * P), r * Math.sin(c + a * P)]);
  }
  return { pts, corners, root };
}

function gearSketch(teeth, center, holes) {
  const R = (M * teeth) / 2, [cx, cy] = center, s = new Sketch();
  const { pts, corners, root } = toothOutline(teeth, R);
  for (const z of [-HALF, HALF]) {
    s.path(pts.map(([x, y]) => [cx + x, cy + y, z]), { closed: true, pitch: 0.010 });
    // bore with a keyway notch along +x
    const rb = 0.1 * R, w = 0.35 * rb, kd = 0.3 * rb, a = Math.asin(w / 2 / rb), bore = [];
    for (let i = 0; i <= 28; i++) { const t = a + ((TAU - 2 * a) * i) / 28; bore.push([cx + rb * Math.cos(t), cy + rb * Math.sin(t), z]); }
    bore.push([cx + rb + kd, cy - w / 2, z], [cx + rb + kd, cy + w / 2, z]);
    s.path(bore, { closed: true });
    s.circle([cx, cy, z], 0.22 * R);
    for (let h = 0; h < holes; h++) {
      const t = (h / holes) * TAU + 0.3;
      s.circle([cx + 0.6 * R * Math.cos(t), cy + 0.6 * R * Math.sin(t), z], 0.16 * R);
    }
    s.disc([cx, cy, z], 0.22 * R + 0.012, root - 0.02, {
      tint: -0.5,
      skip: (x, y) => {
        for (let h = 0; h < holes; h++) {
          const t = (h / holes) * TAU + 0.3, hx = cx + 0.6 * R * Math.cos(t), hy = cy + 0.6 * R * Math.sin(t);
          if (Math.hypot(x - hx, y - hy) < 0.16 * R + 0.012) return true;
        }
        return false;
      },
    });
  }
  for (const [x, y] of corners) s.line([cx + x, cy + y, -HALF], [cx + x, cy + y, HALF]);
  return s;
}

// --- the strut, drawn in axis coordinates (a along the axis, b across, c = z) ---
const P0 = [1.02, -0.80], P1 = [1.26, 0.80];
const L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]);
const D = [(P1[0] - P0[0]) / L, (P1[1] - P0[1]) / L], NRM = [D[1], -D[0]];
const SEAT_LO = 0.42, SEAT_HI = L - 0.20, ROD_LO = 0.80;
const bump = (t) => { const tau = t % 2.4; return -0.20 * Math.exp(-2.0 * tau) * Math.sin(8.0 * tau); };

const ring = (s, a, r, opts) => s.curve((u) => [a, r * Math.cos(u * TAU), r * Math.sin(u * TAU)], TAU * r, opts);
const eye = (s, a) => { for (const c of [-0.03, 0.03]) s.circle([a, 0, c], 0.07); };
const along = (s, a0, a1, r, opts) => s.tube((u) => [a0 + (a1 - a0) * u, 0, 0], a1 - a0, r, opts);

function strutGroup(sketch, remap) {
  return moving(sketch, (base, n) => (t, d, off) => {
    const dl = bump(t);
    for (let i = 0; i < n; i++) {
      const k = i * 4, o = (off + i) * 4, a = remap(base[k], dl), b = base[k + 1];
      d[o] = P0[0] + a * D[0] + b * NRM[0]; d[o + 1] = P0[1] + a * D[1] + b * NRM[1]; d[o + 2] = base[k + 2]; d[o + 3] = base[k + 3];
    }
  });
}

export function gears() {
  const alpha = 40 * deg, beta = -30 * deg, omega = 0.35;
  const thetaB0 = alpha + Math.PI - Math.PI / 12;
  const PB = TAU / 12, delta = (((beta - thetaB0) % PB) + PB) % PB;
  const omegaB = (-omega * 24) / 12;
  const A = [-0.950, -0.250];
  const B = [A[0] + 0.795 * Math.cos(alpha), A[1] + 0.795 * Math.sin(alpha)];
  const C = [B[0] + 0.618 * Math.cos(beta), B[1] + 0.618 * Math.sin(beta)];

  const body = new Sketch();
  eye(body, 0);
  along(body, 0.09, 0.80, 0.085, { tint: -0.5 });
  ring(body, 0.09, 0.085); ring(body, 0.80, 0.085);
  ring(body, SEAT_LO, 0.20); ring(body, SEAT_LO, 0.10);

  const rod = new Sketch();
  along(rod, ROD_LO, L - 0.07, 0.028, { pitch: 0.014, tint: -0.15 });
  const top = new Sketch();
  ring(top, SEAT_HI, 0.20); ring(top, SEAT_HI, 0.10); eye(top, L);
  const spring = new Sketch();
  const turns = 6.5, len = Math.hypot(turns * TAU * 0.17, SEAT_HI - SEAT_LO);
  spring.tube((u) => [SEAT_LO + (SEAT_HI - SEAT_LO) * u, 0.17 * Math.cos(u * turns * TAU), 0.17 * Math.sin(u * turns * TAU)], len, 0.02, { pitch: 0.026, tint: -0.3 });

  return compose(21, STRUCT, [
    spin(gearSketch(24, A, 6), A, (t) => alpha + omega * t),
    spin(gearSketch(12, B, 0), B, (t) => thetaB0 + omegaB * t),
    spin(gearSketch(16, C, 5), C, (t) => beta + Math.PI - Math.PI / 16 + (delta * 12) / 16 - omegaB * (12 / 16) * t),
    strutGroup(body, (a) => a),
    strutGroup(rod, (a, dl) => ROD_LO + ((a - ROD_LO) * (L + dl - ROD_LO)) / (L - ROD_LO)),
    strutGroup(top, (a, dl) => a + dl),
    strutGroup(spring, (a, dl) => SEAT_LO + ((a - SEAT_LO) * (SEAT_HI + dl - SEAT_LO)) / (SEAT_HI - SEAT_LO)),
  ], (x) => x);
}
