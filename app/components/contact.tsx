"use client";

import { useState } from "react";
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
import { WorldMap } from "./world-map";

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
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
      {/* Left: the invitation and the direct lines */}
      <Reveal className="lg:col-span-5">
        <div className="flex h-full flex-col">
          <p className="font-headline text-[clamp(1.9rem,3.4vw,2.9rem)] leading-[1.02] font-bold tracking-[-0.03em] text-ink">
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
          {/* dotted world map: the places I've worked from */}
          <div className="relative mt-6 hidden flex-1 lg:block">
            <WorldMap className="opacity-80" />
          </div>
        </div>
      </Reveal>

      {/* Right: the form */}
      <Reveal delay={90} className="lg:col-span-7">
        <form
          onSubmit={handleSubmit(onSubmit)}
          aria-busy={loading}
          noValidate
          className="space-y-5 rounded-2xl border border-hairline bg-[#0a0406]/70 p-5 sm:p-7"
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
