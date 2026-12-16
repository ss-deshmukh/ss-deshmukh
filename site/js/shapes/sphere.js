// Scene 0: one big dot made of every dot, slowly rippling.
import { STRUCT, TAU, compose } from './kit.js';

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

export function sphere() {
  const shell = {
    want: 92,
    make(n) {
      const unit = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), t = i * GOLDEN;
        unit[i * 3] = r * Math.cos(t); unit[i * 3 + 1] = y; unit[i * 3 + 2] = r * Math.sin(t);
      }
      const local = new Float32Array(n * 4);
      return {
        local,
        tick(t, d, off) {
          const ry = 0.08 * t, c = Math.cos(ry), s = Math.sin(ry);
          for (let i = 0; i < n; i++) {
            const x = unit[i * 3], y = unit[i * 3 + 1], z = unit[i * 3 + 2];
            const w = Math.sin(3.1 * x + 1.7 * y + 0.7 * t) + Math.sin(4.3 * y - 2.2 * z - 0.9 * t) + Math.sin(3.7 * z + 2.9 * x + 0.5 * t);
            const R = 1 + 0.022 * w, k = (off + i) * 4;
            d[k] = (x * c + z * s) * R; d[k + 1] = y * R; d[k + 2] = (-x * s + z * c) * R;
            d[k + 3] = w > 1.6 ? Math.min((w - 1.6) * 0.6, 0.8) : -0.32 * Math.min((1.6 - w) * 0.8, 1);
          }
        },
      };
    },
  };

  const dust = {
    want: 8,
    make(n, rand) {
      const base = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const u = rand() * 2 - 1, a = rand() * TAU, r = 1.25 + 0.85 * Math.cbrt(rand()), q = Math.sqrt(1 - u * u);
        base[i * 3] = r * q * Math.cos(a); base[i * 3 + 1] = r * u; base[i * 3 + 2] = r * q * Math.sin(a);
      }
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          const c = Math.cos(0.03 * t), s = Math.sin(0.03 * t);
          for (let i = 0; i < n; i++) {
            const x = base[i * 3], z = base[i * 3 + 2], k = (off + i) * 4;
            d[k] = x * c + z * s; d[k + 1] = base[i * 3 + 1]; d[k + 2] = -x * s + z * c; d[k + 3] = -0.5;
          }
        },
      };
    },
  };

  return compose(11, STRUCT, [shell, dust], (x, y) => (y + 1) / 2);
}
