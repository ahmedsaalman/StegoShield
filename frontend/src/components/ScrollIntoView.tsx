import { type ReactNode, useEffect, useRef } from "react";

import { animateWindowScroll, prefersReducedMotion } from "../lib/motion";

/**
 * Brings its content into view when it first appears. Results render below the form, which on a phone is
 * off screen, so without this a finished request can look like nothing happened.
 */
export function ScrollIntoView({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const top = scrollTargetTop(element);
    if (prefersReducedMotion()) {
      window.scrollTo({ top, behavior: "instant" });
      return;
    }
    // Stopped on unmount, so leaving the page mid-animation doesn't carry the scroll into the next page.
    return animateWindowScroll(top);
  }, []);

  return (
    <div ref={ref} className="scroll-target">
      {children}
    </div>
  );
}

/** Window offset that puts the element's top just below the sticky header (its scroll-margin-top). */
function scrollTargetTop(element: HTMLElement): number {
  const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
  return Math.max(0, element.getBoundingClientRect().top + window.scrollY - margin);
}
