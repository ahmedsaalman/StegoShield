import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ScrollIntoView } from "./ScrollIntoView";

let frames: FrameRequestCallback[] = [];

/** Runs the animation frames queued so far, at `now` milliseconds. */
function runFrames(now: number) {
  const queued = frames;
  frames = [];
  for (const callback of queued) callback(now);
}

function stubReducedMotion(isReduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: isReduced && query.includes("reduce") }));
}

beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => {
    frames = [];
  });
  vi.spyOn(performance, "now").mockReturnValue(0);
});

afterEach(() => vi.unstubAllGlobals());

describe("ScrollIntoView", () => {
  it("animates the window down to its content", () => {
    stubReducedMotion(false);
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);

    render(<ScrollIntoView>Result</ScrollIntoView>);
    runFrames(1000);

    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "instant" });
    expect(frames).toHaveLength(0);
  });

  it("jumps without animation when the user prefers less motion", () => {
    stubReducedMotion(true);
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);

    render(<ScrollIntoView>Result</ScrollIntoView>);

    expect(scrollTo).toHaveBeenCalledOnce();
    expect(frames).toHaveLength(0);
  });

  it("stops scrolling when it leaves the page mid-animation", () => {
    stubReducedMotion(false);
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);

    const { unmount } = render(<ScrollIntoView>Result</ScrollIntoView>);
    runFrames(100);
    const callsBeforeLeaving = scrollTo.mock.calls.length;
    unmount();
    runFrames(200);

    expect(scrollTo).toHaveBeenCalledTimes(callsBeforeLeaving);
  });

  it("gives way when the user scrolls", () => {
    stubReducedMotion(false);
    vi.stubGlobal("scrollTo", vi.fn());

    render(<ScrollIntoView>Result</ScrollIntoView>);
    window.dispatchEvent(new Event("wheel"));

    expect(frames).toHaveLength(0);
  });
});
