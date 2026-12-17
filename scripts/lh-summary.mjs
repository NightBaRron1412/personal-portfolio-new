// Prints every failing Lighthouse audit (with its first offending nodes) from the
// reports that `lhci autorun` saved in lighthouse-report/, so a failed CI run
// says why in its log instead of only in the downloadable artifact.
import { readdirSync, readFileSync } from "node:fs";

const files = [];
for (const dir of ["lighthouse-report", "lighthouse-report/mobile"]) {
  try {
    files.push(
      ...readdirSync(dir)
        .filter((f) => f.endsWith(".json") && !f.startsWith("manifest"))
        .map((f) => `${dir}/${f}`)
    );
  } catch {
    console.log(`no ${dir} directory`);
  }
}
for (const f of files) {
  const lhr = JSON.parse(readFileSync(f, "utf8"));
  if (!lhr.categories) continue;
  console.log(`\n${lhr.finalDisplayedUrl ?? lhr.finalUrl}`);
  for (const [key, cat] of Object.entries(lhr.categories)) {
    console.log(`  ${key}: ${cat.score}`);
    if (key === "performance") continue;
    for (const ref of cat.auditRefs) {
      const a = lhr.audits[ref.id];
      if (!ref.weight || a.score === null || a.score >= 1) continue;
      console.log(`    ✘ ${ref.id} (${a.score}): ${a.title}`);
      for (const item of (a.details?.items ?? []).slice(0, 5)) {
        const n = item.node ?? {};
        console.log(`        ${(n.snippet ?? "").slice(0, 160)}`);
        if (n.explanation) console.log(`          ${n.explanation.split("\n").slice(0, 2).join(" ").slice(0, 220)}`);
      }
    }
  }
}
