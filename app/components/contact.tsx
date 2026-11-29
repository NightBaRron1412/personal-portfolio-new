import { profile } from "@/data/profile";
import { CopyButton } from "./copy-button";
import { ContactForm } from "./contact-form";

export function Contact() {
  const email = profile.contact.email;
  const links = [
    { label: "LinkedIn", href: profile.social.linkedin },
    { label: "GitHub", href: profile.social.github },
    { label: "GitHub (AMD)", href: profile.social.githubAmd },
    { label: "Résumé, PDF", href: profile.resumeUrl }
  ];

  return (
    <section id="contact" aria-labelledby="contact-title" className="page py-16 lg:py-24">
      <div className="grid grid-cols-12 gap-x-6 gap-y-16 border-t border-ink pt-5">
        <p className="label col-span-12 text-ink md:col-span-3">§07 &nbsp;Contact</p>

        <div className="col-span-12 md:col-span-9 lg:col-span-5">
          <h2 id="contact-title" className="display-1">
            Write to me
          </h2>
          <p className="mt-8 max-w-prose text-[17px] leading-relaxed text-ink-2">
            A role, a hard systems problem, a research idea, or just comparing notes on drivers and determinism. Email is
            fastest.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-4 border-y border-rule py-3">
            <a href={`mailto:${email}`} className="link break-all text-xl font-medium leading-tight tracking-tight sm:text-2xl">
              {email}
            </a>
            <CopyButton text={email} label="Copy" />
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-6 text-[15px]">
            {links.map((l) => (
              <li key={l.label}>
                <a href={l.href} target="_blank" rel="noopener noreferrer" className="group link inline-flex min-h-11 items-center gap-1">
                  {l.label} <span className="arrow" aria-hidden>↗</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="col-span-12 md:col-span-9 md:col-start-4 lg:col-span-4 lg:col-start-9">
          <ContactForm />
        </div>
      </div>
    </section>
  );
}
