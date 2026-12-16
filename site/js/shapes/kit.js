// Shared constants and the tools every shape is drawn with.
// The one rule: dots are evenly spaced. Strokes step along their length,
// surfaces use regular lattices, only clouds are random.

export const N = 13000;                       // one for every pilgrim fed. Change this line each year.
export const FIELD = Math.round(N * 0.15);
export const STRUCT = N - FIELD;
export const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const fract = (x) => x - Math.floor(x);

// write a point in a plane around a centre
function planar(out, k, c, plane, a, b) {
  if (plane === 'xz') { out[k] = c[0] + a; out[k + 1] = c[1]; out[k + 2] = c[2] + b; }
  else if (plane === 'yz') { out[k] = c[0]; out[k + 1] = c[1] + a; out[k + 2] = c[2] + b; }
  else { out[k] = c[0] + a; out[k + 1] = c[1] + b; out[k + 2] = c[2]; }
}

const dist3 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0));
const v3 = (p) => [p[0], p[1], p[2] || 0];

// pick n indices spread evenly over 0..total-1
const spread = (i, n, total) => Math.min(total - 1, Math.floor(((i + 0.5) * total) / n));

const OUTLINE = { pitch: 0.012, tint: 0 };
const SURFACE = { pitch: 0.03, tint: -0.45 };

export class Sketch {
  constructor() { this.items = []; }

  add(want, gen, opts, defaults) {
    const o = { ...defaults, ...opts };
    this.items.push({ want: Math.max(0, want / (o.pitch ** (defaults === SURFACE ? 2 : 1))), gen, tint: o.tint, color: o.color, jitter: o.jitter ?? 0.003 });
    return this;
  }

