(() => {
  'use strict';

  const root = document.documentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const modeKey = 'frenzy-works-scroll-mode';
  const intensityKey = 'frenzy-works-scroll-intensity';
  const levels = new Set([25, 50, 75, 100]);
  const labels = {
    simple: 'Simple scroll',
    glide: 'Glide scroll',
    clockwork: 'Clockwork scroll',
  };
  const isMode = value => Object.hasOwn(labels, value);

  function readSetting(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return undefined;
    }
  }

  function saveSetting(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // The active setting still applies on this page.
    }
  }

  let choice = 'glide';
  let intensity = 50;
  let mode;
  let announcedMode;
  let initialized = false;
  let frame = 0;
  let pickers = [];
  let ranges = [];
  let intensityOutputs = [];
  let statuses = [];
  let scenes = [];

  function readPreferences() {
    const storedMode = readSetting(modeKey);
    if (storedMode !== undefined) choice = isMode(storedMode) ? storedMode : 'glide';
    const storedIntensity = readSetting(intensityKey);
    if (storedIntensity !== undefined) {
      const value = Number(storedIntensity);
      intensity = levels.has(value) ? value : 50;
    }
  }

  function measureScenes() {
    frame = 0;
    const viewport = root.clientHeight;
    if (!viewport) return;
    // Read every scene before writing, so positioning work stays in one layout pass.
    const positions = scenes.map(scene => scene.getBoundingClientRect());
    positions.forEach(({ top, height }, index) => {
      const progress = (viewport - top * 2 - height) / (viewport + height);
      const clamped = Math.max(-1, Math.min(1, progress));
      scenes[index].style.setProperty('--scroll-progress', clamped.toFixed(4));
    });
  }

  function schedule() {
    if (mode === 'simple' || frame || !scenes.length) return;
    frame = requestAnimationFrame(measureScenes);
  }

  function applyIntensity() {
    root.style.setProperty('--scroll-intensity', String(intensity / 100));
    for (const range of ranges) {
      if (range.valueAsNumber !== intensity) range.value = String(intensity);
      range.disabled = mode === 'simple';
    }
    for (const output of intensityOutputs) {
      const text = intensity + '%';
      if (output.textContent !== text) output.textContent = text;
    }
  }

  function applyMode() {
    const reduced = reducedMotion.matches;
    mode = reduced ? 'simple' : choice;
    root.dataset.scrollMode = mode;

    for (const picker of pickers) {
      for (const option of picker.options) {
        option.disabled = reduced && option.value !== 'simple';
      }
      picker.value = mode;
    }
    for (const status of statuses) {
      const text = reduced ? 'Simple scroll. System reduced motion is on.' : labels[mode] + '.';
      if (status.textContent !== text) status.textContent = text;
    }

    applyIntensity();
    if (mode === 'simple' && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    schedule();
    if (initialized && mode !== announcedMode) {
      announcedMode = mode;
      window.dispatchEvent(new CustomEvent('frenzy:motionchange', { detail: { mode } }));
    }
  }

  function initialize() {
    pickers = Array.from(document.querySelectorAll('select[data-scroll-mode]'));
    ranges = Array.from(document.querySelectorAll('input[type="range"][data-scroll-intensity]'));
    intensityOutputs = Array.from(document.querySelectorAll('[data-intensity-value]'));
    statuses = Array.from(document.querySelectorAll('[data-scroll-status]'));
    scenes = Array.from(document.querySelectorAll('[data-scroll-scene]'));
    for (const status of statuses) {
      if (!status.hasAttribute('role') && !status.hasAttribute('aria-live')) {
        status.setAttribute('role', 'status');
      }
    }
    for (const picker of pickers) {
      picker.addEventListener('change', () => {
        if (reducedMotion.matches || !isMode(picker.value)) return;
        choice = picker.value;
        saveSetting(modeKey, choice);
        applyMode();
      });
      picker.hidden = false;
      const label = picker.closest('label');
      if (label) label.hidden = false;
    }
    for (const range of ranges) {
      range.addEventListener('input', () => {
        if (mode === 'simple' || !levels.has(range.valueAsNumber)) return;
        intensity = range.valueAsNumber;
        saveSetting(intensityKey, String(intensity));
        applyIntensity();
      });
    }
    if (scenes.length) {
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule);
      if ('ResizeObserver' in window) {
        const observer = new ResizeObserver(schedule);
        observer.observe(document.body);
        scenes.forEach(scene => observer.observe(scene));
      }
    }
    for (const panel of document.querySelectorAll('[data-motion-controls]')) panel.hidden = false;
    initialized = true;
    applyMode();
  }

  readPreferences();
  applyMode();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  } else {
    initialize();
  }
  reducedMotion.addEventListener('change', applyMode);
  window.addEventListener('storage', event => {
    if (event.key !== modeKey && event.key !== intensityKey && event.key !== null) return;
    readPreferences();
    applyMode();
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    readPreferences();
    applyMode();
  });
})();
