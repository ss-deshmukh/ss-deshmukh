// Life outside work: the open book in the middle, a football and a dumbbell either side.
import { STRUCT, Sketch, compose, nested, moving } from './kit.js';
import { bookOf } from './book.js';

// a football: a dotted ball with darker pentagon patches round the twelve icosahedron vertices
function football(c, r) {
  const g = (1 + Math.sqrt(5)) / 2, V = [];
  for (const [a, b] of [[1, g], [-1, g], [1, -g], [-1, -g]]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  V.forEach((v) => { const l = Math.hypot(...v); v[0] /= l; v[1] /= l; v[2] /= l; });
  const s = new Sketch();
  s.ball([0, 0, 0], r, { pitch: 0.017, tint: (x, y, z) => {
    let best = -1;
    for (const v of V) best = Math.max(best, (x * v[0] + y * v[1] + z * v[2]) / r);
    return best > 0.93 ? -0.72 : best > 0.915 ? 0.4 : -0.05;
  } });
  return moving(s, (base, n) => (t, d, off) => {
    const a = 0.6 * t, ca = Math.cos(a), sa = Math.sin(a), b = 0.25 * t, cb = Math.cos(b), sb = Math.sin(b);
    for (let i = 0; i < n; i++) {
      const k = i * 4, o = (off + i) * 4;
      let x = base[k], y = base[k + 1], z = base[k + 2];
      [x, y] = [x * ca - y * sa, x * sa + y * ca];
      [x, z] = [x * cb + z * sb, -x * sb + z * cb];
      d[o] = c[0] + x; d[o + 1] = c[1] + y + 0.04 * Math.abs(Math.sin(1.4 * t)); d[o + 2] = c[2] + z; d[o + 3] = base[k + 3];
    }
  });
}

function dumbbell(c) {
  const s = new Sketch();
  s.tube((u) => [-0.48 + 0.96 * u, 0, 0], 0.96, 0.028, { tint: 0.1, pitch: 0.02 });
  for (const side of [-1, 1]) {
    for (const [x, rad] of [[0.24, 0.2], [0.3, 0.2], [0.36, 0.16]]) {
      for (const dx of [-0.022, 0.022]) s.circle([side * x + dx, 0, 0], rad, { plane: 'yz', tint: 0.25 });
      s.disc([side * x, 0, 0], 0.04, rad, { plane: 'yz', tint: -0.5, pitch: 0.03 });
    }
    s.circle([side * 0.42, 0, 0], 0.05, { plane: 'yz', tint: 0.8 });
    s.circle([side * 0.18, 0, 0], 0.05, { plane: 'yz', tint: 0.8 });
  }
  return moving(s, (base, n) => (t, d, off) => {
    // a slow curl: lift and lower
    const lift = 0.12 * Math.sin(0.9 * t), tilt = 0.25 + 0.1 * Math.sin(0.9 * t), ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let i = 0; i < n; i++) {
      const k = i * 4, o = (off + i) * 4, x = base[k], y = base[k + 1];
      d[o] = c[0] + x * ct - y * st; d[o + 1] = c[1] + lift + x * st + y * ct; d[o + 2] = c[2] + base[k + 2]; d[o + 3] = base[k + 3];
    }
  });
}

export function hobbies() {
  return compose(97, STRUCT, [
    nested(STRUCT * 0.62, bookOf, 0.72, [0, 0.05, 0]),
    football([1.35, -0.2, 0.15], 0.3),
    dumbbell([-1.4, -0.15, 0.1]),
  ], (x) => Math.abs(x));
}