  line(a, b, opts) {
    a = v3(a); b = v3(b);
    return this.add(dist3(a, b), (n, out, off) => {
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5) / n, k = (off + j) * 4;
        out[k] = a[0] + (b[0] - a[0]) * u; out[k + 1] = a[1] + (b[1] - a[1]) * u; out[k + 2] = a[2] + (b[2] - a[2]) * u;
      }
    }, opts, OUTLINE);
  }

  path(points, opts = {}) {
    const pts = points.map(v3);
    if (opts.closed) pts.push(pts[0]);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist3(pts[i - 1], pts[i]));
    const total = cum[cum.length - 1];
    return this.add(total, (n, out, off) => {
      let s = 1;
      for (let j = 0; j < n; j++) {
        const d = ((j + 0.5) / n) * total;
        while (s < cum.length - 1 && cum[s] < d) s++;
        const a = pts[s - 1], b = pts[s], seg = cum[s] - cum[s - 1] || 1;
        const u = (d - cum[s - 1]) / seg, k = (off + j) * 4;
        out[k] = a[0] + (b[0] - a[0]) * u; out[k + 1] = a[1] + (b[1] - a[1]) * u; out[k + 2] = a[2] + (b[2] - a[2]) * u;
      }
    }, opts, OUTLINE);
  }

  arc(center, radius, a0, a1, opts = {}) {
    const c = v3(center), plane = opts.plane || 'xy';
    return this.add(Math.abs(a1 - a0) * radius, (n, out, off) => {
      for (let j = 0; j < n; j++) {
        const t = a0 + (a1 - a0) * ((j + 0.5) / n);
        planar(out, (off + j) * 4, c, plane, radius * Math.cos(t), radius * Math.sin(t));
      }
    }, opts, OUTLINE);
  }

  circle(center, radius, opts) { return this.arc(center, radius, 0, TAU, opts); }

  curve(fn, length, opts) {
    return this.add(length, (n, out, off) => {
      for (let j = 0; j < n; j++) {
        const p = fn((j + 0.5) / n), k = (off + j) * 4;
        out[k] = p[0]; out[k + 1] = p[1]; out[k + 2] = p[2] || 0;
      }
    }, opts, OUTLINE);
  }

  disc(center, r0, r1, opts = {}) {
    const c = v3(center), plane = opts.plane || 'xy', skip = opts.skip;
    const at = (j, m) => {
      const rr = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * ((j + 0.5) / m)), t = j * GOLDEN;
      return [rr * Math.cos(t), rr * Math.sin(t)];
    };
    const tmp = new Float32Array(4);
    const keep = (j, m) => {
      if (!skip) return true;
      const [a, b] = at(j, m);
      planar(tmp, 0, c, plane, a, b);
      return !skip(tmp[0], tmp[1], tmp[2]);
    };
    let frac = 1;
    if (skip) { let kept = 0; for (let j = 0; j < 600; j++) kept += keep(j, 600) ? 1 : 0; frac = kept / 600; }
    return this.add(Math.PI * (r1 * r1 - r0 * r0) * frac, (n, out, off) => {
      if (!n) return;
      let m = n, list = [];
      for (let tries = 0; tries < 24; tries++) {
        list = [];
        for (let j = 0; j < m; j++) if (keep(j, m)) list.push(j);
        if (list.length >= n) break;
        m = Math.ceil((m * n) / Math.max(1, list.length) * 1.03) + 1;
      }
      for (let i = 0; i < n; i++) {
        const [a, b] = at(list[spread(i, n, list.length)], m);
        planar(out, (off + i) * 4, c, plane, a, b);
      }
    }, opts, SURFACE);
  }

  quad(origin, u, v, opts) {
    const o = v3(origin); u = v3(u); v = v3(v);
    const lu = Math.hypot(...u), lv = Math.hypot(...v);
    const cx = u[1] * v[2] - u[2] * v[1], cy = u[2] * v[0] - u[0] * v[2], cz = u[0] * v[1] - u[1] * v[0];
    return this.add(Math.hypot(cx, cy, cz), (n, out, off) => {
      if (!n) return;
      const cols = Math.max(1, Math.round(Math.sqrt((n * lu) / lv))), rows = Math.max(1, Math.ceil(n / cols)), total = rows * cols;
      for (let i = 0; i < n; i++) {
        const q = spread(i, n, total), a = ((q % cols) + 0.5) / cols, b = (Math.floor(q / cols) + 0.5) / rows, k = (off + i) * 4;
        out[k] = o[0] + u[0] * a + v[0] * b; out[k + 1] = o[1] + u[1] * a + v[1] * b; out[k + 2] = o[2] + u[2] * a + v[2] * b;
      }
    }, opts, SURFACE);
  }

  ball(center, radius, opts) {
    const c = v3(center);
    return this.add(4 * Math.PI * radius * radius, (n, out, off) => {
      for (let j = 0; j < n; j++) {
        const y = 1 - (2 * (j + 0.5)) / n, r = Math.sqrt(1 - y * y), t = j * GOLDEN, k = (off + j) * 4;
        out[k] = c[0] + radius * r * Math.cos(t); out[k + 1] = c[1] + radius * y; out[k + 2] = c[2] + radius * r * Math.sin(t);
      }
    }, opts, SURFACE);
  }

  tube(fn, length, radius, opts = {}) {
    const pitch = opts.pitch ?? SURFACE.pitch;
    return this.add(TAU * radius * length, (n, out, off) => {
      const lanes = Math.max(3, Math.round((TAU * radius) / pitch));
      let j = 0;
      for (let l = 0; l < lanes; l++) {
        const nl = Math.floor(n / lanes) + (l < n % lanes ? 1 : 0);
        for (let i = 0; i < nl; i++, j++) {
          const u = (i + 0.5) / nl, phi = ((l + (i % 2) * 0.5) / lanes) * TAU;
          writeTube(out, (off + j) * 4, fn, u, radius, phi);
        }
      }
    }, opts, SURFACE);
  }

  // precomputed points (xyz triplets), e.g. from loadPoints(); opts.at offsets, opts.scale scales,
  // opts.rgb gives each source point its own colour (RGB bytes, from loadRGB())
  dots(xyz, opts = {}) {
    const total = xyz.length / 3, sc = opts.scale ?? 1, at = v3(opts.at || [0, 0, 0]);
    const item = { want: opts.want ?? total, tint: opts.tint ?? 0, color: opts.color, rgb: opts.rgb, jitter: opts.jitter ?? 0 };
    item.gen = (n, out, off, rand) => {
      item.pick = new Int32Array(n);
      for (let j = 0; j < n; j++) {
        const q = spread(j, n, total) * 3, k = (off + j) * 4, extra = j >= total ? 0.006 : 0;
        item.pick[j] = q / 3;
        out[k] = at[0] + xyz[q] * sc + (rand() - 0.5) * extra;
        out[k + 1] = at[1] + xyz[q + 1] * sc + (rand() - 0.5) * extra;
        out[k + 2] = at[2] + xyz[q + 2] * sc;
      }
    };
    this.items.push(item);
    return this;
  }

  cloud(fn, want, opts) {
    this.items.push({ want, gen: (n, out, off, rand) => {
      for (let j = 0; j < n; j++) {
        const p = fn(rand), k = (off + j) * 4;
        out[k] = p[0]; out[k + 1] = p[1]; out[k + 2] = p[2];
      }
    }, tint: opts?.tint ?? -0.45, color: opts?.color, jitter: opts?.jitter ?? 0 });
    return this;
  }

  wants() { return this.items.reduce((s, it) => s + it.want, 0); }

  // positions as xyzw (w = tint); out.colors holds RGBA bytes when any item has a colour
  emit(count, rand) {
    const out = new Float32Array(count * 4);
    const col = this.items.some((it) => it.color || it.rgb) ? new Uint8Array(count * 4) : null;
    const counts = split(count, this.items.map((it) => it.want));
    let off = 0;
    this.items.forEach((it, i) => {
      const n = counts[i];
      it.gen(n, out, off, rand);
      for (let j = 0; j < n; j++) {
        const k = (off + j) * 4;
        if (it.jitter) { out[k] += (rand() - 0.5) * 2 * it.jitter; out[k + 1] += (rand() - 0.5) * 2 * it.jitter; out[k + 2] += (rand() - 0.5) * 2 * it.jitter; }
        out[k + 3] = typeof it.tint === 'function' ? it.tint(out[k], out[k + 1], out[k + 2], rand) : it.tint;
        if (col && it.rgb) {
          const q = it.pick[j] * 3;
          col[k] = it.rgb[q]; col[k + 1] = it.rgb[q + 1]; col[k + 2] = it.rgb[q + 2]; col[k + 3] = 255;
        } else if (col && it.color) {
          const c = typeof it.color === 'function' ? it.color(out[k], out[k + 1], out[k + 2], rand) : it.color;
          col[k] = c[0] * 255; col[k + 1] = c[1] * 255; col[k + 2] = c[2] * 255; col[k + 3] = 255;
        }
      }
      off += n;
    });
    out.colors = col;
    return out;
  }
}

