export const NAV_LINKS = [
  { id: "about", label: "About" },
  { id: "skills", label: "Skills" },
  { id: "work", label: "Work" },
  { id: "experience", label: "Experience" },
  { id: "education", label: "Education" },
  { id: "signals", label: "Signals" },
  { id: "games", label: "Games" },
  { id: "contact", label: "Contact" },
] as const;

/**
 * Every numbered section in page order, with the number its header shows. The
 * HUD counts from this list so its "07 / 09" always matches the page. The nav
 * leaves References out to stay short; the HUD does not.
 */
export const SECTIONS = [
  { id: "about", label: "About", index: "01" },
  { id: "skills", label: "Capabilities", index: "02" },
  { id: "work", label: "Projects", index: "03" },
  { id: "experience", label: "Experience", index: "04" },
  { id: "education", label: "Education", index: "05" },
  { id: "signals", label: "Signals", index: "06" },
  { id: "testimonials", label: "References", index: "07" },
  { id: "games", label: "Games", index: "08" },
  { id: "contact", label: "Contact", index: "09" },
] as const;

export const sectionIndex = (id: (typeof SECTIONS)[number]["id"]) =>
  SECTIONS.find((s) => s.id === id)!.index;
