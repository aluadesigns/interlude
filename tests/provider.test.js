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

const base = {
  enabled: true,
  contentModes: ['quote'],
  quoteGenre: 'mindfulness',
  imageSource: 'random',
  breathingPattern: 'box',
  throttleMinutes: 0
};

test('quote mode with mindfulness genre returns curated quote labeled by genre', async () => {
  const provider = freshProvider();
  const r = await provider.next({ ...base, contentModes: ['quote'], quoteGenre: 'mindfulness' });
  assert.equal(r.type, 'quote');
  assert.equal(typeof r.payload.text, 'string');
  assert.match(r.sourceLabel, /mindfulness/);
});

test('quote mode with ai genre is labeled with the time-of-day slot', async () => {
  const provider = freshProvider();
  const r = await provider.next(
    { ...base, contentModes: ['quote'], quoteGenre: 'ai' },
    { now: () => new Date(2026, 3, 29, 8, 30).getTime() }
  );
  assert.equal(r.type, 'quote');
  assert.match(r.sourceLabel, /^AI · morning/);
});

test('breathing mode returns chosen pattern', async () => {
  const provider = freshProvider();
  const r = await provider.next({ ...base, contentModes: ['breathing'], breathingPattern: '4-7-8' });
  assert.equal(r.type, 'breathing');
  assert.equal(r.payload.name, '4-7-8');
  assert.equal(r.payload.phases.length, 3);
});

test('image mode falls back to bundled when fetcher throws', async () => {
  const provider = freshProvider();
  const r = await provider.next(
    { ...base, contentModes: ['image'] },
    { fetcher: () => { throw new Error('network down'); } }
  );
  assert.equal(r.type, 'animal');
  assert.equal(r.sourceLabel, 'Bundled');
  assert.ok(r.payload.imageUrl.startsWith('data:'));
});

test('image mode uses dog.ceo when fetcher succeeds', async () => {
  const provider = freshProvider();
  const fakeFetch = async () => ({
    ok: true,
    json: async () => ({ message: 'https://images.dog.ceo/x.jpg', status: 'success' })
  });
  const r = await provider.next(
    { ...base, contentModes: ['image'], imageSource: 'random' },
    { fetcher: fakeFetch }
  );
  assert.equal(r.type, 'animal');
  assert.equal(r.sourceLabel, 'dog.ceo');
  assert.equal(r.payload.imageUrl, 'https://images.dog.ceo/x.jpg');
});

test('custom mode returns user reminder when present', async () => {
  const provider = freshProvider();
  globalThis.chrome.storage.local._seed('customReminders', ['be soft', 'walk slowly']);
  const r = await provider.next({ ...base, contentModes: ['custom'] });
  assert.equal(r.type, 'reminder');
  assert.ok(['be soft', 'walk slowly'].includes(r.payload.text));
  assert.equal(r.sourceLabel, 'Yours');
});

test('custom mode falls back to curated when reminders empty', async () => {
  const provider = freshProvider();
  const r = await provider.next({ ...base, contentModes: ['custom'] });
  assert.equal(r.type, 'quote');
  assert.equal(r.sourceLabel, 'Curated');
});

test('minimal mode returns minimal payload', async () => {
  const provider = freshProvider();
  const r = await provider.next({ ...base, contentModes: ['minimal'] });
  assert.equal(r.type, 'minimal');
  assert.equal(r.sourceLabel, 'Interlude');
});

test('multi-select returns a mix of types over many calls', async () => {
  const provider = freshProvider();
  const fakeFetch = async () => { throw new Error('skip network'); };
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const r = await provider.next(
      { ...base, contentModes: ['quote', 'breathing', 'minimal'] },
      { fetcher: fakeFetch }
    );
    seen.add(r.type);
  }
  assert.ok(seen.size >= 2, `saw ${[...seen].join(',')}`);
});

test('throttle blocks within window with throttled label', async () => {
  const provider = freshProvider();
  const t0 = 1_000_000_000_000;
  let now = t0;
  const opts = { now: () => now };
  const a = await provider.next({ ...base, throttleMinutes: 10 }, opts);
  assert.equal(a.type, 'quote');
  now = t0 + 5 * 60_000;
  const b = await provider.next({ ...base, throttleMinutes: 10 }, opts);
  assert.equal(b.type, 'minimal');
  assert.equal(b.sourceLabel, 'Throttled');
  now = t0 + 11 * 60_000;
  const c = await provider.next({ ...base, throttleMinutes: 10 }, opts);
  assert.equal(c.type, 'quote');
});

test('throttle of 0 never engages', async () => {
  const provider = freshProvider();
  const r1 = await provider.next({ ...base, throttleMinutes: 0 });
  const r2 = await provider.next({ ...base, throttleMinutes: 0 });
  assert.equal(r1.type, 'quote');
  assert.equal(r2.type, 'quote');
});

test('disabled returns minimal', async () => {
  const provider = freshProvider();
  const r = await provider.next({ ...base, enabled: false });
  assert.equal(r.type, 'minimal');
});

test('legacy single contentMode is mapped forward', async () => {
  const provider = freshProvider();
  // mimic a v1 settings object that the migration somehow missed
  const r = await provider.next({
    enabled: true,
    contentMode: 'mindful',
    breathingPattern: 'box',
    throttleMinutes: 0
  });
  assert.equal(r.type, 'quote');
});

test('getCurrentSlot half-open boundaries', () => {
  const provider = freshProvider();
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 5,  0)),  'morning');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 10, 59)), 'morning');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 11, 0)),  'afternoon');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 16, 59)), 'afternoon');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 17, 0)),  'evening');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 21, 59)), 'evening');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 22, 0)),  'night');
  assert.equal(provider.getCurrentSlot(new Date(2026, 0, 1, 4,  59)), 'night');
});
