// Robotics: a four-legged robot trotting on the spot. Diagonal legs move together.
import { STRUCT, TAU, Sketch, compose, moving, still } from './kit.js';

const BODY = { x: 0.62, y: 0.12, z: 0.24 };   // half sizes
const BODY_Y = 0.40, HIP_Y = 0.38;            // body centre and hip axle heights
const L1 = 0.38, L2 = 0.40;                    // thigh, shin
const HIPS = [[0.46, 1, 0], [0.46, -1, Math.PI], [-0.46, 1, Math.PI], [-0.46, -1, 0]];   // x, side, gait phase
const GROUND = -0.37;                          // where the feet land: hip minus a standing leg
const W = TAU * 0.7;

const bob = (t) => 0.018 * Math.sin(2 * W * t);
// hip swing and knee bend for a leg at phase ph
function joints(t, ph) {
  const c = W * t + ph;
  return [0.32 * Math.sin(c), 0.62 + 0.42 * Math.max(0, Math.cos(c))];
}

function box(s, c, h, opts = {}) {
  const [cx, cy, cz] = c, [hx, hy, hz] = h, edge = { tint: opts.edge ?? 0 };
  for (const y of [-hy, hy]) for (const z of [-hz, hz]) s.line([cx - hx, cy + y, cz + z], [cx + hx, cy + y, cz + z], edge);
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) s.line([cx + x, cy - hy, cz + z], [cx + x, cy + hy, cz + z], edge);
  for (const x of [-hx, hx]) for (const y of [-hy, hy]) s.line([cx + x, cy + y, cz - hz], [cx + x, cy + y, cz + hz], edge);
  const face = { tint: opts.face ?? -0.55, pitch: 0.03 };
  s.quad([cx - hx, cy + hy, cz - hz], [2 * hx, 0, 0], [0, 0, 2 * hz], face);
  s.quad([cx - hx, cy - hy, cz + hz], [2 * hx, 0, 0], [0, 2 * hy, 0], face);
  s.quad([cx - hx, cy - hy, cz - hz], [2 * hx, 0, 0], [0, 2 * hy, 0], face);
}

function body() {
  const s = new Sketch();
  box(s, [0, 0, 0], [BODY.x, BODY.y, BODY.z]);
  // spine stripe and battery hatch on top
  s.line([-BODY.x + 0.08, BODY.y + 0.004, 0], [BODY.x - 0.08, BODY.y + 0.004, 0], { tint: 0.6 });
  s.path([[-0.25, BODY.y + 0.004, -0.12], [0.2, BODY.y + 0.004, -0.12], [0.2, BODY.y + 0.004, 0.12], [-0.25, BODY.y + 0.004, 0.12]], { closed: true, tint: -0.2 });
  // head: a sensor block with two eyes
  box(s, [BODY.x + 0.1, 0.02, 0], [0.1, 0.085, 0.17], { face: -0.45 });
  for (const z of [-0.08, 0.08]) {
    s.disc([BODY.x + 0.201, 0.03, z], 0, 0.035, { plane: 'yz', tint: 0.95, pitch: 0.012 });
    s.circle([BODY.x + 0.202, 0.03, z], 0.05, { plane: 'yz', tint: 0.3 });
  }
  // hip motors
  for (const [hx, side] of HIPS) {
    const z = side * (BODY.z + 0.05);
    s.circle([hx, HIP_Y - BODY_Y, z], 0.075, { tint: 0.2 });
    s.disc([hx, HIP_Y - BODY_Y, z], 0, 0.06, { tint: -0.35, pitch: 0.02 });
  }
  return moving(s, (base, n) => (t, d, off) => {
    const dy = BODY_Y + bob(t), roll = 0.02 * Math.sin(W * t), c = Math.cos(roll), sn = Math.sin(roll);
    for (let i = 0; i < n; i++) {
      const k = i * 4, o = (off + i) * 4, y = base[k + 1], z = base[k + 2];
      d[o] = base[k]; d[o + 1] = y * c - z * sn + dy; d[o + 2] = y * sn + z * c; d[o + 3] = base[k + 3];
    }
  });
}

// one leg: thigh and shin drawn hanging straight down, then posed every frame
function leg([hx, side, ph]) {
  const s = new Sketch(), z0 = side * (BODY.z + 0.05);
  s.tube((u) => [0, -u * L1, 0], L1, 0.045, { tint: -0.15, pitch: 0.028 });
  s.line([0.05, -0.04, 0], [0.05, -L1 + 0.04, 0], { tint: 0.5 });
  s.ball([0, -L1, 0], 0.055, { tint: 0.4, pitch: 0.022 });
  s.tube((u) => [0, -L1 - u * L2, 0], L2, 0.032, { tint: -0.1, pitch: 0.028 });
  s.ball([0, -L1 - L2, 0], 0.045, { tint: 0.7, pitch: 0.018 });
  return moving(s, (base, n) => {
    // dots below the knee belong to the shin
    const lower = new Uint8Array(n);
    for (let i = 0; i < n; i++) lower[i] = base[i * 4 + 1] < -L1 + 0.03 ? 1 : 0;
    return (t, d, off) => {
      const [a, b] = joints(t, ph), hy = HIP_Y + bob(t);
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(a - b), sb = Math.sin(a - b);
      const kx = hx + L1 * sa, ky = hy - L1 * ca;
      for (let i = 0; i < n; i++) {
        const k = i * 4, o = (off + i) * 4, x = base[k], z = base[k + 2];
        if (lower[i]) {
          const y = base[k + 1] + L1;   // relative to the knee
          d[o] = kx + x * cb - y * sb; d[o + 1] = ky + x * sb + y * cb;
        } else {
          const y = base[k + 1];
          d[o] = hx + x * ca - y * sa; d[o + 1] = hy + x * sa + y * ca;
        }
        d[o + 2] = z0 + z; d[o + 3] = base[k + 3];
      }
    };
  });
}

function ground() {
  const s = new Sketch();
  s.disc([0, GROUND - 0.01, 0], 0, 1.05, { plane: 'xz', tint: -0.78, pitch: 0.05 });
  s.circle([0, GROUND - 0.01, 0], 1.05, { plane: 'xz', tint: -0.5 });
  return still(s);
}

export function quadruped() {
  return compose(23, STRUCT, [body(), ...HIPS.map(leg), ground()], (x, y) => -y + x * 0.2);
}
