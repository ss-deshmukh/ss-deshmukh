// Scene 6: an open book, a page turning, and words lifting off the page.
import { STRUCT, TAU, Sketch, compose, still, rng, fract, smoothstep } from './kit.js';

const DY = -0.42;                         // lower the book so the rising words have room
const surf = (x) => { const s = Math.min(Math.abs(x), 1); return 0.05 + 0.13 * Math.sin(Math.PI * Math.pow(s, 0.6)) * (1 - 0.35 * s) + DY; };
const LINES = 17;
const lineZ = (i) => -0.56 + 0.07 * i;

// word layout for one page, in reading distance r from 0.12 to 0.90
function layout(seed) {
  const r = rng(seed), words = [];
  let untilBreak = 5 + Math.floor(r() * 3), indent = false;
  for (let i = 0; i < LINES; i++) {
    let x = 0.12 + (indent ? 0.07 : 0);
    const end = --untilBreak === 0 ? 0.3 + r() * 0.35 : 0.90;
    indent = untilBreak === 0;
    if (untilBreak === 0) untilBreak = 5 + Math.floor(r() * 3);
    while (x < end - 0.04) {
      const w = Math.min(0.05 + r() * 0.11, end - x);
      words.push([i, x, x + w]);
      x += w + 0.03;
    }
  }
  return words;
}
const LEFT = layout(3), RIGHT = layout(4);
const pageX = (side, r) => (side < 0 ? -1.02 + r : r);

function pages() {
  const s = new Sketch();
  for (const side of [-1, 1]) {
    for (const [i, a, b] of side < 0 ? LEFT : RIGHT) {
      const z = lineZ(i), x0 = pageX(side, a), x1 = pageX(side, b);
      s.curve((u) => { const x = x0 + (x1 - x0) * u; return [x, surf(x) + 0.004, z]; }, b - a, { pitch: 0.009, tint: -0.12 });
    }
    const edge = (z, dy = 0, tint = 0) => s.curve((u) => { const x = side * u; return [x, surf(x) - dy, z]; }, 1.05, { tint });
    edge(-0.68); edge(0.68);
    s.line([side, surf(1), -0.68], [side, surf(1), 0.68]);
    for (let k = 1; k <= 6; k++) {
      s.line([side * (1 - 0.002 * k), surf(1) - 0.012 * k, -0.68], [side * (1 - 0.002 * k), surf(1) - 0.012 * k, 0.68], { tint: -0.62, pitch: 0.018 });
      edge(0.68, 0.012 * k, -0.62);
    }
  }
  s.path([[-1.06, DY - 0.04, -0.74], [1.06, DY - 0.04, -0.74], [1.06, DY - 0.04, 0.74], [-1.06, DY - 0.04, 0.74]], { closed: true, tint: -0.3 });
  s.path([[-1.04, DY - 0.055, -0.72], [1.04, DY - 0.055, -0.72], [1.04, DY - 0.055, 0.72], [-1.04, DY - 0.055, 0.72]], { closed: true, tint: -0.6 });
  s.line([0, surf(0), -0.68], [0, surf(0), 0.68], { tint: -0.2 });
  return s;
}

// the page lattices: a flat grid lifted onto the curved page
function paper() {
  const s = new Sketch();
  for (const side of [-1, 1]) s.quad([side < 0 ? -1 : 0, 0, -0.68], [1, 0, 0], [0, 0, 1.36], { pitch: 0.034, tint: -0.62 });
  return {
    want: s.wants(),
    make(n, r) {
      const d = s.emit(n, r);
      for (let i = 0; i < n; i++) d[i * 4 + 1] = surf(d[i * 4]) - 0.002;
      return { local: d };
    },
  };
}

// one sheet, hinged on the spine, turning every six seconds
function sheet() {
  const s = new Sketch();
  for (const [i, a, b] of RIGHT) s.line([a, lineZ(i), 0], [b, lineZ(i), 0], { pitch: 0.009, tint: -0.12 });
  s.line([0, -0.68, 0], [1, -0.68, 0]); s.line([0, 0.68, 0], [1, 0.68, 0]); s.line([1, -0.68, 0], [1, 0.68, 0]);
  return {
    want: s.wants() * 0.8,
    make(n, r) {
      const base = s.emit(n, r);   // x = distance from spine, y = z on the page
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          const c = t % 6, p = Math.min(Math.max((c - 0.5) / 2.4, 0), 1), e = p * p * (3 - 2 * p), phi = Math.PI * e;
          const bright = smoothstep(0.2, 0.7, c) * (1 - smoothstep(2.9, 3.4, c));
          const sp = Math.sin(phi);
          for (let i = 0; i < n; i++) {
            const k = i * 4, rr = base[k], a = phi - 0.45 * sp * rr * rr, ca = Math.cos(a), o = (off + i) * 4;
            d[o] = rr * ca; d[o + 1] = surf(0) + rr * Math.sin(a) + (surf(rr) - surf(0) + 0.006) * Math.abs(ca); d[o + 2] = base[k + 1];
            d[o + 3] = (1 + base[k + 3]) * bright - 1;
          }
        },
      };
    },
  };
}

// words lifting off the page, a quarter of them saffron
function rising() {
  const CLUMP = 7;
  return {
    want: (STRUCT * 12) / 100,
    make(n, r) {
      const clumps = Math.ceil(n / CLUMP), P = new Float32Array(clumps * 6);
      const all = [...LEFT.map((w) => [-1, ...w]), ...RIGHT.map((w) => [1, ...w])];
      for (let c = 0; c < clumps; c++) {
        const [side, i, a, b] = all[Math.floor(r() * all.length)], at = a + r() * Math.max(0, b - a - 0.06);
        const x = pageX(side, at);
        P[c * 6] = x; P[c * 6 + 1] = lineZ(i); P[c * 6 + 2] = r(); P[c * 6 + 3] = r() * TAU; P[c * 6 + 4] = r() < 0.25 ? 1 : 0; P[c * 6 + 5] = 0.6 + r() * 0.8;
      }
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          for (let i = 0; i < n; i++) {
            const c = Math.floor(i / CLUMP), j = i % CLUMP, q = c * 6, life = fract(P[q + 2] + 0.07 * t);
            const rad = 0.35 * life * P[q + 5], ang = P[q + 3] + life * 5;
            const x0 = P[q] + j * 0.009, o = (off + i) * 4;
            d[o] = x0 + Math.cos(ang) * rad; d[o + 1] = surf(x0) + 0.004 + 1.5 * life; d[o + 2] = P[q + 1] + Math.sin(ang) * rad;
            d[o + 3] = P[q + 4] ? 1 + 0.95 * life : -0.95 * life - 0.05;
          }
        },
      };
    },
  };
}

const order = (x, y) => (y > DY + 0.3 ? 2 + y : Math.abs(x));
export const bookOf = (count) => compose(71, count, [still(pages()), paper(), sheet(), rising()], order);
export function book() { return bookOf(STRUCT); }
