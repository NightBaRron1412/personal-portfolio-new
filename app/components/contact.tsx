"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { contactSchema as schema } from "@/lib/contact";
import type { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { ArrowUpRight, Copy, Github, Linkedin, Mail, Send } from "lucide-react";
import { profile } from "@/data/profile";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Reveal } from "./reveal";
import { ScrollTrigger } from "@/lib/gsap";
import { useMotionGSAP } from "./ds/use-motion";
import { drawCrow, loadCrowAtlas, type Crow } from "./aperture/crow-engine";
import { storyEnd } from "./aperture/seams";

type FormValues = z.infer<typeof schema>;

const email = profile.contact.email;

export function Contact() {
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    setFeedback("");
    setSent(false);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
        signal: AbortSignal.timeout(20000),
      });
      if (res.status === 429) {
        const seconds = Math.max(1, Number(res.headers.get("Retry-After")) || 60);
        setFeedback(
          `Please wait ${seconds} seconds before trying again. Your message is still here.`
        );
        return;
      }
      if (!res.ok) throw new Error("Failed");
      setSent(true);
      setFeedback("Message sent, thank you. I’ll get back to you soon.");
      reset();
    } catch {
      setFeedback(
        "Couldn’t send your message. Your draft is still here; try again or use the email link."
      );
    } finally {
      setLoading(false);
    }
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      toast.success("Email copied");
    } catch {
      toast.error("Couldn’t copy");
    }
  };

  const links = [
    { icon: Mail, label: email, href: `mailto:${email}` },
    { icon: Github, label: "github.com/NightBaRron1412", href: profile.social.github },
    { icon: Github, label: "github.com/ashetaia-amd · AMD", href: profile.social.githubAmd },
    { icon: Linkedin, label: "linkedin.com/in/ashetaia", href: profile.social.linkedin },
  ];

  return (
    <div data-seam-list className="space-y-16 sm:space-y-20">
      <Finale onCopy={copyEmail} />
      {/* on a laptop this is one pinned scene, dived into through the moon;
          on a phone (where a form and its keyboard need the page) it scrolls */}
      <div>
      <div
        data-dive-in
        className="grid gap-10 pt-16 lg:sticky lg:top-0 lg:h-svh lg:grid-cols-12 lg:content-center lg:gap-14 lg:pt-20"
      >
        {/* Left: the invitation and the direct lines */}
        <Reveal className="lg:col-span-5">
          <div className="flex h-full flex-col">
            <p className="font-headline text-[clamp(1.6rem,2.8vw,2.4rem)] leading-[1.05] font-bold tracking-[-0.03em] text-ink">
              Have a hard systems problem?
            </p>
            <p className="mt-4 max-w-[40ch] font-body text-[16px] leading-relaxed text-ink-muted">
              Drivers, performance, reproducibility or verification. I read every message and reply
              within a day or two.
            </p>
            <ul className="mt-7 border-b border-hairline font-mono text-[13px]">
              {links.map((l) => {
                const Icon = l.icon;
                const external = l.href.startsWith("http");
                return (
                  <li key={l.label} className="flex items-center gap-2 border-t border-hairline">
                    <a
                      href={l.href}
                      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className="group flex min-h-12 min-w-0 flex-1 items-center gap-3 text-ink-muted transition-colors hover:text-ink"
                    >
                      <Icon
                        aria-hidden
                        className="size-4 shrink-0 text-ink-faint transition-colors group-hover:text-ember-text"
                      />
                      <span className="truncate">{l.label}</span>
                      <ArrowUpRight
                        aria-hidden
                        className="ml-auto size-4 shrink-0 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100"
                      />
                    </a>
                    {l.icon === Mail ? (
                      <button
                        onClick={copyEmail}
                        aria-label="Copy email"
                        className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-faint transition-colors hover:text-ember-text"
                      >
                        <Copy className="size-3.5" />
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <p className="mt-5 font-mono text-[12px] text-ink-faint">
              <span className="text-ember-text">Ontario, Canada</span> · open to interesting work
            </p>
          </div>
        </Reveal>

        {/* Right: the form */}
        <Reveal delay={90} className="lg:col-span-7">
          <form
            onSubmit={handleSubmit(onSubmit)}
            aria-busy={loading}
            noValidate
            className="space-y-5 border-t border-hairline pt-6"
            suppressHydrationWarning
          >
            <p aria-hidden className="font-mono text-[12px] text-ink-faint">
              <span className="text-ember-text">$</span> mail amir
            </p>
            {/* honeypot */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="hidden"
              {...register("website")}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="cf-name" label="Name" error={errors.name?.message}>
                <Input
                  id="cf-name"
                  autoComplete="name"
                  maxLength={80}
                  placeholder="Your name"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "cf-name-error" : undefined}
                  {...register("name")}
                />
              </Field>
              <Field id="cf-email" label="Email" error={errors.email?.message}>
                <Input
                  id="cf-email"
                  autoComplete="email"
                  maxLength={200}
                  type="email"
                  placeholder="you@example.com"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "cf-email-error" : undefined}
                  {...register("email")}
                />
              </Field>
            </div>
            <Field id="cf-message" label="Message" error={errors.message?.message}>
              <Textarea
                id="cf-message"
                maxLength={5000}
                rows={7}
                placeholder="What are you working on?"
                aria-invalid={!!errors.message}
                aria-describedby={errors.message ? "cf-message-error" : undefined}
                {...register("message")}
              />
            </Field>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-12 items-center gap-2 rounded-pill bg-[#d81428] px-6 font-body text-[15px] font-semibold text-white transition-[background-color,box-shadow] duration-300 hover:bg-[#ef1a31] hover:shadow-[0_0_30px_rgba(240,24,46,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-text disabled:opacity-60"
              >
                {loading ? "Sending…" : "Send message"}
                {!loading ? <Send aria-hidden className="size-4" /> : null}
              </button>
              <p
                role="status"
                aria-live="polite"
                className="min-h-5 flex-1 font-body text-[14px] leading-relaxed text-ink-muted"
              >
                {sent ? <span className="mr-2 font-mono text-ember-text">250 OK</span> : null}
                {feedback}
              </p>
            </div>
          </form>
        </Reveal>
      </div>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block font-mono text-[12px] text-ink-faint">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-red-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Itachi's Mangekyō, small enough to be a full stop. */
function MangekyoStop({ className }: { className?: string }) {
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden className={className}>
      <circle r="48" fill="#d0101f" stroke="#000" strokeWidth="4" />
      {[0, 120, 240].map((a) => (
        <path
          key={a}
          transform={`rotate(${a})`}
          d="M2 -10 C 20 -30, 44 -26, 46 -4 C 34 -16, 18 -12, 8 2 Z"
          fill="#000"
        />
      ))}
      <circle r="13" fill="#000" />
      <circle r="3.5" fill="#ff2a40" />
    </svg>
  );
}

/**
 * The last screen: the blood moon rises behind one line, "Let's build
 * something correct", whose full stop is a Mangekyō that turns once as the
 * line lands, while a few crows cross the moon. With reduced motion the line
 * and the moon simply rest in place.
 */
function Finale({ onCopy }: { onCopy: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      const cv = canvas.current;
      if (!el || !cv || reduced) return;
      loadCrowAtlas();
      el.dataset.pin = "on";
      const l1 = el.querySelector<HTMLElement>("[data-l1]");
      const l2 = el.querySelector<HTMLElement>("[data-l2]");
      const moon = el.querySelector<HTMLElement>("[data-moon]");
      const mk = el.querySelector<HTMLElement>("[data-mk]");
      const ctx = cv.getContext("2d");
      const render = (p: number) => {
        const t = ss(0, 0.55, p);
        if (l1) l1.style.transform = `translateX(${((1 - t) * -60).toFixed(2)}vw)`;
        if (l2) l2.style.transform = `translateX(${((1 - t) * 60).toFixed(2)}vw)`;
        const m = ss(0, 0.7, p);
        if (moon)
          moon.style.transform = `translate(-50%, ${lerp(40, -50, m).toFixed(2)}%) scale(${lerp(0.5, 0.62, m).toFixed(3)})`;
        if (mk) {
          mk.style.transform = `rotate(${(ss(0.5, 0.75, p) * 360).toFixed(1)}deg) scale(${(0.6 + 0.4 * ss(0.45, 0.55, p)).toFixed(3)})`;
          mk.style.opacity = String(ss(0.42, 0.52, p));
        }
        if (!ctx) return;
        const r = cv.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const W = r.width;
        const H = r.height;
        if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
          cv.width = Math.round(W * dpr);
          cv.height = Math.round(H * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        const size = Math.min(1, W / 1100 + 0.45);
        for (let k = 0; k < 5; k++) {
          const f = ss(0.3 + k * 0.04, 0.85 + k * 0.03, p);
          if (f <= 0 || f >= 1) continue;
          const crow: Crow = {
            x: lerp(-0.1, 1.1, f) * W + k * 30,
            y: H * (0.26 + 0.06 * k) - Math.sin(f * Math.PI) * H * 0.08,
            vx: 1,
            vy: -Math.cos(f * Math.PI) * 0.15,
            size: 30 * size * (0.8 + 0.08 * k),
            depth: 1,
            alpha: 1,
            phase: p * 70 + k * 1.3,
            hz: 0,
            glide: 0,
            gliding: false,
            modeLeft: 0,
            seed: k,
            age: 0,
          };
          drawCrow(ctx, crow);
        }
      };
      const st = ScrollTrigger.create({
        trigger: el,
        // starts while the stage is still rising: when it is dived into from
        // the game covers, the moon is already coming up inside the portal
        start: () => `top ${window.innerHeight * 0.85}px`,
        end: storyEnd(el),
        invalidateOnRefresh: true,
        onUpdate: (self) => render(self.progress),
        onRefresh: (self) => render(self.progress),
      });
      render(st.progress);
      return () => {
        st.kill();
        delete el.dataset.pin;
        [l1, l2, moon, mk].forEach((n) => n && ((n.style.transform = ""), (n.style.opacity = "")));
        ctx?.clearRect(0, 0, cv.width, cv.height);
      };
    },
    { scope: root }
  );

  return (
    <div ref={root} className="group/fin relative data-[pin=on]:h-[220vh]">
      <div className="ap-track">
      <div data-dive-in data-dive-out data-portal-sel="[data-moon]" className="relative grid min-h-[86svh] content-center group-data-[pin=on]/fin:sticky group-data-[pin=on]/fin:top-0 group-data-[pin=on]/fin:h-svh">
        {/* the moon, full-bleed behind the line */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-1/2 w-screen -translate-x-1/2 overflow-hidden"
        >
          <div
            data-moon
            className="ap-fin-moon absolute top-1/2 left-1/2 aspect-square w-[min(130vw,1300px)] rounded-full"
            style={{ transform: "translate(-50%, -50%) scale(0.62)" }}
          />
          <canvas data-free ref={canvas} className="absolute inset-0 block h-full w-full" />
        </div>

        <h3 className="relative font-headline text-[clamp(2rem,8.6vw,8.25rem)] lg:text-[clamp(2.6rem,7.4vw,8.25rem)] leading-[0.92] font-extrabold tracking-[-0.05em] text-ink [text-shadow:0_6px_40px_rgba(0,0,0,0.6)]">
          <span data-l1 className="block will-change-transform">
            Let&apos;s build
          </span>
          <span data-l2 className="block text-right whitespace-nowrap will-change-transform">
            something <span className="text-ember">correct</span>
            <span data-mk className="ml-[0.04em] inline-block size-[0.36em] align-baseline">
              <MangekyoStop className="block size-full" />
            </span>
            <span className="sr-only">.</span>
          </span>
        </h3>

        <div className="relative mt-8 flex flex-wrap items-center gap-4">
          <a
            href={`mailto:${email}`}
            className="inline-flex min-h-14 items-center gap-3 rounded-pill bg-[#d81428] px-7 font-body text-[clamp(15px,1.5vw,19px)] font-semibold text-white transition-colors hover:bg-[#ef1a31] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-text"
          >
            {email} <ArrowUpRight aria-hidden className="size-5" />
          </a>
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex min-h-14 items-center gap-2 rounded-pill border border-hairline-strong px-6 font-body text-[15px] font-semibold text-ink transition-colors hover:border-ember hover:text-ember-text"
          >
            <Copy aria-hidden className="size-4" /> Copy
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
