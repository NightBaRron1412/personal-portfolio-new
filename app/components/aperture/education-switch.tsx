"use client";

import { useSyncExternalStore } from "react";
import { Users } from "lucide-react";
import { profile } from "@/data/profile";
import { useMotionPreference } from "../../motion-provider";
import { Education } from "../education";
import { Datasheet } from "./datasheet";

// the pinned datasheet needs room for a whole sheet; short screens (a phone in
// landscape) get the plain cards so every row stays reachable
const TALL = "(min-height: 640px)";
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(TALL);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const isTall = () => window.matchMedia(TALL).matches;

/** The datasheet when motion is on and the screen is tall enough, then community; the plain cards otherwise. */
export function EducationSwitch() {
  const { hydrated, motionEnabled } = useMotionPreference();
  const tall = useSyncExternalStore(subscribe, isTall, () => false);
  if (!(hydrated && motionEnabled && tall)) return <Education />;
  return (
    <>
      <Datasheet>
      <div className="panel p-4 lg:max-w-md">
        <div className="mb-2 flex items-center gap-2">
          <Users className="h-4 w-4 text-accent" />
          <h3 className="text-base">Community</h3>
        </div>
        <ul className="space-y-2">
          {profile.community.map((c) => (
            <li
              key={c.organization}
              className="border-t border-border-subtle pt-2 first:border-t-0 first:pt-0"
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
      </Datasheet>
    </>
  );
}
