(function (root) {
  const STORAGE_KEY = 'customReminders';

  function getStorage() {
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
      throw new Error('chrome.storage.local unavailable');
    }
    return chrome.storage.local;
  }

  function read() {
    return new Promise((resolve, reject) => {
      try {
        getStorage().get([STORAGE_KEY], (result) => {
          if (chrome.runtime && chrome.runtime.lastError) {
            return reject(chrome.runtime.lastError);
          }
          const list = result[STORAGE_KEY];
          resolve(Array.isArray(list) ? list : []);
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  function write(list) {
    if (!Array.isArray(list)) throw new Error('custom: list must be an array');
    const cleaned = list
      .filter((s) => typeof s === 'string')
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .slice(0, 50);
    return new Promise((resolve, reject) => {
      try {
        getStorage().set({ [STORAGE_KEY]: cleaned }, () => {
          if (chrome.runtime && chrome.runtime.lastError) {
            return reject(chrome.runtime.lastError);
          }
          resolve(cleaned);
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  async function next(opts = {}) {
    const random = opts.random || Math.random;
    const list = await read();
    if (list.length === 0) return null;
    return { text: list[Math.floor(random() * list.length)] };
  }

  const custom = { read, write, next, STORAGE_KEY };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = custom;
  } else {
    root.Interlude = root.Interlude || {};
    root.Interlude.content = root.Interlude.content || {};
    root.Interlude.content.custom = custom;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
