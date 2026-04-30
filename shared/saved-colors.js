// shared/saved-colors.js — chrome.storage.local helpers for the
// user's named color palette. Two independent palettes:
//   savedBackgroundColors  → Array<{ hex, name }>
//   savedTextColors        → Array<{ hex, name }>
//
// The active selection is stored on settings.theme.cardBackground /
// settings.theme.textColor as plain hex strings; this module only
// manages the LIST of named colors the user has saved over time.

(function (root) {
  const KEYS = {
    background: 'savedBackgroundColors',
    text:       'savedTextColors'
  };

  function getStorage() {
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
      throw new Error('chrome.storage.local unavailable');
    }
    return chrome.storage.local;
  }

  function read(palette) {
    const key = KEYS[palette];
    if (!key) throw new Error('unknown palette: ' + palette);
    return new Promise((resolve, reject) => {
      try {
        getStorage().get([key], (result) => {
          if (chrome.runtime && chrome.runtime.lastError) return reject(chrome.runtime.lastError);
          const list = result[key];
          resolve(Array.isArray(list) ? list : []);
        });
      } catch (err) { reject(err); }
    });
  }

  function write(palette, list) {
    const key = KEYS[palette];
    if (!key) throw new Error('unknown palette: ' + palette);
    if (!Array.isArray(list)) throw new Error('saved colors must be an array');
    const cleaned = list
      .filter((c) => c && typeof c.hex === 'string')
      .map((c) => ({
        hex: c.hex.toLowerCase().slice(0, 9),
        name: (c.name || '').toString().trim().slice(0, 32) || 'unnamed'
      }))
      .slice(0, 30);
    return new Promise((resolve, reject) => {
      try {
        getStorage().set({ [key]: cleaned }, () => {
          if (chrome.runtime && chrome.runtime.lastError) return reject(chrome.runtime.lastError);
          resolve(cleaned);
        });
      } catch (err) { reject(err); }
    });
  }

  async function add(palette, hex, name) {
    const list = await read(palette);
    list.push({ hex, name });
    return write(palette, list);
  }

  async function remove(palette, hex) {
    const list = await read(palette);
    return write(palette, list.filter((c) => c.hex.toLowerCase() !== hex.toLowerCase()));
  }

  const savedColors = { read, write, add, remove, KEYS };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = savedColors;
  } else {
    root.Interlude = root.Interlude || {};
    root.Interlude.savedColors = savedColors;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