// a point on the surface of a tube around fn at parameter u, angle phi
const _a = [0, 0, 0], _b = [0, 0, 0];
export function frameAt(fn, u) {
  const e = 1e-3, p0 = fn(Math.max(0, u - e)), p1 = fn(Math.min(1, u + e));
  let tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = (p1[2] || 0) - (p0[2] || 0);
  const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
  // reference axis: z unless the tangent is close to it
  let rx = 0, ry = 0, rz = 1;
  if (Math.abs(tz) > 0.9) { rx = 0; ry = 1; rz = 0; }
  let nx = ty * rz - tz * ry, ny = tz * rx - tx * rz, nz = tx * ry - ty * rx;
  const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
  _a[0] = nx; _a[1] = ny; _a[2] = nz;
  _b[0] = ty * nz - tz * ny; _b[1] = tz * nx - tx * nz; _b[2] = tx * ny - ty * nx;
  return [_a, _b];
}
function writeTube(out, k, fn, u, radius, phi) {
  const p = fn(u), [a, b] = frameAt(fn, u), c = Math.cos(phi) * radius, s = Math.sin(phi) * radius;
  out[k] = p[0] + a[0] * c + b[0] * s; out[k + 1] = p[1] + a[1] * c + b[1] * s; out[k + 2] = (p[2] || 0) + a[2] * c + b[2] * s;
}

// Point files written by scripts/make-points.py: name.bin is Int16 xyz (value / 8192 = world units),
// name.rgb (logos only) is one RGB byte triple per point.
const loaded = {};
async function bytesOf(file) {
  const url = new URL(`../../assets/data/${file}`, import.meta.url);
  if (url.protocol === 'file:') return Uint8Array.from(await (await import('node:fs/promises')).readFile(url)).buffer;   // Node checks
  return (await fetch(url)).arrayBuffer();
}
export async function loadRGB(name) {
  return (loaded[name + '.rgb'] ??= new Uint8Array(await bytesOf(name + '.rgb')));
}
export const rgbOf = (name) => loaded[name + '.rgb'];
export async function loadPoints(name) {
  if (loaded[name]) return loaded[name];
  const bytes = await bytesOf(name + '.bin');
  const raw = new Int16Array(bytes), pts = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) pts[i] = raw[i] / 8192;
  return (loaded[name] = pts);
}
export const points = (name) => {
  if (!loaded[name]) throw new Error(`points "${name}" not loaded`);
  return loaded[name];
};

// largest remainder split of `count` in proportion to `wants`
export function split(count, wants) {
  const total = wants.reduce((s, w) => s + w, 0) || 1;
  const raw = wants.map((w) => (w / total) * count);
  const out = raw.map(Math.floor);
  let left = count - out.reduce((s, x) => s + x, 0);
  const idx = raw.map((r, i) => [r - out[i], i]).sort((a, b) => b[0] - a[0]);
  for (let i = 0; left > 0; i = (i + 1) % idx.length, left--) out[idx[i][1]]++;
  return out;
}

// Groups ------------------------------------------------------------------
// A group is { want, fixed?, make(count, rand) -> { local, tick? } }.

export const still = (sketch) => ({ want: sketch.wants(), make: (n, r) => { const e = sketch.emit(n, r); return { local: e, colors: e.colors }; } });

// a sketch whose dots are moved each frame from their base positions
export const moving = (sketch, setup) => ({
  want: sketch.wants(),
  make: (n, r) => {
    const base = sketch.emit(n, r);
    return { local: base.slice(), colors: base.colors, tick: setup(base, n, r) };
  },
});

