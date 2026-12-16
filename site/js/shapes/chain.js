// Scene 4: a blockchain. Five linked cubes, each carrying a medical cross; the last one is gold.
import { STRUCT, TAU, Sketch, compose, moving, fract } from './kit.js';

const XS = [-1.32, -0.66, 0, 0.66, 1.32].map((x) => x - 0.25);
const bob = (t, k) => 0.035 * Math.sin(0.9 * t + 0.9 * k);

function cube(k) {
  const gold = k === 4, h = (gold ? 0.44 * 1.1 : 0.44) / 2, cx = XS[k], s = new Sketch();
  const edge = gold ? 1 : 0, face = gold ? 1.6 : -0.55, cross = gold ? 1 : 0.15;
  const v = (x, y, z) => [cx + x * h, y * h, z * h];
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    s.line(v(-1, a, b), v(1, a, b), { tint: edge });
    s.line(v(a, -1, b), v(a, 1, b), { tint: edge });
    s.line(v(a, b, -1), v(a, b, 1), { tint: edge });
  }
  const o = { pitch: 0.035, tint: face }, w = 2 * h;
  s.quad(v(-1, -1, 1), [w, 0, 0], [0, w, 0], o); s.quad(v(-1, -1, -1), [w, 0, 0], [0, w, 0], o);
  s.quad(v(-1, 1, -1), [w, 0, 0], [0, 0, w], o); s.quad(v(-1, -1, -1), [w, 0, 0], [0, 0, w], o);
  s.quad(v(1, -1, -1), [0, w, 0], [0, 0, w], o); s.quad(v(-1, -1, -1), [0, w, 0], [0, 0, w], o);
  // the medical cross, on the front and the back
  const L = 0.10, W = 0.035;
  for (const z of [h + 0.004, -h - 0.004]) {
    s.path([[-W, L], [W, L], [W, W], [L, W], [L, -W], [W, -W], [W, -L], [-W, -L], [-W, -W], [-L, -W], [-L, W], [-W, W]].map(([x, y]) => [cx + x, y, z]), { closed: true, tint: cross, pitch: 0.008 });
  }
  return moving(s, (base, n) => (t, d, off) => {
    const dy = bob(t, k);
    for (let i = 0; i < n; i++) { const b = i * 4, o2 = (off + i) * 4; d[o2] = base[b]; d[o2 + 1] = base[b + 1] + dy; d[o2 + 2] = base[b + 2]; d[o2 + 3] = base[b + 3]; }
  });
}

// a stadium loop joining two cubes, with dots running around it
function link(k) {
  const cx = (XS[k] + XS[k + 1]) / 2, r = 0.06, straight = 0.40 - 2 * r, per = TAU * r + 2 * straight;
  const at = (u, out) => {
    let d = u * per;
    if (d < straight) { out[0] = cx - straight / 2 + d; out[1] = r; return; }
    d -= straight;
    if (d < Math.PI * r) { const a = Math.PI / 2 - d / r; out[0] = cx + straight / 2 + r * Math.cos(a); out[1] = r * Math.sin(a); return; }
    d -= Math.PI * r;
    if (d < straight) { out[0] = cx + straight / 2 - d; out[1] = -r; return; }
    d -= straight;
    const a = -Math.PI / 2 - d / r; out[0] = cx - straight / 2 + r * Math.cos(a); out[1] = r * Math.sin(a);
  };
  const tmp = [0, 0];
  return {
    want: (per / 0.010) * 2,
    make(n) {
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          const dy = (bob(t, k) + bob(t, k + 1)) / 2, sh = (t * 0.25) / per;
          for (let i = 0; i < n; i++) {
            const lane = i & 1, u = fract(((i >> 1) + 0.5) / Math.ceil(n / 2) + sh);
            at(u, tmp);
            const o = (off + i) * 4;
            d[o] = tmp[0]; d[o + 1] = tmp[1] + dy; d[o + 2] = lane ? 0.012 : -0.012; d[o + 3] = k === 3 ? 0.35 : -0.05;
          }
        },
      };
    },
  };
}

// sparks leaving the gold block
const sparks = {
  want: 800,
  make(n, r) {
    const P = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - u * u);
      P[i * 4] = q * Math.cos(a); P[i * 4 + 1] = u; P[i * 4 + 2] = q * Math.sin(a); P[i * 4 + 3] = r();
    }
    return {
      local: new Float32Array(n * 4),
      tick(t, d, off) {
        const dy = bob(t, 4);
        for (let i = 0; i < n; i++) {
          const life = fract(P[i * 4 + 3] + t / 4), rad = 0.30 + 0.55 * life, o = (off + i) * 4;
          d[o] = XS[4] + P[i * 4] * rad; d[o + 1] = P[i * 4 + 1] * rad + dy; d[o + 2] = P[i * 4 + 2] * rad; d[o + 3] = 1 + life;
        }
      },
    };
  },
};

export function chain() {
  return compose(51, STRUCT, [cube(0), link(0), cube(1), link(1), cube(2), link(2), cube(3), link(3), cube(4), sparks], (x) => x);
}
