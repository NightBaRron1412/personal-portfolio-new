/**
 * AMDGPU: a new GPU buffer drawn as a field of memory cells. Height is the
 * leftover value in each cell, so old data stands up as jagged blocks and the
 * driver's clear pass flattens it. Three cells hold the fields RCCL's handshake
 * reads. The heights are illustrative.
 */
import { el, EM, EMT, INK, LINE, MUT, paint, ss } from "./svg-kit";

export type VramState = {
  /** the first handshake: a pulse leaves GPU 0 and breaks on old data */
  attempt: number;
  /** the clear pass crossing the buffer */
  clear: number;
  /** the handshake on clean memory */
  link: number;
};

const COLS = 13;
const ROWS = 8;
const FIELDS = [
  { name: "ptrExchange", c: 1, r: 5 },
  { name: "head", c: 6, r: 3 },
  { name: "tail", c: 11, r: 2 },
];

// Isometric projection: columns run down-right, rows run down-left.
const px = (c: number, r: number) => 250 + (c - r) * 27;
const py = (c: number, r: number, h = 0) => 100 + (c + r) * 10.2 - h;
const pt = (c: number, r: number, h: number) => `${px(c, r).toFixed(1)} ${py(c, r, h).toFixed(1)}`;

export function mountVram(svg: SVGSVGElement): (s: VramState) => void {
  const board = el(svg, "g", { "stroke-linejoin": "round" });
  const cells: {
    c: number;
    r: number;
    field: boolean;
    full: number;
    last: number;
    top: SVGPathElement;
    left: SVGPathElement;
    right: SVGPathElement;
  }[] = [];
  for (let d = 0; d < COLS + ROWS - 1; d++) {
    for (let c = Math.max(0, d - ROWS + 1); c <= Math.min(d, COLS - 1); c++) {
      const r = d - c;
      const field = FIELDS.some((f) => f.c === c && f.r === r);
      const noise = Math.abs(Math.sin(c * 12.9898 + r * 78.233) * 43758.5453) % 1;
      const full = field ? 58 : 5 + 46 * noise * noise + 8 * Math.abs(Math.sin(c * 0.9 + r * 0.7));
      const g = el(board, "g", {});
      cells.push({
        c,
        r,
        field,
        full,
        last: -1,
        left: el(g, "path", { fill: field ? "#8d1226" : "#4d0813" }),
        right: el(g, "path", { fill: field ? "#5e0b19" : "#2b050c" }),
        top: el(g, "path", { "stroke-width": field ? 1.4 : 0.7 }),
      });
    }
  }

  const curtain = el(svg, "path", { fill: EM, "fill-opacity": 0.14, stroke: INK, "stroke-width": 1.4 });
  const tags = FIELDS.map((f) => {
    const x = px(f.c + 0.5, f.r + 0.5);
    const line = el(svg, "path", { stroke: INK, "stroke-width": 1, opacity: 0.7 });
    el(svg, "text", { x, y: 34, "text-anchor": "middle", "font-size": 18, fill: INK }, f.name);
    return { ...f, x, line };
  });

  const Y = 371;
  for (const [x, name] of [
    [28, "GPU 0"],
    [494, "GPU 1"],
  ] as const) {
    el(svg, "rect", { x, y: Y - 25, width: 118, height: 50, rx: 6, fill: "none", stroke: LINE });
    el(svg, "text", { x: x + 59, y: Y + 7, "text-anchor": "middle", "font-size": 20, fill: INK }, name);
  }
  const wire = el(svg, "path", { d: `M146 ${Y}H494`, stroke: MUT, "stroke-dasharray": "3 7", opacity: 0.5 });
  const sent = el(svg, "path", { "stroke-width": 2.2, fill: "none" });
  const cross = el(svg, "path", {
    d: `M309 ${Y - 11}l22 22m0-22l-22 22`,
    stroke: EMT,
    "stroke-width": 3,
  });
  const pulse = el(svg, "circle", { cy: Y, r: 5, fill: INK });

  return ({ attempt, clear, link }) => {
    const front = clear * (COLS + 1.4) - 0.7;
    for (const cell of cells) {
      const { c, r, field, full, top, left, right } = cell;
      const gone = ss(c - 0.2, c + 1.1, front);
      if (gone === cell.last) continue;
      cell.last = gone;
      const h = full * (1 - gone) + 2 * gone;
      const e = 0.93;
      top.setAttribute("d", `M${pt(c, r, h)}L${pt(c + e, r, h)}L${pt(c + e, r + e, h)}L${pt(c, r + e, h)}Z`);
      left.setAttribute("d", `M${pt(c, r + e, h)}L${pt(c + e, r + e, h)}L${pt(c + e, r + e, 0)}L${pt(c, r + e, 0)}Z`);
      right.setAttribute("d", `M${pt(c + e, r, h)}L${pt(c + e, r + e, h)}L${pt(c + e, r + e, 0)}L${pt(c + e, r, 0)}Z`);
      const clean = gone > 0.6;
      // opaque shades, darker for low cells, so nothing shows through a block
      const k = 0.36 + 0.64 * Math.min(1, full / 52);
      const shade = `rgb(${Math.round(240 * k)} ${Math.round(24 * k)} ${Math.round(46 * k)})`;
      paint(top, "fill", clean ? (field ? "#5a4a50" : "#160b0f") : field ? EMT : shade);
      paint(top, "stroke", clean ? (field ? INK : "#4a3439") : field ? INK : "#ff5a6a55");
    }
    for (const t of tags) {
      const cell = cells.find((k) => k.c === t.c && k.r === t.r);
      const gone = cell?.last ?? 0;
      const y = py(t.c + 0.5, t.r + 0.5, 58 * (1 - gone) + 2 * gone);
      t.line.setAttribute("d", `M${t.x} 42V${y.toFixed(1)}`);
    }
    curtain.setAttribute(
      "d",
      `M${pt(front, 0, 0)}L${pt(front, 0, 66)}L${pt(front, ROWS, 66)}L${pt(front, ROWS, 0)}Z`
    );
    curtain.setAttribute("opacity", String(ss(0, 0.06, clear) * (1 - ss(0.93, 1, clear))));

    // failed run: the line stops halfway. Clean run: it reaches GPU 1.
    const broke = ss(0.62, 0.8, attempt) * (1 - ss(0.05, 0.4, clear));
    const reach = link > 0 ? 348 * link : 154 * ss(0, 0.66, attempt) * (1 - ss(0.05, 0.4, clear));
    sent.setAttribute("d", `M146 ${Y}h${reach.toFixed(1)}`);
    paint(sent, "stroke", link > 0 ? INK : EM);
    cross.setAttribute("opacity", String(broke));
    pulse.setAttribute("cx", String(146 + reach));
    pulse.setAttribute("opacity", String(reach > 1 && link < 1 ? 1 - broke : 0));
    wire.setAttribute("opacity", String(0.5 * (1 - link)));
  };
}
