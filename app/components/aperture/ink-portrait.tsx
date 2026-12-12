"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { useMotionPreference } from "../../motion-provider";
import { cn } from "@/lib/utils";
import { drawCrow, drawFeather, loadCrowAtlas, type Crow, type Feather } from "./crow-engine";

/** How far the crows' canvas reaches past the photo on each side, as a share of the photo. */
const OVERHANG = 0.35;

type Bird = {
  x: number;
  y: number;
  /** flight direction once it leaves */
  ax: number;
  ay: number;
  /** reveal progress at which it takes off */
  leave: number;
  size: number;
  hz: number;
  seed: number;
  /** facing while it hovers */
  fx: number;
};

/** Scratch objects the flock is drawn through, so a frame allocates nothing. */
const crow: Crow = {
  x: 0,
  y: 0,
  vx: 1,
  vy: 0,
  size: 1,
  depth: 0,
  alpha: 1,
  phase: 0,
  hz: 4,
  glide: 0,
  gliding: false,
  modeLeft: 0,
  seed: 0,
  age: 0,
};
const feather: Feather = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  rot: 0,
  spin: 0,
  len: 22,
  age: 0,
  life: 1,
  sway: 0,
};

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

/*
 * Ink bleed. A noise field spreads out from the center of the frame (where the
 * first crows leave); wherever it is below uProgress the photo shows, and a
 * thin crimson edge burns along the front, pulling the picture with it. Once
 * the photo is clear, uRipple sends one genjutsu ripple out from the center:
 * a ring that bends the picture and splits its color as it passes. uColor lifts
 * the crimson grade to the real colors on hover; uMouse adds a little depth.
 */
