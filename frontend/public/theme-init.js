// Applies the saved colour theme before the app's own code loads, so a page that should be dark doesn't flash
// light first. A plain same-origin file because the Content-Security-Policy blocks inline scripts.
// The storage key must match THEME_STORAGE_KEY in src/components/ThemeToggle.tsx (a test checks this).
(function () {
  try {
    var theme = window.localStorage.getItem("stegoshield-theme");
    if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
  } catch (error) {
    // Storage blocked (private mode, policy): the system theme applies, as it would anyway.
  }
})();