// spin rigidly about an axis parallel to z (or y, or x) through a centre
export const spin = (sketch, center, angle, axis = 'z') => moving(sketch, (base, n) => (t, d, off) => {
  const a = angle(t), c = Math.cos(a), s = Math.sin(a), cx = center[0], cy = center[1], cz = center[2] || 0;
  for (let i = 0; i < n; i++) {
    const k = i * 4, o = (off + i) * 4, x = base[k] - cx, y = base[k + 1] - cy, z = base[k + 2] - cz;
    if (axis === 'z') { d[o] = cx + x * c - y * s; d[o + 1] = cy + x * s + y * c; d[o + 2] = base[k + 2]; }
    else if (axis === 'y') { d[o] = cx + x * c + z * s; d[o + 1] = base[k + 1]; d[o + 2] = cz - x * s + z * c; }
    else { d[o] = base[k]; d[o + 1] = cy + y * c - z * s; d[o + 2] = cz + y * s + z * c; }
  }
});

export function compose(seed, count, groups, orderFn = (x) => x) {
  const fixed = groups.reduce((s, g) => s + (g.fixed ? g.want : 0), 0);
  const free = split(count - fixed, groups.map((g) => (g.fixed ? 0 : g.want)));
  const counts = groups.map((g, i) => (g.fixed ? g.want : free[i]));
  const data = new Float32Array(count * 4);
  const parts = [];
  let off = 0, colors = null;
  groups.forEach((g, gi) => {
    const n = counts[gi];
    const r = g.make(n, rng(seed * 7919 + gi * 104729 + 17));
    data.set(r.local.subarray(0, n * 4), off * 4);
    if (r.colors) { colors ??= new Uint8Array(count * 4); colors.set(r.colors.subarray(0, n * 4), off * 4); }
    if (r.tick) parts.push([r.tick, off, n]);
    off += n;
  });
  const update = (t) => { for (let i = 0; i < parts.length; i++) parts[i][0](t, data, parts[i][1], parts[i][2]); };
  update(0);
  const order = new Float32Array(count);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < count; i++) {
    const v = orderFn(data[i * 4], data[i * 4 + 1], data[i * 4 + 2], i);
    order[i] = v; if (v < lo) lo = v; if (v > hi) hi = v;
  }
  for (let i = 0; i < count; i++) order[i] = (order[i] - lo) / (hi - lo || 1);
  const want = groups.reduce((s, g) => s + g.want, 0);
  return { data, order, update, count, want, colors };
}

// a whole shape (built for n dots) used as one group of another, placed by scale and offset
export const nested = (want, build, scale = 1, at = [0, 0, 0]) => ({
  want,
  make(n) {
    const inner = build(n);
    return {
      local: new Float32Array(n * 4),
      colors: inner.colors,
      tick(t, d, off) {
        inner.update(t);
        const src = inner.data;
        for (let i = 0; i < n; i++) {
          const k = i * 4, o = (off + i) * 4;
          d[o] = at[0] + src[k] * scale; d[o + 1] = at[1] + src[k + 1] * scale; d[o + 2] = at[2] + src[k + 2] * scale; d[o + 3] = src[k + 3];
        }
      },
    };
  },
});

// The shared field: dim dust around every shape, the same in each.
export function makeField(seed = 99) {
  const rand = rng(seed);
  const base = new Float32Array(FIELD * 4), data = new Float32Array(FIELD * 4), order = new Float32Array(FIELD), orb = new Float32Array(FIELD * 3);
  for (let i = 0; i < FIELD; i++) {
    let x, y, z;
    do {
      x = (rand() * 2 - 1) * 5; y = (rand() * 2 - 1) * 3; z = -4 + rand() * 5.5;
    } while ((x / 1.9) ** 2 + (y / 1.3) ** 2 + (z / 1.5) ** 2 < 1);
    base[i * 4] = x; base[i * 4 + 1] = y; base[i * 4 + 2] = z; base[i * 4 + 3] = -0.45 - rand() * 0.3;
    orb[i * 3] = 0.05 + rand() * 0.1; orb[i * 3 + 1] = TAU / (20 + rand() * 20); orb[i * 3 + 2] = rand() * TAU;
    order[i] = rand();
  }
  const update = (t) => {
    for (let i = 0; i < FIELD; i++) {
      const k = i * 4, r = orb[i * 3], a = orb[i * 3 + 1] * t + orb[i * 3 + 2];
      data[k] = base[k] + r * Math.cos(a); data[k + 1] = base[k + 1] + r * 0.6 * Math.sin(a); data[k + 2] = base[k + 2] + r * 0.4 * Math.sin(a * 0.7);
      data[k + 3] = base[k + 3];
    }
  };
  update(0);
  return { data, order, update };
}
