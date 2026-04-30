'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMockChrome } = require('./_chrome-mock.js');

function freshSettings() {
  // Each test gets a fresh chrome mock + freshly-loaded settings module.
  globalThis.chrome = createMockChrome();
  delete require.cache[require.resolve('../shared/settings.js')];
  delete require.cache[require.resolve('../shared/constants.js')];
  return require('../shared/settings.js');
}

test('get() returns DEFAULT_SETTINGS on a fresh install', async () => {
  const settings = freshSettings();
  const s = await settings.get();
  assert.equal(s.version, settings.SETTINGS_VERSION);
  assert.equal(s.enabled, true);
  assert.equal(s.contentMode, 'mindful');
  assert.equal(s.theme.gradient, 'lavender-dusk');
});

test('set({ enabled: false }) merges and persists', async () => {
  const settings = freshSettings();
  await settings.set({ enabled: false });
  const s = await settings.get();
  assert.equal(s.enabled, false);
  assert.equal(s.contentMode, 'mindful');
});

test('set patches deep-merge into theme', async () => {
  const settings = freshSettings();
  await settings.set({ theme: { accent: '#5a8068' } });
  const s = await settings.get();
  assert.equal(s.theme.accent, '#5a8068');
  assert.equal(s.theme.gradient, 'lavender-dusk');
  assert.equal(s.theme.font, 'serif-elegant');
});

test('migrate() upgrades a v0 stored object to current version', async () => {
  const settings = freshSettings();
  globalThis.chrome.storage.sync._seed('interludeSettings', {
    enabled: false,
    contentMode: 'breathing'
  });
  const s = await settings.get();
  assert.equal(s.version, settings.SETTINGS_VERSION);
  assert.equal(s.enabled, false);
  assert.equal(s.contentMode, 'breathing');
  assert.equal(s.theme.gradient, 'lavender-dusk');
});

test('migrate() is idempotent', async () => {
  const settings = freshSettings();
  await settings.set({ contentMode: 'minimal' });
  const a = await settings.get();
  const b = await settings.get();
  assert.deepEqual(a, b);
});

test('subscribe() callback fires on storage change', async () => {
  const settings = freshSettings();
  let received = null;
  const unsub = settings.subscribe((next) => { received = next; });
  await settings.set({ contentMode: 'animals' });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(received && received.contentMode, 'animals');
  unsub();
});
