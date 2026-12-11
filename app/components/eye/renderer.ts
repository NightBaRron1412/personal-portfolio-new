import { ASCII_FRAG, BLUR_FRAG, BRIGHT_FRAG, COMPOSITE_FRAG, SCENE_FRAG, VERT } from "./glsl";

/** 15 density glyphs (dark to bright) then 4 edge glyphs: | \ - / */
export const GLYPHS = " .,:;=+*coxX#%@" + "|\\-/";

export type EyeFrame = {
  time: number;
  gaze: [number, number];
  open: number;
  squint: number;
  stageA: number;
  stageB: number;
  stageMix: number;
  dive: number;
  glitch: number;
};

export type RendererOptions = {
  /** Glyph cells across the canvas width (before the 6 css px minimum). */
  columns: number;
  bloom: number;
  maxDpr: number;
  maxSize: number;
  fontFamily: string;
};

type Target = { fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number };

const hexToRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/**
 * WebGL2 renderer for the ASCII eye. Owns every GL resource; React only
 * drives it with frames. Throws from the constructor if WebGL2 is missing,
 * so callers can fall back.
 */
export class EyeRenderer {
  private gl: WebGL2RenderingContext;
  private vao: WebGLVertexArrayObject;
  private programs: Record<"scene" | "ascii" | "bright" | "blur" | "composite", WebGLProgram>;
  private uniforms = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private atlas: WebGLTexture;
  private scene?: Target;
  private ascii?: Target;
  private bloomA?: Target;
  private bloomB?: Target;
  private cell: [number, number] = [8, 12];
  private grid: [number, number] = [1, 1];
  private opts: RendererOptions;
  private ember = hexToRgb("#ff4a35");
  private bg = hexToRgb("#06070a");
  lost = false;

  constructor(
    private canvas: HTMLCanvasElement,
    opts: Partial<RendererOptions> = {},
  ) {
    this.opts = { columns: 120, bloom: 0.9, maxDpr: 1.5, maxSize: 2160, fontFamily: "monospace", ...opts };
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    this.vao = gl.createVertexArray()!;
    this.programs = {
      scene: this.program(SCENE_FRAG),
      ascii: this.program(ASCII_FRAG),
      bright: this.program(BRIGHT_FRAG),
      blur: this.program(BLUR_FRAG),
      composite: this.program(COMPOSITE_FRAG),
    };
    this.atlas = this.buildAtlas();
    canvas.addEventListener("webglcontextlost", this.onLost, false);
    this.resize();
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
  };

  setOptions(opts: Partial<RendererOptions>) {
    const fontChanged = opts.fontFamily && opts.fontFamily !== this.opts.fontFamily;
    this.opts = { ...this.opts, ...opts };
    if (fontChanged) {
      this.gl.deleteTexture(this.atlas);
      this.atlas = this.buildAtlas();
    }
    this.resize();
  }

  setColors(ember: string, bg: string) {
    this.ember = hexToRgb(ember);
    this.bg = hexToRgb(bg);
  }

  get gridSize() {
    return this.grid;
  }

  /** Match the drawing buffer to the canvas CSS size (DPR and size capped). */
  resize() {
    const { canvas, gl, opts } = this;
    const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr);
    let w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    let h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    const big = Math.max(w, h);
    if (big > opts.maxSize) {
      const k = opts.maxSize / big;
      w = Math.round(w * k);
      h = Math.round(h * k);
    }
    if (canvas.width !== w || canvas.height !== h || !this.scene) {
      canvas.width = w;
      canvas.height = h;
    }
    const cw = Math.max(Math.round(6 * dpr), Math.round(w / Math.max(20, opts.columns)));
    const ch = Math.round(cw * 1.62);
    this.cell = [cw, ch];
    this.grid = [Math.ceil(w / cw), Math.ceil(h / ch)];

