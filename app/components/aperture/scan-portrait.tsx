"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger, gsap } from "@/lib/gsap";
import { useMotionPreference } from "../../motion-provider";
import { cn } from "@/lib/utils";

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
 * a point cloud lit by depth, a scan line that leaves a wireframe skeleton
 * draped over the face, and the photo resolving behind it. Afterwards the
 * pointer is an X-ray lens that shows the skeleton underneath.
 *
 * Easter eggs, once the scan has locked:
 * - the lens over either eye wakes a spinning three-tomoe Sharingan;
 * - a double click (or double tap) strips the whole portrait to its wireframe;
 * - the Konami code (up up down down left right left right B A) switches the
 *   photo to a thermal camera.
 */
const FRAG = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec2 vUv;
uniform sampler2D uImg;
uniform sampler2D uDepth;
uniform float uProg;
uniform float uTime;
uniform float uAspect;
uniform float uLens;
uniform float uWire;
uniform float uHeat;
uniform float uEye;
uniform vec2 uLook;
uniform vec2 uRes;
uniform vec2 uMouse;
uniform vec2 uCover;

// the irises in the photo (texture coords) and their radius, image is 900 x 1200
const vec2 EYE_L = vec2(0.3667, 0.4646);
const vec2 EYE_R = vec2(0.5278, 0.4521);
const float IRIS = 0.0158;
const float TAU = 6.2831853;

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
vec4 sharingan(vec2 tuv, vec2 eye, float spin) {
  vec2 p = (tuv - eye) * vec2(1.0, 1.3333) / (IRIS * 1.35);
  float r = length(p);
  if (r > 1.6) return vec4(0.0);
  vec3 iris = mix(vec3(0.95, 0.06, 0.1), vec3(0.45, 0.0, 0.03), smoothstep(0.2, 1.0, r));
  float a = spin;
  float marks = max(tomoe(p, a), max(tomoe(p, a + TAU / 3.0), tomoe(p, a + 2.0 * TAU / 3.0)));
  float ring = 1.0 - smoothstep(0.03, 0.06, abs(r - 0.52));
  float pupil = 1.0 - smoothstep(0.16, 0.2, r);
  float rim = 1.0 - smoothstep(0.05, 0.1, abs(r - 0.96));
  vec3 c = iris;
  c = mix(c, vec3(0.06, 0.0, 0.01), max(max(marks, pupil), max(ring * 0.7, rim)));
  float inside = 1.0 - smoothstep(0.98, 1.04, r);
  float glow = exp(-max(r - 1.0, 0.0) * 4.0) * 0.6;
  return vec4(c * inside + vec3(1.0, 0.1, 0.12) * glow * (1.0 - inside), max(inside, glow * 0.8));
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 tuv = parallax(toTex(uv));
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
  vec3 photo = mix(mono, bw, smoothstep(0.9, 1.0, uProg));
  // thermal: the depth and the light read as heat, black to crimson to white-hot
  float heat = clamp(lum * 0.95 + (d - 0.5) * 0.7 + 0.06, 0.0, 1.0) * body + (1.0 - body) * 0.03;
  vec3 hot = mix(vec3(0.02, 0.0, 0.03), vec3(0.55, 0.0, 0.12), smoothstep(0.0, 0.35, heat));
  hot = mix(hot, vec3(1.0, 0.2, 0.08), smoothstep(0.3, 0.6, heat));
  hot = mix(hot, vec3(1.0, 0.78, 0.25), smoothstep(0.58, 0.8, heat));
  hot = mix(hot, vec3(1.0, 0.98, 0.9), smoothstep(0.8, 0.98, heat));
  photo = mix(photo, hot, uHeat);

  // the skeleton: a triangulated wireframe draped over the depth. Rows bend over
  // the face and columns bow out with it, square cells, one diagonal per cell,
  // and a lit node at every vertex
  float bend = d - 0.55;
  vec2 g = vec2((tuv.x - 0.5) * (1.0 - bend * 0.8), tuv.y - bend * 0.3);
  vec2 gq = g * vec2(32.0, 42.67);
  float lines = max(iso(gq.x, 1.0), iso(gq.y, 1.0));
    vec2 fq = abs(fract(gq + 0.5) - 0.5) / max(fwidth(gq), vec2(1e-4));
  float node = 1.0 - smoothstep(1.4, 2.8, length(fq));
  // depth contours, every twelfth of the range bold, the thirds between them faint
  float major = iso(d * 12.0, 1.2);
  float minor = iso(d * 30.0, 0.7) * 0.12 * smoothstep(0.55, 0.7, d);
  // the outline where the body meets the background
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
  float pointsIn = smoothstep(0.0, 0.06, uProg - (1.0 - cd) * 0.16);
  float beam = exp(-pow((uv.y - sweep) * 90.0, 2.0)) * live;
  float glow = exp(-abs(uv.y - sweep) * 18.0) * live;

  // the X-ray lens once the scan is done, and the full wireframe view
  float ml = length((uv - uMouse) * vec2(uAspect, 1.0));
  float lensIn = max((1.0 - smoothstep(0.15, 0.17, ml)) * uLens, uWire);
  float ring = exp(-pow((ml - 0.165) * 160.0, 2.0)) * uLens * (1.0 - uWire);
  // tick marks around the lens, like a reticle
  float ang = atan(uv.y - uMouse.y, (uv.x - uMouse.x) * uAspect);
  float ticks = (1.0 - smoothstep(0.0, 0.02, abs(fract(ang / TAU * 48.0 + 0.5) - 0.5) - 0.05))
    * step(0.172, ml) * step(ml, 0.186) * uLens * (1.0 - uWire);

  vec3 crimson = vec3(1.0, 0.16, 0.14);
  vec3 white = vec3(0.95, 0.9, 0.88);
  vec3 col = vec3(0.018, 0.01, 0.012);
  col += crimson * dots * twinkle * pointsIn * ahead * (0.35 + 0.65 * cd);
  col += mix(crimson, white, 0.25) * mesh * band * 1.1;
  col = mix(col, photo, behind * (1.0 - lensIn * 0.86));
  col += crimson * mesh * behind * (1.0 - smoothstep(0.85, 1.0, uProg)) * 0.35;
  vec3 bone = mix(crimson, white, node * 0.55 + major * 0.2);
  col += bone * (mesh * 1.05 + dots * 0.1) * lensIn;
  col += crimson * (ring * 0.75 + ticks * 0.6);
  col += white * beam * 0.9 + crimson * glow * 0.35 * (0.4 + body);

  // the eyes wake up when the lens finds them (or the whole face is in wireframe)
  if (uEye > 0.001) {
    float spin = uTime * 2.2;
    vec4 sl = sharingan(tuv, EYE_L, spin);
    vec4 sr = sharingan(tuv, EYE_R, spin + 1.0);
    vec4 s = sl.a > sr.a ? sl : sr;
    col = mix(col, s.rgb, s.a * uEye);
  }

  float vig = smoothstep(1.1, 0.35, length((uv - vec2(0.5, 0.45)) * vec2(1.0, 0.85)));
  col *= mix(0.6, 1.0, vig);
  col += (hash(uv * uRes + fract(uTime) * 91.0) - 0.5) * 0.028;
  gl_FragColor = vec4(col, 1.0);
}`;

const POINTS = 48912;

/** The irises in the photo, in texture coordinates; matches EYE_L and EYE_R in the shader. */
const EYES: [number, number][] = [
  [0.3667, 0.4646],
  [0.5278, 0.4521],
];
const KONAMI = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];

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
  const points = useRef<HTMLSpanElement>(null);
  const zread = useRef<HTMLSpanElement>(null);
  const { hydrated, motionEnabled } = useMotionPreference();

  useEffect(() => {
    const el = wrap.current;
    const cv = canvas.current;
    if (!hydrated || !el || !cv) return;
    const hide = () => {
      cv.style.visibility = "hidden";
      if (hud.current) hud.current.style.visibility = "hidden";
    };
    if (!motionEnabled) return hide();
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
      wire: u("uWire"),
      heat: u("uHeat"),
      eye: u("uEye"),
      look: u("uLook"),
      res: u("uRes"),
      mouse: u("uMouse"),
      cover: u("uCover"),
    };
    gl.uniform1i(u("uImg"), 0);
    gl.uniform1i(u("uDepth"), 1);

    const state = {
      prog: 0,
      lens: 0,
      wire: 0,
      heat: 0,
      eye: 0,
      lx: 0,
      ly: 0,
      tx: 0,
      ty: 0,
      mx: 0.5,
      my: 0.4,
    };
    // the easter eggs, toggled by a double click and the Konami code
    const egg = { wire: false, heat: false };
    const fine = matchMedia("(pointer: fine)").matches;
    let imgW = 3;
    let imgH = 4;
    let ready = false;
    let visible = false;
    let raf = 0;
    let lastMove = -1e9;
    let over = false;
    let depthPx: Uint8ClampedArray | null = null;
    const t0 = performance.now();

    const cover = () => {
      const ca = cv.width / cv.height;
      const ia = imgW / imgH;
      return ca > ia ? [1, ia / ca] : [ca / ia, 1];
    };

    // is the X-ray lens over either eye? (pointer and eyes compared on screen)
    const lensOnEye = () => {
      const [cx, cy] = cover();
      const aspect = cv.width / cv.height;
      return EYES.some(([ex, ey]) => {
        const ux = (ex - 0.5) / (cx * 0.9) + 0.5;
        const uy = (ey - 0.5) / (cy * 0.9) + 0.5;
        return Math.hypot((ux - state.mx) * aspect, uy - state.my) < 0.13;
      });
    };

    const readout = (now: number) => {
      if (!status.current || !points.current || !zread.current) return;
      const p = state.prog;
      status.current.textContent =
        p <= 0
          ? "STANDBY"
          : p < 1
            ? `SCANNING ${String(Math.round(p * 100)).padStart(3, "0")}%`
            : egg.wire
              ? "WIREFRAME"
              : over && state.eye > 0.5
                ? "SHARINGAN"
                : egg.heat
                  ? "THERMAL"
                  : over
                    ? "X-RAY"
                    : "LOCKED";
      points.current.textContent = Math.round(p * POINTS).toLocaleString("en-US");
      if (depthPx && (over || now - lastMove < 1500)) {
        const ix = Math.min(89, Math.max(0, Math.round(state.mx * 89)));
        const iy = Math.min(119, Math.max(0, Math.round(state.my * 119)));
        zread.current.textContent = (depthPx[(iy * 90 + ix) * 4] / 255).toFixed(3);
      }
    };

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
      const locked = state.prog >= 1;
      state.lens += ((over && locked ? 1 : 0) - state.lens) * 0.1;
      state.wire += ((egg.wire && locked ? 1 : 0) - state.wire) * 0.08;
      state.heat += ((egg.heat && locked ? 1 : 0) - state.heat) * 0.08;
      const eyeOn = locked && ((over && lensOnEye()) || egg.wire);
      state.eye += ((eyeOn ? 1 : 0) - state.eye) * 0.12;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform1f(U.prog, state.prog);
      gl.uniform1f(U.time, s);
      gl.uniform1f(U.aspect, cv.width / cv.height);
      gl.uniform1f(U.lens, state.lens);
      gl.uniform1f(U.wire, state.wire);
      gl.uniform1f(U.heat, state.heat);
      gl.uniform1f(U.eye, state.eye);
      gl.uniform2f(U.look, state.lx, state.ly);
      gl.uniform2f(U.res, cv.width, cv.height);
      gl.uniform2f(U.mouse, state.mx, state.my);
      const [cx, cy] = cover();
      gl.uniform2f(U.cover, cx, cy);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      readout(now);
    };
    const loop = (now: number) => {
      draw(now);
      raf = visible ? requestAnimationFrame(loop) : 0;
    };

    const size = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(r.width * dpr));
      cv.height = Math.max(1, Math.round(r.height * dpr));
      draw(performance.now());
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
    mm.add("(max-width: 1023px)", () => scrubs(true));
    mm.add("(min-width: 1024px)", () => scrubs(false));
    ScrollTrigger.refresh();

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      state.tx = Math.max(-0.8, Math.min(0.8, (x - 0.5) * 2));
      state.ty = Math.max(-0.6, Math.min(0.6, (y - 0.45) * 2));
      state.mx = x;
      state.my = y;
      lastMove = performance.now();
      over = fine || e.pointerType === "mouse";
    };
    const leave = () => {
      lastMove = -1e9;
      over = false;
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);

    // double click, or two taps close together, strips the portrait to its wireframe
    let lastTap = -1e9;
    const tap = (e: PointerEvent) => {
      if (state.prog < 1 || (e.pointerType === "mouse" && e.button !== 0)) return;
      const now = performance.now();
      if (now - lastTap < 320) {
        egg.wire = !egg.wire;
        lastTap = -1e9;
      } else lastTap = now;
    };
    el.addEventListener("pointerup", tap);
    // the Konami code, while the portrait is on screen, turns on the thermal camera
    let seq = 0;
    const key = (e: KeyboardEvent) => {
      if (!visible || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      seq = k === KONAMI[seq] ? seq + 1 : k === KONAMI[0] ? 1 : 0;
      if (seq === KONAMI.length) {
        seq = 0;
        if (state.prog >= 1) egg.heat = !egg.heat;
      }
    };
    window.addEventListener("keydown", key);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mm.revert();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerup", tap);
      window.removeEventListener("keydown", key);
    };
  }, [hydrated, motionEnabled, src, depth]);

  return (
    <div ref={wrap} className={cn("relative touch-pan-y overflow-hidden bg-obsidian select-none", className)}>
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
          <span ref={points}>0</span> PTS
          <br />Z{" "}
          <span ref={zread} className="text-ember-text">
            0.000
          </span>
        </p>
      </div>
    </div>
  );
}
