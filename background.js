// Service worker — Unit 1 stub. Real Anthropic integration lands in Unit 3.
// Listener registration MUST stay top-level so the SW restores it on wake.

importScripts(
  'shared/namespace.js',
  'shared/constants.js'
);

chrome.runtime.onInstalled.addListener(() => {
  console.log('[interlude] installed', globalThis.Interlude.version);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  // Always return true from this listener so async sendResponse stays alive.
  // See CLAUDE.md hard convention #3.
  if (!message || typeof message !== 'object') {
    sendResponse({ ok: false, error: 'invalid message' });
    return true;
  }

  switch (message.type) {
    case 'ping':
      sendResponse({ ok: true, version: globalThis.Interlude.version });
      return true;
    default:
      sendResponse({ ok: false, error: 'unknown message type: ' + message.type });
      return true;
  }
});
