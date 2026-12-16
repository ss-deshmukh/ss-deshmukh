// Scene 2: an Indian roadster with a stack of newspapers on the carrier, rolling to the right.
import { STRUCT, TAU, Sketch, compose, still, spin, rng, smoothstep } from './kit.js';

const DY = -0.18;                    // the whole bicycle is moved down to centre it
const P = (x, y, z = 0) => [x, y + DY, z];
const R = [-0.72, 0], F = [0.72, 0], BB = [-0.10, -0.06], S = [-0.30, 0.56], H1 = [0.44, 0.62], H2 = [0.50, 0.42];
const V = 0.5, WHEEL = 0.5, CRANK = 0.41;

// a tube drawn as two parallel lines
function tube(s, a, b, gap = 0.022, opts) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = (-dy / l) * gap / 2, ny = (dx / l) * gap / 2;
  const za = a[2] || 0, zb = b[2] || 0;
  s.line(P(a[0] + nx, a[1] + ny, za), P(b[0] + nx, b[1] + ny, zb), opts);
  s.line(P(a[0] - nx, a[1] - ny, za), P(b[0] - nx, b[1] - ny, zb), opts);
}
const quad = (a, c, b) => (u) => {
  const v = 1 - u;
  return [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1] + DY, v * v * (a[2] || 0) + 2 * v * u * (c[2] || 0) + u * u * (b[2] || 0)];
};
const qlen = (a, c, b) => { let l = 0, p = quad(a, c, b)(0); for (let i = 1; i <= 24; i++) { const q = quad(a, c, b)(i / 24); l += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); p = q; } return l; };
const curve = (s, a, c, b, opts) => s.curve(quad(a, c, b), qlen(a, c, b), opts);

function frame() {
  const s = new Sketch();
  tube(s, S, H1); tube(s, H2, BB, 0.026); tube(s, BB, S); tube(s, H1, H2, 0.03);
  for (const z of [-0.035, 0.035]) {
    s.line(P(BB[0], BB[1], z * 0.5), P(R[0], R[1], z));
    s.line(P(S[0], S[1], z * 0.3), P(R[0], R[1], z));
    curve(s, [H2[0], H2[1], z * 0.6], [0.60, 0.10, z], [F[0], F[1], z]);
  }
  s.line(P(...S), P(-0.335, 0.66));
  // saddle
  for (const z of [-0.05, 0.05]) {
    const a = [-0.50, 0.66], m = [-0.30, 0.69], b = [-0.18, 0.665], c = [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2];
    curve(s, [a[0], a[1], z], [c[0], c[1], z], [b[0], b[1], z * 0.4]);
    s.line(P(-0.49, 0.645, z), P(-0.20, 0.655, z * 0.4));
  }
  s.line(P(-0.50, 0.66, -0.05), P(-0.50, 0.66, 0.05));
  // stem and handlebar
  s.line(P(...H1), P(0.43, 0.72));
  s.line(P(0.43, 0.72, -0.16), P(0.43, 0.72, 0.16));
  for (const sg of [-1, 1]) {
    curve(s, [0.43, 0.72, 0.16 * sg], [0.43, 0.725, 0.26 * sg], [0.27, 0.74, 0.24 * sg]);
    s.line(P(0.27, 0.74, 0.24 * sg), P(0.19, 0.745, 0.24 * sg), { tint: -0.1 });
  }
  // mudguards
  for (const z of [-0.03, 0.03]) {
    s.arc(P(R[0], R[1], z), 0.545, (15 * Math.PI) / 180, (175 * Math.PI) / 180);
    s.arc(P(F[0], F[1], z), 0.545, (50 * Math.PI) / 180, (160 * Math.PI) / 180);
  }
  // carrier
  s.path([P(-1.0, 0.585, -0.12), P(-0.42, 0.585, -0.12), P(-0.42, 0.585, 0.12), P(-1.0, 0.585, 0.12)], { closed: true });
  for (let i = 1; i < 5; i++) { const x = -1.0 + i * 0.116; s.line(P(x, 0.585, -0.12), P(x, 0.585, 0.12), { tint: -0.3 }); }
  for (const z of [-0.12, 0.12]) s.line(P(-0.96, 0.585, z), P(R[0], R[1], z * 0.35));
  return s;
}

function papers() {
  const s = new Sketch(), r = rng(5);
  for (let i = 0; i < 9; i++) {
    const y = 0.60 + (i * 0.26) / 8, dx = (r() - 0.5) * 0.024, dz = (r() - 0.5) * 0.024;
    s.path([P(-0.98 + dx, y, -0.17 + dz), P(-0.46 + dx, y, -0.17 + dz), P(-0.46 + dx, y, 0.17 + dz), P(-0.98 + dx, y, 0.17 + dz)], { closed: true, tint: i === 8 ? 0 : -0.2 });
  }
  s.quad(P(-0.97, 0.862, -0.16), [0.50, 0, 0], [0, 0, 0.32], { pitch: 0.03, tint: -0.55 });
  for (const x of [-0.85, -0.59]) s.path([P(x, 0.595, -0.175), P(x, 0.868, -0.175), P(x, 0.868, 0.175), P(x, 0.595, 0.175)], { closed: true, tint: 0.7, pitch: 0.014 });
  return s;
}

