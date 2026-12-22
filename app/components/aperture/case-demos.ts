/**
 * The live figures of the case studies. Each one builds its SVG once and
 * returns a draw(p) that the scroll drives from 0 to 1, so the claim plays out
 * on screen: AMDGPU's new buffer is cleared of old data, OptVerse's sums drift and then lock bit-exact, DeepParse turns raw
 * log lines into templates, VehiPlus sees a car, reads the slowdown and warns
 * within its latency budget. draw(1) is the finished, readable state.
 */
import type { Specimen } from "@/lib/work";

type Draw = (p: number) => void;
export type DemoMount = (svg: SVGSVGElement, state: HTMLElement) => Draw;

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const NS = "http://www.w3.org/2000/svg";
// colors go through style so the light theme's tokens apply as well
const EM = "var(--ap-ember)";
const EMT = "var(--ap-ember-text)";
const INK = "var(--ap-ink)";
const MUT = "var(--ap-ink-muted)";
const LINE = "var(--ap-hairline-strong)";
const PAINT = new Set(["fill", "stroke"]);

function el<K extends keyof SVGElementTagNameMap>(
  parent: Element,
  tag: K,
  attrs: Record<string, string | number>,
  text?: string
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  let style = "";
  for (const [k, v] of Object.entries(attrs)) {
    if (PAINT.has(k) && String(v).startsWith("var(")) style += `${k}:${v};`;
    else e.setAttribute(k, String(v));
  }
  if (style) e.setAttribute("style", style);
  if (text != null) e.textContent = text;
  parent.appendChild(e);
  return e;
}
const paint = (e: Element, k: "fill" | "stroke", v: string) =>
  (e as SVGElement).style.setProperty(k, v);

function setState(state: HTMLElement, strong: string, rest: string) {
  const b = state.firstElementChild as HTMLElement | null;
  const s = state.lastElementChild as HTMLElement | null;
  if (!b || !s) return;
  if (b.textContent !== strong) b.textContent = strong;
  if (s.textContent !== rest) s.textContent = rest;
}

/** Eight OpenMP lanes. Each pair meets at exactly one reduction node. */
const optverse: DemoMount = (svg, state) => {
  const band = el(svg, "g", { fill: "none" });
  const paths = Array.from({ length: 8 }, (_, i) => {
    const x = 54 + i * 76;
    el(svg, "text", { x, y: 46, fill: MUT, "text-anchor": "middle", "font-size": 17 }, `T${i}`);
    return Array.from({ length: 7 }, (_, j) =>
      el(band, "path", {
        stroke: j === 3 ? INK : EM,
        "stroke-width": j === 3 ? 1.8 : 1,
        opacity: j === 3 ? 0.92 : 0.48,
      })
    );
  });
  const runs = ["09", "98", "09", "20", "87"].map((_, i) => {
    const x = 112 + i * 104;
    el(svg, "path", { d: `M320 286 Q320 313 ${x} 339`, fill: "none", stroke: LINE });
    return el(svg, "text", { x, y: 366, "text-anchor": "middle", "font-size": 22, fill: INK });
  });
  const nucleus = el(svg, "circle", { cx: 320, cy: 286, r: 6, fill: INK });
  const ring = el(svg, "circle", { cx: 320, cy: 286, r: 12, fill: "none", stroke: EM });
  const bits = ["09", "98", "09", "20", "87"];
  return (p) => {
    const lock = ss(0.17, 0.82, p);
    paths.forEach((strands, i) => {
      const x = 54 + i * 76;
      const pair = 92 + Math.floor(i / 2) * 152;
      const half = i < 4 ? 168 : 472;
      strands.forEach((path, j) => {
        const k = j - 3;
        const bend = (1 - lock) * Math.sin(i * 5 + 9 * p + k * 0.22) * 102;
        const dx = pair + bend + k * 2;
        const end = half - bend * 0.9 + k * 3;
        path.setAttribute(
          "d",
          `M${x + k * 1.5} 66 C${x + k * 6} 108 ${dx} 96 ${dx} 136 S${end} 176 ${end} 206 C${end} ${269 + k * 6} 320 226 320 286`
        );
      });
    });
    ring.setAttribute("r", String(12 + 15 * lock));
    nucleus.setAttribute("r", String(4 + 4 * lock));
    runs.forEach((run, i) => {
      const matches = i === 0 || i === 2 || p > 0.49 + i * 0.073;
      const text = "…" + (matches ? bits[0] : bits[i]);
      if (run.textContent !== text) run.textContent = text;
      paint(run, "fill", matches ? INK : EMT);
    });
    if (p >= 0.8) setState(state, "Bit-exact", " · five identical results");
    else if (p > 0.25) setState(state, "", "Fixing the reduction order");
    else setState(state, "", "Same inputs, different last digits");
  };
};