    this.scene = this.target(this.scene, this.grid[0], this.grid[1], gl.NEAREST);
    this.ascii = this.target(this.ascii, w, h, gl.LINEAR);
    const hw = Math.max(1, w >> 1);
    const hh = Math.max(1, h >> 1);
    this.bloomA = this.target(this.bloomA, hw, hh, gl.LINEAR);
    this.bloomB = this.target(this.bloomB, hw, hh, gl.LINEAR);
  }

  render(f: EyeFrame) {
    if (this.lost) return;
    const { gl, programs: P } = this;
    const scene = this.scene!, ascii = this.ascii!, bA = this.bloomA!, bB = this.bloomB!;
    gl.bindVertexArray(this.vao);

    // 1. scene at grid resolution
    this.use(P.scene, scene);
    this.u2(P.scene, "uRes", this.canvas.width, this.canvas.height);
    this.u2(P.scene, "uCell", this.cell[0], this.cell[1]);
    this.u1(P.scene, "uTime", f.time);
    this.u2(P.scene, "uGaze", f.gaze[0], f.gaze[1]);
    this.u1(P.scene, "uOpen", f.open);
    this.u1(P.scene, "uSquint", f.squint);
    this.u1(P.scene, "uStageA", f.stageA);
    this.u1(P.scene, "uStageB", f.stageB);
    this.u1(P.scene, "uStageMix", f.stageMix);
    this.u1(P.scene, "uDive", f.dive);
    const aspect = this.canvas.width / this.canvas.height;
    this.u1(P.scene, "uScale", aspect >= 1 ? Math.min(0.56, 0.38 * aspect) : 0.46);
    gl.uniform3fv(this.loc(P.scene, "uEmber"), this.ember);
    this.draw();

    // 2. ascii at full res
    this.use(P.ascii, ascii);
    this.tex(P.ascii, "uScene", scene.tex, 0);
    this.tex(P.ascii, "uAtlas", this.atlas, 1);
    this.u2(P.ascii, "uCell", this.cell[0], this.cell[1]);
    gl.uniform2i(this.loc(P.ascii, "uGrid"), this.grid[0], this.grid[1]);
    this.u1(P.ascii, "uGlyphs", GLYPHS.length);
    this.u1(P.ascii, "uTime", f.time);
    this.draw();

    // 3-4. bloom
    const bloom = this.opts.bloom > 0;
    if (bloom) {
      this.use(P.bright, bA);
      this.tex(P.bright, "uSrc", ascii.tex, 0);
      this.draw();
      this.use(P.blur, bB);
      this.tex(P.blur, "uSrc", bA.tex, 0);
      this.u2(P.blur, "uDir", 1 / bA.w, 0);
      this.draw();
      this.use(P.blur, bA);
      this.tex(P.blur, "uSrc", bB.tex, 0);
      this.u2(P.blur, "uDir", 0, 1 / bA.h);
      this.draw();
    }

    // 5. composite to screen
    this.use(P.composite, null);
    this.tex(P.composite, "uAscii", ascii.tex, 0);
    this.tex(P.composite, "uBloom", bA.tex, 1);
    this.u1(P.composite, "uBloomAmt", bloom ? this.opts.bloom : 0);
    this.u1(P.composite, "uGlitch", f.glitch);
    this.u1(P.composite, "uTime", f.time);
    gl.uniform3fv(this.loc(P.composite, "uBg"), this.bg);
    this.draw();
  }

  dispose() {
    const { gl } = this;
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    for (const t of [this.scene, this.ascii, this.bloomA, this.bloomB]) {
      if (!t) continue;
      gl.deleteFramebuffer(t.fbo);
      gl.deleteTexture(t.tex);
    }
    for (const p of Object.values(this.programs)) gl.deleteProgram(p);
    gl.deleteTexture(this.atlas);
    gl.deleteVertexArray(this.vao);
  }

  // ── helpers ────────────────────────────────────────────────────────────

  private program(frag: string): WebGLProgram {
    const { gl } = this;
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        gl.deleteShader(s);
        throw new Error(`Eye shader failed to compile: ${log}`);
      }
      return s;
    };
    const p = gl.createProgram()!;
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, frag);
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(`Eye program failed to link: ${gl.getProgramInfoLog(p)}`);
    }
    this.uniforms.set(p, new Map());
    return p;
  }

  private loc(p: WebGLProgram, name: string) {
    const m = this.uniforms.get(p)!;
    if (!m.has(name)) m.set(name, this.gl.getUniformLocation(p, name));
    return m.get(name)!;
  }
  private u1(p: WebGLProgram, n: string, v: number) {
    this.gl.uniform1f(this.loc(p, n), v);
  }
  private u2(p: WebGLProgram, n: string, a: number, b: number) {
    this.gl.uniform2f(this.loc(p, n), a, b);
  }
  private tex(p: WebGLProgram, n: string, t: WebGLTexture, unit: number) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(this.loc(p, n), unit);
  }
  private use(p: WebGLProgram, t: Target | null) {
    const { gl } = this;
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.viewport(0, 0, t ? t.w : this.canvas.width, t ? t.h : this.canvas.height);
  }
  private draw() {
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  private target(old: Target | undefined, w: number, h: number, filter: number): Target {
    const { gl } = this;
    if (old && old.w === w && old.h === h) return old;
    if (old) {
      gl.deleteFramebuffer(old.fbo);
      gl.deleteTexture(old.tex);
    }
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex, w, h };
  }

  /** Draws the glyph row once with the site's mono font and uploads it with mipmaps. */
  private buildAtlas(): WebGLTexture {
    const { gl } = this;
    const gw = 64, gh = 104;
    const c = document.createElement("canvas");
    c.width = gw * GLYPHS.length;
    c.height = gh;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 84px ${this.opts.fontFamily}`;
    [...GLYPHS].forEach((g, i) => ctx.fillText(g, i * gw + gw / 2, gh / 2 + 4));

    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }
}
