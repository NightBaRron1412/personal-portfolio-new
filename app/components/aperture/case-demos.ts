/**
 * The live figures of the three case studies. Each one builds its SVG once and
 * returns a draw(p) that the scroll drives from 0 to 1, so the claim plays out
 * on screen: OptVerse's sums drift and then lock bit-exact, DeepParse turns raw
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
const FAINT = "var(--ap-ink-faint)";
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

/** OptVerse: eight threads race to a sum whose last bits drift; a fixed reduction tree locks it. */
const optverse: DemoMount = (svg, state) => {
  const leaves = Array.from({ length: 8 }, (_, i) => ({ x: 60 + i * 74, y: 64 }));
  const pairs: [{ x: number; y: number }, { x: number; y: number }][] = [];
  let lvl = leaves.map((l) => ({ ...l }));
  let y = 136;
  while (lvl.length > 1) {
    const next: { x: number; y: number }[] = [];
    for (let i = 0; i < lvl.length; i += 2) {
      const n = { x: (lvl[i].x + lvl[i + 1].x) / 2, y };
      pairs.push([lvl[i], n], [lvl[i + 1], n]);
      next.push(n);
    }
    lvl = next;
    y += 62;
  }
  const root = lvl[0];
  const wires = pairs.map(([a, b]) =>
    el(svg, "path", {
      d: `M${a.x},${a.y + 14}C${a.x},${(a.y + b.y) / 2} ${b.x},${(a.y + b.y) / 2} ${b.x},${b.y - 8}`,
      fill: "none",
      stroke: EM,
      "stroke-width": 1.6,
      opacity: 0,
    })
  );
  const nodes = pairs
    .filter((_, i) => i % 2)
    .map(([, b]) => el(svg, "circle", { cx: b.x, cy: b.y, r: 6, fill: EM, opacity: 0 }));
  leaves.forEach((l, i) => {
    el(svg, "rect", {
      x: l.x - 30,
      y: l.y - 15,
      width: 60,
      height: 30,
      rx: 6,
      fill: "rgba(127,127,127,.06)",
      stroke: LINE,
    });
    el(
      svg,
      "text",
      { x: l.x, y: l.y + 4, "text-anchor": "middle", fill: FAINT, "font-size": 12 },
      `T${i}`
    );
  });
  const sparks = Array.from({ length: 8 }, () =>
    el(svg, "circle", { r: 4, fill: EMT, opacity: 0 })
  );
  const RACE = [
    "0.60000000000000009",
    "0.59999999999999998",
    "0.60000000000000009",
    "0.60000000000000020",
    "0.59999999999999987",
  ];
  const runs = RACE.map((_, i) =>
    el(svg, "text", { x: 36, y: 336 + i * 20, fill: FAINT, "font-size": 13 }, "")
  );
  const verdict = el(
    svg,
    "text",
    { x: 604, y: 430, "text-anchor": "end", fill: EMT, "font-size": 12 },
    ""
  );
  return (p) => {
    const race = ss(0, 0.3, p);
    const order = ss(0.38, 0.68, p);
    const lock = ss(0.72, 0.84, p) > 0.5;
    sparks.forEach((c, i) => {
      const t = (p * 9 + i * 0.37) % 1;
      const l = leaves[(i * 5 + Math.floor(p * 40)) % 8];
      c.setAttribute("cx", String(l.x + (root.x - l.x) * t));
      c.setAttribute("cy", String(l.y + (root.y - l.y) * t));
      c.setAttribute("opacity", String((1 - order) * race * 0.9));
    });
    wires.forEach((w, i) => {
      const a = (i / wires.length) * 0.8;
      w.setAttribute("opacity", String(ss(a, a + 0.2, order)));
    });
    nodes.forEach((n, i) => {
      const a = (i / nodes.length) * 0.8;
      n.setAttribute("opacity", String(ss(a, a + 0.2, order)));
    });
    const shown = Math.min(5, Math.floor((p * 5) / 0.84) + 1);
    runs.forEach((r, i) => {
      if (i >= shown) {
        r.textContent = "";
        return;
      }
      const v = lock ? RACE[0] : RACE[i];
      r.textContent = `run ${i + 1}  sum = ${v}`;
      paint(r, "fill", lock ? INK : v === RACE[0] ? FAINT : EMT);
    });
    verdict.textContent = lock ? "5 / 5 runs identical · bit-exact" : "";
    if (lock) setState(state, "LOCKED", " · fixed reduction order");
    else if (order > 0.1) setState(state, "", "fixing the reduction order");
    else setState(state, "", "threads finish in any order: the last bits drift");
  };
};

