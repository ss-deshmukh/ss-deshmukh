// Scene 5: a small solar system seen from above at an angle, everything in orbit.
import { STRUCT, TAU, Sketch, compose, still, moving } from './kit.js';

const omega = (r) => 0.5 * Math.pow(0.42 / r, 1.5);
const ORBITS = [0.42, 0.66, 0.92, 1.22];
const PLANETS = [0.035, 0.055, 0.085, 0.050];
const PHASE = [0.4, 2.6, 4.4, 1.5];
const planetAngle = (k, t) => PHASE[k] + omega(ORBITS[k]) * t;

// move a sketch built around the origin so it rides orbit k (with an optional offset around the planet)
function rider(sketch, k, around) {
  return moving(sketch, (base, n) => (t, d, off) => {
    const a = planetAngle(k, t);
    let px = ORBITS[k] * Math.cos(a), pz = -ORBITS[k] * Math.sin(a);
    if (around) { const b = around.phase + around.speed * t; px += around.dist * Math.cos(b); pz -= around.dist * Math.sin(b); }
    for (let i = 0; i < n; i++) { const s = i * 4, o = (off + i) * 4; d[o] = base[s] + px; d[o + 1] = base[s + 1]; d[o + 2] = base[s + 2] + pz; d[o + 3] = base[s + 3]; }
  });
}

// a disc of dots, each orbiting at the speed its radius asks for
function ring(r0, r1, pitch, tint, height, seed) {
  return {
    want: (Math.PI * (r1 * r1 - r0 * r0)) / (pitch * pitch),
    make(n, r) {
      const P = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const rad = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * ((i + 0.5) / n));
        P[i * 3] = rad; P[i * 3 + 1] = i * Math.PI * (3 - Math.sqrt(5)) + seed; P[i * 3 + 2] = (r() * 2 - 1) * height;
      }
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          for (let i = 0; i < n; i++) {
            const rad = P[i * 3], a = P[i * 3 + 1] + omega(rad) * t, o = (off + i) * 4;
            d[o] = rad * Math.cos(a); d[o + 1] = P[i * 3 + 2]; d[o + 2] = -rad * Math.sin(a); d[o + 3] = tint;
          }
        },
      };
    },
  };
}

export function orrery() {
  const sun = new Sketch().ball([0, 0, 0], 0.20, { pitch: 0.02, tint: 0.85 });
  const sunGroup = moving(sun, (base, n) => (t, d, off) => {
    for (let i = 0; i < n; i++) {
      const s = i * 4, o = (off + i) * 4, x = base[s], y = base[s + 1], z = base[s + 2];
      const f = 1 + 0.03 * Math.sin(9 * x + 7 * y + 2.1 * t) * Math.sin(8 * z - 6 * y + 1.7 * t);
      d[o] = x * f; d[o + 1] = y * f; d[o + 2] = z * f; d[o + 3] = 0.75 + 0.15 * Math.sin(11 * y + 3 * t);
    }
  });

  const lines = new Sketch();
  for (const r of ORBITS) lines.circle([0, 0, 0], r, { plane: 'xz', pitch: 0.02, tint: -0.6 });

  const groups = [sunGroup, still(lines)];
  PLANETS.forEach((r, k) => {
    const s = new Sketch().ball([0, 0, 0], r, { pitch: 0.016, tint: k === 2 ? 0.35 : -0.3 });
    if (k === 2) {
      // a ring tilted 25 degrees
      const tilt = (25 * Math.PI) / 180, ct = Math.cos(tilt), st = Math.sin(tilt);
      const ringSketch = new Sketch().disc([0, 0, 0], 0.12, 0.17, { plane: 'xz', pitch: 0.012, tint: -0.25 });
      groups.push(rider(rotateX(ringSketch, ct, st), k));
    }
    groups.push(rider(s, k));
  });
  for (const [dist, speed, phase] of [[0.10, 1.6, 0], [0.14, 1.1, 2.5]]) {
    groups.push(rider(new Sketch().ball([0, 0, 0], 0.016, { pitch: 0.01, tint: -0.35 }), 3, { dist, speed, phase }));
  }
  groups.push(ring(1.34, 1.58, 0.024, -0.4, 0.02, 0.3));
  groups.push(ring(0.30, 1.60, 0.07, -0.6, 0.03, 1.7));

  return compose(61, STRUCT, groups, (x, y, z) => Math.hypot(x, z));
}

// tilt a sketch about the x axis, once
function rotateX(sketch, c, s) {
  return {
    wants: () => sketch.wants(),
    emit(n, r) {
      const d = sketch.emit(n, r);
      for (let i = 0; i < n; i++) { const y = d[i * 4 + 1], z = d[i * 4 + 2]; d[i * 4 + 1] = y * c - z * s; d[i * 4 + 2] = y * s + z * c; }
      return d;
    },
  };
}
