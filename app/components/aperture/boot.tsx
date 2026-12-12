/**
 * First-visit intro: the page opens like an eye. A crimson slit draws across
 * the dark, then the lids part to the edges of the screen. Pure CSS, about
 * 1.4 seconds, it never blocks hydration or clicks, and it is skipped for the
 * rest of the session and for reduced motion (see .ap-boot in globals.css).
 */
export function Boot() {
  return (
    <>
      <script
        // Runs before paint: skip the intro after the first view this session.
        dangerouslySetInnerHTML={{
          __html:
            "try{if(sessionStorage.getItem('ap-booted'))document.documentElement.classList.add('ap-skip-boot');sessionStorage.setItem('ap-booted','1')}catch(e){}",
        }}
      />
      <div aria-hidden className="ap-boot">
        <div className="ap-boot-glow" />
      </div>
    </>
  );
}