/** DeepParse: raw lines stream in, the variable fields are masked, and they fold into templates. */
const deepparse: DemoMount = (svg, state) => {
  const LOGS: (string | [string])[][] = [
    ["Connection from ", ["10.0.4.17"], " closed after ", ["312"], " ms"],
    ["Block ", ["blk_-1608999687"], " replicated to ", ["3"], " nodes"],
    ["Connection from ", ["172.16.0.9"], " closed after ", ["48"], " ms"],
    ["User ", ["amir"], " failed login from ", ["10.0.9.2"]],
    ["Block ", ["blk_7503483334"], " replicated to ", ["2"], " nodes"],
    ["Connection from ", ["10.1.1.40"], " closed after ", ["1207"], " ms"],
    ["User ", ["root"], " failed login from ", ["192.168.1.5"]],
  ];
  const rows = LOGS.map((parts, i) => {
    const t = el(svg, "text", { x: 28, y: 58 + i * 29, "font-size": 13.5, fill: INK });
    const vars: { span: SVGTSpanElement; raw: string }[] = [];
    for (const part of parts) {
      const isVar = Array.isArray(part);
      const span = el(t, "tspan", { fill: isVar ? EMT : MUT }, isVar ? part[0] : part);
      if (isVar) vars.push({ span, raw: part[0] });
    }
    return { t, vars };
  });
  el(svg, "line", { x1: 24, x2: 616, y1: 266, y2: 266, stroke: LINE });
  const TPL: [string, number][] = [
    ["Connection from <*> closed after <*> ms", 3],
    ["Block <*> replicated to <*> nodes", 2],
    ["User <*> failed login from <*>", 2],
  ];
  const groups = TPL.map(([text, n], i) => {
    const g = el(svg, "g", { opacity: 0 });
    el(g, "rect", {
      x: 24,
      y: 284 + i * 44,
      width: 592,
      height: 32,
      rx: 6,
      fill: "rgba(240,24,46,.10)",
      stroke: EM,
      "stroke-opacity": 0.5,
    });
    el(g, "text", { x: 38, y: 305 + i * 44, "font-size": 13, fill: INK }, text);
    el(
      g,
      "text",
      { x: 602, y: 305 + i * 44, "font-size": 12, fill: EMT, "text-anchor": "end" },
      `×${n}`
    );
    return g;
  });
  return (p) => {
    const read = ss(0, 0.3, p);
    const mask = ss(0.3, 0.6, p);
    const group = ss(0.6, 0.85, p);
    rows.forEach(({ t, vars }, i) => {
      const a = (i / rows.length) * 0.9;
      t.setAttribute("opacity", String(ss(a, a + 0.12, read) * (1 - group * 0.65)));
      vars.forEach(({ span, raw }, j) => {
        const v = mask > i * 0.1 + j * 0.05 ? "<*>" : raw;
        if (span.textContent !== v) span.textContent = v;
      });
    });
    groups.forEach((g, i) =>
      g.setAttribute("opacity", String(ss(i * 0.25, i * 0.25 + 0.4, group)))
    );
    if (group > 0.6) setState(state, "3 templates", " from 7 lines");
    else if (mask > 0.05) setState(state, "", "R1 + Drain mark the variable fields");
    else setState(state, "", "raw logs streaming in");
  };
};

