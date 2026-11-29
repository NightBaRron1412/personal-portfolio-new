import Link from "next/link";
import { profile } from "@/data/profile";

export function Footer() {
  return (
    <footer className="border-t border-rule">
      <div className="page grid grid-cols-12 gap-x-6 gap-y-6 py-10 text-sm text-ink-3">
        <p className="col-span-12 md:col-span-3">
          <Link href="/" className="font-serif text-xl text-ink">
            {profile.name}
          </Link>
        </p>
        <p className="col-span-12 max-w-prose md:col-span-6">
          Set in Instrument Serif, Inter and JetBrains Mono. Built with Next.js. Fig. 1 runs real floating-point
          arithmetic in your browser, every time you press the button.
        </p>
        <p className="col-span-12 md:col-span-3 md:text-right">
          © {new Date().getFullYear()} · {profile.location.replace("Toronto area, ", "")}
        </p>
      </div>
    </footer>
  );
}
