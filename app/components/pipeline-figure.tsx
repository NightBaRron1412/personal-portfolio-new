/**
 * DeepParse in one picture: the stochastic step runs once, offline; the
 * deterministic step runs on every line. Drawn in HTML so it reflows on mobile.
 */
const Box = ({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "signal" }) => (
  <div className={`border px-3 py-3 text-[13px] leading-snug ${tone === "signal" ? "border-signal text-ink" : "border-ink/70 text-ink"}`}>{children}</div>
);
const Arrow = () => (
  <span aria-hidden className="flex items-center justify-center text-ink-3 max-sm:rotate-90">
    →
  </span>
);

export function PipelineFigure({ figure = "Fig. 2" }: { figure?: string }) {
  return (
    <figure className="border-t border-ink pt-3" aria-labelledby="fig-pipeline">
      <p className="label">
        <span className="text-ink">{figure}</span> &nbsp;DeepParse, two phases
      </p>

      <div className="mt-5 space-y-6">
        <div>
          <p className="label mb-2">
            Once, at install time · <span className="text-signal">stochastic</span>
          </p>
          <div className="grid items-stretch gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <Box>Sample ~50 logs by entropy</Box>
            <Arrow />
            <Box tone="signal">Fine-tuned 8B LLM writes regex masks</Box>
            <Arrow />
            <Box>Validated mask bundle</Box>
          </div>
        </div>
        <div>
          <p className="label mb-2">Every line, forever · deterministic</p>
          <div className="grid items-stretch gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <Box>Incoming log line</Box>
            <Arrow />
            <Box>Masks insert typed placeholders</Box>
            <Arrow />
            <Box>Drain clusters → template ID</Box>
          </div>
        </div>
        <div tabIndex={0} role="region" aria-label="Example log line before and after masking" className="overflow-x-auto border-l-2 border-rule pl-4 font-mono text-[12px] leading-relaxed text-ink-2">
          <p className="whitespace-nowrap">Received block blk_-1608999687919862906 of size 91178 from /10.250.19.102</p>
          <p className="whitespace-nowrap text-ink">
            Received block <span className="diff">&lt;VAR:BLOCK&gt;</span> of size <span className="diff">&lt;VAR:NUM&gt;</span> from /
            <span className="diff">&lt;VAR:IP&gt;</span>
          </p>
        </div>
      </div>

      <figcaption id="fig-pipeline" className="mt-4 text-sm leading-relaxed text-ink-2">
        The model&rsquo;s judgment is used once and frozen into rules, so identical lines always get identical templates.
        Example line is illustrative, in the style of the HDFS dataset.
      </figcaption>
    </figure>
  );
}
