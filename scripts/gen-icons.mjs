// Brand icons: an ink square, a serif "A", and one vermilion mark — the signal colour.
// Run: node scripts/gen-icons.mjs   (writes app/icon.svg, app/apple-icon.png, app/favicon.ico, public/icon-*.png)
import { writeFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pnpm = process.cwd() + "/node_modules/.pnpm";
const sharp = require(`${pnpm}/${readdirSync(pnpm).filter((d) => d.startsWith("sharp@")).sort().pop()}/node_modules/sharp`);

const INK = "#16150f", PAPER = "#f2efe8", SIGNAL = "#d2401f";
const mark = (rx = 0) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${rx}" fill="${INK}"/>
  <text x="248" y="380" text-anchor="middle" font-family="'Noto Serif Display','DejaVu Serif',Georgia,serif" font-size="380" fill="${PAPER}">A</text>
  <rect x="372" y="336" width="44" height="44" fill="${SIGNAL}"/>
</svg>`;

writeFileSync("app/icon.svg", mark(96) + "\n");
await sharp(Buffer.from(mark(0))).resize(180, 180).flatten({ background: INK }).png().toFile("app/apple-icon.png");
await sharp(Buffer.from(mark(96))).resize(192, 192).png().toFile("public/icon-192.png");
await sharp(Buffer.from(mark(96))).resize(512, 512).png().toFile("public/icon-512.png");

// favicon.ico: a single 48px PNG-in-ICO entry (supported by every current browser).
const png = await sharp(Buffer.from(mark(0))).resize(48, 48).png().toBuffer();
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4); // reserved, type=icon, count=1
header.writeUInt8(48, 6); header.writeUInt8(48, 7); header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12);
header.writeUInt32LE(png.length, 14); header.writeUInt32LE(22, 18);
writeFileSync("app/favicon.ico", Buffer.concat([header, png]));
console.log("icons written");
