import { preload } from "react-dom";
import { Nav } from "./components/nav";
import { ScrollProgress } from "./components/scroll-progress";
import { BackToTop } from "./components/back-to-top";
import { ApertureHero } from "./components/aperture/hero";
import { GenjutsuTransition } from "./components/aperture/genjutsu";
import { Hud } from "./components/aperture/hud";
import { Seams } from "./components/aperture/seams";
import { GenjutsuWorld } from "./components/aperture/genjutsu-world";
import { SmoothScroll } from "./components/ds/smooth-scroll";
import { Arrival } from "./components/aperture/arrival";
import { Section } from "./components/section";
import { sectionIndex } from "./components/nav-data";
import { ApAbout } from "./components/aperture/about";
import { ApCapabilities } from "./components/aperture/capabilities";
import { ApProjects } from "./components/aperture/projects";
import { ExperienceSwitch } from "./components/aperture/experience-switch";
import { EducationSwitch } from "./components/aperture/education-switch";
import { Games } from "./components/games";
import { Contact } from "./components/contact";
import { Signals } from "./components/signals";
import { CrowQuotes } from "./components/aperture/crow-quotes";
import { Footer } from "./components/footer";
import { SpotifyWidget } from "./components/spotify-widget";
import { Terminal } from "./components/aperture/terminal";
import { Secrets } from "./components/aperture/secrets";

export default function HomePage() {
  preload("/fonts/aperture-name.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <SmoothScroll>
      {/* skip-to-content: first focusable element, visible only on keyboard focus */}
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-100 focus:rounded-lg focus:border focus:border-accent focus:bg-bg-main focus:px-4 focus:py-2 focus:text-sm focus:text-text-primary focus:shadow-glow"
      >
        Skip to content
      </a>
      <GenjutsuWorld />
      <ScrollProgress />
      <Nav />
      <main id="content" className="relative z-10">
        <ApertureHero />
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Arrival />

          <Section id="about" index={sectionIndex("about")} title="About" meta="profile">
            <ApAbout />
          </Section>

          <Section id="skills" index={sectionIndex("skills")} title="Capabilities" meta="stack">
            <ApCapabilities />
          </Section>

          <Section
            id="work"
            index={sectionIndex("work")}
            title="Projects"
            meta="case studies + archive"
          >
            <ApProjects />
          </Section>

          <Section
            id="experience"
            index={sectionIndex("experience")}
            title="Experience"
            meta="timeline"
            lead="Robotics clubs and embedded benches, then cloud, HPC and research. Now GPU drivers at AMD."
          >
            <ExperienceSwitch />
          </Section>

          <Section
            id="education"
            index={sectionIndex("education")}
            title="Education & Awards"
            meta="credentials"
            lead="Where the foundations were poured, and the moments that said I was on the right track."
          >
            <EducationSwitch />
          </Section>

          <Section
            id="signals"
            index={sectionIndex("signals")}
            title="Live Signals"
            meta="realtime"
            lead="Not a static résumé. Live proof I'm still building."
          >
            <Signals />
          </Section>

          <Section
            id="testimonials"
            index={sectionIndex("testimonials")}
            title="References"
            meta="people"
            lead="In the words of the people I've built and shipped with."
          >
            <CrowQuotes />
          </Section>

          <Section
            id="games"
            index={sectionIndex("games")}
            title="Off the Clock"
            meta="games"
            lead="When I'm not in the kernel, these are the worlds I get lost in: story-first and cinematic."
          >
            <Games />
          </Section>

          <Section
            id="contact"
            index={sectionIndex("contact")}
            title="Contact"
            meta="say hi"
            lead="A role, a collaboration, or just comparing notes."
          >
            <Contact />
          </Section>

          <Footer />
        </div>
      </main>
      <SpotifyWidget />
      <BackToTop />
      <Seams />
      <Hud />
      <Terminal />
      <Secrets />
      <GenjutsuTransition />
    </SmoothScroll>
  );
}
