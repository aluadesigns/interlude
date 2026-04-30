'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMockChrome } = require('./_chrome-mock.js');

function freshSettings() {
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
  assert.deepEqual(s.contentModes, ['quote']);
  assert.equal(s.theme.font, 'helvetica');
  assert.equal(typeof s.theme.cardBackground, 'string');
  assert.equal(typeof s.theme.textColor, 'string');
});

test('set({ enabled: false }) merges and persists', async () => {
  const settings = freshSettings();
  await settings.set({ enabled: false });
  const s = await settings.get();
  assert.equal(s.enabled, false);
  assert.deepEqual(s.contentModes, ['quote']);
});

test('set patches deep-merge into theme', async () => {
  const settings = freshSettings();
  await settings.set({ theme: { cardBackground: '#5a8068' } });
  const s = await settings.get();
  assert.equal(s.theme.cardBackground, '#5a8068');
  assert.equal(s.theme.font, 'helvetica');
  assert.equal(typeof s.theme.textColor, 'string');
});

test('migrate() upgrades a v1 stored object to current version', async () => {
  const settings = freshSettings();
  globalThis.chrome.storage.sync._seed('interludeSettings', {
    version: 1,
    enabled: false,
    contentMode: 'breathing',
    theme: { font: 'sans-clean', accent: '#7d6f9e', gradient: 'lavender-dusk' }
  });
  const s = await settings.get();
  assert.equal(s.version, settings.SETTINGS_VERSION);
  assert.equal(s.enabled, false);
  assert.deepEqual(s.contentModes, ['breathing']);
  assert.equal(s.theme.font, 'helvetica');
  assert.equal(typeof s.theme.cardBackground, 'string');
});

test('migrate() maps legacy contentMode values forward', async () => {
  const settings = freshSettings();
  globalThis.chrome.storage.sync._seed('interludeSettings', { version: 1, contentMode: 'animals' });
  const s = await settings.get();
  assert.deepEqual(s.contentModes, ['image']);
});

test('migrate() upgrades a v0 stored object', async () => {
  const settings = freshSettings();
  globalThis.chrome.storage.sync._seed('interludeSettings', {
    enabled: false,
    contentMode: 'breathing'
  });
  const s = await settings.get();
  assert.equal(s.version, settings.SETTINGS_VERSION);
  assert.equal(s.enabled, false);
});

test('migrate() is idempotent', async () => {
  const settings = freshSettings();
  await settings.set({ contentModes: ['minimal'] });
  const a = await settings.get();
  const b = await settings.get();
  assert.deepEqual(a, b);
});

test('subscribe() callback fires on storage change', async () => {
  const settings = freshSettings();
  let received = null;
  const unsub = settings.subscribe((next) => { received = next; });
  await settings.set({ contentModes: ['image'] });
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(received && received.contentModes, ['image']);
  unsub();
});
