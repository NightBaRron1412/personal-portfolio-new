import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { prefersReducedMotion } from "./motion";
import { anchorFor, navigateTo } from "./navigate";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const scrollToId = (id: string) => {
  if (navigateTo(id)) return;
  const element = document.getElementById(id);
  if (element) {
    anchorFor(element).scrollIntoView({ behavior: prefersReducedMotion() ? "instant" : "smooth", block: "start" });
  }
};
