"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { profile } from "@/data/profile";
import { ThemeToggle } from "./theme-toggle";

export const NAV = [
  { id: "work", label: "Work" },
  { id: "research", label: "Research" },
  { id: "path", label: "Path" },
  { id: "contact", label: "Contact" }
];

export function SiteHeader() {
  const pathname = usePathname();
  const onHome = pathname === "/";
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  // Highlight the section currently under the reading line (home only).
  useEffect(() => {
    if (!onHome) return setActive(null);
    const els = NAV.map((n) => document.getElementById(n.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(e.target.id);
          else setActive((a) => (a === e.target.id ? null : a));
        }
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [onHome]);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const href = (id: string) => (onHome ? `#${id}` : `/#${id}`);

  return (
    <header className="sticky top-0 z-50 border-b border-rule bg-paper/90 backdrop-blur-sm supports-[backdrop-filter]:bg-paper/75">
      <div className="page flex h-14 items-center justify-between gap-6">
        <Link href="/" className="font-serif text-[1.375rem] leading-none tracking-tight" aria-label={`${profile.name}, home`}>
          Amir Shetaia
        </Link>

        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex items-center gap-7 text-sm">
            {NAV.map((n) => (
              <li key={n.id}>
                <a
                  href={href(n.id)}
                  aria-current={active === n.id ? "true" : undefined}
                  className="relative py-2 text-ink-2 transition-colors hover:text-ink aria-[current]:text-ink"
                >
                  {n.label}
                  <span
                    aria-hidden
                    className={`absolute -bottom-px left-0 h-px w-full origin-left bg-signal transition-transform duration-300 ease-out ${
                      active === n.id ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1">
          <a
            href={profile.resumeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group hidden min-h-11 items-center gap-1 px-3 text-sm text-ink-2 hover:text-ink sm:inline-flex"
          >
            Résumé <span className="arrow" aria-hidden>↗</span>
          </a>
          <ThemeToggle />
          <button
            type="button"
            className="inline-flex min-h-11 items-center px-3 text-sm md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>

      {open ? (
        <nav id="mobile-nav" aria-label="Primary" className="border-t border-rule bg-paper md:hidden">
          <ul className="page flex flex-col py-4">
            {NAV.map((n) => (
              <li key={n.id}>
                <a href={href(n.id)} onClick={() => setOpen(false)} className="block py-3 font-serif text-4xl">
                  {n.label}
                </a>
              </li>
            ))}
            <li className="mt-4 border-t border-rule pt-4">
              <a href={profile.resumeUrl} target="_blank" rel="noopener noreferrer" className="block py-3 text-base">
                Résumé (PDF) ↗
              </a>
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
