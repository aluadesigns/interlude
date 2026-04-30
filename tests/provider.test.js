'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMockChrome } = require('./_chrome-mock.js');

function freshProvider() {
  globalThis.chrome = createMockChrome();
  for (const path of [
    '../shared/content/quotes-builtin.js',
    '../shared/content/breathing.js',
    '../shared/content/animals.js',
    '../shared/content/custom.js',
    '../shared/content/minimal.js',
    '../shared/content/provider.js'
  ]) {
    delete require.cache[require.resolve(path)];
  }
  return require('../shared/content/provider.js');
}

const baseSettings = {
  enabled: true,
  contentMode: 'mindful',
  remindersMode: 'builtin-only',
  breathingPattern: 'box',
  throttleMinutes: 0
};

function seqRandom(values) {
  let i = 0;
  return () => values[i++ % values.length];
}

test('mindful mode returns a curated quote with mindful type and slot label', async () => {
  const provider = freshProvider();
  const r = await provider.next({ ...baseSettings, contentMode: 'mindful' }, {
    now: () => new Date(2026, 3, 29, 8, 30).getTime() // 8:30 → morning
  });
  assert.equal(r.type, 'mindful');
  assert.equal(typeof r.payload.text, 'string');
  assert.match(r.sourceLabel, /morning/);
});

test('quotes builtin-only returns type=quote sourced "Curated"', async () => {
  const provider = freshProvider();
  const r = await provider.next({ ...baseSettings, contentMode: 'quotes' });
  assert.equal(r.type, 'quote');
  assert.equal(r.sourceLabel, 'Curated');
  assert.equal(typeof r.payload.text, 'string');
});

test('quotes only-mine returns a custom reminder when present', async () => {
  const provider = freshProvider();
  globalThis.chrome.storage.local._seed('customReminders', ['breathe', 'remember softness']);
  const r = await provider.next({ ...baseSettings, contentMode: 'quotes', remindersMode: 'only-mine' });
  assert.equal(r.type, 'reminder');
  assert.ok(['breathe', 'remember softness'].includes(r.payload.text));
  assert.equal(r.sourceLabel, 'Yours');
});

test('quotes only-mine falls back to built-in when reminders empty', async () => {
  const provider = freshProvider();
  const r = await provider.next({ ...baseSettings, contentMode: 'quotes', remindersMode: 'only-mine' });
  assert.equal(r.type, 'quote');
  assert.equal(r.sourceLabel, 'Curated');
});

test('quotes mix yields ~30% custom over many calls', async () => {
  const provider = freshProvider();
  globalThis.chrome.storage.local._seed('customReminders', ['mine']);

  const N = 1000;
  let mine = 0;
  for (let i = 0; i < N; i++) {
    const r = await provider.next({ ...baseSettings, contentMode: 'quotes', remindersMode: 'mix' });
    if (r.type === 'reminder') mine++;
  }
  const ratio = mine / N;
  assert.ok(ratio > 0.18 && ratio < 0.42, `expected ~0.30, got ${ratio}`);
});

test('minimal mode returns minimal payload', async () => {
  const provider = freshProvider();
  const r = await provider.next({ ...baseSettings, contentMode: 'minimal' });
  assert.equal(r.type, 'minimal');
  assert.equal(r.sourceLabel, 'Interlude');
});

test('breathing mode returns chosen pattern', async () => {
  const provider = freshProvider();
  const r = await provider.next({ ...baseSettings, contentMode: 'breathing', breathingPattern: '4-7-8' });
  assert.equal(r.type, 'breathing');
  assert.equal(r.payload.name, '4-7-8');
  assert.equal(r.payload.phases.length, 3);
});

test('animals mode falls back to bundled when fetcher throws', async () => {
  const provider = freshProvider();
  const r = await provider.next(
    { ...baseSettings, contentMode: 'animals' },
    { fetcher: () => { throw new Error('network down'); } }
  );
  assert.equal(r.type, 'animal');
  assert.equal(r.sourceLabel, 'Bundled');
  assert.ok(r.payload.imageUrl.startsWith('data:'));
});

test('animals mode uses dog.ceo when fetcher succeeds', async () => {
  const provider = freshProvider();
  const fakeFetch = async () => ({
    ok: true,
    json: async () => ({ message: 'https://images.dog.ceo/x.jpg', status: 'success' })
  });
  const r = await provider.next(
    { ...baseSettings, contentMode: 'animals' },
    { fetcher: fakeFetch }
  );
  assert.equal(r.type, 'animal');
  assert.equal(r.sourceLabel, 'dog.ceo');
  assert.equal(r.payload.imageUrl, 'https://images.dog.ceo/x.jpg');
});

test('throttle blocks within window with throttled label', async () => {
  const provider = freshProvider();
  const t0 = 1_000_000_000_000;
  let now = t0;
  const opts = { now: () => now };

  const a = await provider.next({ ...baseSettings, throttleMinutes: 10 }, opts);
  assert.equal(a.type, 'mindful');

  now = t0 + 5 * 60_000;
  const b = await provider.next({ ...baseSettings, throttleMinutes: 10 }, opts);
  assert.equal(b.type, 'minimal');
  assert.equal(b.sourceLabel, 'Throttled');

  now = t0 + 11 * 60_000;
  const c = await provider.next({ ...baseSettings, throttleMinutes: 10 }, opts);
  assert.equal(c.type, 'mindful');
});

test('throttle of 0 never engages', async () => {
  const provider = freshProvider();
  const r1 = await provider.next({ ...baseSettings, throttleMinutes: 0 });
  const r2 = await provider.next({ ...baseSettings, throttleMinutes: 0 });
  assert.equal(r1.type, 'mindful');
  assert.equal(r2.type, 'mindful');
});

test('disabled returns minimal', async () => {
  const provider = freshProvider();
  const r = await provider.next({ ...baseSettings, enabled: false });
  assert.equal(r.type, 'minimal');
});

test('getCurrentSlot half-open boundaries', () => {
  const provider = freshProvider();
  // 5:00 → morning, 11:00 → afternoon, 17:00 → evening, 22:00 → night
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 5,  0)), 'morning');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 10, 59)), 'morning');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 11, 0)), 'afternoon');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 16, 59)), 'afternoon');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 17, 0)), 'evening');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 21, 59)), 'evening');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 22, 0)), 'night');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 4,  59)), 'night');
});

test('surprise mode returns multiple distinct types over many calls', async () => {
  const provider = freshProvider();
  globalThis.chrome.storage.local._seed('customReminders', ['mine']);
  const fakeFetch = async () => { throw new Error('mock'); }; // skip real network
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const r = await provider.next({ ...baseSettings, contentMode: 'surprise' }, { fetcher: fakeFetch });
    seen.add(r.type);
  }
  // Surprise picks among 5 modes; we should see at least 3 distinct types.
  assert.ok(seen.size >= 3, `saw ${[...seen].join(',')}`);
});