/** Route seven events to three templates. Preserve identity along each curve. */
const deepparse: DemoMount = (svg, state) => {
  const inputs = [
    ["CONNECT", "10.0.4.17", 0],
    ["BLOCK", "bf72093", 1],
    ["CONNECT", "10.1.4.62", 0],
    ["LOGIN", "amir", 2],
    ["BLOCK", "0fe32c1", 1],
    ["CONNECT", "10.1.1.40", 0],
    ["LOGIN", "root", 2],
  ] as const;
  const routes = inputs.map(([kind, value, group], i) => {
    const y = 68 + i * 48,
      dest = 118 + group * 96;
    const row = el(svg, "text", { x: 14, y: y + 6, "font-size": 18, fill: INK });
    el(row, "tspan", {}, kind + " ");
    const field = el(row, "tspan", { fill: EMT }, value);
    const d = `M219 ${y} C315 ${y} 320 ${dest} 418 ${dest}`;
    el(svg, "path", { d, stroke: LINE, fill: "none" });
    const line = el(svg, "path", {
      d,
      stroke: EM,
      "stroke-width": 2,
      pathLength: 1,
      "stroke-dasharray": 1,
      fill: "none",
    });
    const tip = el(svg, "circle", { r: 3.5, fill: INK });
    return { field, value, line, tip, y, dest };
  });
  const labels = ["CONNECT <*>", "BLOCK <*>", "LOGIN <*>"].map((text, i) => {
    const y = 118 + i * 96;
    const g = el(svg, "g", {});
    el(g, "text", { x: 438, y: y + 7, fill: INK, "font-size": 21 }, text);
    el(g, "text", { x: 438, y: y + 31, fill: EMT, "font-size": 16 }, i ? "2 events" : "3 events");
    return g;
  });
  return (p) => {
    routes.forEach(({ field, value, line, tip, y, dest }, i) => {
      const a = i * 0.052;
      const t = ss(a, a + 0.58, p);
      const u = 1 - t;
      const text = t > 0.45 ? "<*>" : value;
      if (field.textContent !== text) field.textContent = text;
      line.setAttribute("stroke-dashoffset", String(u));
      tip.setAttribute(
        "cx",
        String(219 * u ** 3 + 945 * u * u * t + 960 * u * t * t + 418 * t ** 3)
      );
      tip.setAttribute("cy", String(y + (dest - y) * (3 * t * t - 2 * t ** 3)));
    });
    labels.forEach((label, i) => {
      const t = ss(0.23 + i * 0.12, 0.63 + i * 0.12, p);
      label.setAttribute("opacity", String(0.23 + 0.77 * t));
      label.setAttribute("transform", `translate(${(1 - t) * 14} 0)`);
    });
    if (p > 0.78) setState(state, "3 templates", " from 7 events");
    else if (p > 0.2) setState(state, "", "Masking the variable fields");
    else setState(state, "", "Reading the event stream");
  };
};

