// Render with the same fonts and assets as the landing page.
// Run from the project root after pnpm exec playwright install chromium.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

const data = (path, type) => `data:${type};base64,${readFileSync(path).toString("base64")}`;
const sky = data("public/images/crimson-mist.webp", "image/webp");
const mark = data("app/icon.svg", "image/svg+xml");
const font = data("public/fonts/ApertureWide.woff2", "font/woff2");
const body = data("public/fonts/ApertureText.woff2", "font/woff2");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(`<style>
    @font-face {font-family:Wide;src:url(${font});font-weight:800}
    @font-face {font-family:Text;src:url(${body});font-weight:100 900}
    body {margin:0;background:linear-gradient(78deg,#070508 1%,#080409d9 36%,#07050814 96%),url(${sky}) center/cover;
      color:#fff8f6;font-family:Text;overflow:hidden}
    header {position:absolute;left:71px;top:60px;display:flex;align-items:center;gap:18px;font:25px monospace}
    svg {position:absolute;right:-38px;top:7px;width:616px}
    main {position:absolute;left:72px;top:168px}
    h1 {margin:0;font:800 122px/.91 Wide;letter-spacing:-7px}
    strong {color:#ff243d;font-weight:inherit}
    p {font:650 36px/1.2 Text;margin:54px 0 8px;letter-spacing:-1px}
    small {font:460 28px Text;color:#d5bfc3}
  </style>
  <header><img width="64" height="64" src="${mark}">amir.shetaia</header>
  <svg viewBox="-310 -310 620 620">
    <defs>
      <radialGradient id="iris" fx=".4" fy=".38">
        <stop stop-color="#ff7781"/><stop offset=".54" stop-color="#ee0b29"/>
        <stop offset=".9" stop-color="#940014"/><stop offset="1" stop-color="#130008"/>
      </radialGradient>
      <radialGradient id="moon"><stop stop-color="#ff002b" stop-opacity=".85"/>
        <stop offset="1" stop-color="#fd041e" stop-opacity="0"/></radialGradient>
    </defs>
    <circle r="308" fill="url(#moon)"/>
    <circle r="201" fill="url(#iris)" stroke="#080307" stroke-width="6"/>
    <g font-family="monospace" font-size="9" fill="#25000a" opacity=".56" text-anchor="middle">
      ${Array.from({length:41},(_,i)=>{
        const y=(i-20)*9;
        const n=Math.floor(Math.sqrt(185**2-y*y)/6);
        const row=Array.from({length:2*n+1},(_,j)=>" .:-*01#%+"[Math.floor(5+5*Math.sin(74*i+39*j+i*j))%10]).join("");
        return `<text y="${y+3}" xml:space="preserve">${row}</text>`;
      }).join("")}
    </g>
    <circle r="112" fill="none" stroke="#110008" stroke-width="5" opacity=".8"/>
    <circle r="39" fill="#080307"/>
    ${[32,152,272].map(a=>`<g transform="rotate(${a}) scale(4)" fill="#080307">
      <circle cy="-28" r="9"/><path d="M0 -37 A9 9 0 0 1 0 -19 A17 17 0 0 0 -19 -9 A24 24 0 0 1 0 -37 Z"/>
    </g>`).join("")}
  </svg>
  <main><h1>Amir<br><strong>Shetaia</strong></h1>
    <p>Senior Software Engineer at AMD</p><small>GPU drivers for ROCm</small>
  </main>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({path:"public/og-image.png"});
  await page.locator("main").evaluate(el => el.remove());
  await page.locator("svg").evaluate(el => Object.assign(el.style,{width:"410px",right:"12px",top:"-8px"}));
  await page.screenshot({path:"public/og/case-study.png"});
} finally {
  await browser.close();
}
