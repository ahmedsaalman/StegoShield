import { useEffect } from "react";

/**
 * While `shouldWarn` is true, closing or reloading the tab asks the browser to confirm first. Used where the only
 * copy of something (a hidden image, a private key) is still on screen; the server keeps nothing to recover it from.
 */
export function useWarnBeforeUnload(shouldWarn: boolean): void {
  useEffect(() => {
    if (!shouldWarn) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older Chromium-based browsers only show the prompt when returnValue is set.
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [shouldWarn]);
}
