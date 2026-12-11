import type { Specimen } from "@/lib/work";
import { cn } from "@/lib/utils";

/**
 * Small monospace "specimens", one per case study, drawn from what the
 * project actually works on. They are plain text, computed the same way on
 * the server and the client, so they render instantly with no images.
 */
export function ProjectSpecimen({ kind, className }: { kind: Specimen; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "relative overflow-hidden rounded-core border border-hairline bg-[radial-gradient(120%_90%_at_70%_20%,#1c0408_0%,#070304_60%)] font-mono",
        className,
      )}
    >
      {kind === "matrix" ? <Matrix /> : kind === "logs" ? <Logs /> : <Road />}
      <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(255,255,255,0.025)_0_1px,transparent_1px_3px)]" />
    </div>
  );
}

/** Deterministic noise so server and client agree. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A sparse symmetric matrix and its Cholesky factor's fill-in, lower triangle. */
function Matrix() {
  const N = 22;
  const r = rng(7);
  const a: number[][] = Array.from({ length: N }, () => Array(N).fill(0));
  for (let i = 0; i < N; i++) {
    a[i][i] = 1;
    for (let j = 0; j < i; j++) if (r() < 0.13 || (i - j < 2 && r() < 0.7)) a[i][j] = 1;
  }
  // symbolic factorization: fill-in where two nonzeros in a column meet
  const l = a.map((row) => row.slice());
  for (let k = 0; k < N; k++)
    for (let i = k + 1; i < N; i++)
      if (l[i][k])
        for (let j = k + 1; j < i; j++)
          if (l[j][k] && !l[i][j]) l[i][j] = 2;
  return (
    <div className="absolute inset-0 grid place-items-center p-5">
      <div className="grid text-[clamp(6.5px,2.1vw,13px)] leading-[1.15]" style={{ gridTemplateColumns: `repeat(${N}, 1.35ch)` }}>
        {l.flatMap((row, i) =>
          row.map((v, j) => (
            <span
              key={`${i}-${j}`}
              className={j > i ? "text-white/[0.06]" : v === 1 ? "text-ink" : v === 2 ? "text-ember-text" : "text-white/[0.12]"}
            >
              {j > i ? "·" : v === 1 ? "■" : v === 2 ? "▪" : "·"}
            </span>
          )),
        )}
      </div>
      <p className="absolute bottom-4 left-5 text-[11px] text-ink-faint">
        L · Lᵀ <span className="text-ember-text">▪ fill-in</span> · fixed reduction order
      </p>
    </div>
  );
}

const LOGS: [string, string][] = [
  ["081109 203615 INFO dfs.DataNode: Receiving block blk_-1608999687919862906 src: /10.250.19.102:54106", "Receiving block <*> src: <*>"],
  ["081109 203807 INFO dfs.DataNode: PacketResponder 0 for block blk_-1608999687919862906 terminating", "PacketResponder <*> for block <*> terminating"],
  ["081109 204005 INFO dfs.FSNamesystem: BLOCK* NameSystem.addStoredBlock: blockMap updated: 10.251.73.220:50010", "BLOCK* NameSystem.addStoredBlock: blockMap updated: <*>"],
  ["081109 204106 WARN dfs.DataNode: Slow BlockReceiver write packet to mirror took 3121ms", "Slow BlockReceiver write packet to mirror took <*>"],
];

function Logs() {
  return (
    <div className="absolute inset-0 flex flex-col justify-center gap-3 p-5 text-[clamp(9.5px,0.95vw,12.5px)] leading-snug">
      {LOGS.map(([raw, tpl]) => (
        <div key={raw}>
          <p className="truncate text-white/30">{raw}</p>
          <p className="truncate text-ink">
            <span className="text-ember-text">→ </span>
            {tpl.split("<*>").map((part, i, all) => (
              <span key={i}>
                {part}
                {i < all.length - 1 ? <span className="rounded-sm bg-ember-soft px-0.5 text-ember-text">&lt;*&gt;</span> : null}
              </span>
            ))}
          </p>
        </div>
      ))}
      <p className="mt-1 text-[11px] text-ink-faint">Drain clusters · DeepSeek-R1 names the template</p>
    </div>
  );
}

/** A road in perspective with a detection box, drawn in text. */
function Road() {
  const W = 46;
  const H = 17;
  const cx = 23;
  const lines: string[] = [];
  for (let y = 0; y < H; y++) {
    const row = Array(W).fill(" ");
    const d = y * 1.32;
    const lx = Math.round(cx - 1 - d);
    const rx = Math.round(cx + 1 + d);
    if (lx >= 0) row[lx] = "/";
    if (rx < W) row[rx] = "\\";
    if (y % 3 !== 2) row[cx] = y > 10 ? "┃" : "│";
    lines.push(row.join(""));
  }
  const box = ["┌─────────┐", "│  car    │", "│   0.94  │", "└─────────┘"];
  box.forEach((b, i) => {
    const y = 6 + i;
    const x = 27;
    lines[y] = lines[y].slice(0, x) + b + lines[y].slice(x + b.length);
  });
  return (
    <div className="absolute inset-0 grid place-items-center p-5">
      <pre className="text-[clamp(9px,1vw,13px)] leading-[1.2] text-white/35">
        {lines.map((l, y) => (
          <span key={y} className="block">
            {y >= 6 && y <= 9 ? (
              <>
                {l.slice(0, 27)}
                <span className="text-ember-text">{l.slice(27, 38)}</span>
                {l.slice(38)}
              </>
            ) : (
              l
            )}
          </span>
        ))}
      </pre>
      <div className="absolute top-4 left-5 flex gap-4 text-[11px] text-ink-faint">
        <span>OBD 62 km/h</span>
        <span>2100 rpm</span>
        <span className="text-ember-text">lane ok</span>
      </div>
    </div>
  );
}
