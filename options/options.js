// options.js — wires the options page UI to Interlude.settings,
// Interlude.savedColors, and chrome.storage.local for custom reminders.
// Saves are debounced where appropriate.

(async function () {
  const { settings, constants, savedColors } = globalThis.Interlude;
  const { FONTS } = constants;

  // ---------- helpers ----------

  function debounce(fn, ms) {
    let t = null;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  }

  function toggleArray(arr, value) {
    return arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];
  }

  // ---------- bootstrap ----------

  const current = await settings.get();
  document.getElementById('ver').textContent = 'v' + globalThis.Interlude.version;

  // ---------- font picker (rendered from FONTS list) ----------

  const fontList = document.getElementById('font-list');
  for (const f of FONTS) {
    const li = document.createElement('li');
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'font';
    input.value = f.id;
    if (f.id === current.theme.font) input.checked = true;
    input.addEventListener('change', async () => {
      if (input.checked) await settings.set({ theme: { font: f.id } });
    });
    const span = document.createElement('span');
    span.className = 'opt-label';
    span.style.fontFamily = f.family;
    span.textContent = f.label;
    label.appendChild(input);
    label.appendChild(span);
    li.appendChild(label);
    fontList.appendChild(li);
  }

  // ---------- content multi-select (checkboxes) ----------

  const contentBoxes = document.querySelectorAll('input[name="content"]');
  for (const box of contentBoxes) {
    box.checked = current.contentModes.includes(box.value);
    box.addEventListener('change', async () => {
      const fresh = await settings.get();
      const next = toggleArray(fresh.contentModes || [], box.value);
      // Always keep at least one mode selected so the provider has
      // something to dispatch. If the user unchecks the last one, leave
      // it checked.
      if (next.length === 0) {
        box.checked = true;
        return;
      }
      await settings.set({ contentModes: next });
    });
  }

  // ---------- sub-option radios (genre / pattern / image source) ----------

  const groupToPath = {
    genre:   'quoteGenre',
    pattern: 'breathingPattern',
    'img-src': 'imageSource'
  };
  for (const [groupName, settingsKey] of Object.entries(groupToPath)) {
    const radios = document.querySelectorAll(`input[name="${groupName}"]`);
    for (const radio of radios) {
      if (radio.value === current[settingsKey]) radio.checked = true;
      radio.addEventListener('change', async () => {
        if (radio.checked) await settings.set({ [settingsKey]: radio.value });
      });
    }
  }

  // ---------- custom reminders (chrome.storage.local) ----------

  const remindersEl = document.getElementById('reminders');
  const counterEl = document.getElementById('reminders-counter');
  const savedFlag = document.getElementById('reminders-saved');

  const stored = await new Promise((resolve) =>
    chrome.storage.local.get(['customReminders'], (r) =>
      resolve(Array.isArray(r.customReminders) ? r.customReminders : [])
    )
  );
  remindersEl.value = stored.join('\n');
  updateCounter();

  function updateCounter() {
    const lines = remindersEl.value.split('\n').filter((l) => l.trim().length > 0);
    counterEl.textContent = lines.length + (lines.length === 1 ? ' line' : ' lines');
  }

  const saveReminders = debounce(async () => {
    const lines = remindersEl.value
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .map((s) => s.slice(0, 280))
      .slice(0, 50);
    await new Promise((resolve) =>
      chrome.storage.local.set({ customReminders: lines }, () => resolve())
    );
    savedFlag.textContent = '· saved';
    setTimeout(() => { savedFlag.textContent = ''; }, 1200);
  }, 250);

  remindersEl.addEventListener('input', () => { updateCounter(); saveReminders(); });

  // ---------- color palettes (background + text) ----------

  // Each .style-block[data-palette] gets its own setup.
  for (const block of document.querySelectorAll('.style-block[data-palette]')) {
    setupPalette(block);
  }

  async function setupPalette(block) {
    const palette = block.dataset.palette; // 'background' | 'text'
    const settingsKey = palette === 'background' ? 'cardBackground' : 'textColor';
    const wheelInput  = block.querySelector('.wheel input[type="color"]');
    const naming      = block.querySelector('.naming');
    const namingSwatch = naming.querySelector('.naming-swatch');
    const namingInput  = naming.querySelector('.naming-input');
    const namingSave   = naming.querySelector('.naming-save');
    const namingCancel = naming.querySelector('.naming-cancel');
    const savedList    = block.querySelector('.saved-colors');

    const stored = await savedColors.read(palette);
    const activeHex = (current.theme && current.theme[settingsKey]) || '';

    for (const c of stored) {
      addSavedColorElement(c.hex, c.name, c.hex.toLowerCase() === activeHex.toLowerCase());
    }

    wheelInput.value = activeHex || '#888888';
    let pendingHex = null;

    wheelInput.addEventListener('change', () => {
      pendingHex = wheelInput.value;
      namingSwatch.style.background = pendingHex;
      namingInput.value = '';
      naming.hidden = false;
      setTimeout(() => namingInput.focus(), 0);
    });

    async function commit() {
      if (!pendingHex) return cancel();
      const name = namingInput.value.trim() || 'unnamed';
      await savedColors.add(palette, pendingHex, name);
      addSavedColorElement(pendingHex, name, /* select */ true);
      await settings.set({ theme: { [settingsKey]: pendingHex } });
      cancel();
    }

    function cancel() {
      naming.hidden = true;
      pendingHex = null;
      namingInput.value = '';
    }

    namingInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter')  { e.preventDefault(); commit(); }
      else if (e.key === 'Escape') { cancel(); }
    });
    namingSave.addEventListener('click', commit);
    namingCancel.addEventListener('click', cancel);

    function addSavedColorElement(hex, name, selectIt) {
      const li = document.createElement('li');
      li.className = 'saved' + (selectIt ? ' is-selected' : '');
      li.style.setProperty('--c', hex);
      li.dataset.hex = hex;

      const swatch = document.createElement('span');
      swatch.className = 'saved-swatch';

      const label = document.createElement('span');
      label.className = 'saved-name';
      label.textContent = name;

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'saved-remove';
      remove.setAttribute('aria-label', 'remove');
      remove.textContent = '×';
      remove.addEventListener('click', async (e) => {
        e.stopPropagation();
        const wasSelected = li.classList.contains('is-selected');
        await savedColors.remove(palette, hex);
        li.remove();
        if (wasSelected) {
          const first = savedList.querySelector('.saved');
          if (first) {
            first.classList.add('is-selected');
            await settings.set({ theme: { [settingsKey]: first.dataset.hex } });
          }
        }
      });

      li.appendChild(swatch);
      li.appendChild(label);
      li.appendChild(remove);

      li.addEventListener('click', async () => {
        savedList.querySelectorAll('.saved.is-selected').forEach((el) => el.classList.remove('is-selected'));
        li.classList.add('is-selected');
        await settings.set({ theme: { [settingsKey]: hex } });
      });

      // If we're inserting the new selection, deselect any prior.
      if (selectIt) {
        savedList.querySelectorAll('.saved.is-selected').forEach((el) => el.classList.remove('is-selected'));
      }
      savedList.appendChild(li);
    }
  }

  // ---------- keep UI in sync if settings change elsewhere ----------

  settings.subscribe((next) => {
    for (const box of contentBoxes) {
      if (document.activeElement === box) continue;
      box.checked = next.contentModes.includes(box.value);
    }
    for (const [groupName, settingsKey] of Object.entries(groupToPath)) {
      for (const radio of document.querySelectorAll(`input[name="${groupName}"]`)) {
        if (document.activeElement === radio) continue;
        radio.checked = (radio.value === next[settingsKey]);
      }
    }
    for (const radio of document.querySelectorAll('input[name="font"]')) {
      if (document.activeElement === radio) continue;
      radio.checked = (radio.value === next.theme.font);
    }
  });
})();
