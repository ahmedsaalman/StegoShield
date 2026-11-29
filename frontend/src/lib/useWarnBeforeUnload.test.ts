import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useWarnBeforeUnload } from "./useWarnBeforeUnload";

function leavePage(): Event {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event;
}

describe("useWarnBeforeUnload", () => {
  it("asks the browser to confirm leaving while active", () => {
    renderHook(() => useWarnBeforeUnload(true));

    expect(leavePage().defaultPrevented).toBe(true);
  });

  it("lets the page close when inactive or unmounted", () => {
    const { rerender, unmount } = renderHook(({ shouldWarn }) => useWarnBeforeUnload(shouldWarn), {
      initialProps: { shouldWarn: false },
    });
    expect(leavePage().defaultPrevented).toBe(false);

    rerender({ shouldWarn: true });
    unmount();

    expect(leavePage().defaultPrevented).toBe(false);
  });
});
