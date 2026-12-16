// Hello: Sid's portrait, stippled from a photo by scripts/make-points.py, with a brighter outline
// along the silhouette, turning a little as if to say hi.
import { STRUCT, TAU, Sketch, compose, moving, loadPoints, points } from './kit.js';

const turn = (t) => 0.16 * Math.sin(0.22 * t);

export function face() {
  const P = points('face'), E = points('face-outline');
  const edge = E.length / 3, n = Math.min(P.length / 3, STRUCT - edge - 300);
  const outline = {
    ...moving(new Sketch().dots(E, { want: edge }), (base, m) => (t, d, off) => {
      const a = turn(t), c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < m; i++) {
        const k = i * 4, o = (off + i) * 4, x = base[k], z = base[k + 2];
        d[o] = x * c + z * s; d[o + 1] = base[k + 1]; d[o + 2] = -x * s + z * c; d[o + 3] = 0.12;
      }
    }),
    fixed: true,
    want: edge,
  };
  const portrait = {
    ...moving(new Sketch().dots(P, { want: n }), (base, m) => (t, d, off) => {
      const a = turn(t), c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < m; i++) {
        const k = i * 4, o = (off + i) * 4, x = base[k], y = base[k + 1], z = base[k + 2];
        d[o] = x * c + z * s; d[o + 1] = y; d[o + 2] = -x * s + z * c;
        // a slow glint sweeping across, like light on the dots
        const w = Math.sin(2.2 * x - 1.4 * y - 0.6 * t);
        d[o + 3] = w > 0.93 ? (w - 0.93) * 6 : -0.06;
      }
    }),
    fixed: true,
    want: n,
  };

  const dust = {
    want: 1,
    make(m, rand) {
      const base = new Float32Array(m * 3);
      for (let i = 0; i < m; i++) {
        const u = rand() * 2 - 1, a = rand() * TAU, r = 1.5 + 0.8 * Math.cbrt(rand()), q = Math.sqrt(1 - u * u);
        base[i * 3] = r * q * Math.cos(a); base[i * 3 + 1] = r * u; base[i * 3 + 2] = r * q * Math.sin(a) * 0.5;
      }
      return {
        local: new Float32Array(m * 4),
        tick(t, d, off) {
          const c = Math.cos(0.03 * t), s = Math.sin(0.03 * t);
          for (let i = 0; i < m; i++) {
            const x = base[i * 3], z = base[i * 3 + 2], k = (off + i) * 4;
            d[k] = x * c + z * s; d[k + 1] = base[i * 3 + 1]; d[k + 2] = -x * s + z * c; d[k + 3] = -0.5;
          }
        },
      };
    },
  };

  return compose(12, STRUCT, [outline, portrait, dust], (x, y) => (1 - y) / 2);
}
face.load = () => Promise.all([loadPoints('face'), loadPoints('face-outline')]);
