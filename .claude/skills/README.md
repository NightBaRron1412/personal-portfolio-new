# Project skills for design and animation work

These are third-party Agent Skills vendored into the repo so every Claude Code
session on this repository (local or cloud) loads them automatically. They are
not part of the site and are excluded from lint, type checks, Prettier, and
Vercel uploads.

| Skill folder(s) | Source | Commit | License |
| --- | --- | --- | --- |
| `gsap-*` (8 skills) | https://github.com/greensock/gsap-skills (official GSAP) | aed9cfd | MIT |
| `threejs-*` (13 skills) | https://github.com/cloudai-x/threejs-skills | 0e18186 | MIT |
| `impeccable` | https://github.com/pbakaus/impeccable | bc91dce | Apache 2.0 |
| `ui-ux-pro-max` | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | 95b29e8 | MIT |
| `design-dna` | https://github.com/zanwei/design-dna | 593e39b | MIT |
| `motion-design` | https://github.com/lottiefiles/motion-design-skill | d77a9fc | MIT |

Not vendored: `taste-skill` (https://github.com/Leonxlnx/taste-skill) is about
40 MB of photos and assets, so install it per machine as a plugin instead.

To update a skill, re-copy its folder from the upstream repo and update the
commit column above.
