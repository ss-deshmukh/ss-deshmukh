// Team Wallet: a vault door that only turns when several keys are in. Keys arrive one by one.
import { STRUCT, TAU, Sketch, compose, still, spin, moving } from './kit.js';

const R = 0.78;
const HOLES = [[-0.36, -0.32], [0, -0.42], [0.36, -0.32]];
const CYCLE = 9;

function door() {
  const s = new Sketch();
  s.circle([0, 0, 0], R, { tint: 0.4 });
  s.circle([0, 0, 0.05], R - 0.06, { tint: -0.1 });
  s.disc([0, 0, 0], 0, R - 0.08, { tint: -0.62, pitch: 0.04 });
  // frame around the door
  s.path([[-1.0, -1.0, -0.05], [1.0, -1.0, -0.05], [1.0, 1.0, -0.05], [-1.0, 1.0, -0.05]], { closed: true, tint: -0.3 });
  s.quad([-1.0, -1.0, -0.06], [2, 0, 0], [0, 2, 0], { tint: -0.78, pitch: 0.06 });
  // bolts round the rim
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; s.disc([(R - 0.03) * Math.cos(a), (R - 0.03) * Math.sin(a), 0.05], 0, 0.022, { tint: 0.3, pitch: 0.012 }); }
  // keyholes
  for (const [x, y] of HOLES) {
    s.circle([x, y, 0.051], 0.045, { tint: 0.6 });
    s.line([x, y - 0.02, 0.051], [x, y - 0.08, 0.051], { tint: 0.6 });
  }
  return still(s);
}

// the wheel turns once every key is in
function wheel() {
  const s = new Sketch(), c = [0, 0.12, 0.08];
  s.circle(c, 0.28, { tint: 0.5 });
  s.circle(c, 0.06, { tint: 0.7 });
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; s.line([c[0] + 0.06 * Math.cos(a), c[1] + 0.06 * Math.sin(a), c[2]], [c[0] + 0.33 * Math.cos(a), c[1] + 0.33 * Math.sin(a), c[2]], { tint: 0.5 }); s.ball([c[0] + 0.33 * Math.cos(a), c[1] + 0.33 * Math.sin(a), c[2]], 0.025, { tint: 0.9 }); }
  return spin(s, c, (t) => { const p = (t % CYCLE) / CYCLE; return p < 0.62 ? 0 : p < 0.85 ? ((p - 0.62) / 0.23) ** 2 * Math.PI : Math.PI; }, 'z');
}

// a key: bow, shaft and bits, pointing down its -y axis
function key(i) {
  const s = new Sketch();
  s.circle([0, 0.2, 0], 0.07, { tint: 0.9 });
  s.circle([0, 0.2, 0], 0.035, { tint: 0.4 });
  s.line([0, 0.13, 0], [0, -0.2, 0], { tint: 0.9 });
  s.line([0.012, 0.13, 0], [0.012, -0.2, 0], { tint: 0.5 });
  for (const y of [-0.12, -0.18]) s.line([0, y, 0], [0.05, y, 0], { tint: 0.9 });
  const [hx, hy] = HOLES[i], from = [hx * 2.6, hy - 0.5, 0.9];
  return moving(s, (base, n) => (t, d, off) => {
    // arrive one after another, stay while the door turns, then leave together
    const p = (t % CYCLE) / CYCLE, arrive = Math.min(1, Math.max(0, (p - 0.08 - i * 0.14) / 0.12)), leave = Math.min(1, Math.max(0, (p - 0.9) / 0.1));
    const e = arrive * arrive * (3 - 2 * arrive) * (1 - leave);
    const x = from[0] + (hx - from[0]) * e, y = from[1] + (hy + 0.2 - from[1]) * e, z = from[2] + (0.07 - from[2]) * e;
    const turn = e > 0.99 ? Math.PI / 2 * Math.min(1, (p - 0.08 - i * 0.14 - 0.12) / 0.05) : 0, c = Math.cos(turn), sn = Math.sin(turn);
    const glow = e > 0.99 ? 0.25 : -0.25;
    for (let j = 0; j < n; j++) {
      const k = j * 4, o = (off + j) * 4, lx = base[k], lz = base[k + 2];
      d[o] = x + lx * c - lz * sn; d[o + 1] = y + base[k + 1]; d[o + 2] = z + lx * sn + lz * c; d[o + 3] = Math.min(1, base[k + 3] + glow);
    }
  });
}

export function vault() {
  return compose(81, STRUCT, [door(), wheel(), key(0), key(1), key(2)], (x, y) => Math.hypot(x, y));
}
