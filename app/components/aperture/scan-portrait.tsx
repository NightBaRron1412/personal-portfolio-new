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
 * a point cloud lit by depth, a scan line that leaves a contour mesh wrapping
 * the face, and the photo resolving behind it. Afterwards the pointer is an
 * X-ray lens that shows the mesh underneath.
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
uniform vec2 uLook;
uniform vec2 uRes;
uniform vec2 uMouse;
uniform vec2 uCover;
uniform float uMode;
uniform float uModeK;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float depthAt(vec2 uv) { return texture2D(uDepth, uv).r; }
float iso(float x, float px) {
  float d = abs(fract(x + 0.5) - 0.5) / max(fwidth(x), 1e-4);
  return 1.0 - smoothstep(0.0, px, d);
}
vec2 toTex(vec2 uv) { return (uv - 0.5) * uCover * 0.9 + 0.5; }
vec2 parallax(vec2 base) {
  // kept small: a bigger shift tears the background away from the hair edge
  vec2 off = uLook * 0.024;
  vec2 t = base;
  for (int i = 0; i < 6; i++) t = base - off * (depthAt(t) - 0.45);
  return clamp(t, 0.004, 0.996);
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
  float shade = 0.45 + 0.55 * clamp(dot(N, normalize(vec3(-uLook * 0.8 + vec2(0.3, -0.4), 0.8))), 0.0, 1.0);

  vec3 tex = texture2D(uImg, tuv).rgb;
  float lum = dot(tex, vec3(0.2126, 0.7152, 0.0722));
  vec3 mono = vec3(lum) * vec3(1.0, 0.9, 0.9);
  mono = mix(mono, mono * vec3(1.4, 0.38, 0.45), smoothstep(0.6, 0.0, lum) * 0.6);
  // settled grade: black and white, with only the saturated red rim light kept crimson
  float redness = smoothstep(0.55, 0.85, (tex.r - max(tex.g, tex.b)) / max(tex.r, 0.02)) * smoothstep(0.08, 0.25, tex.r);
  vec3 bw = mix(vec3(pow(lum, 1.08)) * vec3(1.0, 0.98, 0.98), vec3(0.86, 0.07, 0.1) * (0.3 + tex.r * 1.1), redness);
  vec3 photo = mix(mono, bw, smoothstep(0.9, 1.0, uProg));

  // the mesh: a triangulated wireframe draped over the depth, like a photogrammetry
  // solve. Grid rows bulge over the face, columns swing with the surface slope,
  // diagonals split each quad into triangles, and the vertices glow.
  vec2 g = tuv * vec2(38.0, 50.0);
  g.y -= d * 7.5;
  g.x += N.x * 0.9;
  float gx = iso(g.x, 0.9);
  float gy = iso(g.y, 0.9);
  float gd = iso(g.x + g.y, 0.8) * 0.65;
  vec2 gf = abs(fract(g + 0.5) - 0.5) / max(fwidth(g), vec2(1e-4));
  float node = 1.0 - smoothstep(1.2, 2.6, length(gf));
  float contour = iso(d * 30.0, 1.0) * 0.35;
  float edge = clamp(length(vec2(dFdx(body), dFdy(body))) * 3.0, 0.0, 1.0);
  float wire = max(max(gx, gy), gd);
  float mesh = (max(wire * 0.8, contour) + node * 1.1) * body * shade + edge * 0.9;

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

  // the X-ray lens once the scan is done
  float ml = length((uv - uMouse) * vec2(uAspect, 1.0));
  float lensIn = (1.0 - smoothstep(0.15, 0.17, ml)) * uLens;
  float ring = exp(-pow((ml - 0.165) * 160.0, 2.0)) * uLens;

  vec3 crimson = vec3(1.0, 0.16, 0.14);
  vec3 white = vec3(0.95, 0.9, 0.88);
  vec3 col = vec3(0.018, 0.01, 0.012);
  col += crimson * dots * twinkle * pointsIn * ahead * (0.35 + 0.65 * cd);
  col += mix(crimson, white, 0.25) * mesh * band * 1.1;
  col = mix(col, photo, behind * (1.0 - lensIn * 0.82));
  col += crimson * mesh * behind * (1.0 - smoothstep(0.85, 1.0, uProg)) * 0.35;
  col += crimson * (mesh * 0.95 + dots * 0.4) * lensIn;
  col += crimson * ring * 0.7;
  col += white * beam * 0.9 + crimson * glow * 0.35 * (0.4 + body);
  float vig = smoothstep(1.1, 0.35, length((uv - vec2(0.5, 0.45)) * vec2(1.0, 0.85)));
  col *= mix(0.6, 1.0, vig);
  // hidden modes, only once the scan has locked: 1 Z-buffer, 2 thermal, 3 wireframe
  vec3 alt = col;
  if (uMode < 1.5) {
    float z = smoothstep(0.3, 0.95, d);
    alt = mix(vec3(0.02, 0.0, 0.006), vec3(1.0, 0.88, 0.88), z * z) * body;
    alt += crimson * iso(d * 30.0, 1.0) * body * 0.45;
  } else if (uMode < 2.5) {
    float t = clamp((smoothstep(0.3, 0.95, d) * 0.75 + lum * 0.35) * body + sin(uTime * 2.0 + uv.y * 9.0) * 0.03, 0.0, 1.0);
    alt = mix(vec3(0.02, 0.0, 0.03), vec3(0.55, 0.02, 0.08), smoothstep(0.1, 0.45, t));
    alt = mix(alt, vec3(1.0, 0.25, 0.08), smoothstep(0.45, 0.75, t));
    alt = mix(alt, vec3(1.0, 0.92, 0.65), smoothstep(0.75, 1.0, t));
  } else {
    alt = vec3(0.012, 0.006, 0.008) + crimson * (wire * 0.85 * body * shade + edge) + white * node * body * 0.9;
  }
  col = mix(col, alt, uModeK);
  col += (hash(uv * uRes + fract(uTime) * 91.0) - 0.5) * 0.028;
  gl_FragColor = vec4(col, 1.0);
}`;

const POINTS = 48912;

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
      look: u("uLook"),
      res: u("uRes"),
      mouse: u("uMouse"),
      cover: u("uCover"),
      mode: u("uMode"),
      modeK: u("uModeK"),
    };
    gl.uniform1i(u("uImg"), 0);
    gl.uniform1i(u("uDepth"), 1);

    const state = { prog: 0, lens: 0, lx: 0, ly: 0, tx: 0, ty: 0, mx: 0.5, my: 0.4, modeK: 0 };
    // easter eggs (once LOCKED): hold Shift over the photo for the raw Z-buffer,
    // triple-click it for a GPU thermal map, type "rocm" for the bare wireframe
    let mode = 0;
    let shown = 1;
    const MODES = ["", "Z-BUFFER", "THERMAL · HIP", "WIREFRAME"];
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

    const readout = (now: number) => {
      if (!status.current || !points.current || !zread.current) return;
      const p = state.prog;
      status.current.textContent =
        p <= 0
          ? "STANDBY"
          : p < 1
            ? `SCANNING ${String(Math.round(p * 100)).padStart(3, "0")}%`
            : mode
              ? MODES[mode]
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
      state.lens += ((over && state.prog >= 1 && !mode ? 1 : 0) - state.lens) * 0.1;
      if (mode) shown = mode;
      state.modeK += ((mode && state.prog >= 1 ? 1 : 0) - state.modeK) * 0.12;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform1f(U.prog, state.prog);
      gl.uniform1f(U.time, s);
      gl.uniform1f(U.aspect, cv.width / cv.height);
      gl.uniform1f(U.lens, state.lens);
      gl.uniform2f(U.look, state.lx, state.ly);
      gl.uniform2f(U.res, cv.width, cv.height);
      gl.uniform2f(U.mouse, state.mx, state.my);
      gl.uniform1f(U.mode, shown);
      gl.uniform1f(U.modeK, state.modeK);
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
        console.info(
          "%c[depth scan]%c three hidden modes once it locks: hold Shift over the photo, triple-click it, or type rocm.",
          "color:#ff4658;font-weight:700",
          "color:inherit"
        );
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

    const locked = () => state.prog >= 1;
    const setMode = (m: number) => {
      mode = locked() ? m : 0;
    };
    let typed = "";
    const keydown = (e: KeyboardEvent) => {
      if (e.key === "Shift" && over && !mode) setMode(1);
      if (e.key === "Escape" && mode) setMode(0);
      if (e.key.length === 1) {
        typed = (typed + e.key.toLowerCase()).slice(-4);
        if (typed === "rocm") setMode(mode === 3 ? 0 : 3);
      }
    };
    const keyup = (e: KeyboardEvent) => {
      if (e.key === "Shift" && mode === 1) setMode(0);
    };
    const triple = (e: MouseEvent) => {
      if (e.detail === 3) setMode(mode === 2 ? 0 : 2);
    };
    const leaveMode = () => {
      if (mode === 1) setMode(0);
    };
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    el.addEventListener("click", triple);
    el.addEventListener("pointerleave", leaveMode);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mm.revert();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      el.removeEventListener("click", triple);
      el.removeEventListener("pointerleave", leaveMode);
    };
  }, [hydrated, motionEnabled, src, depth]);

  return (
    <div ref={wrap} className={cn("relative touch-pan-y overflow-hidden bg-obsidian", className)}>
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
