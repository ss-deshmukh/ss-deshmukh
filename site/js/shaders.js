// GLSL sources. One program for the dots, one for the background.

export const DOT_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aFrom;
layout(location = 1) in vec4 aTo;
layout(location = 2) in vec4 aRand;
layout(location = 3) in float aOrder;
layout(location = 4) in vec4 aFromCol;
layout(location = 5) in vec4 aToCol;

uniform mat4 uView, uProj;
uniform vec2 uRes;
uniform float uDpr, uTime, uMix, uTurb, uIntro, uReduced;
uniform vec2 uShift;
uniform float uSize, uPerson, uPersonH;
uniform float uFocus, uAperture, uFog, uAlpha, uMaxPoint;
uniform vec3 uPointer;
uniform vec3 uPulse;

out vec3 vColor;
out float vAlpha, vPerson, vStride, vFlag, vSoft;

const vec3 IVORY = vec3(1.0, 0.93, 0.80);
const vec3 SAFFRON = vec3(1.0, 0.56, 0.14);

vec3 flow(vec3 p, float t) {
  return vec3(
    sin(p.y * 1.7 + t) + sin(p.z * 2.3 - t * 0.7),
    sin(p.z * 1.9 + t * 0.8) + sin(p.x * 2.1 + t * 0.6),
    sin(p.x * 1.6 - t * 0.9) + sin(p.y * 2.7 + t * 0.5)) * 0.5;
}

vec3 tintColor(float w) {
  if (w > 1.0) return SAFFRON * (2.0 - w);
  return mix(IVORY, SAFFRON, max(w, 0.0)) * (1.0 + min(w, 0.0));
}

void main() {
  float delay = mix(aRand.x, aOrder, 0.7);
  float t = clamp(uMix * 1.6 - delay * 0.6, 0.0, 1.0);
  float e = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  float travel = 0.0;
  float fade = 1.0;
  vec3 p;

  if (uReduced > 0.5) {
    // reduced motion: no flying; each dot swaps shape at its own moment, a dissolve
    e = step(aRand.x * 0.98 + 0.01, uMix);
    p = mix(aFrom.xyz, aTo.xyz, e);
    fade = 1.0 - 0.35 * sin(uMix * 3.14159265);
  } else {
    travel = sin(e * 3.14159265) * uTurb;
    p = mix(aFrom.xyz, aTo.xyz, e);
    float ang = travel * (aRand.y - 0.5) * 1.4;
    float c = cos(ang), s = sin(ang);
    p.xz = mat2(c, -s, s, c) * p.xz;
    p += flow(p * 0.8 + aRand.yzw * 6.2831, uTime * 0.35) * (travel * 0.55);
    p += flow(p * 2.0 + aRand.zwx * 6.2831, uTime * 0.6) * 0.004;
    float it = clamp(uIntro * 1.5 - aRand.z * 0.5, 0.0, 1.0);
    it = 1.0 - pow(1.0 - it, 3.0);
    p = mix((aRand.yzw - 0.5) * vec3(16.0, 10.0, 12.0), p, it);
    fade = smoothstep(0.0, 0.4, it);
    travel = max(travel, (1.0 - it) * 0.8);
  }

  vec4 mv = uView * vec4(p, 1.0);
  vec4 clip = uProj * mv;
  clip.xy += uShift * clip.w;
  float depth = max(-mv.z, 0.001);
  float aspect = uRes.x / uRes.y;
  vec2 ndc = clip.xy / clip.w;

  vec2 d = ndc - uPointer.xy; d.x *= aspect;
  float dl = length(d) + 1e-4;
  vec2 dir = d / dl; dir.x /= aspect;
  clip.xy += dir * exp(-dl * dl * 22.0) * 0.07 * uPointer.z * clip.w;

  if (uPulse.z >= 0.0) {
    vec2 q = ndc - uPulse.xy; q.x *= aspect;
    float ql = length(q) + 1e-4;
    float ring = exp(-pow((ql - uPulse.z * 1.1) * 7.0, 2.0)) * exp(-uPulse.z * 2.2);
    vec2 qd = q / ql; qd.x /= aspect;
    clip.xy += qd * ring * 0.06 * clip.w;
  }

  float pxPerUnit = uRes.y * 0.5 * uProj[1][1] / depth;
  float coc = abs(depth - uFocus) * uAperture + travel * (0.2 + 0.6 * aRand.y);
  float corePx = uSize * (0.75 + 0.5 * aRand.w) * pxPerUnit * (1.0 + coc * 2.0);
  float alpha = uAlpha * fade / (1.0 + coc * coc * 4.0);
  float minPx = 1.6 * uDpr;
  alpha *= clamp(corePx / minPx, 0.3, 1.0);
  float spritePx = max(corePx, minPx) * 2.4;

  float tint = mix(aFrom.w, aTo.w, e);
  float figPx = uPersonH * (0.85 + 0.3 * aRand.w) * pxPerUnit;
  vPerson = uPerson * smoothstep(5.0, 9.0, figPx / uDpr);
  float size = mix(spritePx, figPx, vPerson);
  clip.y += vPerson * (size / uRes.y) * clip.w;

  alpha *= exp(-depth * uFog) * smoothstep(0.5, 1.5, depth);
  alpha *= 0.85 + 0.15 * sin(uTime * (0.6 + aRand.x * 1.8) + aRand.w * 40.0);

  gl_Position = clip;
  gl_PointSize = min(size, uMaxPoint);
  // a shape may give a dot its own colour; alpha 0 keeps the ivory/saffron tint
  vec3 cFrom = mix(tintColor(aFrom.w), aFromCol.rgb, aFromCol.a);
  vec3 cTo = mix(tintColor(aTo.w), aToCol.rgb, aToCol.a);
  vColor = mix(tintColor(tint), mix(cFrom, cTo, e), step(0.001, aFromCol.a + aToCol.a));
  vAlpha = alpha;
  vSoft = clamp(coc * 1.5, 0.0, 1.0);
  vStride = uTime * 5.0 + aRand.x * 6.2831;
  vFlag = step(0.5, tint) * uPerson;
}
`;

export const DOT_FS = `#version 300 es
precision highp float;

