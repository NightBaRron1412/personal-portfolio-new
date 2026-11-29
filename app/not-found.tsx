import Link from "next/link";

export default function NotFound() {
  return (
    <section className="page grid min-h-[70vh] grid-cols-12 content-center gap-x-6 py-24">
      <p className="label col-span-12 md:col-span-3">
        <span className="text-ink">Error 404</span>
      </p>
      <div className="col-span-12 md:col-span-9">
        <h1 className="display-1">
          Signal lost
        </h1>
        <p className="lede mt-6 max-w-prose">
          This page doesn&rsquo;t exist, which is at least a consistent result: you&rsquo;ll get the same 404 every time.
        </p>
        <Link href="/" className="group link mt-8 inline-flex min-h-11 items-center gap-2 text-[15px]">
          <span className="arrow" aria-hidden>←</span> Back to home
        </Link>
      </div>
    </section>
  );
}
