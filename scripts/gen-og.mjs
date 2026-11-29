// Generates social cards: public/og-image.png (home) and public/og/<slug>.png (case studies).
// Run: node scripts/gen-og.mjs   (re-run after editing project titles/kickers in data/profile.ts)
// Output is flattened to opaque RGB — WhatsApp refuses to render PNGs with an alpha channel.
import { createRequire } from "node:module";
import { readdirSync, mkdirSync, readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const pnpm = process.cwd() + "/node_modules/.pnpm";
const sharpDir = readdirSync(pnpm).filter((d) => d.startsWith("sharp@")).sort().pop();
const sharp = require(`${pnpm}/${sharpDir}/node_modules/sharp`);

// Pull slugs/titles/kickers from profile.ts without a TS toolchain.
const src = readFileSync("data/profile.ts", "utf8");
const projects = [...src.matchAll(/slug: "([^"]+)",\s*title: "([^":]+)[^"]*",\s*kicker: "([^"]+)"/g)].map(
  ([, slug, name, kicker]) => ({ slug, name, kicker })
);
const expected = (src.match(/^\s+slug: "/gm) ?? []).length;
if (projects.length === 0 || projects.length !== expected)
  throw new Error(`parsed ${projects.length} of ${expected} projects from data/profile.ts; keep slug, title, kicker in that order`);

const W = 1200, H = 630;
const PAPER = "#f2efe8", INK = "#16150f", INK3 = "#635f56", SIGNAL = "#a8301a", RULE = "#d6d1c6";
const SERIF = "'Noto Serif Display','DejaVu Serif',Georgia,serif";
const MONO = "'DejaVu Sans Mono',monospace";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const frame = (body, kicker) => `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="${PAPER}"/>
  <text x="72" y="92" font-family="${MONO}" font-size="20" fill="${INK}">Amir Shetaia</text>
  <text x="${W - 72}" y="92" text-anchor="end" font-family="${MONO}" font-size="20" fill="${INK3}">${esc(kicker)}</text>
  <rect x="72" y="116" width="${W - 144}" height="2" fill="${INK}"/>
  ${body}
  <rect x="72" y="${H - 96}" width="${W - 144}" height="1" fill="${RULE}"/>
  <text x="72" y="${H - 56}" font-family="${MONO}" font-size="19" fill="${INK3}">amirshetaia.com</text>
  <text x="${W - 72}" y="${H - 56}" text-anchor="end" font-family="${MONO}" font-size="19" letter-spacing="1" fill="${INK3}">-10948787.5103921<tspan fill="${SIGNAL}">50</tspan></text>
</svg>`;

const home = frame(
  `<text font-family="${SERIF}" font-size="86" fill="${INK}" letter-spacing="-1.5">
     <tspan x="68" y="258">I make machines behave</tspan>
     <tspan x="68" y="358">the same way twice</tspan>
   </text>
   <text x="72" y="440" font-family="${SERIF}" font-size="30" fill="${INK3}">GPU drivers at AMD · deterministic solvers · reproducible LLM tooling</text>`,
  "Software engineer"
);

const card = (p) =>
  frame(
    `<text x="66" y="300" font-family="${SERIF}" font-size="150" fill="${INK}" letter-spacing="-3">${esc(p.name)}</text>
     <text x="72" y="388" font-family="${SERIF}" font-size="46" fill="${INK3}">${esc(p.kicker)}</text>`,
    "Selected work"
  );

const render = (svg, out) => sharp(Buffer.from(svg)).flatten({ background: PAPER }).removeAlpha().png().toFile(out);

mkdirSync("public/og", { recursive: true });
await render(home, "public/og-image.png");
for (const p of projects) await render(card(p), `public/og/${p.slug}.png`);
console.log(`wrote og-image.png + ${projects.map((p) => p.slug).join(", ")}`);
