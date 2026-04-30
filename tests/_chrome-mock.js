// Minimal chrome.storage + chrome.runtime mock for node:test.

function createMockChrome() {
  const syncStore = new Map();
  const localStore = new Map();
  const listeners = new Set();

  function makeArea(store, areaName) {
    return {
      get(keys, cb) {
        const out = {};
        const keyList = Array.isArray(keys) ? keys : keys ? [keys] : [...store.keys()];
        for (const key of keyList) {
          if (store.has(key)) out[key] = store.get(key);
        }
        queueMicrotask(() => cb(out));
      },
      set(items, cb) {
        const changes = {};
        for (const [k, v] of Object.entries(items)) {
          changes[k] = { oldValue: store.get(k), newValue: v };
          store.set(k, v);
        }
        queueMicrotask(() => {
          if (cb) cb();
          for (const fn of listeners) fn(changes, areaName);
        });
      },
      // test helpers (not part of the real chrome API)
      _seed(key, value) { store.set(key, value); },
      _all() { return Object.fromEntries(store); }
    };
  }

  return {
    storage: {
      sync: makeArea(syncStore, 'sync'),
      local: makeArea(localStore, 'local'),
      onChanged: {
        addListener: (fn) => listeners.add(fn),
        removeListener: (fn) => listeners.delete(fn)
      }
    },
    runtime: { lastError: null }
  };
}

module.exports = { createMockChrome };
