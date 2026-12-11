import type { Metadata } from "next/types";
import type { ReactNode } from "react";

// Internal review pages for the redesign. Not linked, not indexed.
export const metadata: Metadata = {
  title: "Lab | Amir Shetaia",
  robots: { index: false, follow: false },
};

export default function LabLayout({ children }: { children: ReactNode }) {
  return children;
}
