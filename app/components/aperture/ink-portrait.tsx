"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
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
 * Ink bleed. A noise field rises from the bottom of the frame; wherever it is
 * below uProgress the photo shows, and a thin crimson edge burns along the
 * front, pulling the picture with it. uColor lifts the crimson grade to the
 * real colors on hover; uMouse drifts the photo a few pixels toward the cursor.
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
  float n = fbm(uv * vec2(3.2, 4.0) + vec2(0.0, uTime * 0.04));
  float field = (1.0 - uv.y) * 0.62 + n * 0.5;
  float p = uProgress * 1.25 - 0.08;
  float shown = 1.0 - smoothstep(p - 0.035, p, field);
  float edge = (1.0 - smoothstep(0.0, 0.05, abs(field - p))) * step(0.001, uProgress) * step(uProgress, 0.999);

  // object-cover into the frame, a slight zoom that settles as the ink spreads
  vec2 tuv = (uv - 0.5) * uCover * (1.0 - 0.06 * shown * (1.0 - uProgress) - 0.035) + 0.5;
  tuv += uMouse * 0.012;
  tuv += (n - 0.5) * 0.035 * edge;
  tuv.y = 1.0 - tuv.y;
  vec3 tex = texture2D(uTex, tuv).rgb;

  float lum = dot(tex, vec3(0.2126, 0.7152, 0.0722));
  vec3 graded = vec3(lum) * vec3(1.0, 0.9, 0.92) * 0.92;
  graded = mix(graded, graded * vec3(1.35, 0.42, 0.48), smoothstep(0.55, 0.0, lum) * 0.55);
  vec3 photo = mix(graded, tex, uColor);

  vec3 ink = vec3(0.02, 0.012, 0.014) + vec3(0.09, 0.006, 0.016) * smoothstep(0.35, 0.8, n);
  vec3 col = mix(ink, photo, shown);
  col += vec3(0.94, 0.16, 0.24) * edge * 1.15;
  gl_FragColor = vec4(col, 1.0);
}`;

/**
 * A photo revealed by crimson ink bleeding up through the frame as it scrolls
 * into view (WebGL). The real <img> underneath is what screen readers,
 * reduced motion, no-JS and no-WebGL visitors get, with the same grade in CSS.
 */
export function InkPortrait({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { hydrated, motionEnabled } = useMotionPreference();

  useEffect(() => {
    const el = wrap.current;
    const cv = canvas.current;
    if (!hydrated || !el || !cv) return;
    if (!motionEnabled) {
      cv.style.visibility = "hidden";
      return;
    }
    const gl = cv.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl) {
      cv.style.visibility = "hidden";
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
      cv.style.visibility = "hidden";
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

    const state = { progress: 0, color: 0, mx: 0, my: 0, tx: 0, ty: 0 };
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
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const loop = () => {
      draw();
      raf = visible ? requestAnimationFrame(loop) : 0;
    };

    const size = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(r.width * dpr));
      cv.height = Math.max(1, Math.round(r.height * dpr));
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
      .catch(() => {
        cv.style.visibility = "hidden";
      });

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
    const reveal = gsap.to(state, { progress: 1, duration: 2.8, ease: "power2.inOut", paused: true });
    const seen = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) reveal.delay(reveal.progress() === 0 ? 0.2 : 0).play();
        else if (reveal.progress() < 1) reveal.pause();
      },
      { threshold: 0.5 },
    );
    seen.observe(el);

    const enter = () => gsap.to(state, { color: 1, duration: 0.8, ease: "power2.out", overwrite: "auto" });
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
    <div ref={wrap} className={cn("group/portrait relative overflow-hidden bg-obsidian", className)}>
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
  );
}
