import type { Metadata } from "next/types";
import { Hero } from "./components/hero";
import { Work } from "./components/work";
import { Research } from "./components/research";
import { Path } from "./components/path";
import { Recognition } from "./components/recognition";
import { Voices } from "./components/voices";
import { OffClock } from "./components/off-clock";
import { Contact } from "./components/contact";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * The homepage reads top to bottom as an argument:
 * the claim (hero + Fig. 1) → the evidence (work, research) → how it came to be (path)
 * → what others saw (recognition, voices) → the person (off the clock) → an invitation.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <Work />
      <Research />
      <Path />
      <Recognition />
      <Voices />
      <OffClock />
      <Contact />
    </>
  );
}
