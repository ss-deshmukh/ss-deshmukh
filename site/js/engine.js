// The WebGL2 renderer: one full-screen triangle for the sky, one gl.POINTS call for every dot.

import { N, STRUCT, FIELD, rng, makeField } from './shapes/kit.js';
import { DOT_VS, DOT_FS, BG_VS, BG_FS } from './shaders.js';
import { PERSON_H, HORIZON_Z, isStacked, sceneCamera } from './scenes.js';
import * as M from './mat4.js';

const KEYS = ['fov', 'size', 'aperture', 'fog', 'dawn', 'person', 'sway', 'turb'];
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}

export function createEngine(canvas, { scenes: SCENES, shapes: SHAPES, debug = false, onLost } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const dots = program(gl, DOT_VS, DOT_FS);
  const bg = program(gl, BG_VS, BG_FS);
  const maxPoint = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLost?.(); });

  // shapes ---------------------------------------------------------------
  const field = makeField();
  const shapes = {};
  const noColor = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, noColor); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(N * 4), gl.STATIC_DRAW);
  let seed = 1;
  for (const [name, make] of Object.entries(SHAPES)) {
    const shape = make();
    const n = shape.count, rand = rng(1000 + seed++ * 31);
    const perm = new Uint16Array(n);
    for (let i = 0; i < n; i++) perm[i] = i;
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    const order = new Float32Array(N);
    for (let i = 0; i < n; i++) order[perm[i]] = shape.order[i];
    const usesField = n === STRUCT;
    if (usesField) order.set(field.order, STRUCT);
    const cpu = new Float32Array(N * 4);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, cpu.byteLength, gl.DYNAMIC_DRAW);
    const orderBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, orderBuf); gl.bufferData(gl.ARRAY_BUFFER, order, gl.STATIC_DRAW);
    // optional per-dot colour (alpha 0 = use the tint), fixed for the shape's life
    let colBuf = noColor;
    if (shape.colors) {
      const col = new Uint8Array(N * 4);
      for (let i = 0; i < n; i++) col.set(shape.colors.subarray(i * 4, i * 4 + 4), perm[i] * 4);
      colBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, colBuf); gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);
    }
    shapes[name] = { name, shape, perm, cpu, buf, orderBuf, colBuf, usesField, stamp: -1 };
    if (debug) console.log(`[dots] ${name}: wants ${Math.round(shape.want)}, gets ${n}, scale ${(n / shape.want).toFixed(2)}`);
  }

  // per-dot randoms
  const rand = rng(7);
  const rnd = new Float32Array(N * 4);
  for (let i = 0; i < rnd.length; i++) rnd[i] = rand();
  const randBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, randBuf); gl.bufferData(gl.ARRAY_BUFFER, rnd, gl.STATIC_DRAW);

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, randBuf);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
  for (const loc of [0, 1, 3, 4, 5]) gl.enableVertexAttribArray(loc);
  const bgVao = gl.createVertexArray();

  let pair = '';
  function bind(from, to) {
    const key = from.name + '>' + to.name;
    if (key === pair) return;
    pair = key;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, from.buf); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, to.buf); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, to.orderBuf); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, from.colBuf); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, to.colBuf); gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, 0, 0);
  }

  let frameNo = 0, fieldStamp = -1;
  function refresh(s, time) {
    if (s.stamp === frameNo) return;
    s.stamp = frameNo;
    s.shape.update(time);
    const { data, count } = s.shape, perm = s.perm, cpu = s.cpu;
    for (let i = 0; i < count; i++) {
      const a = perm[i] * 4, b = i * 4;
      cpu[a] = data[b]; cpu[a + 1] = data[b + 1]; cpu[a + 2] = data[b + 2]; cpu[a + 3] = data[b + 3];
    }
    if (s.usesField) {
      if (fieldStamp !== frameNo) { field.update(time); fieldStamp = frameNo; }
      cpu.set(field.data, STRUCT * 4);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, s.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, cpu);
  }

  // size and cameras -----------------------------------------------------
  let W = 1, H = 1, cssW = 1, cssH = 1, dpr = 1, cams = [], stacked = false;
  const touch = matchMedia('(pointer: coarse)').matches;
  function resize(force) {
    const w = innerWidth, h = innerHeight;
    const heightOnly = w === cssW && Math.abs(h - cssH) < 120;
    if (!force && touch && heightOnly) return;
    cssW = w; cssH = h; dpr = Math.min(devicePixelRatio || 1, 2);
    W = Math.round(canvas.clientWidth * dpr) || Math.round(w * dpr);
    H = Math.round(canvas.clientHeight * dpr) || Math.round(h * dpr);
    canvas.width = W; canvas.height = H;
    stacked = isStacked(w, h);
    const aspect = W / H;
    cams = SCENES.map((s) => sceneCamera(s, aspect, stacked));
  }
  resize(true);

  // frame ----------------------------------------------------------------
  const view = M.create(), proj = M.create(), vp = M.create();
  const eye = [0, 0, 0], target = [0, 0, 0], shift = [0, 0], aura = [0, 0, 0], tmp = [0, 0, 0];
  const cam = { yaw: 0, pitch: 0, dist: 1, fov: 1, size: 0, aperture: 0, fog: 0, dawn: 0, person: 0, sway: 0, turb: 0 };

  function blend(a, b, m) {
    for (let i = 0; i < 3; i++) { target[i] = a.target[i] + (b.target[i] - a.target[i]) * m; aura[i] = a.aura[i] + (b.aura[i] - a.aura[i]) * m; }
    shift[0] = a.shift[0] + (b.shift[0] - a.shift[0]) * m; shift[1] = a.shift[1] + (b.shift[1] - a.shift[1]) * m;
    cam.yaw = a.yaw + (b.yaw - a.yaw) * m; cam.pitch = a.pitch + (b.pitch - a.pitch) * m;
    cam.dist = Math.exp(a.logDist + (b.logDist - a.logDist) * m);
    for (let j = 0; j < KEYS.length; j++) { const k = KEYS[j]; cam[k] = a[k] + (b[k] - a[k]) * m; }
  }

  function render(st) {
    frameNo++;
    const p = Math.min(Math.max(st.p, 0), SCENES.length - 1);
    const i = Math.min(Math.floor(p), SCENES.length - 2), f = p - i;
    const mix = Math.min(Math.max((f - 0.25) / 0.5, 0), 1);
    const A = SCENES[i], B = SCENES[i + 1];
    const from = shapes[A.shape], to = shapes[B.shape], same = from === to;
    if (mix < 1 || same) refresh(from, st.time);
    if (mix > 0 && !same) refresh(to, st.time);
    bind(from, to);

    blend(cams[i], cams[i + 1], smoother(mix));
    if (same) cam.turb = 0;
    const yaw = cam.yaw + Math.sin(st.time * 0.23) * cam.sway - st.pointer[0] * 0.10;
    const pitch = cam.pitch + Math.sin(st.time * 0.17) * cam.sway * 0.4 + st.pointer[1] * 0.05;
    eye[0] = target[0] + cam.dist * Math.sin(yaw) * Math.cos(pitch);
    eye[1] = target[1] + cam.dist * Math.sin(pitch);
    eye[2] = target[2] + cam.dist * Math.cos(yaw) * Math.cos(pitch);
    M.lookAt(view, eye, target);
    M.perspective(proj, cam.fov, W / H, 0.05, 400);
    M.multiply(vp, proj, view);

    const pxPerUnit = (cssH * 0.5 * proj[5]) / cam.dist;
    const alpha = Math.min(Math.max(pxPerUnit / 200, 0.55), 1) * 0.9;

    // horizon: a point far ahead at ground level
    let horizon = -2, vanish = 0;
    if (cam.dawn > 0.001) {
      let fx = target[0] - eye[0], fz = target[2] - eye[2];
      const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      // the hills stand where the road ends, so the procession disappears behind them
      const ahead = fz < -0.2 ? Math.max((eye[2] - HORIZON_Z) / -fz, 10) : 5000;
      M.project(tmp, vp, eye[0] + fx * ahead, 0, eye[2] + fz * ahead);
      if (tmp[2] > 0) { horizon = tmp[1] + shift[1]; vanish = tmp[0] + shift[0]; }
    }
    M.project(tmp, vp, target[0], target[1], target[2]);

    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(bg.p);
    gl.bindVertexArray(bgVao);
    gl.uniform2f(bg.u.uRes, W, H);
    gl.uniform1f(bg.u.uTime, st.time);
    gl.uniform1f(bg.u.uDawn, cam.dawn);
    gl.uniform1f(bg.u.uHorizon, horizon);
    gl.uniform1f(bg.u.uVanishX, vanish);
    gl.uniform2f(bg.u.uAuraPos, tmp[0] + shift[0], tmp[1] + shift[1]);
    gl.uniform3f(bg.u.uAuraCol, aura[0], aura[1], aura[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(dots.p);
    gl.bindVertexArray(vao);
    const u = dots.u;
    gl.uniformMatrix4fv(u.uView, false, view);
    gl.uniformMatrix4fv(u.uProj, false, proj);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform1f(u.uTime, st.time);
    gl.uniform1f(u.uMix, same ? 0 : mix);
    gl.uniform1f(u.uTurb, cam.turb);
    gl.uniform1f(u.uIntro, st.intro);
    gl.uniform1f(u.uReduced, st.reduced ? 1 : 0);
    gl.uniform2f(u.uShift, shift[0], shift[1]);
    gl.uniform1f(u.uSize, cam.size);
    gl.uniform1f(u.uPerson, cam.person);
    gl.uniform1f(u.uPersonH, PERSON_H);
    gl.uniform1f(u.uFocus, cam.dist);
    gl.uniform1f(u.uAperture, cam.aperture);
    gl.uniform1f(u.uFog, cam.fog);
    gl.uniform1f(u.uAlpha, alpha);
    gl.uniform1f(u.uMaxPoint, maxPoint);
    gl.uniform3f(u.uPointer, st.pointer[0], st.pointer[1], st.pointer[2]);
    gl.uniform3f(u.uPulse, st.pulse[0], st.pulse[1], st.pulse[2]);
    gl.drawArrays(gl.POINTS, 0, N);
  }

  return { render, resize, get stacked() { return stacked; }, gl };
}
