(function (root) {
  const constants =
    (typeof module !== 'undefined' && module.exports)
      ? require('./constants.js')
      : root.Interlude.constants;

  const { SETTINGS_KEY, SETTINGS_VERSION, DEFAULT_SETTINGS } = constants;

  function deepMerge(target, source) {
    if (!source || typeof source !== 'object') return target;
    const out = Array.isArray(target) ? [...target] : { ...target };
    for (const key of Object.keys(source)) {
      const sv = source[key];
      const tv = out[key];
      if (sv && typeof sv === 'object' && !Array.isArray(sv) && tv && typeof tv === 'object') {
        out[key] = deepMerge(tv, sv);
      } else {
        out[key] = sv;
      }
    }
    return out;
  }

  function migrate(stored) {
    if (!stored || typeof stored !== 'object') return { ...DEFAULT_SETTINGS };
    let s = { ...stored };

    // v0 / unknown → v1: deep-merge over defaults so unknown fields fall away.
    if (typeof s.version !== 'number' || s.version < 1) {
      s = deepMerge(DEFAULT_SETTINGS, s);
      s.version = 1;
    }

    // v1 → v2: contentMode (string) became contentModes (array). Theme
    // gained cardBackground + textColor; gradient + accent dropped.
    if (s.version === 1) {
      const next = deepMerge(DEFAULT_SETTINGS, s);
      if (typeof s.contentMode === 'string') {
        const legacyMap = { mindful: 'quote', quotes: 'quote', animals: 'image', surprise: 'quote' };
        next.contentModes = [legacyMap[s.contentMode] || s.contentMode];
      }
      if (s.theme) {
        next.theme = { ...DEFAULT_SETTINGS.theme };
        if (typeof s.theme.font === 'string') {
          // Old font ids → new ids that exist in FONTS.
          const fontMap = {
            'serif-elegant': 'georgia',
            'serif-modern':  'georgia',
            'sans-clean':    'helvetica',
            'sans-warm':     'helvetica'
          };
          next.theme.font = fontMap[s.theme.font] || s.theme.font || DEFAULT_SETTINGS.theme.font;
        }
      }
      delete next.remindersMode;
      s = next;
      s.version = 2;
    }

    if (s.version > SETTINGS_VERSION) {
      const safe = { ...DEFAULT_SETTINGS };
      for (const key of Object.keys(DEFAULT_SETTINGS)) {
        if (s[key] !== undefined) safe[key] = s[key];
      }
      safe.version = SETTINGS_VERSION;
      s = safe;
    }
    s.version = SETTINGS_VERSION;
    return s;
  }

  function getStorage() {
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.sync) {
      throw new Error('chrome.storage.sync unavailable');
    }
    return chrome.storage.sync;
  }

  function get() {
    return new Promise((resolve, reject) => {
      try {
        getStorage().get([SETTINGS_KEY], (result) => {
          if (chrome.runtime && chrome.runtime.lastError) {
            return reject(chrome.runtime.lastError);
          }
          resolve(migrate(result[SETTINGS_KEY]));
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  async function set(patch) {
    const current = await get();
    const next = deepMerge(current, patch);
    next.version = SETTINGS_VERSION;
    return new Promise((resolve, reject) => {
      try {
        getStorage().set({ [SETTINGS_KEY]: next }, () => {
          if (chrome.runtime && chrome.runtime.lastError) {
            return reject(chrome.runtime.lastError);
          }
          resolve(next);
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  function subscribe(cb) {
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.onChanged) {
      return () => {};
    }
    const listener = (changes, areaName) => {
      if (areaName !== 'sync') return;
      const change = changes[SETTINGS_KEY];
      if (!change) return;
      cb(migrate(change.newValue), migrate(change.oldValue));
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }

  const settings = {
    get,
    set,
    subscribe,
    migrate,
    DEFAULT_SETTINGS,
    SETTINGS_VERSION
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = settings;
  } else {
    root.Interlude = root.Interlude || {};
    root.Interlude.settings = settings;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
