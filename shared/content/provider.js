// Pause dispatcher: given the current settings, returns the next
// "calm card payload" to render. Pure-ish — chrome.storage and time are
// injectable so tests can be deterministic.
//
// Returned shape:
//   { type, payload, sourceLabel }
//
// type ∈ 'mindful' | 'quote' | 'reminder' | 'breathing' | 'animal' | 'minimal'
//
// The throttle gate runs first: if `lastCardShownAt` is within the
// configured throttle window, returns a minimal-throttled payload
// regardless of contentMode. On every non-throttled return, the
// dispatcher records `now` as the new `lastCardShownAt`.

(function (root) {
  const isNode = (typeof module !== 'undefined' && module.exports);

  const builtin   = isNode ? require('./quotes-builtin.js') : root.Interlude.content.builtin;
  const breathing = isNode ? require('./breathing.js')     : root.Interlude.content.breathing;
  const animals   = isNode ? require('./animals.js')       : root.Interlude.content.animals;
  const custom    = isNode ? require('./custom.js')        : root.Interlude.content.custom;
  const minimal   = isNode ? require('./minimal.js')       : root.Interlude.content.minimal;

  const LAST_SHOWN_KEY = 'lastCardShownAt';

  function readLastShownAt() {
    return new Promise((resolve) => {
      if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
        return resolve(0);
      }
      chrome.storage.local.get([LAST_SHOWN_KEY], (result) => {
        resolve(typeof result[LAST_SHOWN_KEY] === 'number' ? result[LAST_SHOWN_KEY] : 0);
      });
    });
  }

  function writeLastShownAt(value) {
    return new Promise((resolve) => {
      if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
        return resolve();
      }
      chrome.storage.local.set({ [LAST_SHOWN_KEY]: value }, () => resolve());
    });
  }

  function getCurrentSlot(date) {
    const h = date.getHours();
    if (h >= 5  && h < 11) return 'morning';
    if (h >= 11 && h < 17) return 'afternoon';
    if (h >= 17 && h < 22) return 'evening';
    return 'night';
  }

  function pickWeighted(items, random) {
    return items[Math.floor(random() * items.length)];
  }

  async function dispatchOnce(contentMode, settings, opts) {
    const random = opts.random;
    const date   = opts.now ? new Date(opts.now()) : new Date();

    if (contentMode === 'mindful') {
      // Real AI fetch lands in Unit 3. For now return a curated quote
      // labeled as a mindful moment so the rest of the system is
      // exercisable end-to-end.
      const slot = getCurrentSlot(date);
      const q = builtin.next(random);
      return {
        type: 'mindful',
        payload: { text: q.text, author: q.author },
        sourceLabel: 'Curated · ' + slot
      };
    }

    if (contentMode === 'quotes') {
      // Quote source resolution honors remindersMode below.
      return null;
    }

    if (contentMode === 'breathing') {
      const pattern = breathing.get(settings.breathingPattern || 'box');
      return {
        type: 'breathing',
        payload: { name: pattern.name, phases: pattern.phases },
        sourceLabel: pattern.name
      };
    }

    if (contentMode === 'animals') {
      const a = await animals.fetchOne({ fetcher: opts.fetcher, random });
      return {
        type: 'animal',
        payload: { imageUrl: a.imageUrl, caption: a.caption },
        sourceLabel: a.source === 'dog.ceo' ? 'dog.ceo' : 'Bundled'
      };
    }

    if (contentMode === 'minimal') {
      return minimal.next();
    }

    if (contentMode === 'surprise') {
      const enabled = ['mindful', 'quotes', 'breathing', 'animals', 'minimal'];
      const pick = pickWeighted(enabled, random);
      if (pick === 'quotes') return dispatchQuotes(settings, opts);
      return dispatchOnce(pick, settings, opts);
    }

    // Unknown mode → safest fallback.
    return minimal.next();
  }

  async function dispatchQuotes(settings, opts) {
    const random = opts.random;
    const remindersMode = settings.remindersMode || 'builtin-only';

    if (remindersMode === 'builtin-only') {
      const q = builtin.next(random);
      return { type: 'quote', payload: q, sourceLabel: 'Curated' };
    }

    const customReminder = await custom.next({ random });

    if (remindersMode === 'only-mine') {
      if (customReminder) {
        return { type: 'reminder', payload: customReminder, sourceLabel: 'Yours' };
      }
      // Empty reminders list → fall back to built-in with a one-time warning.
      if (typeof console !== 'undefined' && !provider._warnedEmptyReminders) {
        console.warn('[interlude] only-mine selected but reminders list is empty; using curated quotes');
        provider._warnedEmptyReminders = true;
      }
      const q = builtin.next(random);
      return { type: 'quote', payload: q, sourceLabel: 'Curated' };
    }

    // mix
    const useCustom = customReminder && random() < 0.30;
    if (useCustom) {
      return { type: 'reminder', payload: customReminder, sourceLabel: 'Yours' };
    }
    const q = builtin.next(random);
    return { type: 'quote', payload: q, sourceLabel: 'Curated' };
  }

  async function next(settings, opts = {}) {
    const now = opts.now || (() => Date.now());
    const random = opts.random || Math.random;
    const callOpts = { now, random, fetcher: opts.fetcher };

    if (settings.enabled === false) {
      // Caller is responsible for not invoking the dispatcher when
      // disabled. If they do, return minimal so nothing surprising
      // renders.
      return minimal.next();
    }

    // Throttle gate.
    const throttleMs = (settings.throttleMinutes || 0) * 60_000;
    if (throttleMs > 0) {
      const last = await readLastShownAt();
      if (last && (now() - last) < throttleMs) {
        return { type: 'minimal', payload: {}, sourceLabel: 'Throttled' };
      }
    }

    let payload;
    if (settings.contentMode === 'quotes') {
      payload = await dispatchQuotes(settings, callOpts);
    } else {
      payload = await dispatchOnce(settings.contentMode || 'mindful', settings, callOpts);
    }

    await writeLastShownAt(now());
    return payload;
  }

  const provider = {
    next,
    getCurrentSlot,
    LAST_SHOWN_KEY,
    _warnedEmptyReminders: false
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = provider;
  } else {
    root.Interlude = root.Interlude || {};
    root.Interlude.content = root.Interlude.content || {};
    root.Interlude.content.provider = provider;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
