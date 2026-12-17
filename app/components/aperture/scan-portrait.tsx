"use client";

import { useEffect, useRef, useState } from "react";
import { ScrollTrigger, gsap } from "@/lib/gsap";
import { useMotionPreference } from "../../motion-provider";
import { cn } from "@/lib/utils";
import { findSecret, type SecretId } from "@/lib/secrets";
import { EYES_EVENT } from "./backtrace";
import { ABOUT_SCAN, aboutAt, aboutRunway, eyeDive, irisPx } from "./about-story";

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

/*
 * Depth scan. A depth map of the photo turns it into a 2.5D surface: the
 * picture parallaxes toward the pointer, and the reveal runs in three beats:
 * a point cloud lit by depth, a scan line that drapes a wireframe over the
 * face, and the photo resolving behind it. Once the photo shows, the pointer
 * is an X-ray lens: underneath is an anatomical skull, spine and upper chest
 * fitted to the pose (public/images/portrait-xray.webp, drawn by
 * scripts/gen-xray.py), with a GPU package on the forehead and copper traces
 * running over the bone, data pulsing out along them.
 *
 * Easter eggs (each one counts toward the site's secrets):
 * - the lens over either eye wakes a spinning three-tomoe Sharingan;
 * - holding the lens still on an eye (or a long press on a phone) turns it
 *   to the Mangekyō and drops the portrait into Tsukuyomi for a second;
 * - a double click (or double tap) X-rays the whole portrait.
 */
const FRAG = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec2 vUv;
uniform sampler2D uImg;
uniform sampler2D uDepth;
uniform sampler2D uXray;
uniform float uProg;
uniform float uTime;
uniform float uAspect;
uniform float uLens;
uniform float uFull;
uniform float uHasX;
uniform float uEye;
uniform float uDive;
uniform float uMange;
uniform float uTsu;
uniform vec2 uLook;
uniform vec2 uRes;
uniform vec2 uMouse;
uniform vec2 uCover;

// the irises in the photo (texture coords) and their radius, image is 900 x 1200
const vec2 EYE_L = vec2(0.3667, 0.4646);
const vec2 EYE_R = vec2(0.5278, 0.4521);
const float IRIS = 0.0158;
// the GPU package on the forehead of the X-ray plate, where the data pulses start
const vec2 PKG = vec2(0.4274, 0.3353);
const float TAU = 6.2831853;
const float LENS = 0.14;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float depthAt(vec2 uv) { return texture2D(uDepth, uv).r; }
// anti-aliased line on the integer level sets of x, about px pixels wide
float iso(float x, float px) {
  float d = abs(fract(x + 0.5) - 0.5) / max(fwidth(x), 1e-4);
  return 1.0 - smoothstep(px * 0.5, px * 0.5 + 1.0, d);
}
vec2 toTex(vec2 uv) { return (uv - 0.5) * uCover * 0.9 + 0.5; }
vec2 parallax(vec2 base) {
  // kept small: a bigger shift tears the background away from the hair edge
  vec2 off = uLook * 0.024;
  vec2 t = base;
  for (int i = 0; i < 6; i++) t = base - off * (depthAt(t) - 0.45);
  return clamp(t, 0.004, 0.996);
}