/** Perspective lane markers pass beneath the camera as the leading car slows. */
const vehiplus: DemoMount = (svg, state) => {
  const defs = el(svg, "defs", {});
  const dusk = el(defs, "radialGradient", { id: "road-horizon" });
  el(dusk, "stop", { offset: 0, "stop-color": "#e61938", "stop-opacity": 0.7 });
  el(dusk, "stop", { offset: 1, "stop-color": "#770514", "stop-opacity": 0 });
  el(svg, "ellipse", { cx: 320, cy: 156, rx: 313, ry: 150, fill: "url(#road-horizon)" });
  let skyline = "M0 158";
  for (let i = 0; i < 64; i++) {
    const h = (0.3 + 0.7 * Math.abs(Math.sin(i * 23))) * Math.abs(i - 32) * 2.2;
    skyline += `V${158 - h}h10`;
  }
  el(svg, "path", { d: skyline + "V160H0Z", fill: "#090609" });
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      el(svg, "path", {
        d: `M320 157L${320 + sign * (135 + i * 34)} 391`,
        stroke: i === 6 ? EMT : EM,
        opacity: i === 6 ? 0.8 : 0.13,
      });
    }
  }
  const stripes = Array.from({ length: 12 }, () => el(svg, "path", { fill: MUT }));
  const car = el(svg, "g", {});
  el(car, "path", {
    d: "M-87 22L-91 -10Q-92 -23 -70 -27L-53 -52Q-46 -61 0 -61Q46 -61 53 -52L70 -27Q92 -23 91 -10L87 22L83 26V37H61V29H-61V37H-83V26Z",
    fill: "#09070a",
    stroke: "#ad9298",
    "stroke-width": 1.4,
  });
  el(car, "path", { d: "M-58 -29L-45 -50Q0 -58 45 -50L58 -29Z", fill: "#38161e" });
  el(car, "path", {
    d: "M-83 14Q0 27 83 14M-78 -22Q0 -18 78 -22",
    stroke: "#773443",
    fill: "none",
  });
  const lamps = el(car, "path", {
    d: "M-84 -13L-47 -10L-37 -2L-79 -5ZM84 -13L47 -10L37 -2L79 -5Z",
    fill: EM,
  });
  el(car, "path", { d: "M-72 -10H-47M72 -10H47", stroke: "#fff5f0", "stroke-width": 2 });
  const brackets = el(car, "path", {
    d: "M-108 -53V-76H-82M82 -76H108V-53M-108 30V53H-82M82 53H108V30",
    stroke: EMT,
    fill: "none",
    "stroke-width": 2,
  });
  const warning = el(
    svg,
    "text",
    { x: 320, y: 69, "font-size": 22, "text-anchor": "middle", "letter-spacing": 3, fill: EMT },
    "COLLISION RISK"
  );
  return (p) => {
    stripes.forEach((path, i) => {
      const t = (((i % 6) + p * 2.7) / 6) % 1;
      const a = t * t,
        b = (t + 0.079) ** 2;
      const sign = i < 6 ? -1 : 1;
      path.setAttribute(
        "d",
        `M${320 + sign * 185 * a} ${157 + 230 * a}l${sign * 12 * a} 0L${320 + sign * 197 * b} ${157 + 230 * b}h${-sign * 12 * b}Z`
      );
      path.setAttribute("opacity", String(0.8 * (1 - ss(0.86, 1, t))));
    });
    const near = ss(0.04, 0.9, p);
    car.setAttribute("transform", `translate(320 ${170 + 99 * near}) scale(${0.42 + near * 1.01})`);
    brackets.setAttribute("opacity", String(ss(0.24, 0.45, p)));
    lamps.setAttribute("opacity", String(0.48 + 0.52 * ss(0.4, 0.6, p)));
    warning.setAttribute("opacity", String(ss(0.55, 0.72, p)));
    if (p > 0.66) setState(state, "Brake warning", " · under 100 ms");
    else if (p > 0.31) setState(state, "YOLO", " · vehicle detected");
    else setState(state, "", "Reading OBD-II and the camera");
  };
};

