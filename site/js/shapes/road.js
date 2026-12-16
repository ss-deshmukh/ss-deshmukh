// Scenes 7 to 9: a river of people walking away along a winding road to the horizon.
// Every dot is a person. There is no scenery here; the hills and sky come from the background.
import { N, compose, fract, smoothstep } from './kit.js';

const Z0 = 8, Z1 = -72, LEN = Z0 - Z1, WIDTH = 2.2, SPEED = 0.22, GROUPS = 46;

export const roadX = (z) => smoothstep(-4, -22, z) * (2.8 * Math.sin(0.13 * z + 0.4) + 1.3 * Math.sin(0.061 * z - 1.2));

const people = {
  want: N,
  make(n, r) {
    const P = new Float32Array(n * 5), tint = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let s;
      if (r() < 0.7) {
        // walking in dindis: bunched groups with gaps between them
        const g = Math.floor(r() * GROUPS), b = (r() + r() + r() + r()) / 4;
        s = (g + 0.5 + (b - 0.5) * 1.1) / GROUPS;
      } else s = (i + 0.5) / n;
      P[i * 5] = s; P[i * 5 + 1] = (r() - 0.5) * WIDTH * 0.92; P[i * 5 + 2] = r() * Math.PI * 2; P[i * 5 + 3] = 0.6 + r() * 0.8; P[i * 5 + 4] = r();
      tint[i] = r() < 0.06 ? 1 : -0.08 - r() * 0.2;
    }
    return {
      local: new Float32Array(n * 4),
      tick(t, d, off) {
        const shift = (t * SPEED) / LEN;
        for (let i = 0; i < n; i++) {
          const q = i * 5, ph = P[q + 2], f = P[q + 3];
          const s = fract(P[q] + shift + 0.0012 * Math.sin(t * 0.5 * f + ph));
          const z = Z0 - LEN * s, x = roadX(z);
          const dx = (roadX(z - 0.5) - roadX(z + 0.5));            // slope of the centre line
          const nl = Math.sqrt(1 + dx * dx);
          const side = P[q + 1] + 0.05 * Math.sin(t * 0.3 * f + ph * 3);
          const o = (off + i) * 4;
          d[o] = x + side / nl; d[o + 1] = 0.008 * Math.abs(Math.sin(t * 2.5 * f + ph)); d[o + 2] = z + (side * dx) / nl;
          d[o + 3] = tint[i];
        }
      },
    };
  },
};

export function road() {
  // the stream pours out from the foreground and races to the horizon
  return compose(81, N, [people], (x, y, z) => Math.pow(Math.min(Math.max((Z0 - z) / LEN, 0), 1), 0.6));
}
