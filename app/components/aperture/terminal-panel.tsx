"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { profile } from "@/data/profile";
import { SECRETS, findSecret, foundSecrets } from "@/lib/secrets";
import { hasWebGPU, runBench } from "@/lib/gpu-bench";
import { cn } from "@/lib/utils";

type Tone = "dim" | "ok" | "err" | "em" | "cmd" | "warn";
type Line = { t: string; c?: Tone };

const HOST = "amir@rocm";
const PROMPT = `${HOST}:~$`;
const COMMANDS = [
  "help",
  "whoami",
  "neofetch",
  "dmesg",
  "rocm-smi",
  "bench",
  "hang",
  "ls",
  "cat",
  "open",
  "contact",
  "secrets",
  "clear",
  "exit",
];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The career as a boot log: one line per role, oldest first. */
function careerLog(): Line[] {
  const rows = profile.experience
    .map((e) => {
      const m = /([A-Za-z]{3})\w*\s+(\d{4})/.exec(e.dates);
      const month = m ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : 1;
      const year = m ? Number(m[2]) : 0;
      // one short word per employer, like a kernel module name
      const drv = e.company
        .split(/[\s']/)[0]
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "");
      return {
        key: year * 100 + month,
        t: `[${year}.${String(month).padStart(2, "0")}] ${drv}: ${e.role} probed`,
      };
    })
    .sort((a, b) => a.key - b.key);
  const edu = profile.education.degrees.map((d) => {
    const y = Number(/\d{4}/.exec(d.year)?.[0] ?? 0);
    return {
      key: y * 100 + 9,
      t: `[${y}.09] ${d.school.split(/[\s']/)[0].toLowerCase()}: ${d.degree} loaded (GPA ${d.gpa})`,
    };
  });
  const all = [...rows, ...edu].sort((a, b) => a.key - b.key);
  return [
    ...all.map((r, i): Line => ({ t: r.t, c: i === all.length - 1 ? "em" : undefined })),
    { t: "[    now] amdgpu: ROCm driver engineer, initialized. Toronto.", c: "ok" },
  ];
}

/** The visitor's GPU, as WebGL reports it (browsers may round it off). */
function webglRenderer() {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    if (!gl) return "unknown";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return String(r)
      .replace(/\s*\(0x[0-9a-f]+\)/gi, "")
      .slice(0, 60);
  } catch {
    return "unknown";
  }
}

const stamp = (dt = 0) => `[${(performance.now() / 1000 + dt).toFixed(6).padStart(13, " ")}]`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const PANIC = [
  "Kernel panic - not syncing: Attempted to kill init! exitcode=0x00000009",
  "CPU: 3 PID: 1 Comm: systemd Not tainted 6.16.0-amdgpu #1",
  "Hardware name: amirOS/Portfolio, BIOS 2026.01 01/05/2026",
  "Call Trace:",
  " <TASK>",
  " dump_stack_lvl+0x48/0x70",
  " panic+0x118/0x2f0",
  " do_exit.cold+0x15/0x15",
  " do_group_exit+0x2d/0x90",
  " __x64_sys_exit_group+0x14/0x20",
  " do_syscall_64+0x5d/0x90",
  " entry_SYSCALL_64_after_hwframe+0x6e/0xd8",
  " </TASK>",
  "Kernel Offset: 0x1a000000 from 0xffffffff81000000",
  "---[ end Kernel panic - not syncing: Attempted to kill init! exitcode=0x00000009 ]---",
];

