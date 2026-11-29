# Amir Shetaia — Portfolio

The personal site of **Amir Shetaia**: Linux GPU drivers at AMD, a deterministic sparse solver at
Huawei, reproducible LLM log parsing at Queen's (EASE 2026).

🔗 **Live:** https://www.amirshetaia.com

The site is built on one idea: *I make machines behave the same way twice.* It's set like a
research document (paper and ink, numbered sections, figures with captions), and its centrepiece,
**Fig. 1**, is real: 10,000 doubles summed by a simulated 8-thread reduction, live in the browser,
showing the last digits move under a dynamic schedule and stay fixed under a deterministic one.

---

## Tech stack

- Next.js 16 (App Router) · React 18 · TypeScript (strict) · Tailwind CSS 3 with CSS-variable tokens
- Fonts via `next/font`: Instrument Serif (display), Inter (text), JetBrains Mono (labels, figures)
- Integrations: Spotify (last played), GitHub API route (used by the SSH TUI), Resend (contact email)
- Vercel hosting, Analytics & Speed Insights · Vitest (unit) · Playwright + axe-core (e2e, a11y)
- 9 runtime dependencies. No animation library: motion is CSS plus one IntersectionObserver.

## Structure

| Route | What it is |
| --- | --- |
| `/` | Hero + Fig. 1 → Selected work (+ archive) → Research → Path (six career chapters) → Recognition → Voices → Off the clock → Contact |
| `/work/[slug]` | Case study per flagship project (statically generated, own OG image) |

Design tokens live in `app/globals.css` (`--paper`, `--ink*`, `--rule`, `--signal`; light and dark are
both full palettes; `.band` borrows the opposite palette for the Recognition section).

## Updating content (no code changes needed)

Everything visible comes from **`data/profile.ts`**. Typical edits:

- **New job:** add an entry to `experience`, then add its `"Company/Role"` key to a chapter's `roles`
  (or start a new chapter). A unit test fails if any role is missing from, or duplicated across, chapters.
- **New flagship project:** add to `projects` with a unique `slug`; its page, sitemap entry and links
  appear automatically. Then run `node scripts/gen-og.mjs` for its share image.
- **Side project:** add to `otherProjects` (the "Also built" index).
- **Paper / award:** `research.publications` (BibTeX optional) and `recognition.ledger`.
- **Hero line, glance facts, quotes, skills:** `hero`, `glance`, `testimonials`, `skills`.
- **Games:** `data/games.json`, then `node scripts/gen-games.mjs` for covers.
- **Résumé:** replace `public/Amir-Shetaia-Resume.pdf` (same filename).

## Getting started

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

### Scripts

| Script | Description |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm build` / `pnpm start` | Production build / serve |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:e2e` | End‑to‑end tests (Playwright) |

### Asset generators (run after editing source data)

```bash
node scripts/gen-icons.mjs      # favicon.ico, icon.svg, apple-icon, PWA icons
node scripts/gen-og.mjs         # public/og-image.png + public/og/<slug>.png (opaque RGB for WhatsApp)
node scripts/gen-games.mjs      # game covers + metadata from data/games.json (Steam, keyless)
```

## Environment variables

Set these in `.env.local` (dev) and on Vercel (prod). All are optional — features degrade gracefully if unset.

| Variable | Used for |
| --- | --- |
| `SITE_URL` | Canonical/OG/sitemap base URL (e.g. `https://amirshetaia.com`) |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` / `SPOTIFY_REFRESH_TOKEN` | “Last played” line in Off the clock |
| `RESEND_API_KEY` | Contact-form email delivery. The API returns 503 instead of dropping messages when unset. |
| `CONTACT_TO_EMAIL` / `CONTACT_FROM_EMAIL` | Contact recipient / verified sender |
| `GITHUB_TOKEN` | Optional — higher rate limits for the GitHub activity feed |
| `NEXT_PUBLIC_ENABLE_ANALYTICS` / `NEXT_PUBLIC_ENABLE_SPEED_INSIGHTS` | Toggle Vercel Analytics / Speed Insights |

## Deployment

Auto‑deploys to **Vercel** on push to `main`. Set the environment variables above in the Vercel
project settings.

---

© Amir Shetaia. Code is MIT‑licensed; brand assets, copy, and the résumé are not.
