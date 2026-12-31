(() => {
  'use strict';

  const root = document.documentElement;
  const appearance = matchMedia('(prefers-color-scheme: dark)');
  const key = 'frenzy-works-theme';

  function getChoice() {
    try {
      const saved = localStorage.getItem(key);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Private or restricted browsing can disable storage.
    }
    return 'system';
  }

  let choice = getChoice();
  let picker;

  function applyTheme() {
    const theme = choice === 'system' ? (appearance.matches ? 'dark' : 'light') : choice;
    root.dataset.theme = theme;
    if (!picker) return;
    picker.value = choice;
    const dark = theme === 'dark';
    document.querySelectorAll('[data-theme-dark]').forEach(asset => {
      const source = dark ? asset.dataset.themeDark : asset.dataset.themeLight;
      asset.setAttribute(asset.tagName === 'LINK' ? 'href' : 'src', source);
    });
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = getComputedStyle(root).backgroundColor;
    root.dispatchEvent(new Event('themechange'));
  }

  // Set the theme in the head, before rendering either page.
  applyTheme();

  appearance.addEventListener('change', () => {
    if (choice === 'system') applyTheme();
  });

  document.addEventListener('DOMContentLoaded', () => {
    picker = document.querySelector('[data-theme-select]');
    if (!picker) return;
    picker.addEventListener('change', () => {
      choice = picker.value;
      try {
        if (choice === 'system') localStorage.removeItem(key);
        else localStorage.setItem(key, choice);
      } catch {
        // The choice still works on the current page.
      }
      applyTheme();
    });
    applyTheme();
    picker.closest('label').hidden = false;
  });

  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    choice = getChoice();
    applyTheme();
  });

  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    choice = getChoice();
    applyTheme();
  });
})();
