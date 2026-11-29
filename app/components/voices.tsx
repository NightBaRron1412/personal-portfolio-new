import Image from "next/image";
import { profile } from "@/data/profile";

const relation = ["Managed me", "Reported to me", "Worked beside me"];

export function Voices() {
  return (
    <section id="voices" aria-labelledby="voices-title" className="page py-16 lg:py-24">
      <div className="grid grid-cols-12 gap-x-6 border-t border-ink pt-5">
        <p className="label col-span-12 mb-6 text-ink md:col-span-3 md:mb-0">§05</p>
        <h2 id="voices-title" className="display-3 col-span-12 md:col-span-9">
          From people who&rsquo;ve worked with me
        </h2>
      </div>

      <div className="mt-14 grid grid-cols-12 gap-x-6">
        <ul className="col-span-12 grid gap-12 md:col-span-9 md:col-start-4 lg:grid-cols-3 lg:gap-8">
          {profile.testimonials.map((t, i) => (
            <li key={t.name}>
              <div>
                <figure>
                  <p className="label mb-4">{relation[i]}</p>
                  <blockquote className="font-serif text-[1.375rem] leading-[1.3] text-ink sm:text-2xl">
                    <span aria-hidden className="text-signal">&ldquo;</span>
                    {t.quote}&rdquo;
                  </blockquote>
                  <figcaption className="mt-6 flex items-center gap-3 border-t border-rule pt-4">
                    <Image src={t.avatar} alt="" width={40} height={40} className="h-10 w-10 object-cover grayscale" />
                    <span>
                      <span className="block text-[15px] font-medium text-ink">{t.name}</span>
                      <span className="block text-sm text-ink-3">{t.title}</span>
                    </span>
                  </figcaption>
                </figure>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