const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform float uProgress;
uniform float uTime;
uniform float uColor;
uniform vec2 uMouse;
uniform vec2 uCover;
uniform float uRipple;
uniform float uAspect;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = vUv;
  vec2 c = (uv - 0.5) * vec2(uAspect, 1.0);
  float d = length(c);
  float n = fbm(uv * vec2(3.2, 4.0) + vec2(0.0, uTime * 0.04));
  float field = d * 1.15 + n * 0.45;
  float p = uProgress * 1.35 - 0.05;
  float shown = 1.0 - smoothstep(p - 0.035, p, field);
  float edge = (1.0 - smoothstep(0.0, 0.05, abs(field - p))) * step(0.001, uProgress) * step(uProgress, 0.999);

  // object-cover into the frame, a slight zoom that settles as the ink spreads
  vec2 tuv = (uv - 0.5) * uCover * (1.0 - 0.06 * shown * (1.0 - uProgress) - 0.035) + 0.5;
  // depth: the middle of the frame (the subject) drifts more than the edges
  tuv += uMouse * (0.006 + 0.012 * (1.0 - smoothstep(0.0, 0.5, d)));
  tuv += (n - 0.5) * 0.035 * edge;
  // genjutsu ripple: a ring that bends and splits the picture on its way out
  float rr = uRipple * 0.95;
  float ring = exp(-pow((d - rr) * 16.0, 2.0)) * step(0.001, uRipple) * (1.0 - uRipple);
  vec2 dir = d > 0.0001 ? c / d : vec2(0.0);
  tuv += dir * ring * 0.028 * vec2(1.0 / uAspect, 1.0);
  vec2 split = dir * ring * 0.012;
  tuv.y = 1.0 - tuv.y;
  split.y = -split.y;
  vec3 tex = vec3(texture2D(uTex, tuv + split).r, texture2D(uTex, tuv).g, texture2D(uTex, tuv - split).b);

  float lum = dot(tex, vec3(0.2126, 0.7152, 0.0722));
  vec3 graded = vec3(lum) * vec3(1.0, 0.9, 0.92) * 0.92;
  graded = mix(graded, graded * vec3(1.35, 0.42, 0.48), smoothstep(0.55, 0.0, lum) * 0.55);
  vec3 photo = mix(graded, tex, uColor);

  vec3 ink = vec3(0.02, 0.012, 0.014) + vec3(0.09, 0.006, 0.016) * smoothstep(0.35, 0.8, n);
  vec3 col = mix(ink, photo, shown);
  col += vec3(0.94, 0.16, 0.24) * edge * 1.15;
  col += vec3(0.9, 0.08, 0.16) * ring * 0.45;
  gl_FragColor = vec4(col, 1.0);
}`;

/**
 * A photo hidden under a murder of crows. As it comes into view the crows take
 * off from the center outward, shedding feathers, while crimson ink bleeds the
 * photo in behind them; one genjutsu ripple seals it (WebGL plus a 2D canvas). The real <img> underneath is what screen readers,
 * reduced motion, no-JS and no-WebGL visitors get, with the same grade in CSS.
 */
export function InkPortrait({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const flight = useRef<HTMLCanvasElement>(null);
  const { hydrated, motionEnabled } = useMotionPreference();

  useEffect(() => {
    const el = wrap.current;
    const cv = canvas.current;
    const fly = flight.current;
    if (!hydrated || !el || !cv) return;
    const hide = () => {
      cv.style.visibility = "hidden";
      if (fly) fly.style.visibility = "hidden";
    };
    if (!motionEnabled) {
      hide();
      return;
    }
    const gl = cv.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl) {
      hide();
      return;
    }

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
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      hide();
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const uProgress = u("uProgress");
    const uTime = u("uTime");
    const uColor = u("uColor");
    const uMouse = u("uMouse");
    const uCover = u("uCover");
    const uRipple = u("uRipple");
    const uAspect = u("uAspect");

    const state = { progress: 0, ripple: 0, color: 0, mx: 0, my: 0, tx: 0, ty: 0 };
    let imgW = 1;
    let imgH = 1;
    let ready = false;
    let visible = false;
    let raf = 0;
    const t0 = performance.now();

    const cover = () => {
      const ca = cv.width / cv.height;
      const ia = imgW / imgH;
      // fraction of the texture visible on each axis
      return ca > ia ? [1, ia / ca] : [ca / ia, 1];
    };

    const draw = () => {
      if (!ready) return;
      state.mx += (state.tx - state.mx) * 0.08;
      state.my += (state.ty - state.my) * 0.08;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform1f(uProgress, state.progress);
      gl.uniform1f(uTime, (performance.now() - t0) / 1000);
      gl.uniform1f(uColor, state.color);
      gl.uniform2f(uMouse, state.mx, state.my);
      const [cx, cy] = cover();
      gl.uniform2f(uCover, cx, cy);
      gl.uniform1f(uRipple, state.ripple);
      gl.uniform1f(uAspect, cv.width / cv.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      drawFlock();
    };
    const loop = () => {
      draw();
      raf = visible ? requestAnimationFrame(loop) : 0;
    };

    // The murder of crows: they cover the photo, then leave from the center
    // outward, each one's flight tied to the same progress as the ink.
    loadCrowAtlas();
    const fctx = fly?.getContext("2d") ?? null;
    let flock: Bird[] = [];
    let fw = 1;
    let fh = 1;
    const buildFlock = (w: number, h: number) => {
      const cols = 6;
      const rows = Math.round((cols * h) / w) + 1;
      const birds: Bird[] = [];
      const maxD = Math.hypot(w / 2, h / 2);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = ((c + 0.5 + (Math.random() - 0.5) * 0.8) / cols) * w;
          const y = ((r + 0.5 + (Math.random() - 0.5) * 0.8) / rows) * h;
          const dx = x - w / 2;
          const dy = y - h / 2;
          const dn = Math.hypot(dx, dy) / maxD;
          const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.8;
          birds.push({
            x,
            y,
            ax: Math.cos(a),
            ay: Math.sin(a) - 0.35,
            leave: 0.1 + dn * 0.55 + Math.random() * 0.06,
            size: (w / cols) * (0.8 + Math.random() * 0.4),
            hz: 3.6 + Math.random() * 1.4,
            seed: Math.random() * 100,
            fx: (Math.random() - 0.5) * 2,
          });
        }
      }
      return birds.sort(() => Math.random() - 0.5);
    };
    function drawFlock() {
      if (!fctx || !fly) return;
      const dpr = fly.width / fw;
      fctx.setTransform(1, 0, 0, 1, 0, 0);
      fctx.clearRect(0, 0, fly.width, fly.height);
      if (state.progress >= 1 || !flock.length) return;
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // the photo sits OVERHANG of its own size inside the flight canvas
      const ox = (fw - fw / (1 + 2 * OVERHANG)) / 2;
      const oy = (fh - fh / (1 + 2 * OVERHANG)) / 2;
      const pw = fw - 2 * ox;
      const reach = pw * 1.6;
      const now = (performance.now() - t0) / 1000;
      for (const b of flock) {
        const t = Math.min(1, Math.max(0, (state.progress - b.leave) / 0.38));
        if (t >= 1) continue;
        const e = t * t;
        const bob = Math.sin(now * 2 + b.seed) * 2 * (1 - t);
        const x = ox + b.x + b.ax * reach * e;
        const y = oy + b.y + b.ay * reach * e + bob;
        crow.x = x;
        crow.y = y;
        crow.vx = t > 0 ? b.ax : b.fx;
        crow.vy = t > 0 ? b.ay * 0.6 : 0;
        crow.size = b.size * (1 + t * 0.9);
        crow.alpha = 1 - Math.max(0, (t - 0.55) / 0.45);
        crow.phase = (now * b.hz + b.seed) * Math.PI * 2 * (t > 0 ? 1.4 : 1);
        crow.glide = 0;
        drawCrow(fctx, crow);
        // two feathers shed as each bird takes off
        if (t > 0) {
          for (let k = 0; k < 2; k++) {
            feather.x = ox + b.x + (k ? 14 : -10) * t * 3 + b.fx * 10;
            feather.y = oy + b.y + 60 * t * (1 + k * 0.5);
            feather.rot = b.seed + t * 4 * (k ? 1 : -1);
            feather.age = t * feather.life;
            feather.sway = b.seed + k;
            drawFeather(fctx, feather);
          }
        }
      }
    }

    const size = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(r.width * dpr));
      cv.height = Math.max(1, Math.round(r.height * dpr));
      if (fly) {
        const fr = fly.getBoundingClientRect();
        if (Math.abs(fr.width - fw) > 1 || !flock.length) flock = buildFlock(r.width, r.height);
        fw = Math.max(1, fr.width);
        fh = Math.max(1, fr.height);
        fly.width = Math.round(fw * dpr);
        fly.height = Math.round(fh * dpr);
      }
      draw();
    };

    const img = new Image();
    img.src = src;
    img
      .decode()
      .then(() => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        imgW = img.naturalWidth;
        imgH = img.naturalHeight;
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

    // The reveal is time-based and only runs while most of the photo is on
    // screen: a fast scroll past pauses it, and it picks up again on return.
    const reveal = gsap
      .timeline({ paused: true })
      .to(state, { progress: 1, duration: 3.4, ease: "power1.inOut" })
      .to(state, { ripple: 1, duration: 1.5, ease: "power2.out" }, ">-0.15");
    const seen = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) reveal.delay(reveal.progress() === 0 ? 0.2 : 0).play();
        else if (reveal.progress() < 1) reveal.pause();
      },
      { threshold: 0.5 }
    );
    seen.observe(el);

    const enter = () =>
      gsap.to(state, { color: 1, duration: 0.8, ease: "power2.out", overwrite: "auto" });
    const leave = () => {
      gsap.to(state, { color: 0, duration: 0.9, ease: "power2.out", overwrite: "auto" });
      state.tx = 0;
      state.ty = 0;
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      state.tx = (e.clientX - r.left) / r.width - 0.5;
      state.ty = -((e.clientY - r.top) / r.height - 0.5);
    };
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointermove", move);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      seen.disconnect();
      reveal.kill();
      gsap.killTweensOf(state);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointermove", move);
    };
  }, [hydrated, motionEnabled, src]);

  return (
    <div ref={wrap} className={cn("group/portrait relative", className)}>
      <div className="absolute inset-0 overflow-hidden rounded-[inherit] bg-obsidian">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover grayscale-[0.9] contrast-[1.05] brightness-[0.9] transition-[filter] duration-700 ease-spring group-hover/portrait:grayscale-0 group-hover/portrait:brightness-100"
        />
        <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
      </div>
      {/* the crows fly past the frame, so their canvas overhangs it on every side */}
      <canvas
        ref={flight}
        aria-hidden
        style={{
          left: `-${OVERHANG * 100}%`,
          top: `-${OVERHANG * 100}%`,
          width: `${100 + OVERHANG * 200}%`,
          height: `${100 + OVERHANG * 200}%`,
        }}
        className="pointer-events-none absolute z-10 [filter:brightness(0.5)_saturate(1.6)_drop-shadow(0_0_4px_rgba(255,40,60,0.45))]"
      />
    </div>
  );
}