function wheel(c, withSprocket) {
  const s = new Sketch();
  for (const z of [-0.018, 0.018]) { s.circle(P(c[0], c[1], z), 0.50, { tint: -0.15 }); s.circle(P(c[0], c[1], z), 0.465, { tint: -0.45 }); }
  s.circle(P(c[0], c[1]), 0.44, { tint: -0.15 });
  for (const z of [-0.03, 0.03]) s.circle(P(c[0], c[1], z), 0.03);
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * TAU, z = k % 2 ? 0.03 : -0.03;
    s.line(P(c[0] + 0.03 * Math.cos(a), c[1] + 0.03 * Math.sin(a), z), P(c[0] + 0.44 * Math.cos(a + 0.12), c[1] + 0.44 * Math.sin(a + 0.12)), { tint: -0.35, pitch: 0.014 });
  }
  if (withSprocket) {
    s.circle(P(c[0], c[1], 0.045), 0.045);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; s.line(P(c[0], c[1], 0.045), P(c[0] + 0.04 * Math.cos(a), c[1] + 0.04 * Math.sin(a), 0.045), { tint: -0.3 }); }
  }
  return spin(s, P(c[0], c[1]), (t) => (-V / WHEEL) * t);
}

function drive() {
  const s = new Sketch();
  s.circle(P(BB[0], BB[1], 0.045), 0.11);
  s.circle(P(BB[0], BB[1], 0.045), 0.085, { tint: -0.4 });
  for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + 0.3; s.line(P(BB[0], BB[1], 0.045), P(BB[0] + 0.085 * Math.cos(a), BB[1] + 0.085 * Math.sin(a), 0.045), { tint: -0.25 }); }
  for (const [sg, z] of [[1, 0.06], [-1, -0.06]]) {
    const ex = BB[0], ey = BB[1] - 0.17 * sg;
    tube(s, [BB[0], BB[1], z], [ex, ey, z], 0.02);
    s.line(P(ex - 0.05, ey, z + 0.02 * sg), P(ex + 0.05, ey, z + 0.02 * sg));
    s.path([P(ex - 0.05, ey, z + 0.02 * sg), P(ex - 0.05, ey, z + 0.10 * sg), P(ex + 0.05, ey, z + 0.10 * sg), P(ex + 0.05, ey, z + 0.02 * sg)], { tint: -0.1 });
  }
  return spin(s, P(BB[0], BB[1]), (t) => (-V / WHEEL) * CRANK * t);
}

// the chain: a closed loop whose dots flow along it
function chainLoop() {
  const top = [P(R[0], R[1] + 0.045, 0.045), P(BB[0], BB[1] + 0.11, 0.045)];
  const pts = [top[0], top[1]];
  for (let i = 1; i < 12; i++) { const a = Math.PI / 2 - (i / 12) * Math.PI; pts.push(P(BB[0] + 0.11 * Math.cos(a), BB[1] + 0.11 * Math.sin(a), 0.045)); }
  pts.push(P(BB[0], BB[1] - 0.11, 0.045), P(R[0], R[1] - 0.045, 0.045));
  for (let i = 1; i < 8; i++) { const a = -Math.PI / 2 - (i / 8) * Math.PI; pts.push(P(R[0] + 0.045 * Math.cos(a), R[1] + 0.045 * Math.sin(a), 0.045)); }
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const total = cum[cum.length - 1], speed = (V / WHEEL) * CRANK * 0.11;
  return {
    want: total / 0.009,
    make(n) {
      const local = new Float32Array(n * 4);
      return {
        local,
        tick(t, d, off) {
          const shift = (t * speed) / total;
          let seg = 1;
          for (let i = 0; i < n; i++) {
            const u = ((i + 0.5) / n + shift) % 1, dd = u * total;
            if (i === 0 || cum[seg - 1] > dd) seg = 1;
            while (seg < cum.length - 1 && cum[seg] < dd) seg++;
            const a = pts[seg - 1], b = pts[seg % pts.length], f = (dd - cum[seg - 1]) / (cum[seg] - cum[seg - 1] || 1), k = (off + i) * 4;
            d[k] = a[0] + (b[0] - a[0]) * f; d[k + 1] = a[1] + (b[1] - a[1]) * f; d[k + 2] = 0.045; d[k + 3] = -0.15;
          }
        },
      };
    },
  };
}

// the road under the wheels, sliding left
function ground() {
  const X = 1.9, Z = 0.4, pitch = 0.05;
  return {
    want: ((2 * X) * (2 * Z)) / (pitch * pitch),
    make(n) {
      const cols = Math.max(1, Math.round(Math.sqrt((n * 2 * X) / (2 * Z)))), rows = Math.ceil(n / cols);
      const local = new Float32Array(n * 4);
      return {
        local,
        tick(t, d, off) {
          const sh = (t * V) % (2 * X);
          for (let i = 0; i < n; i++) {
            const c = i % cols, r = Math.floor(i / cols);
            let x = -X + ((c + 0.5) / cols) * 2 * X - sh;
            if (x < -X) x += 2 * X;
            const k = (off + i) * 4;
            d[k] = x; d[k + 1] = -0.5 + DY; d[k + 2] = -Z + ((r + 0.5) / rows) * 2 * Z;
            d[k + 3] = -0.5 - 0.5 * smoothstep(1.1, X, Math.abs(x)) - 0.25 * smoothstep(0.2, Z, Math.abs(d[k + 2]));
          }
        },
      };
    },
  };
}

export function bicycle() {
  return compose(31, STRUCT, [still(frame()), still(papers()), wheel(R, true), wheel(F, false), drive(), chainLoop(), ground()], (x) => x);
}
