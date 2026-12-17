import { SkyCrows } from "./crows";

export function HeroAtmosphere() {
  return (
    <>
      <div aria-hidden className="ap-atmo pointer-events-none absolute inset-0 overflow-hidden">
        <div className="ap-mist ap-mist-a" />
        <div className="ap-mist ap-mist-b" />
      </div>
      <SkyCrows className="ap-hero-crows absolute inset-0" />
    </>
  );
}
