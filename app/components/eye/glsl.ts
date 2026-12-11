/**
 * GLSL (WebGL2 / GLSL ES 3.00) for the Aperture ASCII eye.
 *
 * Original work written for this site. The pipeline is a common technique
 * (scene -> ASCII glyph pass -> bloom -> composite); no third-party shader
 * code is copied, and none of the eye designs reference existing characters.
 *
 * Passes:
 *  1. SCENE   one texel per glyph cell: an analytic eye (lids, sclera, iris,
 *             pupil, stage pattern, reticle halo). Tiny, so it is cheap.
 *  2. ASCII   full res: picks a density or edge glyph per cell from the scene
 *             luminance and gradient, samples the glyph atlas, tints it.
 *  3. BRIGHT  half res: bright pass for bloom.
 *  4. BLUR    half res: separable 9-tap Gaussian, run twice (H then V).
 *  5. COMPOSITE full res: bloom add, glitch band slicing and RGB split,
 *             scanline, vignette, soft tone map, dithering.
 */

export const VERT = /* glsl */ `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = P[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const COMMON = /* glsl */ `
#define PI 3.14159265
#define TAU 6.28318531
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float angDiff(float a, float b) { float d = a - b; return atan(sin(d), cos(d)); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
`;

export const SCENE_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;       // canvas size in px
uniform vec2 uCell;      // glyph cell size in px
uniform float uTime;
uniform vec2 uGaze;      // -1..1, y up
uniform float uOpen;     // eyelid openness 0..1 (blink)
uniform float uSquint;   // 0..1
uniform float uStageA;
uniform float uStageB;
uniform float uStageMix; // 0 = A, 1 = B
uniform float uDive;     // 0..1 push into the pupil
uniform float uScale;    // eye half width in min(res) units
uniform vec3 uEmber;
out vec4 o;
${COMMON}

// Extra iris brightness for each stage. r: 0 at center, 1 at the iris edge.
float stagePattern(float s, float r, float a, float t, float pr) {
  if (s < 0.5) {
    // 1. Embedded: lens rings breathing outward.
    float rings = smoothstep(0.72, 1.0, 0.5 + 0.5 * sin(r * 44.0 - t * 0.8));
    return 0.6 * rings * step(pr, r);
  }
  if (s < 1.5) {
    // 2. Cloud and HPC: three arc segments orbiting like a fan spinning up.
    float v = 0.0;
    for (int k = 0; k < 3; k++) {
      float d = abs(angDiff(a, t * 1.5 + float(k) * 2.0944));
      v = max(v, smoothstep(0.7, 0.42, d) * smoothstep(0.12, 0.05, abs(r - 0.68)));
    }
    float inner = smoothstep(0.03, 0.0, abs(r - 0.47)) * 0.45;
    return v + inner;
  }
  if (s < 2.5) {
    // 3. Research: six curved aperture blade seams.
    float f = fract((a + t * 0.22) / 1.0472 + r * 0.42);
    float seam = smoothstep(0.06, 0.0, min(f, 1.0 - f));
    return 0.95 * seam * step(pr, r) * smoothstep(1.0, 0.9, r);
  }
  // 4. GPU drivers: radial circuit traces with a right-angle jog and pulses.
  float N = 22.0;
  float si = floor((a + PI) / TAU * N);
  float sa = (si + 0.5) / N * TAU - PI;
  float h = hash(vec2(si, 7.0));
  float jog = 0.5 + 0.28 * h;
  float off = (h - 0.5) * 0.18;
  float dirA = r < jog ? sa : sa + off;
  float line = smoothstep(0.03, 0.0, abs(angDiff(a, dirA)) * r);
  float lo = min(sa, sa + off), hi = max(sa, sa + off);
  float jogSeg = smoothstep(0.025, 0.0, abs(r - jog)) * step(lo - 0.01, a) * step(a, hi + 0.01);
  float trace = max(line, jogSeg) * step(pr + 0.04, r) * step(r, 0.93);
  float pulse = smoothstep(0.09, 0.0, abs(r - (pr + (0.93 - pr) * fract(t * 0.45 + h))));
  float node = smoothstep(0.05, 0.0, length(vec2(abs(angDiff(a, sa + off)) * r, r - 0.92)));
  return trace * (0.4 + 1.1 * pulse) + node * 0.9;
}

// Distance-like value for the pupil. Stage 3 is a slowly turning hexagon.
float pupilDist(float s, vec2 q, float t) {
  if (s > 1.5 && s < 2.5) {
    float c = cos(t * 0.22), sn = sin(t * 0.22);
    vec2 h = abs(mat2(c, -sn, sn, c) * q);
    return max(h.x * 0.866 + h.y * 0.5, h.y) * 1.06;
  }
  return length(q);
}

void main() {
  vec2 frag = gl_FragCoord.xy * uCell;
  vec2 p = (frag - 0.5 * uRes) / min(uRes.x, uRes.y) / uScale;

  vec2 c = uGaze * vec2(0.3, 0.14);
  float z = exp(uDive * uDive * 6.0);
  p = c + (p - c) / z;

  float ax = abs(p.x);
  float open = clamp(uOpen * (1.0 - 0.45 * uSquint), 0.0, 1.0);
  float shape = pow(max(0.0, 1.0 - ax * ax), 0.85);
  float up = mix(-0.03, 0.56 * shape, open);
  float lo = mix(-0.05, -0.46 * shape, open);
  float inEye = step(lo, p.y) * step(p.y, up) * step(ax, 1.0);
  float lidDist = min(up - p.y, p.y - lo);

  vec3 col = vec3(0.0);

  // Reticle halo outside the eye: dashed ring plus fine ticks, slowly turning.
  float rr = length(p);
  float ang = atan(p.y, p.x);
  float dash = step(0.45, fract(ang * 18.0 / TAU + uTime * 0.015));
  float ring = smoothstep(0.014, 0.0, abs(rr - 1.16)) * (0.35 + 0.65 * dash);
  float tick = smoothstep(0.03, 0.0, abs(rr - 1.25)) * step(0.86, fract(ang * 48.0 / TAU - uTime * 0.01));
  float lidLine = smoothstep(0.02, 0.0, abs(lidDist)) * step(ax, 1.02) * (1.0 - inEye) * open;
  col += vec3(0.26) * (ring + tick) * (1.0 - inEye) + vec3(0.42) * lidLine;

  if (inEye > 0.5) {
    float ao = smoothstep(0.0, 0.16, lidDist);
    float sph = sqrt(max(0.0, 1.0 - dot(p * vec2(0.85, 1.7), p * vec2(0.85, 1.7)) * 0.55));
    float vein = noise(p * 9.0 + 3.1) * noise(p * 23.0 - 1.7);
    vec3 sclera = vec3(0.2, 0.205, 0.225) * (0.35 + 0.65 * sph) * (0.2 + 0.8 * ao) * (0.75 + 0.5 * vein);

    vec2 q = p - c;
    q.x /= 1.0 - 0.32 * abs(uGaze.x);
    q.y /= 1.0 - 0.22 * abs(uGaze.y);
    float R = 0.5;
    float r = length(q) / R;
    float a = atan(q.y, q.x);

    float pr = 0.34 - 0.1 * uSquint + 0.02 * sin(uTime * 0.7);
    float pat = mix(stagePattern(uStageA, r, a, uTime, pr), stagePattern(uStageB, r, a, uTime, pr), uStageMix);
    float fib = 0.5 + 0.5 * noise(vec2(a * 15.0, r * 5.0 - uTime * 0.06));
    float limbal = smoothstep(0.78, 1.0, r);
    vec3 iris = uEmber * (0.24 + 0.36 * fib) * (1.0 - 0.7 * limbal);
    iris += uEmber * pat * 1.15 + vec3(1.0, 0.85, 0.8) * pat * 0.25;

    float pd = mix(pupilDist(uStageA, q / R, uTime), pupilDist(uStageB, q / R, uTime), uStageMix);
    float pupil = smoothstep(pr + 0.02, pr - 0.015, pd);
    float rim = smoothstep(0.045, 0.0, abs(pd - pr - 0.02)) * (1.0 - pupil);
    iris = mix(iris, vec3(0.0), pupil) + uEmber * rim * 0.7;

    col = mix(sclera, iris, smoothstep(1.0, 0.96, r) * (0.35 + 0.65 * ao));

    vec2 sp = p - (c + vec2(-0.13, 0.11));
    col += vec3(1.0) * smoothstep(0.065, 0.0, length(sp * vec2(1.0, 1.35))) * ao;
  }

  o = vec4(col, 1.0);
}`;

export const ASCII_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uAtlas;
uniform vec2 uCell;
uniform ivec2 uGrid;
uniform float uGlyphs;   // glyphs in the atlas row
uniform float uTime;
out vec4 o;
${COMMON}

float L(ivec2 c) {
  c = clamp(c, ivec2(0), uGrid - 1);
  return luma(texelFetch(uScene, c, 0).rgb);
}

void main() {
  vec2 px = gl_FragCoord.xy;
  ivec2 cell = ivec2(floor(px / uCell));
  vec2 local = fract(px / uCell);
  vec3 c = texelFetch(uScene, cell, 0).rgb;
  float l = luma(c);

  vec2 g = vec2(L(cell + ivec2(1, 0)) - L(cell - ivec2(1, 0)), L(cell + ivec2(0, 1)) - L(cell - ivec2(0, 1)));
  float gm = length(g);

  float idx;
  if (gm > 0.28 && l > 0.07) {
    // Edge glyphs by gradient direction: | \\ - /
    float th = mod(atan(g.y, g.x) + PI / 8.0, PI);
    idx = 15.0 + floor(th / (PI / 4.0));
  } else {
    idx = floor(clamp(l * 1.3, 0.0, 0.999) * 15.0);
  }

  // Sparse dust in the dark, re-rolled twice a second.
  vec2 cf = vec2(cell);
  if (idx < 0.5 && hash(cf + floor(uTime * 2.0)) > 0.993) {
    idx = 1.0;
    c = vec3(0.35);
    l = 0.35;
  }

  float a = texture(uAtlas, vec2((idx + local.x) / uGlyphs, local.y)).r;
  float m = max(max(c.r, c.g), max(c.b, 1e-3));
  vec3 tint = c / m;
  o = vec4(tint * a * (0.4 + 1.0 * l), 1.0);
}`;

export const BRIGHT_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uSrc;
in vec2 vUv;
out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUv).rgb;
  float b = max(max(c.r, c.g), c.b);
  o = vec4(c * smoothstep(0.35, 0.9, b), 1.0);
}`;

export const BLUR_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uDir; // texel step in uv
in vec2 vUv;
out vec4 o;
void main() {
  float w[5] = float[5](0.227, 0.195, 0.122, 0.054, 0.016);
  vec3 s = texture(uSrc, vUv).rgb * w[0];
  for (int i = 1; i < 5; i++) {
    s += texture(uSrc, vUv + uDir * float(i) * 1.5).rgb * w[i];
    s += texture(uSrc, vUv - uDir * float(i) * 1.5).rgb * w[i];
  }
  o = vec4(s, 1.0);
}`;

export const COMPOSITE_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uAscii;
uniform sampler2D uBloom;
uniform float uBloomAmt;
uniform float uGlitch;
uniform float uTime;
uniform vec3 uBg;
in vec2 vUv;
out vec4 o;
${COMMON}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  vec2 uv = vUv;
  if (uGlitch > 0.0) {
    float tt = floor(uTime * 45.0);
    float band = floor(uv.y * 26.0);
    if (hash(vec2(band, tt)) > 0.55) uv.x += (hash(vec2(tt, band)) - 0.5) * 0.09 * uGlitch;
  }
  float split = 0.007 * uGlitch;
  vec3 col = vec3(
    texture(uAscii, uv + vec2(split, 0.0)).r,
    texture(uAscii, uv).g,
    texture(uAscii, uv - vec2(split, 0.0)).b
  );
  col += texture(uBloom, uv).rgb * uBloomAmt;
  col *= 0.965 + 0.035 * sin(gl_FragCoord.y * PI);
  float v = smoothstep(1.25, 0.3, length(vUv - 0.5) * 1.45);
  col *= mix(0.5, 1.0, v);
  col = col / (1.0 + col * 0.22) * 1.12;
  col = max(col, uBg);
  col += (ign(gl_FragCoord.xy) - 0.5) / 255.0;
  o = vec4(col, 1.0);
}`;
