import { type RefObject, useEffect, useRef, useState } from "react";

/** True when the user asked the OS for less motion (or the browser can't tell us). */
export function prefersReducedMotion(): boolean {
  if (typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function easeOutCubic(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

const USER_SCROLL_EVENTS = ["wheel", "touchstart", "keydown"] as const;

/**
 * Scrolls the window to `top` with an ease-out and returns a function that stops it where it is. Unlike
 * `behavior: "smooth"`, this can really be stopped: the browser's own smooth scroll can outlive the page that
 * started it. It also gives way as soon as the user scrolls, swipes or presses a key.
 */
export function animateWindowScroll(top: number, durationMs = 450): () => void {
  const startTop = window.scrollY;
  const startedAt = performance.now();
  let frame = requestAnimationFrame(function step(now) {
    const progress = Math.min(1, (now - startedAt) / durationMs);
    window.scrollTo({ top: startTop + (top - startTop) * easeOutCubic(progress), behavior: "instant" });
    if (progress < 1) frame = requestAnimationFrame(step);
    else stop();
  });

  function stop() {
    cancelAnimationFrame(frame);
    for (const type of USER_SCROLL_EVENTS) window.removeEventListener(type, stop);
  }

  for (const type of USER_SCROLL_EVENTS) window.addEventListener(type, stop, { passive: true });
  return stop;
}

/** Animates a number from 0 to `target`; jumps straight to it when motion is reduced. */
export function useCountUp(target: number, durationMs = 800): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    const isInstant = prefersReducedMotion();
    const startedAt = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = isInstant ? 1 : Math.min(1, (now - startedAt) / durationMs);
      setValue(target * easeOutCubic(progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return value;
}

/** Becomes true (once) when the element scrolls into view. */
export function useInView<T extends Element>(threshold = 0.35): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setIsInView(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { threshold },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, isInView];
}
