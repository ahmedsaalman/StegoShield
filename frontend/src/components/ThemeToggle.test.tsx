import { afterEach, describe, expect, it } from "vitest";

import themeInitScript from "../../public/theme-init.js?raw";
import { THEME_STORAGE_KEY } from "./ThemeToggle";

/** Runs the pre-paint script the way index.html does, against jsdom's document and storage. */
function runThemeInitScript() {
  new Function(themeInitScript)();
}

afterEach(() => {
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("theme-init.js", () => {
  it.each(["light", "dark"])("applies a saved %s theme before the app loads", (theme) => {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);

    runThemeInitScript();

    expect(document.documentElement.dataset.theme).toBe(theme);
  });

  it("leaves the system theme alone when nothing (or something odd) is saved", () => {
    runThemeInitScript();
    expect(document.documentElement.dataset.theme).toBeUndefined();

    window.localStorage.setItem(THEME_STORAGE_KEY, "purple");
    runThemeInitScript();
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });
});
