// The Polkadot mark (2023 brand): six ovals on a ring, full on the left and thinning to the right,
// as if the ring were turning. Sizes and angles measured from the official mark. The whole mark sways.
import { STRUCT, TAU, compose, split } from './kit.js';

const FILL = [0.86, 0.86, 0.88], RIM = [1.0, 1.0, 1.0];
const R = 0.74, DEPTH = 0.04;
const deg = Math.PI / 180;
// [position on the ring, half-length, half-width, tilt of the long axis] in degrees and world units
const OVALS = [
  [150, 0.34, 0.27, 50], [210, 0.34, 0.27, -50],
  [90, 0.32, 0.17, -19], [270, 0.32, 0.17, 19],
  [30, 0.31, 0.086, -66], [330, 0.31, 0.086, 66],
];
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

function mark() {
  return {
    want: STRUCT * 0.9,
    make(n) {
      // share the dots by each oval's area, so all six look equally dense
      const counts = split(n, OVALS.map(([, a, b]) => a * b + 0.02 * (a + b)));
      const P = new Float32Array(n * 5), colors = new Uint8Array(n * 4);
      let i = 0;
      OVALS.forEach(([, A, B], o) => {
        const m = counts[o], rim = Math.round(m * 0.2), fill = m - rim;
        for (let j = 0; j < m; j++, i++) {
          let u, v, z, edge;
          if (j < fill) {
            const r = Math.sqrt((j + 0.5) / fill), t = j * GOLDEN;
            u = A * r * Math.cos(t); v = B * r * Math.sin(t); z = (j % 2 ? 1 : -1) * DEPTH; edge = 0;
          } else {
            const t = ((j - fill) / rim) * TAU;
            u = A * Math.cos(t); v = B * Math.sin(t); z = 0; edge = 1;
          }
          P.set([o, u, v, z, edge], i * 5);
          const c = edge ? RIM : FILL;
          colors.set([c[0] * 255, c[1] * 255, c[2] * 255, 255], i * 4);
        }
      });
      return {
        local: new Float32Array(n * 4),
        colors,
        tick(t, d, off) {
          const sway = 0.4 * Math.sin(t * 0.25), cs = Math.cos(sway), ss = Math.sin(sway);
          for (let k = 0; k < n; k++) {
            const q = k * 5, o = P[q], [pos, , , tilt] = OVALS[o];
            const breathe = 0.03 * Math.max(0, Math.sin(t * 1.2 - o * 1.05));
            const cx = (R + breathe) * Math.cos(pos * deg), cy = (R + breathe) * Math.sin(pos * deg);
            const ca = Math.cos(tilt * deg), sa = Math.sin(tilt * deg), u = P[q + 1], v = P[q + 2], z = P[q + 3];
            const x = cx + u * ca - v * sa, y = cy + u * sa + v * ca, w = (off + k) * 4;
            d[w] = x * cs + z * ss; d[w + 1] = y; d[w + 2] = -x * ss + z * cs; d[w + 3] = 0;
          }
        },
      };
    },
  };
}

// a faint halo of drifting dots around the mark
function halo() {
  return {
    want: STRUCT * 0.1,
    make(n, rand) {
      const base = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = rand() * TAU, r = 1.2 + 0.9 * Math.sqrt(rand());
        base.set([r * Math.cos(a), r * Math.sin(a), (rand() - 0.5) * 0.8], i * 3);
      }
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          const c = Math.cos(0.04 * t), s = Math.sin(0.04 * t);
          for (let i = 0; i < n; i++) {
            const x = base[i * 3], y = base[i * 3 + 1], k = (off + i) * 4;
            d[k] = x * c - y * s; d[k + 1] = x * s + y * c; d[k + 2] = base[i * 3 + 2]; d[k + 3] = -0.55;
          }
        },
      };
    },
  };
}

export function polkadot() {
  return compose(57, STRUCT, [mark(), halo()], (x, y) => Math.atan2(y, x));
}
