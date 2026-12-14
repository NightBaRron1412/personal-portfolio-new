"use client";

import dynamic from "next/dynamic";
import { LazyMount } from "./ds/lazy-mount";

// Below-the-fold sections whose libraries (the activity calendar, tooltips, the
// form and its schema, the testimonial carousel's animation library) have no
// business in the first load.
const SignalsImpl = dynamic(() => import("./signals").then((m) => m.Signals), { ssr: false });
const TestimonialsImpl = dynamic(() => import("./testimonials").then((m) => m.Testimonials), {
  ssr: false,
});
const ContactImpl = dynamic(() => import("./contact").then((m) => m.Contact), { ssr: false });

export function LazySignals() {
  return (
    <LazyMount minHeight="560px">
      <SignalsImpl />
    </LazyMount>
  );
}

export function LazyContact() {
  return (
    <LazyMount minHeight="640px">
      <ContactImpl />
    </LazyMount>
  );
}

export function LazyTestimonials() {
  return (
    <LazyMount minHeight="520px">
      <TestimonialsImpl />
    </LazyMount>
  );
}
