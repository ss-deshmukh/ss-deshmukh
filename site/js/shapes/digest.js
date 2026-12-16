// Daily Digest: a storm of items from across the internet condenses into two one-page reports,
// which then fly out to subscribers.
import { STRUCT, TAU, Sketch, compose, still, fract } from './kit.js';

const PAGES = [[-0.22, 0.02, 0], [0.62, 0.02, 0]];
const PW = 0.36, PH = 0.5;

function pages() {
  const s = new Sketch();
  for (const [cx, cy, cz] of PAGES) {
    s.path([[cx - PW, cy - PH, cz], [cx + PW, cy - PH, cz], [cx + PW, cy + PH, cz], [cx - PW, cy + PH, cz]], { closed: true, tint: 0.3 });
    s.quad([cx - PW, cy - PH, cz - 0.004], [2 * PW, 0, 0], [0, 2 * PH, 0], { tint: -0.7, pitch: 0.04 });
    // masthead, two columns of text
    s.line([cx - PW + 0.06, cy + PH - 0.08, cz], [cx + PW - 0.06, cy + PH - 0.08, cz], { tint: 0.9, pitch: 0.008 });
    for (let row = 0; row < 14; row++) for (const col of [0, 1]) {
      const y = cy + PH - 0.18 - row * 0.055, x0 = cx - PW + 0.06 + col * (PW - 0.02), len = PW - 0.1 - ((row * 7 + col * 3) % 5) * 0.03;
      s.line([x0, y, cz], [x0 + len, y, cz], { tint: -0.15, pitch: 0.011 });
    }
  }
  return still(s);
}

// thousands of items swirling on the left, each one drawn into a page and filed
function items() {
  return {
    want: STRUCT * 0.42,
    make(n, r) {
      const P = new Float32Array(n * 5);
      for (let i = 0; i < n; i++) { P[i * 5] = r(); P[i * 5 + 1] = r() * TAU; P[i * 5 + 2] = 0.3 + 0.6 * Math.sqrt(r()); P[i * 5 + 3] = (r() - 0.5) * 0.8; P[i * 5 + 4] = i % 2; }
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          for (let i = 0; i < n; i++) {
            const q = i * 5, life = fract(P[q] + t * 0.06), a = P[q + 1] + t * (0.5 / P[q + 2]), k = (off + i) * 4;
            const sx = -1.55 + Math.cos(a) * P[q + 2] * 0.55, sy = Math.sin(a) * P[q + 2] * 0.75, sz = P[q + 3];
            const pg = PAGES[P[q + 4]], tx = pg[0] + (fract(P[q] * 7.3) - 0.5) * PW * 1.6, ty = pg[1] + (fract(P[q] * 13.7) - 0.5) * PH * 1.6;
            const go = life < 0.7 ? 0 : (life - 0.7) / 0.3, e = go * go * (3 - 2 * go);
            d[k] = sx + (tx - sx) * e; d[k + 1] = sy + (ty - sy) * e + Math.sin(Math.PI * e) * 0.25; d[k + 2] = sz * (1 - e);
            d[k + 3] = go > 0.96 ? 0.8 : -0.15 - 0.3 * (1 - P[q + 2]);
          }
        },
      };
    },
  };
}

// copies flying out to the right, to the inboxes, from the outer page's edge
function sendOut() {
  return {
    want: STRUCT * 0.14,
    make(n, r) {
      const P = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { P[i * 4] = r(); P[i * 4 + 1] = (r() - 0.5) * 1.6; P[i * 4 + 2] = (r() - 0.5) * 1.2; }
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          for (let i = 0; i < n; i++) {
            const q = i * 4, u = fract(P[q] + t * 0.12), pg = PAGES[1], k = (off + i) * 4;
            d[k] = pg[0] + PW + u * (1.95 - pg[0] - PW); d[k + 1] = pg[1] + P[q + 1] * u * 0.8; d[k + 2] = P[q + 2] * u;
            d[k + 3] = 0.6 - u * 1.4;
          }
        },
      };
    },
  };
}

export function digest() {
  return compose(91, STRUCT, [pages(), items(), sendOut()], (x) => x);
}
