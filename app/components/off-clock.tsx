import Image from "next/image";
import games from "@/data/games.json";
import meta from "@/data/games.meta.json";
import { LastPlayed } from "./last-played";

type Meta = Record<string, { cover: string; url?: string; year?: string }>;

export function OffClock() {
  const m = meta as Meta;
  const current = games.find((g) => g.status === "currently playing");

  return (
    <section id="off-the-clock" aria-labelledby="off-title" className="page py-16 lg:py-24">
      <div className="grid grid-cols-12 gap-x-6 gap-y-12 border-t border-ink pt-5">
        <div className="col-span-12 md:col-span-3">
          <p className="label text-ink">§06</p>
        </div>
        <div className="col-span-12 md:col-span-9 lg:col-span-4">
          <h2 id="off-title" className="display-3">
            Off the clock
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-ink-2">
            Story-heavy games, mostly: the kind where a side quest gets the same care as the main plot. And, lately,
            a lot of FC 27.
          </p>
          {current ? (
            <p className="mt-6 text-[15px] text-ink">
              <span className="label mr-2">Now playing</span>
              <a href={m[current.slug]?.url} target="_blank" rel="noopener noreferrer" className="link">
                {current.title}
              </a>
              <span className="mt-1 block text-sm text-ink-3">{current.note}</span>
            </p>
          ) : null}
          <LastPlayed />
        </div>

        <ul className="col-span-12 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 md:col-span-9 md:col-start-4 lg:col-span-5 lg:col-start-8 lg:grid-cols-4 lg:gap-x-3">
          {games.map((g) => (
            <li key={g.slug}>
              <a href={m[g.slug]?.url} target="_blank" rel="noopener noreferrer" className="group block" title={g.note}>
                <div className="relative aspect-[2/3] overflow-hidden bg-paper-2">
                  <Image
                    src={m[g.slug].cover}
                    alt={`${g.title} cover`}
                    fill
                    sizes="(min-width: 1024px) 10vw, (min-width: 640px) 22vw, 45vw"
                    className="object-cover"
                  />
                </div>
                <p className="mt-2 text-sm leading-snug text-ink group-hover:underline">{g.title}</p>
                <p className="label mt-0.5">{g.status[0].toUpperCase() + g.status.slice(1)}</p>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
