// Barcelona: a Merkle tree. Hashes climb from eight blocks of data to one root, and the root is a padlock.
import { STRUCT, Sketch, compose, still, spin, fract } from './kit.js';

const LEVELS = [[8, -0.78], [4, -0.36], [2, 0.04], [1, 0.40]];   // nodes, height
const SPAN = 2.2;
const nodeX = (count, i) => (i + 0.5 - count / 2) * (SPAN / 8) * (8 / count);
const LOCK = [0, 0.86, 0];

function cube(s, [x, y, z], h, tint) {
  for (const a of [-h, h]) for (const b of [-h, h]) {
    s.line([x - h, y + a, z + b], [x + h, y + a, z + b], { tint });
    s.line([x + a, y - h, z + b], [x + a, y + h, z + b], { tint });
    s.line([x + a, y + b, z - h], [x + a, y + b, z + h], { tint });
  }
  s.quad([x - h, y - h, z + h], [2 * h, 0, 0], [0, 2 * h, 0], { tint: -0.55, pitch: 0.028 });
}

function tree() {
  const s = new Sketch();
  LEVELS.forEach(([count, y], li) => {
    for (let i = 0; i < count; i++) {
      const x = nodeX(count, i);
      cube(s, [x, y, 0], li === 0 ? 0.075 : 0.065, li === 0 ? 0 : 0.15);
      // leaves hold "data": a few short rows
      if (li === 0) for (let r = 0; r < 3; r++) s.line([x - 0.045, y + 0.03 - r * 0.03, 0.076], [x + 0.045 - (r === 2 ? 0.03 : 0), y + 0.03 - r * 0.03, 0.076], { tint: -0.25, pitch: 0.01 });
      if (li < LEVELS.length - 1) {
        const [pc, py] = LEVELS[li + 1], px = nodeX(pc, Math.floor(i / 2));
        s.line([x, y + 0.08, 0], [px, py - 0.07, 0], { tint: -0.35, pitch: 0.014 });
      }
    }
  });
  s.line([0, LEVELS[3][1] + 0.07, 0], [0, LOCK[1] - 0.17, 0], { tint: -0.2 });
  return still(s);
}

// hashes: bright dots climbing every edge, leaf to root, then into the lock
function hashes() {
  const paths = [];
  LEVELS.slice(0, 3).forEach(([count, y], li) => {
    const [pc, py] = LEVELS[li + 1];
    for (let i = 0; i < count; i++) paths.push([[nodeX(count, i), y + 0.08], [nodeX(pc, Math.floor(i / 2)), py - 0.07], li]);
  });
  paths.push([[0, LEVELS[3][1] + 0.07], [0, LOCK[1] - 0.17], 3]);
  return {
    want: STRUCT * 0.05,
    make(n, r) {
      const P = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { P[i * 3] = i % paths.length; P[i * 3 + 1] = r(); P[i * 3 + 2] = (r() - 0.5) * 0.02; }
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          for (let i = 0; i < n; i++) {
            const [a, b, li] = paths[P[i * 3]];
            // one wave per level, so the hash looks like it travels up the tree
            const u = fract(P[i * 3 + 1] * 0.25 + t * 0.35 - li * 0.25), k = (off + i) * 4;
            d[k] = a[0] + (b[0] - a[0]) * u + P[i * 3 + 2]; d[k + 1] = a[1] + (b[1] - a[1]) * u; d[k + 2] = P[i * 3 + 2];
            d[k + 3] = u < 0.85 ? 0.9 : 0.9 - (u - 0.85) * 8;
          }
        },
      };
    },
  };
}

function padlock() {
  const s = new Sketch(), [x, y, z] = LOCK, w = 0.2, h = 0.16, dz = 0.07;
  for (const zz of [-dz, dz]) {
    s.path([[x - w, y - h, z + zz], [x + w, y - h, z + zz], [x + w, y + h, z + zz], [x - w, y + h, z + zz]], { closed: true, tint: 0.4 });
    s.quad([x - w, y - h, z + zz], [2 * w, 0, 0], [0, 2 * h, 0], { tint: -0.45, pitch: 0.024 });
  }
  for (const xx of [-w, w]) for (const yy of [-h, h]) s.line([x + xx, y + yy, z - dz], [x + xx, y + yy, z + dz], { tint: 0.4 });
  // keyhole
  s.circle([x, y + 0.03, z + dz + 0.002], 0.03, { tint: 0.95 });
  s.path([[x - 0.015, y + 0.005, z + dz + 0.002], [x - 0.025, y - 0.08, z + dz + 0.002], [x + 0.025, y - 0.08, z + dz + 0.002], [x + 0.015, y + 0.005, z + dz + 0.002]], { tint: 0.95 });
  // shackle
  const R = 0.13;
  s.tube((u) => {
    if (u < 0.2) return [x - R, y + h + (u / 0.2) * 0.08, z];
    if (u > 0.8) return [x + R, y + h + ((1 - u) / 0.2) * 0.08, z];
    const a = Math.PI * (1 - (u - 0.2) / 0.6);
    return [x + R * Math.cos(a), y + h + 0.08 + R * Math.sin(a), z];
  }, 0.08 * 2 + Math.PI * R, 0.026, { tint: 0.1, pitch: 0.022 });
  return spin(s, LOCK, (t) => 0.5 * Math.sin(t * 0.4), 'y');
}

export function merkle() {
  return compose(31, STRUCT, [tree(), hashes(), padlock()], (x, y) => y);
}
