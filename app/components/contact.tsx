"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import type { contactSchema as schema } from "@/lib/contact";
import type { z } from "zod";
import { Ridge } from "./aperture/ridge";
import toast from "react-hot-toast";
import { ArrowUpRight, Copy, Send } from "lucide-react";
import { profile } from "@/data/profile";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
type FormValues = z.infer<typeof schema>;

const email = profile.contact.email;

export function Contact() {
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    async resolver(...args) {
      const modules = await Promise.all([
        import("@/lib/contact"),
        import("@hookform/resolvers/zod"),
      ]).catch(() => null);
      if (!modules) {
        return { values: {}, errors: { root: { type: "load", message: "Couldn’t load the form. Try again or email me." } } };
      }
      const [{ contactSchema }, { zodResolver }] = modules;
      return zodResolver(contactSchema)(...args);
    },
  });

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    setFeedback("");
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
      setFeedback("Message sent. Thanks for writing.");
      reset();
    } catch {
      setFeedback("Couldn’t send your message. Your draft is safe. Try again or email me.");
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
    ["GitHub", profile.social.github],
    ["AMD GitHub", profile.social.githubAmd],
    ["LinkedIn", profile.social.linkedin],
  ];

  return (
    <div data-dive-in className="ap-contact relative isolate">
      <Ridge />
      <div className="ap-signoff-track">
        <div className="ap-signoff">
          <h3 className="font-headline text-[min(18cqi,7.25rem)] whitespace-nowrap leading-[0.91] font-extrabold tracking-[-0.055em] text-ink">
            Send me
            <br />
            the <span className="text-ember-text">trace.</span>
          </h3>
          <p className="mt-5 max-w-[36ch] text-base leading-relaxed text-ink-muted">
            A stubborn bug, a performance puzzle, or an idea you want to build. I read every message.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <a
              href={`mailto:${email}`}
              className="font-headline text-[clamp(1.15rem,2vw,1.7rem)] font-semibold tracking-tight text-ink underline decoration-ember/70 underline-offset-8 hover:text-ember-text"
            >
              {email}
            </a>
            <button
              type="button"
              onClick={copyEmail}
              aria-label="Copy email"
              className="grid size-11 place-items-center text-ink-muted hover:text-ember-text"
            >
              <Copy aria-hidden size={16} />
            </button>
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-5 font-mono text-[12px] text-ink-muted">
            {links.map(([label, href]) => (
              <li key={href}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1 hover:text-ember-text"
                >
                  {label}
                  <ArrowUpRight aria-hidden size={13} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <form
        onSubmit={handleSubmit(onSubmit)}
        aria-busy={loading}
        noValidate
        className="space-y-7"
        suppressHydrationWarning
      >
        {/* honeypot */}
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          className="hidden"
          {...register("website")}
        />
        <div className="grid gap-7 sm:grid-cols-2">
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
            rows={4}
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
            {errors.root?.message ?? feedback}
          </p>
        </div>
      </form>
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
      <label
        htmlFor={id}
        className="block font-mono text-[11px] tracking-[0.14em] text-ink-muted uppercase"
      >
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