// a three-tomoe Sharingan, drawn in iris units (1.0 = iris rim)
float tomoe(vec2 p, float a) {
  vec2 c = 0.52 * vec2(cos(a), sin(a));
  float head = 1.0 - smoothstep(0.15, 0.2, length(p - c));
  // the tail trails behind the head along the ring, thinning out
  float phi = atan(p.y, p.x);
  float dphi = mod(phi - a + 3.14159, TAU) - 3.14159;
  float t = clamp(-dphi / 0.95, 0.0, 1.0);
  float w = 0.13 * (1.0 - t);
  float rr = length(p) - (0.52 + 0.1 * t);
  float tail = step(dphi, 0.0) * step(-0.95, dphi) * (1.0 - smoothstep(w - 0.03, w + 0.01, abs(rr)));
  return max(head, tail);
}
// Itachi's Mangekyo: a black core with three curved blades out to the rim
float mangekyo(vec2 p, float a) {
  float r = length(p);
  float k = (atan(p.y, p.x) - a) * 3.0 / TAU - r * 0.62;
  float arm = abs(fract(k) - 0.5);
  float w = 0.044 + 0.175 * sin(clamp(r / 0.94, 0.0, 1.0) * 3.14159);
  float blade = (1.0 - smoothstep(w - 0.025, w + 0.01, arm)) * (1.0 - smoothstep(0.9, 0.95, r));
  float core = 1.0 - smoothstep(0.26, 0.3, r);
  return max(blade, core);
}
// The upper lids cross the irises at different angles. Keep the limbal
// ring beneath them and retain the actual corneal reflections from uImg.
vec4 eyeArt(vec2 tuv, vec2 eye, float spin, float lum) {
  vec2 p = (tuv - eye) * vec2(1.0, 1.3333) / IRIS;
  float r = length(p);
  if (r > 1.03) return vec4(0.0);
  float side = step(0.45, eye.x);
  float lid = p.y + p.x * mix(0.18, 0.04, side);
  float upper = mix(-0.63, -0.78, side) + 0.18 * p.x * p.x;
  float lower = 0.91 - 0.17 * p.x * p.x;
  float aperture = smoothstep(upper, upper + 0.14, lid)
                 * (1.0 - smoothstep(lower - 0.09, lower, lid));
  float phi = atan(p.y, p.x);
  // Radial fibers curve as they approach the collarette. Resolve the
  // fine layer only once the iris fills enough of the viewport.
  float angle = phi + 0.035 * sin(9.0 * phi + r * 5.0);
  float fibers = 0.10 * sin(angle * 37.0 + 3.0 * r)
               + 0.06 * sin(angle * 71.0 - 6.0 * r)
               + 0.05 * sin(angle * 131.0 + 8.0 * r);
  float density = 0.33 + 0.23 * smoothstep(-0.4, 0.65, lid)
                + fibers * smoothstep(0.13, 0.53, uDive);
  density *= 0.58 + 0.42 * smoothstep(upper, upper + 0.48, lid);
  density *= 1.0 - 0.88 * smoothstep(0.74, 0.99, r);
  float macro = smoothstep(0.22, 0.56, uDive);
  float streak = hash(vec2(floor(angle * 83.0), floor(r * 17.0)));
  float crypt = sin(phi * 26.0 + 0.8 * sin(phi * 43.0) + r * 48.0);
  density *= 1.0 + macro * (0.15 * (streak - 0.5) + 0.07 * crypt);
  vec3 iris = vec3(1.0, 0.054, 0.088) * density;
  iris += vec3(0.15, 0.025, 0.008) * exp(-abs(r - 0.38 - fibers * 0.2) * 19.0);
  float tom = max(tomoe(p, spin), max(tomoe(p, spin + TAU / 3.0), tomoe(p, spin + 2.0 * TAU / 3.0)));
  float ring = 1.0 - smoothstep(0.012, 0.04, abs(r - 0.52));
  float pupil = 1.0 - smoothstep(0.22, 0.26, r);
  float marks = mix(max(max(tom, pupil), ring * 0.7), mangekyo(p, spin), uMange);
  vec3 ink = vec3(0.023, 0.009, 0.015);
  vec3 pigment = mix(iris, ink, marks * 0.94);
  // A curved catchlight and a fainter reflection share the original
  // glasses highlight. Keep the corneal surface separate from the iris.
  vec2 light = p - vec2(-0.13, -0.16);
  float arc = abs(length(light) - 0.24);
  float gloss = exp(-arc * arc * 240.0) * (1.0 - smoothstep(-0.2, -0.035, light.y));
  gloss += 0.55 * exp(-165.0 * dot(p + vec2(0.45, 0.15), p + vec2(0.45, 0.15)));
  float surface = smoothstep(0.18, 0.38, uDive) * (1.0 - smoothstep(0.5, 0.73, uDive));
  pigment += vec3(0.74, 0.79, 0.9) * surface * (gloss * 0.58 + 0.07 * exp(-4.0 * dot(light, light)));
  // The lens reflections fall away as we pass through the cornea.
  float glint = smoothstep(0.24, 0.61, lum) * (1.0 - smoothstep(0.3, 0.6, uDive));
  float edge = 1.0 - smoothstep(0.9, 1.02, r);
  return vec4(pigment, aperture * edge * (1.0 - glint));
}