/** A new buffer full of old bytes. The clear sweeps it, then the handshake lands. */
const amdgpu: DemoMount = (svg, state) => {
  const COLS = 14;
  const ROWS = 7;
  // The three handshake fields sit inside the buffer; the bytes are illustrative.
  const fields = [
    { name: "ptrExchange", row: 1, from: 2, to: 9, gap: 3 },
    { name: "head", row: 3, from: 3, to: 6, gap: 2 },
    { name: "tail", row: 5, from: 7, to: 10, gap: 2 },
  ];
  const cells = Array.from({ length: COLS * ROWS }, (_, i) => i).flatMap((i) => {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    // leave room for the field's name to the right of its box
    if (fields.some((f) => f.row === r && c > f.to && c <= f.to + f.gap)) return [];
    const x = 47 + c * 42;
    const y = 44 + r * 34;
    const field = fields.some((f) => f.row === r && c >= f.from && c <= f.to);
    const stale = (((i * 73 + 41) ^ (i * 29)) % 239) + 16;
    const text = el(svg, "text", {
      x,
      y,
      "text-anchor": "middle",
      "font-size": 19,
      fill: field ? EMT : EM,
    });
    return [{ c, field, stale: stale.toString(16).padStart(2, "0"), text }];
  });
  const boxes = fields.map((f) => {
    const label = { x: 47 + f.to * 42 + 28, y: 44 + f.row * 34 - 1, "font-size": 17, fill: INK };
    el(svg, "text", label, f.name);
    return el(svg, "rect", {
      x: 47 + f.from * 42 - 19,
      y: 44 + f.row * 34 - 22,
      width: (f.to - f.from) * 42 + 38,
      height: 30,
      rx: 4,
      fill: "none",
      stroke: EMT,
      "stroke-width": 1.5,
    });
  });
  const beam = el(svg, "path", { d: "M0 14V268", stroke: INK, "stroke-width": 2 });
  // Two GPUs: the link stays broken until the fields they read start at zero.
  const gpu = (x: number, name: string) => {
    el(svg, "rect", { x, y: 312, width: 118, height: 62, rx: 6, fill: "none", stroke: LINE });
    el(svg, "text", { x: x + 59, y: 350, "text-anchor": "middle", "font-size": 20, fill: INK }, name);
  };
  gpu(28, "GPU 0");
  gpu(494, "GPU 1");
  const left = el(svg, "path", { stroke: EM, "stroke-width": 2 });
  const right = el(svg, "path", { stroke: EM, "stroke-width": 2 });
  const gap = el(svg, "path", { d: "M309 332L331 354M331 332L309 354", stroke: EMT, "stroke-width": 2.5 });
  const pulse = el(svg, "circle", { cy: 343, r: 5, fill: INK });
  return (p) => {
    const sweep = ss(0.2, 0.66, p) * (COLS + 1);
    cells.forEach(({ c, field, stale, text }) => {
      const clean = c + 0.5 < sweep;
      const value = clean ? "00" : stale;
      if (text.textContent !== value) text.textContent = value;
      paint(text, "fill", clean ? (field ? INK : MUT) : field ? EMT : EM);
      text.setAttribute("opacity", String(field ? 1 : clean ? 0.42 : 0.72));
    });
    boxes.forEach((box) => paint(box, "stroke", sweep > COLS ? INK : EMT));
    beam.setAttribute("transform", `translate(${26 + sweep * 42} 0)`);
    beam.setAttribute("opacity", String(ss(0.2, 0.24, p) * (1 - ss(0.62, 0.67, p))));
    const join = ss(0.68, 0.8, p);
    left.setAttribute("d", `M146 343H${288 + 32 * join}`);
    right.setAttribute("d", `M494 343H${352 - 32 * join}`);
    gap.setAttribute("opacity", String(1 - join));
    pulse.setAttribute("cx", String(146 + 348 * ss(0.8, 0.98, p)));
    pulse.setAttribute("opacity", String(join * (1 - ss(0.95, 1, p))));
    if (p > 0.78) setState(state, "Clean start", " · the handshake completes");
    else if (p > 0.2) setState(state, "", "VRAM_CLEARED zeroes the new buffer");
    else setState(state, "", "New buffer, old bytes");
  };
};

export const DEMOS: Record<Specimen, DemoMount> = {
  vram: amdgpu,
  matrix: optverse,
  logs: deepparse,
  road: vehiplus,
};

/** What each figure shows, for screen readers (the SVG itself is decorative). */
export const DEMO_LABEL: Record<Specimen, string> = {
  vram: "Illustration: a newly allocated GPU buffer is full of old bytes, so the link between two GPUs is broken. The driver clears the buffer to zero and the handshake completes.",
  matrix:
    "Eight threads add the same numbers; in any order the last digits drift between runs. With a fixed reduction tree all five runs return 0.60000000000000009, bit for bit.",
  logs: "Seven raw log lines have their variable fields masked and fold into three templates.",
  road: "The Pi camera boxes a car ahead, the gap closes, and a collision warning fires inside the 100 ms budget.",
};
