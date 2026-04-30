// popup.js — Unit 1 wiring: master toggle + content radio + version.
// Other sections render headers only; their controls land in Unit 3 / 6.

(async function () {
  const { settings } = globalThis.Interlude;

  const enabledEl = document.getElementById('enabled');
  const versionEl = document.getElementById('version');
  const statusEl = document.getElementById('status');
  const welcomeEl = document.getElementById('welcome');
  const radios = document.querySelectorAll('input[name="contentMode"]');

  versionEl.textContent = 'v' + globalThis.Interlude.version;

  const FIRST_RUN_KEY = 'interludeWelcomeSeen';
  const seen = await new Promise((resolve) =>
    chrome.storage.local.get([FIRST_RUN_KEY], (r) => resolve(!!r[FIRST_RUN_KEY]))
  );
  if (!seen) {
    welcomeEl.hidden = false;
    chrome.storage.local.set({ [FIRST_RUN_KEY]: true });
  }

  const current = await settings.get();

  enabledEl.checked = current.enabled;
  for (const radio of radios) {
    radio.checked = radio.value === current.contentMode;
  }
  reflectStatus(current.enabled);

  enabledEl.addEventListener('change', async () => {
    await settings.set({ enabled: enabledEl.checked });
    reflectStatus(enabledEl.checked);
  });

  for (const radio of radios) {
    radio.addEventListener('change', async () => {
      if (radio.checked) await settings.set({ contentMode: radio.value });
    });
  }

  function reflectStatus(enabled) {
    statusEl.textContent = enabled ? 'Interlude is on' : 'Interlude is off';
  }
})();