export default function TerminalPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [lines, setLines] = useState<Line[]>(() => [
    { t: "amirOS 6.16.0-amdgpu (tty1)", c: "dim" },
    { t: "Type help to see what this shell can do. Esc closes it.", c: "dim" },
  ]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [overlay, setOverlay] = useState<"hang" | "panic" | null>(null);
  const [panicLines, setPanicLines] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const history = useRef<string[]>([]);
  const hIdx = useRef(-1);
  const alive = useRef(true);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const t = setTimeout(() => input.current?.focus(), 30);
    return () => {
      clearTimeout(t);
      (opener.current as HTMLElement | null)?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight });
  }, [lines, open]);

  const print = useCallback((...ls: (Line | string)[]) => {
    if (!alive.current) return;
    setLines((prev) =>
      [...prev, ...ls.map((l) => (typeof l === "string" ? { t: l } : l))].slice(-400)
    );
  }, []);

  const bench = async () => {
    print({ t: "bench: 1024 × 1024 SGEMM on your GPU, through WebGPU", c: "em" });
    if (!hasWebGPU()) {
      print(
        {
          t: "bench: WebGPU isn't available in this browser, so there's no GPU to run on.",
          c: "warn",
        },
        { t: "       Try a recent Chrome, Edge or Safari.", c: "dim" }
      );
      return;
    }
    try {
      await runBench((s) => {
        if (s.kind === "adapter") print({ t: `adapter: ${s.text}`, c: "dim" });
        else if (s.kind === "progress") print({ t: `  ${s.text}`, c: "dim" });
        else if (s.kind === "result")
          print(
            `  ${s.iters} runs, ${s.msPerIter.toFixed(2)} ms each`,
            {
              t: `  ${s.gflops >= 1000 ? (s.gflops / 1000).toFixed(2) + " TFLOP/s" : s.gflops.toFixed(1) + " GFLOP/s"}`,
              c: "em",
            },
            { t: `verify: ${96} random entries against a float64 CPU reference`, c: "dim" }
          );
        else
          print({
            t: `  max error ${s.maxErr.toExponential(1)} (limit ${s.tol.toExponential(0)}): ${s.pass ? "PASS" : "FAIL"}`,
            c: s.pass ? "ok" : "err",
          });
      });
      print({ t: "Correct first, then fast, on real hardware. That's the job.", c: "dim" });
      findSecret("bench");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      print({
        t: `bench: ${msg === "no-adapter" ? "this browser has WebGPU but won't hand over a GPU (hardware acceleration may be off)" : "the run failed: " + msg}`,
        c: "err",
      });
    }
  };

  const hang = async () => {
    print({ t: "Submitting a shader that never finishes...", c: "dim" });
    await wait(700);
    print(
      {
        t: `${stamp()} [drm:amdgpu_job_timedout [amdgpu]] *ERROR* ring gfx_0.0.0 timeout, signaled seq=48211, emitted seq=48213`,
        c: "err",
      },
      {
        t: `${stamp(0.000031)} [drm:amdgpu_job_timedout [amdgpu]] *ERROR* Process information: process browser pid 4242 thread browser:cs0 pid 4247`,
        c: "err",
      },
      { t: `${stamp(0.000412)} amdgpu 0000:c3:00.0: amdgpu: GPU reset begin!`, c: "warn" }
    );
    setOverlay("hang");
    await wait(1900);
    if (!alive.current) return;
    setOverlay(null);
    print(
      `${stamp()} amdgpu 0000:c3:00.0: amdgpu: MODE1 reset`,
      `${stamp(0.18)} amdgpu 0000:c3:00.0: amdgpu: GPU reset succeeded, trying to resume`,
      { t: `${stamp(0.24)} [drm] VRAM is lost due to GPU reset!`, c: "warn" },
      { t: `${stamp(0.61)} amdgpu 0000:c3:00.0: amdgpu: GPU reset(1) succeeded!`, c: "ok" },
      { t: "Recovered in two seconds. Finding out why it hung is the actual job.", c: "dim" }
    );
    findSecret("hang");
  };

  const panic = async () => {
    setPanicLines(0);
    setOverlay("panic");
    for (let i = 1; i <= PANIC.length; i++) {
      await wait(i < 4 ? 160 : 70);
      if (!alive.current) return;
      setPanicLines(i);
    }
    await wait(2200);
    if (!alive.current) return;
    setOverlay(null);
    setLines([
      { t: "amirOS 6.16.0-amdgpu (tty1)", c: "dim" },
      { t: "Rebooted. Relax: nothing was deleted, this shell has no disk.", c: "ok" },
    ]);
    findSecret("panic");
  };

  const run = async (raw: string) => {
    const cmd = raw.trim();
    print({ t: `${PROMPT} ${cmd}`, c: "cmd" });
    if (!cmd) return;
    history.current = [cmd, ...history.current.filter((h) => h !== cmd)].slice(0, 40);
    hIdx.current = -1;
    const [name, ...args] = cmd.split(/\s+/);
    switch (name) {
      case "help":
        print(
          "  whoami      who runs this machine",
          "  neofetch    this system, and your GPU",
          "  dmesg       the career, as a boot log",
          "  rocm-smi    GPU status",
          "  bench       multiply matrices on your GPU and check the answer",
          "  hang        time out the graphics ring, then recover",
          "  ls, cat, open, contact, secrets, clear, exit",
          { t: "  There is one more command. You shouldn't run it.", c: "dim" }
        );
        break;
      case "whoami":
        print(
          { t: "amir", c: "em" },
          `${profile.name}, ${profile.experience[0].role} at ${profile.experience[0].company}.`,
          profile.experience[0].summary
        );
        break;
      case "neofetch": {
        const start = Number(
          /\d{4}/.exec(profile.education.degrees.at(-1)?.year ?? "2019")?.[0] ?? 2019
        );
        const gpuName = webglRenderer();
        const art = [
          "   .-''''-.   ",
          " .'  .--.  '. ",
          "/   / () \\   \\",
          "|  |  ()  |  |",
          "\\   \\ () /   /",
          " '.  '--'  .' ",
          "   '-....-'   ",
        ];
        const info = [
          `${HOST}`,
          "---------",
          "OS: amirOS (Toronto)",
          "Kernel: 6.16.0-amdgpu",
          `Uptime: ${new Date().getFullYear() - start} years in engineering`,
          "Shell: zsh, and opinions about it",
          "Work: ROCm GPU drivers @ AMD",
          `Your GPU: ${gpuName}`,
        ];
        for (let i = 0; i < Math.max(art.length, info.length); i++)
          print({
            t: `${(art[i] ?? "").padEnd(16, " ")}${info[i] ?? ""}`,
            c: i === 0 ? "em" : undefined,
          });
        break;
      }
      case "dmesg":
        print(...careerLog());
        break;
      case "rocm-smi":
        print(
          {
            t: "=========================================== ROCm System Management Interface ===========================================",
            c: "dim",
          },
          {
            t: "===================================================== Concise Info =====================================================",
            c: "dim",
          },
          "Device  Node  IDs              Temp    Power   Partitions          SCLK     MCLK     Fan  Perf  PwrCap  VRAM%  GPU%",
          "              (DID,     GUID)  (Edge)  (Avg)   (Mem, Compute, ID)",
          {
            t: "========================================================================================================================",
            c: "dim",
          },
          {
            t: "0       2     0x74a1,   28851  41.0°C  163.0W  NPS1, SPX, 0        2100Mhz  1300Mhz  0%   auto  750.0W  0%     3%",
            c: "em",
          },
          {
            t: "========================================================================================================================",
            c: "dim",
          },
          {
            t: "================================================= End of ROCm SMI Log ==================================================",
            c: "dim",
          },
          { t: "(the fan reads 0% because MI300X boards are passively cooled)", c: "dim" }
        );
        break;
      case "bench":
        setBusy(true);
        await bench();
        setBusy(false);
        break;
      case "hang":
        setBusy(true);
        await hang();
        setBusy(false);
        break;
      case "sudo": {
        const rest = args.join(" ");
        if (/^rm\s+-(rf|fr)\s+\/\*?$/.test(rest)) {
          print(
            { t: "rm: it is dangerous to operate recursively on '/'", c: "err" },
            { t: "rm: use --no-preserve-root to override this failsafe", c: "err" }
          );
        } else if (
          /^rm\s+-(rf|fr)\s+--no-preserve-root\s+\/$/.test(rest) ||
          /^rm\s+--no-preserve-root\s+-(rf|fr)\s+\/$/.test(rest)
        ) {
          setBusy(true);
          await panic();
          setBusy(false);
        } else {
          print({
            t: "amir is not in the sudoers file. This incident will be reported.",
            c: "err",
          });
        }
        break;
      }
      case "rm":
        print({ t: "rm: Permission denied. Some commands need more confidence.", c: "err" });
        break;
      case "ls":
        if (args[0]?.replace(/\/$/, "") === "projects")
          print(
            ...profile.projects.map(
              (p) =>
                `  ${p.title
                  .split(":")[0]
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")}/`
            )
          );
        else print("about.txt  projects/  resume.pdf  secrets.txt");
        break;
      case "cat":
        if (args[0] === "about.txt") print(profile.summary);
        else if (args[0] === "secrets.txt") {
          const found = foundSecrets();
          print(
            { t: `${found.length} of ${SECRETS.length} found`, c: "em" },
            ...SECRETS.map(
              (s): Line =>
                found.includes(s.id)
                  ? { t: `  [x] ${s.label}`, c: "ok" }
                  : { t: `  [ ] ${s.hint}`, c: "dim" }
            )
          );
        } else if (args[0] === "resume.pdf")
          print({ t: "cat: resume.pdf: binary file. Try: open resume.pdf", c: "warn" });
        else print({ t: `cat: ${args[0] ?? ""}: No such file or directory`, c: "err" });
        break;
      case "open":
        if (args[0] === "resume.pdf") {
          window.open(profile.resumeUrl, "_blank", "noopener");
          print({ t: "Opening resume.pdf in a new tab.", c: "dim" });
        } else print({ t: `open: ${args[0] ?? "(nothing)"}: try open resume.pdf`, c: "err" });
        break;
      case "contact":
        print(
          `email     ${profile.social.email.replace("mailto:", "")}`,
          `linkedin  ${profile.social.linkedin}`,
          `github    ${profile.social.github}`
        );
        break;
      case "secrets":
        await run("cat secrets.txt");
        return;
      case "clear":
        setLines([]);
        break;
      case "exit":
      case "logout":
        onClose();
        break;
      default:
        print({ t: `${name}: command not found. Try help.`, c: "err" });
    }
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (busy) return;
      const v = value;
      setValue("");
      void run(v);
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const h = history.current;
      if (!h.length) return;
      hIdx.current = Math.max(
        -1,
        Math.min(h.length - 1, hIdx.current + (e.key === "ArrowUp" ? 1 : -1))
      );
      setValue(hIdx.current < 0 ? "" : h[hIdx.current]);
    } else if (e.key === "Tab") {
      e.preventDefault();
      const hits = COMMANDS.filter((c) => c.startsWith(value.trim()));
      if (hits.length === 1) setValue(hits[0] + " ");
      else if (hits.length > 1) print({ t: `${PROMPT} ${value}`, c: "cmd" }, hits.join("  "));
    }
  };

  // Esc closes from anywhere while the panel is open
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !overlay) onClose();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, overlay, onClose]);

  const tone: Record<Tone, string> = {
    dim: "text-ink-faint",
    ok: "text-[#7ee2a8]",
    err: "text-ember-text",
    em: "text-ink",
    cmd: "text-ink-muted",
    warn: "text-[#ffb46b]",
  };

  return (
    <>
      <div
        role="dialog"
        aria-label="Terminal"
        aria-modal="false"
        hidden={!open}
        className={cn(
          "fixed z-[90] flex flex-col overflow-hidden rounded-2xl border border-ember-line bg-[#070405]/95 font-mono text-[12.5px] leading-[1.55] text-ink-muted shadow-[0_30px_80px_-20px_rgba(240,24,46,0.35)] backdrop-blur-md",
          "inset-x-2 bottom-2 h-[72svh] sm:inset-x-auto sm:right-6 sm:bottom-20 sm:h-[min(460px,70svh)] sm:w-[min(720px,calc(100vw-3rem))]"
        )}
      >
        <div className="flex items-center justify-between border-b border-hairline px-4 py-2.5 text-[11px] tracking-[0.12em] text-ink-faint uppercase">
          <span>
            <span className="text-ember-text">●</span> {HOST}: ~
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close terminal"
            className="grid size-7 place-items-center rounded-full text-ink-muted transition-colors hover:bg-white/5 hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
        <div
          ref={body}
          data-lenis-prevent
          className="flex-1 overflow-auto overscroll-contain px-4 py-3"
          onClick={() => input.current?.focus()}
        >
          <div role="log" aria-live="polite" className="whitespace-pre">
            {lines.map((l, i) => (
              <div key={i} className={l.c ? tone[l.c] : undefined}>
                {l.t || " "}
              </div>
            ))}
          </div>
          <label className="mt-1 flex items-center gap-2">
            <span className="shrink-0 text-ember-text">{busy ? "…" : PROMPT}</span>
            <input
              ref={input}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={onKey}
              aria-label="Terminal command"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
              className="ap-term-input min-w-0 flex-1 bg-transparent text-ink caret-ember"
            />
          </label>
        </div>
      </div>

      {overlay === "hang" && (
        <div
          aria-hidden
          className="ap-gpu-hang pointer-events-auto fixed inset-0 z-[200] cursor-wait"
        >
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-mono text-[13px] tracking-[0.2em] text-ember-text uppercase">
            ring gfx_0.0.0 timeout · resetting GPU
          </div>
        </div>
      )}
      {overlay === "panic" && (
        <div
          aria-hidden
          className="pointer-events-auto fixed inset-0 z-[200] overflow-hidden bg-black p-5 font-mono text-[12px] leading-[1.45] text-[#d8d8d8] sm:p-8 sm:text-[14px]"
        >
          {PANIC.slice(0, panicLines).map((l, i) => (
            <div key={i} className="whitespace-pre-wrap">
              {l}
            </div>
          ))}
          {panicLines >= PANIC.length && (
            <div className="mt-4 animate-pulse">Rebooting in 3 seconds..</div>
          )}
        </div>
      )}
    </>
  );
}
