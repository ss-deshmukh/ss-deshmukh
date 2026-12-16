// OpenShore: an OpenGov chamber. Seats in a horseshoe vote in a wave, a tally fills at the front,
// and when the vote passes the treasury in the middle pays out.
import { STRUCT, TAU, Sketch, compose, still, fract } from './kit.js';

const ROWS = 7, R0 = 0.62, DR = 0.11, RISE = 0.045, CYCLE = 9;
const SEATS = [];
for (let row = 0; row < ROWS; row++) {
  const r = R0 + row * DR, count = Math.round((Math.PI * r) / 0.085);
  for (let k = 0; k < count; k++) {
    const u = (k + 0.5) / count, th = Math.PI * (1 - u);   // left to right
    SEATS.push([r * Math.cos(th), row * RISE, -r * Math.sin(th) + 0.15, u]);
  }
}
const S = SEATS.length;
const aye = (seat, round) => fract(Math.sin(seat * 12.9898 + round * 78.233) * 43758.5453) < 0.68;
// how far the voting wave has got (0..1), and whether this round's result is showing
const phase = (t) => { const c = t % CYCLE; return { wave: Math.min(1, Math.max(0, (c - 0.6) / 4.2)), round: Math.floor(t / CYCLE), c }; };

function seats() {
  return {
    want: STRUCT * 0.38,
    make(n, r) {
      const P = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const s = i % S, a = r() * TAU, d = 0.026 * Math.sqrt(r());
        P.set([s, Math.cos(a) * d, Math.sin(a) * d], i * 3);
      }
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          const { wave, round, c } = phase(t), reset = c > CYCLE - 1 ? (c - (CYCLE - 1)) : 0;
          for (let i = 0; i < n; i++) {
            const s = P[i * 3], [x, y, z, u] = SEATS[s], k = (off + i) * 4, voted = u < wave && !reset;
            d[k] = x + P[i * 3 + 1]; d[k + 1] = y + (voted ? 0.02 : 0); d[k + 2] = z + P[i * 3 + 2];
            d[k + 3] = voted ? (aye(s, round) ? 0.85 : -0.62) : -0.3;
          }
        },
      };
    },
  };
}

// the tally at the front: ayes fill from the left, nays from the right
function tally() {
  const X0 = -0.75, X1 = 0.75, Z = 0.55, Y = -0.02;
  return {
    want: STRUCT * 0.14,
    make(n) {
      const cols = Math.round(Math.sqrt(n * 10)), rows = Math.ceil(n / cols);
      const P = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) P.set([((i % cols) + 0.5) / cols, (Math.floor(i / cols) + 0.5) / rows], i * 2);
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          const { wave, round } = phase(t);
          let yes = 0, no = 0;
          for (let s = 0; s < S; s++) if (SEATS[s][3] < wave) aye(s, round) ? yes++ : no++;
          const fy = yes / S, fn = no / S;
          for (let i = 0; i < n; i++) {
            const u = P[i * 2], k = (off + i) * 4;
            d[k] = X0 + (X1 - X0) * u; d[k + 1] = Y; d[k + 2] = Z + 0.09 * P[i * 2 + 1];
            d[k + 3] = u < fy ? 0.8 : u > 1 - fn ? -0.45 : -0.78;
          }
        },
      };
    },
  };
}

// the treasury: a stack of coins in the middle of the floor
function treasury() {
  const s = new Sketch(), c = [0, 0, 0.12];
  for (let k = 0; k < 9; k++) s.circle([c[0], c[1] + k * 0.03, c[2]], 0.15, { plane: 'xz', tint: 0.45, pitch: 0.01 });
  s.disc([c[0], c[1] + 8 * 0.03 + 0.002, c[2]], 0, 0.15, { plane: 'xz', tint: 0.1, pitch: 0.02 });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; s.line([c[0] + 0.15 * Math.cos(a), c[1], c[2] + 0.15 * Math.sin(a)], [c[0] + 0.15 * Math.cos(a), c[1] + 0.24, c[2] + 0.15 * Math.sin(a)], { tint: -0.3 }); }
  // the floor of the chamber: one line under each row
  for (let row = 0; row < ROWS; row++) s.arc([0, row * RISE - 0.012, 0.15], R0 + row * DR + 0.04, Math.PI, TAU, { plane: 'xz', tint: -0.6 });
  return still(s);
}

// once the vote passes, coins leave the treasury for whoever the proposal pays
function payout() {
  return {
    want: STRUCT * 0.08,
    make(n, r) {
      const P = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) P.set([r(), (r() - 0.5) * 0.08, (r() - 0.5) * 0.08], i * 3);
      return {
        local: new Float32Array(n * 4),
        tick(t, d, off) {
          const { c, round } = phase(t);
          let yes = 0;
          for (let s = 0; s < S; s++) if (aye(s, round)) yes++;
          const on = yes / S > 0.5 && c > 5 && c < CYCLE - 0.3, run = (c - 5) / 3.7;
          for (let i = 0; i < n; i++) {
            const k = (off + i) * 4, u = on ? Math.min(1, Math.max(0, run * 1.6 - P[i * 3] * 0.6)) : 0;
            // a hop from the top of the stack, out to the right of the chamber
            d[k] = P[i * 3 + 1] + u * 1.3; d[k + 1] = 0.26 + Math.sin(Math.PI * u) * 0.45 - u * 0.26; d[k + 2] = 0.12 + P[i * 3 + 2] + u * 0.25;
            d[k + 3] = on && u > 0 && u < 1 ? 0.7 : -1;
          }
        },
      };
    },
  };
}

export function assembly() {
  return compose(63, STRUCT, [seats(), tally(), treasury(), payout()], (x, y, z) => -z + y);
}
