"use client";

import { Users } from "lucide-react";
import { profile } from "@/data/profile";
import { useMotionPreference } from "../../motion-provider";
import { Education } from "../education";
import { Datasheet } from "./datasheet";

/** The datasheet when motion is on, then community; the plain cards otherwise. */
export function EducationSwitch() {
  const { hydrated, motionEnabled } = useMotionPreference();
  if (!(hydrated && motionEnabled)) return <Education />;
  return (
    <>
      <Datasheet />
      <div className="panel mt-6 p-5">
        <div className="mb-4 flex items-center gap-2">
          <Users className="h-4 w-4 text-accent" />
          <h3 className="text-base">Community</h3>
        </div>
        <ul className="space-y-3">
          {profile.community.map((c) => (
            <li
              key={c.organization}
              className="border-t border-border-subtle pt-3 first:border-t-0 first:pt-0"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-medium text-text-primary">{c.role}</span>
                <span className="num shrink-0 text-xs text-text-faint">{c.year}</span>
              </div>
              <a
                href={c.organizationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mono text-xs text-text-secondary transition-colors hover:text-accent"
              >
                {c.organization}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
