// popup.js — master toggle, multi-select content modes, "customize"
// button that opens the full options page.

(async function () {
  const { settings } = globalThis.Interlude;

  const enabledEl = document.getElementById('enabled');
  const versionEl = document.getElementById('version');
  const statusEl  = document.getElementById('status');
  const customizeEl = document.getElementById('customize');
  const boxes = document.querySelectorAll('input[name="content"]');

  versionEl.textContent = 'v' + globalThis.Interlude.version;

  const current = await settings.get();
  enabledEl.checked = current.enabled;
  for (const box of boxes) {
    box.checked = current.contentModes.includes(box.value);
  }
  reflectStatus(current.enabled);

  enabledEl.addEventListener('change', async () => {
    await settings.set({ enabled: enabledEl.checked });
    reflectStatus(enabledEl.checked);
  });

  for (const box of boxes) {
    box.addEventListener('change', async () => {
      const fresh = await settings.get();
      const next = box.checked
        ? [...new Set([...(fresh.contentModes || []), box.value])]
        : (fresh.contentModes || []).filter((v) => v !== box.value);
      if (next.length === 0) {
        // Don't let the user unselect the last mode.
        box.checked = true;
        return;
      }
      await settings.set({ contentModes: next });
    });
  }

  customizeEl.addEventListener('click', () => chrome.runtime.openOptionsPage());

  settings.subscribe((next) => {
    if (document.activeElement !== enabledEl) enabledEl.checked = next.enabled;
    for (const box of boxes) {
      if (document.activeElement === box) continue;
      box.checked = next.contentModes.includes(box.value);
    }
    reflectStatus(next.enabled);
  });

  function reflectStatus(enabled) {
    statusEl.textContent = enabled ? 'interlude is on' : 'interlude is off';
  }
})();