// the X-ray plate: R bone density, G line art, B copper
float bonePx(vec2 tuv) {
  return texture2D(uXray, tuv).r;
}
vec3 xray(vec2 tuv, float body, float lum) {
  vec3 x = texture2D(uXray, tuv).rgb;
  // a radiograph's bone is brightest at its edges (the beam crosses the cortex
  // tangentially, through more bone) and soft inside: compare the density with
  // its neighbourhood, lift where it stands above it, dim the plateau
  vec2 px = vec2(1.0 / 1350.0, 1.0 / 1800.0);
  vec2 r1 = px * 3.0;
  vec2 r2 = px * 7.0;
  float e1 = bonePx(tuv + vec2(r1.x, 0.0));
  float w1 = bonePx(tuv - vec2(r1.x, 0.0));
  float n1 = bonePx(tuv + vec2(0.0, r1.y));
  float s1 = bonePx(tuv - vec2(0.0, r1.y));
  float nearD = (e1 + w1 + n1 + s1) * 0.25;
  float farD = (bonePx(tuv + r2) + bonePx(tuv - r2)
    + bonePx(tuv + vec2(r2.x, -r2.y)) + bonePx(tuv + vec2(-r2.x, r2.y))
    + bonePx(tuv + vec2(r2.x * 1.4, 0.0)) + bonePx(tuv - vec2(r2.x * 1.4, 0.0))
    + bonePx(tuv + vec2(0.0, r2.y * 1.4)) + bonePx(tuv - vec2(0.0, r2.y * 1.4))) * 0.125;
  float rim = clamp(max(x.r - farD, 0.0) * 1.7 + length(vec2(e1 - w1, n1 - s1)) * 0.9 + max(nearD - farD, 0.0) * 0.8, 0.0, 1.0);
  // trabecular grain, only inside bone
  float grain = hash(floor(tuv * vec2(1350.0, 1800.0))) - 0.5;
  float inside = smoothstep(0.05, 0.3, x.r);
  float den = clamp(x.r * 0.62 + rim * 0.5 * inside + grain * 0.07 * inside, 0.0, 1.0);
  // soft tissue: a faint red veil where the body is, air stays black
  vec3 c = vec3(0.012, 0.004, 0.006) + vec3(0.5, 0.08, 0.1) * body * (0.05 + 0.06 * lum);
  // film response: dim crimson for thin bone, warm white only at dense cortex
  vec3 ramp = mix(vec3(0.5, 0.05, 0.08), vec3(0.95, 0.42, 0.38), smoothstep(0.1, 0.45, den));
  ramp = mix(ramp, vec3(1.0, 0.95, 0.92), smoothstep(0.5, 0.9, den));
  c += ramp * den * 1.1;
  // line art: a hairline under the bone, not ink drawn over it
  c += vec3(1.0, 0.86, 0.84) * x.g * 0.17;
  // copper, with data pulsing out from the package (calm: a slow, faint pulse)
  float dist = length((tuv - PKG) * vec2(0.75, 1.0));
  float pulse = pow(0.5 + 0.5 * sin(dist * 70.0 - uTime * 2.6), 14.0);
  c += x.b * (vec3(1.0, 0.48, 0.15) * 0.36 + vec3(1.0, 0.86, 0.6) * pulse * 0.45);
  return c;
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  // Logarithmic optical push. Re-sample the source and shade the iris
  // at the new scale instead of magnifying a rasterized eye decal.
  float zoom = exp2(4.6 * smoothstep(0.0, 0.82, uDive));
  vec2 tuv = EYE_R + (parallax(toTex(uv)) - EYE_R) / zoom;
  float d = depthAt(tuv);
  float body = smoothstep(0.22, 0.34, d);

  // light from the depth gradient, so the mesh reads as a surface
  vec2 e = vec2(1.5 / 900.0, 1.5 / 1200.0);
  vec3 N = normalize(vec3(
    (depthAt(tuv - vec2(e.x, 0.0)) - depthAt(tuv + vec2(e.x, 0.0))) * 9.0,
    (depthAt(tuv - vec2(0.0, e.y)) - depthAt(tuv + vec2(0.0, e.y))) * 9.0,
    1.0));
  vec3 L = normalize(vec3(-uLook * 0.8 + vec2(0.3, -0.4), 0.8));
  float shade = 0.45 + 0.55 * clamp(dot(N, L), 0.0, 1.0);
  // steep depth (silhouettes, the hair edge) crowds the lines into noise: fade them there
  float steep = 1.0 - smoothstep(0.35, 0.9, length(N.xy));

  vec3 tex = texture2D(uImg, tuv).rgb;
  float lum = dot(tex, vec3(0.2126, 0.7152, 0.0722));
  vec3 mono = vec3(lum) * vec3(1.0, 0.9, 0.9);
  mono = mix(mono, mono * vec3(1.4, 0.38, 0.45), smoothstep(0.6, 0.0, lum) * 0.6);
  // settled grade: black and white, with only the saturated red rim light kept crimson
  float redness = smoothstep(0.55, 0.85, (tex.r - max(tex.g, tex.b)) / max(tex.r, 0.02)) * smoothstep(0.08, 0.25, tex.r);
  vec3 bw = mix(vec3(pow(lum, 1.08)) * vec3(1.0, 0.98, 0.98), vec3(0.86, 0.07, 0.1) * (0.3 + tex.r * 1.1), redness);
  // Recover local contrast at phone scale without a larger render target.
  vec2 stepPx = vec2(1.0 / 900.0, 1.0 / 1200.0);
  vec3 around = (texture2D(uImg, tuv + stepPx).rgb + texture2D(uImg, tuv - stepPx).rgb
    + texture2D(uImg, tuv + vec2(stepPx.x, -stepPx.y)).rgb
    + texture2D(uImg, tuv + vec2(-stepPx.x, stepPx.y)).rgb) * 0.25;
  float detail = dot(tex - around, vec3(0.2126, 0.7152, 0.0722));
  bw = clamp(bw * 1.09 + detail * 0.54, 0.0, 1.0);
  vec3 photo = mix(mono, bw, smoothstep(0.76, 0.96, uProg));

  // the scan's wireframe: rows bend over the face and columns bow out with
  // it, a lit node at every vertex, depth contours between
  float bend = d - 0.55;
  vec2 g = vec2((tuv.x - 0.5) * (1.0 - bend * 0.8), tuv.y - bend * 0.3);
  vec2 gq = g * vec2(32.0, 42.67);
  float lines = max(iso(gq.x, 1.0), iso(gq.y, 1.0));
  vec2 fq = abs(fract(gq + 0.5) - 0.5) / max(fwidth(gq), vec2(1e-4));
  float node = 1.0 - smoothstep(1.4, 2.8, length(fq));
  float major = iso(d * 12.0, 1.2);
  float minor = iso(d * 30.0, 0.7) * 0.12 * smoothstep(0.55, 0.7, d);
  float rim = clamp(fwidth(body) * 3.0, 0.0, 1.0);
  float wire = (lines * 0.8 * shade * steep + node * 1.25 * steep) * body;
  float contour = max(major * 0.9, minor) * body * steep;
  float mesh = max(wire, max(contour * 0.85, rim));

  // the point cloud: one dot per cell, sized and lit by its depth
  float cellPx = 7.0 * (uRes.x / 700.0 + 0.4);
  vec2 cell = floor(uv * uRes / cellPx);
  vec2 cc = (cell + 0.5) * cellPx / uRes;
  vec2 cuv = parallax(toTex(cc));
  float cd = depthAt(cuv);
  float cb = smoothstep(0.24, 0.34, cd);
  float r = length(uv * uRes - (cell + 0.5) * cellPx) / cellPx;
  float dots = (1.0 - smoothstep(0.12 + cd * 0.18, 0.2 + cd * 0.18, r)) * cb;
  float twinkle = 0.6 + 0.4 * hash(cell + floor(uTime * 6.0));

  // the sweep: points ahead of it, mesh in a band, the photo behind
  float sp = clamp((uProg - 0.18) / 0.82, 0.0, 1.0);
  float live = step(0.001, sp) * (1.0 - step(0.999, uProg));
  float sweep = sp * 1.35 - 0.12;
  float ahead = smoothstep(sweep - 0.004, sweep + 0.004, uv.y);
  float band = smoothstep(sweep - 0.16, sweep - 0.01, uv.y) * (1.0 - ahead);
  float behind = 1.0 - smoothstep(sweep - 0.2, sweep - 0.1, uv.y);
  // a short afterglow of mesh just behind the band, not over the whole face
  float trail = behind * smoothstep(sweep - 0.36, sweep - 0.16, uv.y) * live;
  float pointsIn = smoothstep(0.0, 0.06, uProg - (1.0 - cd) * 0.16);
  float beam = exp(-pow((uv.y - sweep) * 90.0, 2.0)) * live;
  float glow = exp(-abs(uv.y - sweep) * 18.0) * live;

  // the X-ray lens follows the pointer wherever the photo has resolved
  float ml = length((uv - uMouse) * vec2(uAspect, 1.0));
  float lensIn = max((1.0 - smoothstep(LENS - 0.006, LENS + 0.002, ml)) * uLens, uFull) * behind;
  float ring = exp(-pow((ml - LENS) * 170.0, 2.0)) * uLens * (1.0 - uFull) * behind;
  float ang = atan(uv.y - uMouse.y, (uv.x - uMouse.x) * uAspect);
  float ticks = (1.0 - smoothstep(0.0, 0.02, abs(fract(ang / TAU * 48.0 + 0.5) - 0.5) - 0.05))
    * step(LENS + 0.006, ml) * step(ml, LENS + 0.02) * uLens * (1.0 - uFull) * behind;

  vec3 crimson = vec3(1.0, 0.16, 0.14);
  vec3 white = vec3(0.95, 0.9, 0.88);
  vec3 col = vec3(0.018, 0.01, 0.012);
  col += crimson * dots * twinkle * pointsIn * ahead * (0.35 + 0.65 * cd);
  col += mix(crimson, white, 0.25) * mesh * band * 1.1;
  col = mix(col, photo, behind);
  col += crimson * mesh * trail * 0.3;

  // inside the lens: the plate once it has loaded, the wireframe until then
  vec3 bone = mix(crimson, white, node * 0.55 + major * 0.2);
  vec3 under = uHasX > 0.5 ? xray(tuv, body, lum) : vec3(0.02, 0.008, 0.01) + bone * mesh;
  // a faint raster inside the glass
  under *= 0.94 + 0.06 * sin(uv.y * uRes.y * 1.3);
  col = mix(col, under, lensIn);
  col += crimson * (ring * 0.75 + ticks * 0.6);
  col += white * beam * 0.9 + crimson * glow * 0.35 * (0.4 + body);

  // Tsukuyomi: for a second the world inverts into a red sky
  if (uTsu > 0.001) {
    float l = dot(col, vec3(0.3, 0.59, 0.11));
    vec3 neg = vec3(0.9, 0.04, 0.07) * (1.0 - smoothstep(0.02, 0.55, l)) + vec3(0.03, 0.0, 0.005);
    col = mix(col, neg, uTsu);
  }

  // the eyes wake up when the lens finds them
  if (uEye > 0.001) {
    float spin = 0.38 + uMange * 0.54 + smoothstep(0.0, 0.85, uDive) * 1.36;
    vec4 sl = eyeArt(tuv, EYE_L, spin, lum);
    vec4 sr = eyeArt(tuv, EYE_R, spin, lum);
    vec4 s = sl.a > sr.a ? sl : sr;
    col = mix(col, s.rgb, s.a * uEye);
  }

  // Through the pupil: past the cornea the pupil widens until it is the
  // whole frame, a black aperture rimmed in crimson. The next scene opens
  // inside it (Seams), the same way the hero eye opens onto the moon.
  if (uDive > 0.5) {
    vec2 pp = (tuv - EYE_R) * vec2(1.0, 1.3333) / IRIS;
    float pr = length(pp);
    float open = smoothstep(0.5, 0.86, uDive);
    float R = mix(0.24, 2.8, open * open);
    float hole = 1.0 - smoothstep(R * 0.96, R, pr);
    float lip = exp(-pow((pr - R) / (0.06 * R + 0.01), 2.0)) * open;
    col = mix(col, vec3(0.012, 0.004, 0.007), hole);
    col += vec3(1.0, 0.09, 0.13) * lip * 0.75;
  }

  float vig = smoothstep(1.1, 0.35, length((uv - vec2(0.5, 0.45)) * vec2(1.0, 0.85)));
  col *= mix(0.6, 1.0, vig);
  col += (hash(uv * uRes + fract(uTime) * 91.0) - 0.5) * 0.009;
  gl_FragColor = vec4(col, 1.0);
}`;

const POINTS = "48,912";
const XRAY = "/images/portrait-xray.webp";

/** The irises in the photo, in texture coordinates; matches EYE_L and EYE_R in the shader. */
const EYES: [number, number][] = [
  [0.3667, 0.4646],
  [0.5278, 0.4521],
];
/** Holding the lens still on an eye this long (ms) opens Tsukuyomi; a long press, the shorter one. */
const STARE_MS = 2400;
const PRESS_MS = 1200;
const TSU_MS = 1300;

/**
 * The About portrait as a depth scan (WebGL). The plain <img> underneath is
 * what screen readers, reduced motion, no-JS and no-WebGL visitors get. The
 * reveal is driven by the scroll (and holds the frame on phones), so it cannot be scrolled past.
 */
export function ScanPortrait({
  src,
  depth,
  poster,
  alt,
  className,
}: {
  src: string;
  depth: string;
  /** the still shown without WebGL or motion; defaults to src */
  poster?: string;
  alt: string;
  className?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const zread = useRef<HTMLSpanElement>(null);
  const tapHint = useRef<HTMLParagraphElement>(null);
  const { hydrated, motionEnabled } = useMotionPreference();
  const [near, setNear] = useState(false);

  // Start decoding before the scan enters. A second GL context is expensive
  // on the first paint and unnecessary for readers who stay in the hero.
  useEffect(() => {
    const el = wrap.current;
    if (!el || !hydrated || !motionEnabled || near) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNear(true);
    }, { rootMargin: "90% 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hydrated, motionEnabled, near]);

  useEffect(() => {
    const el = wrap.current;
    const cv = canvas.current;
    if (!hydrated || !el || !cv) return;
    const hide = () => {
      cv.style.visibility = "hidden";
      if (hud.current) hud.current.style.visibility = "hidden";
    };
    if (!motionEnabled) return hide();
    if (!near) return;
    cv.style.visibility = "";
    if (hud.current) hud.current.style.visibility = "";
    const gl = cv.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl || !gl.getExtension("OES_standard_derivatives")) return hide();

    const compile = (type: number, source: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return hide();
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const U = {
      prog: u("uProg"),
      time: u("uTime"),
      aspect: u("uAspect"),
      lens: u("uLens"),
      full: u("uFull"),
      hasX: u("uHasX"),
      eye: u("uEye"),
      dive: u("uDive"),
      mange: u("uMange"),
      tsu: u("uTsu"),
      look: u("uLook"),
      res: u("uRes"),
      mouse: u("uMouse"),
      cover: u("uCover"),
    };
    gl.uniform1i(u("uImg"), 0);
    gl.uniform1i(u("uDepth"), 1);
    gl.uniform1i(u("uXray"), 2);

    const state = {
      prog: 0,
      lens: 0,
      full: 0,
      eye: 0,
      mange: 0,
      tsu: 0,
      lx: 0,
      ly: 0,
      tx: 0,
      ty: 0,
      mx: 0.5,
      my: 0.4,
    };
    const egg = { full: false };
    const fine = matchMedia("(pointer: fine)").matches;
    let imgW = 3;
    let imgH = 4;
    let ready = false;
    let hasX = 0;
    let visible = false;
    let raf = 0;
    let lastMove = -1e9;
    let over = false;
    let depthPx: Uint8ClampedArray | null = null;
    // the stare: where the lens settled on an eye, and since when
    let stareAt = -1;
    let stareX = 0;
    let stareY = 0;
    // a long press on an eye (touch): when it started
    let pressAt = -1;
    let pressEye = false;
    let tsuAt = -1e9;
    // the About backtrace has reached #0: the eyes answer with the Mangekyō
    let woken = false;
    const t0 = performance.now();

    const cover = () => {
      const ca = cv.width / cv.height;
      const ia = imgW / imgH;
      return ca > ia ? [1, ia / ca] : [ca / ia, 1];
    };

    // is this point (canvas uv) over either eye? (compared on screen)
    const onEye = (x: number, y: number, radius = 0.13) => {
      const [cx, cy] = cover();
      const aspect = cv.width / cv.height;
      return EYES.some(([ex, ey]) => {
        const ux = (ex - 0.5) / (cx * 0.9) + 0.5;
        const uy = (ey - 0.5) / (cy * 0.9) + 0.5;
        return Math.hypot((ux - x) * aspect, uy - y) < radius;
      });
    };

    const readout = (now: number) => {
      if (!status.current || !zread.current) return;
      const p = state.prog;
      status.current.textContent =
        now - tsuAt < TSU_MS
          ? "TSUKUYOMI · 72 HRS"
          : p <= 0
            ? "STANDBY"
            : p < 1
              ? "SCANNING"
              : egg.full
                ? "FULL BODY X-RAY"
                : state.eye > 0.5
                  ? woken && state.mange > 0.5
                    ? "MANGEKYŌ"
                    : "SHARINGAN"
                  : over && state.lens > 0.5
                    ? "X-RAY"
                    : "LOCKED";
      if (tapHint.current) tapHint.current.style.opacity = p >= 1 && !egg.full ? "1" : "0";
      if (depthPx && (over || now - lastMove < 1500)) {
        const ix = Math.min(89, Math.max(0, Math.round(state.mx * 89)));
        const iy = Math.min(119, Math.max(0, Math.round(state.my * 119)));
        zread.current.textContent = (depthPx[(iy * 90 + ix) * 4] / 255).toFixed(3);
      }
    };

    // each secret is reported once per visit (findSecret reads storage)
    const told = new Set<SecretId>();
    const tell = (id: SecretId) => {
      if (told.has(id)) return;
      told.add(id);
      findSecret(id);
    };
    const tsukuyomi = (now: number) => {
      if (now - tsuAt < TSU_MS + 400) return;
      tsuAt = now;
      tell("tsukuyomi");
    };

    const portrait = el.closest<HTMLElement>("[data-portrait]");
    const draw = (now: number) => {
      if (!ready) return;
      const s = (now - t0) / 1000;
      // on touch, or when the pointer rests, the head drifts on its own
      if (now - lastMove > 1500) {
        state.tx = Math.sin(s * 0.45) * 0.5;
        state.ty = Math.sin(s * 0.31) * 0.25;
      }
      state.lx += (state.tx - state.lx) * 0.06;
      state.ly += (state.ty - state.ly) * 0.06;
      const shown = state.prog >= 0.3;
      const locked = state.prog >= 1;
      state.lens += ((over && shown && !egg.full ? 1 : 0) - state.lens) * 0.14;
      state.full += ((egg.full && locked ? 1 : 0) - state.full) * 0.08;

      // the eyes: the lens on an eye (or a press held on one) wakes the Sharingan
      const lensEye = over && shown && !egg.full && onEye(state.mx, state.my);
      const pressing = pressAt > 0 && pressEye && now - pressAt > 450;
      const eyeOn = locked && (lensEye || pressing || woken || now - tsuAt < TSU_MS);
      state.eye += ((eyeOn ? 1 : 0) - state.eye) * 0.12;
      // only the visitor's own look counts as finding the Sharingan
      if (state.eye > 0.6 && (lensEye || pressing)) tell("sharingan");
      // hold the gaze: a still lens on an eye, or a long press, opens Tsukuyomi
      if (lensEye && locked) {
        if (stareAt < 0 || Math.hypot(state.mx - stareX, state.my - stareY) > 0.03) {
          stareAt = now;
          stareX = state.mx;
          stareY = state.my;
        } else if (now - stareAt > STARE_MS) {
          tsukuyomi(now);
          stareAt = now + 4000;
        }
      } else stareAt = -1;
      if (pressing && locked && now - pressAt > PRESS_MS) {
        tsukuyomi(now);
        pressAt = -1;
      }
      const since = now - tsuAt;
      const tsuOn = since < TSU_MS ? Math.min(1, since / 140) * Math.min(1, (TSU_MS - since) / 420) : 0;
      state.tsu += (tsuOn - state.tsu) * 0.35;
      state.mange += ((since < TSU_MS + 900 || (woken && locked) ? 1 : 0) - state.mange) * 0.12;

      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform1f(U.prog, state.prog);
      gl.uniform1f(U.time, s);
      gl.uniform1f(U.aspect, cv.width / cv.height);
      const dive = portrait ? eyeDive.get(portrait) ?? 0 : 0;
      const steady = 1 - Math.min(1, dive * 5);
      gl.uniform1f(U.dive, dive);
      gl.uniform1f(U.lens, state.lens * steady);
      gl.uniform1f(U.full, state.full);
      gl.uniform1f(U.hasX, hasX);
      gl.uniform1f(U.eye, Math.max(state.eye, 1 - steady));
      gl.uniform1f(U.mange, Math.max(state.mange, 1 - steady));
      gl.uniform1f(U.tsu, state.tsu);
      gl.uniform2f(U.look, fine ? state.lx * steady : 0, fine ? state.ly * steady : 0);
      gl.uniform2f(U.res, cv.width, cv.height);
      gl.uniform2f(U.mouse, state.mx, state.my);
      const [cx, cy] = cover();
      gl.uniform2f(U.cover, cx, cy);
      if (portrait) irisPx.set(portrait, (0.0158 / (cx * 0.9)) * cv.clientWidth);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      readout(now);
    };
    const loop = (now: number) => {
      draw(now);
      raf = visible ? requestAnimationFrame(loop) : 0;
    };

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(el.clientWidth * dpr));
      cv.height = Math.max(1, Math.round(el.clientHeight * dpr));
      if (visible) draw(performance.now());
    };

    const load = (url: string) => {
      const im = new Image();
      im.src = url;
      return im.decode().then(() => im);
    };
    const upload = (unit: number, im: HTMLImageElement) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    let cancelled = false;
    Promise.all([load(src), load(depth)])
      .then(([photo, dmap]) => {
        if (cancelled) return;
        upload(0, photo);
        upload(1, dmap);
        imgW = photo.naturalWidth;
        imgH = photo.naturalHeight;
        // a small copy of the depth map for the Z readout
        const oc = document.createElement("canvas");
        oc.width = 90;
        oc.height = 120;
        const ox = oc.getContext("2d");
        if (ox) {
          ox.drawImage(dmap, 0, 0, 90, 120);
          depthPx = ox.getImageData(0, 0, 90, 120).data;
        }
        ready = true;
        size();
        // the X-ray plate comes second: the scan doesn't wait for it
        return load(XRAY).then((xr) => {
          if (cancelled) return;
          upload(2, xr);
          hasX = 1;
        }, () => undefined);
      })
      .catch(hide);

    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    });
    io.observe(el);

    // The scan is driven by the scroll, so it cannot be scrolled past: the
    // points gather as the frame comes in, then on phones the frame holds in
    // place while the scan line sweeps it, and lets go once the photo resolves.
    // Wide screens have room to see it whole, so the sweep runs as it rises
    // into view and has resolved by the time the frame is centered.
    const frame = (el.closest("figure") as HTMLElement | null) ?? el;
    const GATHER = 0.16;
    const mm = gsap.matchMedia();
    const scrubs = (pin: boolean) => {
      const holdAt = () =>
        pin && frame.offsetHeight < window.innerHeight - 120
          ? "center 52%"
          : pin
            ? "top 84px"
            : "top 88%";
      const gather = gsap.fromTo(
        state,
        { prog: 0 },
        {
          prog: GATHER,
          ease: "none",
          scrollTrigger: {
            trigger: frame,
            start: "top bottom",
            end: holdAt,
            scrub: 0.4,
            invalidateOnRefresh: true,
            refreshPriority: 1,
          },
        }
      );
      const sweep = gsap.fromTo(
        state,
        { prog: GATHER },
        {
          prog: 1,
          ease: "none",
          immediateRender: false,
          scrollTrigger: {
            trigger: frame,
            start: holdAt,
            // wide screens: finish while the frame is still in full view (it used to
            // run until the frame was leaving, so it sat half scanned on screen)
            end: () => (pin ? `+=${Math.round(window.innerHeight * 0.9)}` : "center 62%"),
            pin,
            scrub: 0.5,
            invalidateOnRefresh: true,
            // created after sections below it, so it must measure first
            refreshPriority: 1,
          },
        }
      );
      return () => {
        gather.scrollTrigger?.kill();
        gather.kill();
        sweep.scrollTrigger?.kill(true);
        sweep.kill();
      };
    };
    // inside the pinned About scene the scan is the scene's first beat: the
    // points gather as the scene rises, the sweep runs once it holds
    const about = aboutRunway(frame);
    const inScene = (r: HTMLElement) => {
      const gather = gsap.fromTo(
        state,
        { prog: 0 },
        {
          prog: GATHER,
          ease: "none",
          scrollTrigger: { trigger: r, start: "top bottom", end: "top top", scrub: true, invalidateOnRefresh: true },
        }
      );
      const sweep = gsap.fromTo(
        state,
        { prog: GATHER },
        {
          prog: 1,
          ease: "none",
          immediateRender: false,
          scrollTrigger: {
            trigger: r,
            start: "top top",
            end: aboutAt(r, ABOUT_SCAN[1]),
            scrub: true,
            invalidateOnRefresh: true,
          },
        }
      );
      return () => {
        gather.scrollTrigger?.kill();
        gather.kill();
        sweep.scrollTrigger?.kill();
        sweep.kill();
      };
    };
    if (about) mm.add("all", () => inScene(about));
    else {
      mm.add("(max-width: 1023px)", () => scrubs(true));
      mm.add("(min-width: 1024px)", () => scrubs(false));
    }
    if (!about) ScrollTrigger.refresh();

    const local = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as const;
    };
    const move = (e: PointerEvent) => {
      const [x, y] = local(e);
      state.tx = Math.max(-0.8, Math.min(0.8, (x - 0.5) * 2));
      state.ty = Math.max(-0.6, Math.min(0.6, (y - 0.45) * 2));
      state.mx = x;
      state.my = y;
      lastMove = performance.now();
      over = fine || e.pointerType === "mouse";
      // a press that wanders off is a scroll, not a stare
      if (pressAt > 0 && !onEye(x, y, 0.16)) pressAt = -1;
    };
    const leave = () => {
      lastMove = -1e9;
      over = false;
      pressAt = -1;
    };
    // a long press on an eye (phones have no hover to aim the lens with)
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      const [x, y] = local(e);
      pressEye = onEye(x, y, 0.12);
      pressAt = pressEye ? performance.now() : -1;
    };
    // double click, or two taps close together, X-rays the whole portrait
    let lastTap = -1e9;
    const up = (e: PointerEvent) => {
      pressAt = -1;
      if (state.prog < 1 || (e.pointerType === "mouse" && e.button !== 0)) return;
      const now = performance.now();
      if (now - lastTap < 320) {
        egg.full = !egg.full;
        if (egg.full) tell("fullbody");
        lastTap = -1e9;
      } else lastTap = now;
    };
    const menu = (e: Event) => {
      if (pressEye) e.preventDefault();
    };
    const wake = (e: Event) => {
      woken = Boolean((e as CustomEvent<boolean>).detail);
    };
    window.addEventListener(EYES_EVENT, wake);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointercancel", leave);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("contextmenu", menu);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mm.revert();
      window.removeEventListener(EYES_EVENT, wake);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointercancel", leave);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("contextmenu", menu);
    };
  }, [hydrated, motionEnabled, near, src, depth]);

  return (
    <div ref={wrap} className={cn("relative touch-pan-y overflow-hidden bg-obsidian select-none [-webkit-touch-callout:none]", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={poster ?? src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
      <div
        ref={hud}
        aria-hidden
        className="pointer-events-none absolute inset-3.5 font-mono text-[10.5px] leading-normal tracking-[0.04em] text-ink/60"
      >
        <i className="absolute top-0 left-0 size-3.5 border-t border-l border-ember/70" />
        <i className="absolute top-0 right-0 size-3.5 border-t border-r border-ember/70" />
        <i className="absolute bottom-0 left-0 size-3.5 border-b border-l border-ember/70" />
        <i className="absolute right-0 bottom-0 size-3.5 border-r border-b border-ember/70" />
        <p className="absolute top-5 left-5">
          DEPTH SCAN
          <br />
          <span ref={status}>STANDBY</span>
        </p>
        <p className="absolute right-5 bottom-5 text-right">
          <span>{POINTS}</span> PTS
          <br />Z{" "}
          <span ref={zread} className="text-ember-text">
            0.000
          </span>
        </p>
        {/* phones have no hover lens: tell them the double tap is there */}
        <p
          ref={tapHint}
          className="absolute bottom-5 left-5 hidden opacity-0 transition-opacity duration-700 pointer-coarse:block"
        >
          DOUBLE-TAP · X-RAY
        </p>
      </div>
    </div>
  );
}
