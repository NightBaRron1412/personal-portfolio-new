// Build a fixed-pitch text plate once. No canvas, font measurement or frame loop on phones.
import { createRequire } from "node:module";
const sharp = createRequire(import.meta.resolve("next"))("sharp");
import { writeFile } from "node:fs/promises";

const cols = 288;
const rows = 90;
const ramp = "  ..::;=+*xX%#@";
const pixels = await sharp("public/images/moon-ridge.webp")
  .resize(cols, rows, { fit: "fill" })
  .extractChannel("red")
  .raw()
  .toBuffer();
const lines = Array.from({ length: rows }, (_, y) => {
  const values = pixels.subarray(y * cols, (y + 1) * cols);
  const line = Array.from(
    values,
    (v) => ramp[Math.round((v / 255) ** 0.85 * (ramp.length - 1))]
  ).join("").replaceAll(" ", "\u00a0");
  return `<text x="0" y="${y * 16 + 13}" textLength="2880" lengthAdjust="spacingAndGlyphs">${line}</text>`;
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2880" height="1440" viewBox="0 0 2880 1440">
<g fill="#ff4554" opacity="0.85" font-family="monospace" font-weight="bold" font-size="16" xml:space="preserve">${lines.join("\n")}</g></svg>`;
await writeFile("public/images/ridge-ascii.svg", svg);
