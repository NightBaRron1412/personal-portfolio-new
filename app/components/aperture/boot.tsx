import { TomoeMark } from "./tomoe";

const LINES = ["> aperture // boot", "> mounting sharingan.glsl ........ ok", "> calibrating gaze ................ ok", "> eye online"];

/**
 * First-visit boot overlay. Pure CSS so it never blocks hydration: it plays for
 * about a second and removes itself. Skipped for the rest of the session, and
 * for reduced motion (see .ap-boot in globals.css).
 */
export function Boot() {
  return (
    <>
      <script
        // Runs before paint: skip the boot after the first view this session.
        dangerouslySetInnerHTML={{
          __html:
            "try{if(sessionStorage.getItem('ap-booted'))document.documentElement.classList.add('ap-skip-boot');sessionStorage.setItem('ap-booted','1')}catch(e){}",
        }}
      />
      <div aria-hidden className="ap-boot">
        <div className="ap-boot-mark">
          <TomoeMark className="size-full" />
        </div>
        <div className="ap-boot-lines">
          {LINES.map((l, i) => (
            <p key={l} style={{ animationDelay: `${80 + i * 170}ms` }}>
              {l}
            </p>
          ))}
        </div>
      </div>
    </>
  );
}