in vec3 vColor;
in float vAlpha, vPerson, vStride, vFlag, vSoft;
out vec4 outColor;

float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}

void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  q.y = -q.y;
  float r = length(q);

  // a crisp disc that softens as it falls out of focus
  float core = smoothstep(0.46, 0.34 - 0.30 * vSoft, r) * (1.0 - 0.35 * vSoft);
  float halo = exp(-r * r * 6.0) * 0.30 * (1.0 - smoothstep(0.85, 1.0, r));
  float a = max(core, halo);
  vec3 col = vColor;

  if (vPerson > 0.01) {
    float sw = sin(vStride) * 0.16;
    float dHead = length(q - vec2(0.0, 0.66)) - 0.15;
    float dBody = seg(q, vec2(0.0, 0.36), vec2(0.0, -0.08)) - 0.13;
    float dLegA = seg(q, vec2(0.0, -0.10), vec2(sw, -0.92)) - 0.065;
    float dLegB = seg(q, vec2(0.0, -0.10), vec2(-sw, -0.92)) - 0.065;
    float fig = smoothstep(0.04, -0.04, min(min(dHead, dBody), min(dLegA, dLegB)));

    float flag = 0.0;
    if (vFlag > 0.5) {
      float pole = smoothstep(0.035, 0.0, seg(q, vec2(0.24, -0.05), vec2(0.24, 0.98))) * 0.6;
      float fx = (q.x - 0.24) / 0.6;
      float pennant = step(0.0, fx) * step(fx, 1.0) * step(abs(q.y - 0.80), 0.17 * (1.0 - fx));
      flag = max(pole, pennant);
    }

    vec3 figCol = mix(vec3(1.0, 0.93, 0.80), vec3(1.0, 0.56, 0.14), step(fig, flag));
    a = mix(a, max(fig, flag), vPerson);
    col = mix(col, figCol, vPerson);
  }

  outColor = vec4(col * a * vAlpha, 1.0);
}
`;

export const BG_VS = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

export const BG_FS = `#version 300 es
precision highp float;

uniform vec2 uRes;
uniform float uTime, uDawn, uHorizon, uVanishX;
uniform vec2 uAuraPos;
uniform vec3 uAuraCol;
out vec4 outColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(float x) {
  float i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash(vec2(i, 7.0)), hash(vec2(i + 1.0, 7.0)), f);
}
float ridge(float x) { return vnoise(x) * 0.6 + vnoise(x * 2.3 + 4.0) * 0.3 + vnoise(x * 5.1 + 9.0) * 0.1; }

void main() {
  vec2 ndc = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  float aspect = uRes.x / uRes.y;

  vec3 col = mix(vec3(0.035, 0.043, 0.075), vec3(0.020, 0.026, 0.048), smoothstep(-1.0, 1.0, ndc.y));

  vec2 a = ndc - uAuraPos; a.x *= aspect;
  col += uAuraCol * exp(-dot(a, a) * 1.4) * 0.22;

  if (uDawn > 0.001) {
    float y = ndc.y - uHorizon;
    float x = (ndc.x - uVanishX) * aspect;
    float up = max(y, 0.0);
    float wide = exp(-up * 2.6);
    float core = exp(-up * 9.0) * exp(-x * x * 0.35);
    vec3 sky = vec3(0.20, 0.09, 0.26) * wide
             + vec3(0.95, 0.38, 0.12) * core * 0.75
             + vec3(1.00, 0.78, 0.42) * core * core * 0.5;
    vec3 lit = col + sky * uDawn;
    vec3 ground = col * 0.75 + vec3(0.030, 0.016, 0.022) * uDawn;
    float farRidge = uHorizon + 0.020 + 0.050 * ridge(ndc.x * aspect * 1.4 + 3.0);
    float nearRidge = uHorizon - 0.004 + 0.030 * ridge(ndc.x * aspect * 2.6 + 11.0);
    vec3 c = lit;
    c = mix(c, mix(ground, lit, 0.35), smoothstep(0.004, -0.004, ndc.y - farRidge));
    c = mix(c, ground, smoothstep(0.004, -0.004, ndc.y - nearRidge));
    col = mix(col, c, smoothstep(0.0, 0.05, uDawn));
  }

  vec2 v = ndc * vec2(0.7, 0.8);
  col *= 1.0 - 0.28 * dot(v, v);
  col += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.014;
  outColor = vec4(col, 1.0);
}
`;
