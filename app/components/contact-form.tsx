"use client";

import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";

type Field = "name" | "email" | "message";

// Browser-native constraint validation keeps zod/react-hook-form out of the client bundle.
// The API route still validates with lib/contact.ts (zod): that's the trust boundary.
const MESSAGES: Record<Field, string> = {
  name: "Name must be at least 2 characters",
  email: "Please enter a valid email",
  message: "Message must be at least 10 characters"
};

export function ContactForm() {
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  const check = (form: HTMLFormElement) => {
    const next: Partial<Record<Field, string>> = {};
    for (const f of ["name", "email", "message"] as Field[]) {
      const el = form.elements.namedItem(f) as HTMLInputElement;
      el.value = el.value.trimStart();
      if (!el.checkValidity() || el.value.trim().length < el.minLength) next[f] = MESSAGES[f];
    }
    setErrors(next);
    return next;
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const bad = Object.keys(check(form));
    if (bad.length) return (form.elements.namedItem(bad[0]) as HTMLElement).focus();

    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      if (res.status === 429) return void toast.error("Too many messages. Try again in a minute.");
      if (res.status === 400) return void toast.error("Please check your email address and message.");
      if (!res.ok) throw new Error(String(res.status));
      toast.success("Sent. I'll reply soon.");
      form.reset();
      setErrors({});
    } catch {
      toast.error("Couldn't send. Please email me directly.");
    } finally {
      setLoading(false);
    }
  };

  const input = (f: Field) => ({
    id: `cf-${f}`,
    name: f,
    required: true,
    "aria-invalid": !!errors[f],
    "aria-describedby": errors[f] ? `cf-${f}-err` : undefined,
    className: "field"
  });
  const error = (f: Field) =>
    errors[f] ? (
      <p id={`cf-${f}-err`} className="mt-2 text-sm text-signal">
        {errors[f]}
      </p>
    ) : null;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-7" aria-label="Contact form">
      <p className="label text-ink">Or leave a note here</p>
      {/* honeypot: hidden from people, irresistible to bots */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      <div>
        <label htmlFor="cf-name" className="label">Name</label>
        <input {...input("name")} type="text" autoComplete="name" minLength={2} maxLength={80} placeholder="Your name" />
        {error("name")}
      </div>
      <div>
        <label htmlFor="cf-email" className="label">Email</label>
        <input {...input("email")} type="email" autoComplete="email" maxLength={200} placeholder="you@example.com" />
        {error("email")}
      </div>
      <div>
        <label htmlFor="cf-message" className="label">Message</label>
        <textarea {...input("message")} rows={5} minLength={10} maxLength={5000} placeholder="What are you working on?" className="field resize-y" />
        {error("message")}
      </div>

      <button type="submit" disabled={loading} className="btn btn-solid group w-full justify-between disabled:opacity-60">
        {loading ? "Sending…" : "Send"}
        <span className="arrow arrow-right" aria-hidden>→</span>
      </button>
    </form>
  );
}