/** VehiPlus: the camera finds a car, OBD-II shows the slowdown, the alert fires inside 100 ms. */
const vehiplus: DemoMount = (svg, state) => {
  el(svg, "rect", {
    x: 24,
    y: 20,
    width: 300,
    height: 220,
    rx: 10,
    fill: "rgba(127,127,127,.05)",
    stroke: LINE,
  });
  el(svg, "text", { x: 36, y: 42, "font-size": 12, fill: FAINT }, "Pi camera · road ahead");
  el(svg, "path", {
    d: "M174,78 L56,232 M174,78 L292,232",
    stroke: LINE,
    "stroke-width": 2,
    fill: "none",
  });
  const car = el(svg, "rect", { rx: 4, fill: "rgba(127,127,127,.35)" });
  const box = el(svg, "rect", { fill: "none", stroke: EM, "stroke-width": 2, opacity: 0 });
  const tag = el(svg, "text", { "font-size": 11, fill: EMT, opacity: 0 }, "car 0.94");
  el(svg, "rect", {
    x: 340,
    y: 20,
    width: 276,
    height: 220,
    rx: 10,
    fill: "rgba(127,127,127,.05)",
    stroke: LINE,
  });
  el(svg, "text", { x: 352, y: 42, "font-size": 12, fill: FAINT }, "OBD-II · speed km/h");
  const trace = el(svg, "path", { fill: "none", stroke: EM, "stroke-width": 2 });
  const speed = el(
    svg,
    "text",
    { x: 604, y: 42, "font-size": 12, fill: INK, "text-anchor": "end" },
    ""
  );
  el(svg, "text", { x: 24, y: 284, "font-size": 12, fill: FAINT }, "sensor → alert");
  el(svg, "rect", { x: 24, y: 294, width: 592, height: 16, rx: 4, fill: "rgba(127,127,127,.10)" });
  const bar = el(svg, "rect", { x: 24, y: 294, width: 0, height: 16, rx: 4, fill: EM });
  const ms = el(
    svg,
    "text",
    { x: 616, y: 284, "font-size": 12, fill: INK, "text-anchor": "end" },
    ""
  );
  const alert = el(svg, "g", { opacity: 0 });
  el(alert, "rect", {
    x: 24,
    y: 336,
    width: 592,
    height: 64,
    rx: 10,
    fill: "rgba(240,24,46,.16)",
    stroke: EM,
  });
  el(
    alert,
    "text",
    { x: 44, y: 374, "font-size": 16, fill: INK, "font-weight": 600 },
    "Collision warning · brake"
  );
  el(
    alert,
    "text",
    { x: 596, y: 374, "font-size": 13, fill: EMT, "text-anchor": "end" },
    "MQTT → dashboard"
  );
  const kmh = (t: number) => 82 - 30 * ss(0.55, 0.8, t);
  return (p) => {
    const near = ss(0.15, 0.7, p);
    const w = 48 + near * 70;
    const h = 34 + near * 50;
    const cy = 150 + near * 30;
    car.setAttribute("x", String(174 - w / 2));
    car.setAttribute("y", String(cy - h / 2));
    car.setAttribute("width", String(w));
    car.setAttribute("height", String(h));
    const seen = ss(0.25, 0.35, p);
    box.setAttribute("x", String(174 - w / 2 - 8));
    box.setAttribute("y", String(cy - h / 2 - 8));
    box.setAttribute("width", String(w + 16));
    box.setAttribute("height", String(h + 16));
    box.setAttribute("opacity", String(seen));
    tag.setAttribute("x", String(174 - w / 2 - 8));
    tag.setAttribute("y", String(cy - h / 2 - 14));
    tag.setAttribute("opacity", String(seen));
    let d = "";
    const N = 60;
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * p;
      const v = kmh(t) + Math.sin(t * 60) * 1.5;
      d += `${i ? "L" : "M"}${(352 + (i / N) * 252).toFixed(1)},${(232 - v * 1.6).toFixed(1)}`;
    }
    trace.setAttribute("d", d);
    speed.textContent = `${Math.round(kmh(p))} km/h`;
    const t = Math.round(86 * ss(0.35, 0.6, p));
    bar.setAttribute("width", String((592 * t) / 100));
    ms.textContent = t >= 86 ? "inside the 100 ms budget" : t ? "measuring" : "";
    alert.setAttribute("opacity", String(ss(0.6, 0.66, p)));
    if (p > 0.66) setState(state, "ALERT", " · in budget");
    else if (seen > 0.5) setState(state, "", "object detected · YOLO on the Pi");
    else setState(state, "", "reading OBD-II and the camera");
  };
};

export const DEMOS: Record<Specimen, DemoMount> = {
  matrix: optverse,
  logs: deepparse,
  road: vehiplus,
};

/** What each figure shows, for screen readers (the SVG itself is decorative). */
export const DEMO_LABEL: Record<Specimen, string> = {
  matrix:
    "Eight threads add the same numbers; in any order the last digits drift between runs. With a fixed reduction tree all five runs return 0.60000000000000009, bit for bit.",
  logs: "Seven raw log lines have their variable fields masked and fold into three templates.",
  road: "The Pi camera boxes a car ahead, OBD-II shows speed dropping from 82 to 52 km/h, and a collision warning fires inside the 100 ms budget.",
};
