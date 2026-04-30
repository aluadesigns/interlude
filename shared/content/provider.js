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

    if (contentMode === 'quote') {
      const genre = settings.quoteGenre || 'mindfulness';
      // 'ai · time of day' is the genre that triggers the Anthropic
      // generator (lands in Unit 3). For now it returns a curated quote
      // labeled with the time-of-day slot so the system is exercisable.
      if (genre === 'ai') {
        const slot = getCurrentSlot(date);
        const q = builtin.next(random);
        return { type: 'quote', payload: { text: q.text, author: q.author }, sourceLabel: 'AI · ' + slot };
      }
      const q = builtin.next(random);
      return { type: 'quote', payload: { text: q.text, author: q.author }, sourceLabel: 'Curated · ' + genre };
    }

    if (contentMode === 'breathing') {
      const pattern = breathing.get(settings.breathingPattern || 'box');
      return { type: 'breathing', payload: { name: pattern.name, phases: pattern.phases }, sourceLabel: pattern.name };
    }

    if (contentMode === 'image') {
      const source = settings.imageSource || 'random';
      // 'upload' isn't fully wired (UI present but no upload pipeline).
      // Fall back to bundled until it's implemented.
      if (source === 'upload') {
        return { type: 'animal', payload: { imageUrl: animals.FALLBACK_IMAGES[0], caption: '' }, sourceLabel: 'Yours' };
      }
      const a = await animals.fetchOne({ fetcher: opts.fetcher, random });
      const label = source === 'nature' ? 'nature' : (a.source === 'dog.ceo' ? 'dog.ceo' : 'Bundled');
      return { type: 'animal', payload: { imageUrl: a.imageUrl, caption: a.caption }, sourceLabel: label };
    }

    if (contentMode === 'minimal') {
      return minimal.next();
    }

    if (contentMode === 'custom') {
      const customReminder = await custom.next({ random });
      if (customReminder) {
        return { type: 'reminder', payload: customReminder, sourceLabel: 'Yours' };
      }
      // Empty list — fall back to a curated quote rather than render nothing.
      const q = builtin.next(random);
      return { type: 'quote', payload: q, sourceLabel: 'Curated' };
    }

    // Unknown mode → safest fallback.
    return minimal.next();
  }

  function resolveSelectedModes(settings) {
    // Prefer the new contentModes array; fall back to legacy contentMode
    // for tests / migrations not yet applied.
    if (Array.isArray(settings.contentModes) && settings.contentModes.length > 0) {
      return settings.contentModes;
    }
    if (typeof settings.contentMode === 'string') {
      const legacyMap = { mindful: 'quote', quotes: 'quote', animals: 'image', surprise: 'quote' };
      return [legacyMap[settings.contentMode] || settings.contentMode];
    }
    return ['quote'];
  }

  async function next(settings, opts = {}) {
    const now = opts.now || (() => Date.now());
    const random = opts.random || Math.random;
    const callOpts = { now, random, fetcher: opts.fetcher };

    if (settings.enabled === false) {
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

    // Multi-select: pick one of the user's selected content modes at
    // random for this impression. With one mode selected this collapses
    // to deterministic dispatch; with several selected the user gets
    // variety across ads without picking 'surprise' explicitly.
    const modes = resolveSelectedModes(settings);
    const chosen = pickWeighted(modes, random);
    const payload = await dispatchOnce(chosen, settings, callOpts);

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
