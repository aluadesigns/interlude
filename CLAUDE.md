# Interlude — Project Context for Claude

A Chrome extension (Manifest V3) that detects ads on YouTube and across the general web and replaces them with calming content (AI-generated "Mindful Moments" via the Anthropic API, curated quotes, breathing exercises, cute animals, custom user reminders, or a clean themed card). Class project.

## Where to start

The implementation plan is the source of truth. Read it before making changes:

- **Plan:** `docs/plans/2026-04-29-001-feat-interlude-chrome-extension-plan.md`

The plan is broken into 6 implementation units. Work them in order — they're dependency-sequenced.

## Stack & build

- **Vanilla JavaScript, no framework.**
- **No build step.** No bundler, no transpiler. The repo is loadable directly as an unpacked extension.
- **Chrome Manifest V3.** Service worker background, content scripts for YouTube and general web, popup UI.
- **Tests:** `node:test` (built into Node 18+). No npm dependencies. Run with `node --test tests/`.
- **Anthropic API:** raw `fetch` from the service worker. No SDK (the `@anthropic-ai/sdk` requires `dangerouslyAllowBrowser` and a bundler).

## Project layout (target — files appear as units land)

```
manifest.json
background.js                       # Service worker
popup/
  popup.html  popup.css  popup.js
content/
  youtube.js   general.js   overlay.css
shared/
  namespace.js                      # globalThis.Interlude = { ... }
  constants.js
  settings.js                       # Interlude.settings.{get,set,subscribe}
  render-card.js                    # Interlude.render.card.create(...)
  theme.js                          # Interlude.theme.applyTheme + presets
  time-slot.js                      # Interlude.timeSlot.get(date)
  ad-selectors.js                   # Interlude.adSelectors.{list,exclusions}
  api/
    anthropic.js                    # Interlude.api.anthropic.fetchQuotes
  content/
    quotes-builtin.js   breathing.js   animals.js
    custom.js           minimal.js
    provider.js                     # Interlude.content.provider.next(settings)
icons/    (icon16/32/48/128.png)
tests/
  *.test.js                         # node --test
docs/plans/                         # planning docs (don't edit lightly)
README.md
CLAUDE.md
```

## Hard conventions (load-bearing — don't break)

1. **All shared code attaches to `globalThis.Interlude.<area>.<fn>`.** Do NOT use `import` / `export` syntax in `shared/*.js`. MV3 content scripts are not ES modules and the service worker is loaded as a classic worker (so `importScripts` works there). Use a UMD-style wrapper so the same file works in browser contexts AND `node --test`:
   ```js
   (function (root) {
     const settings = { /* get, set, subscribe, ... */ };
     if (typeof module !== 'undefined' && module.exports) {
       module.exports = settings;            // Node tests: require('../shared/settings.js')
     } else {
       root.Interlude = root.Interlude || {};
       root.Interlude.settings = settings;   // Browser: globalThis.Interlude.settings
     }
   })(typeof globalThis !== 'undefined' ? globalThis : this);
   ```
   The popup loads the same files via plain `<script>` tags. The service worker uses `importScripts('shared/namespace.js', 'shared/settings.js', ...)`.
2. **Anthropic browser header is required.** Every request to `api.anthropic.com` MUST include `anthropic-dangerous-direct-browser-access: true`. Without it, the API rejects extension-origin requests.
3. **`chrome.runtime.onMessage` async handlers MUST `return true`** (or have the listener return a Promise). Without this, async responses are silently dropped after the first await.
4. **Listener registration in `background.js` is top-level.** Don't wrap it in an init function — the service worker may be killed and re-spun, and only top-level listeners are restored.
5. **Storage split:** `chrome.storage.sync` holds `interludeSettings` (small, syncable). `chrome.storage.local` holds `customReminders`, `anthropicKey`, `apiKeyStatus`, `lastCardShownAt`, and any UI mirrors. The 8KB sync per-item quota is real; reminders go to local.
6. **Hide host-page ad nodes with `visibility: hidden; position: absolute; pointer-events: none; clip-path: inset(50%)`,** NOT `display: none`. Display-none breaks IntersectionObserver semantics on host pages (analytics, lazy-loaders, etc.).
7. **Card mirrors ad skip semantics 1:1.** No auto-skip ever. When YouTube's skip button appears, surface our own button on the card; clicking it triggers a click on YouTube's. When the ad is non-skippable, the card has no skip button.
8. **Honest degradation only.** On Anthropic 401/403, set `apiKeyStatus = 'invalid'` and show the popup banner. Never silently swap to non-AI content if the user enabled AI.
9. **Voice anchors for AI:** Mary Oliver, Marcus Aurelius, Thich Nhat Hanh. Prohibited register: imperative self-help ("you can do it"), exclamation marks, hashtag-friendly quips, fake attribution. ≤2 sentences.
10. **Throttle is real.** Default max 1 card per 10 minutes (user-adjustable). Beyond that, ads get a blank themed card, not a full quote. The provider gates this; content scripts don't reach into storage themselves.
11. **No bundled `.woff2` fonts.** Use system font stacks only.
12. **No ZenQuotes or other quote APIs.** Anthropic + built-in curated quotes only.
13. **`prefers-reduced-motion: reduce`** must be honored in the breathing card — render static text, not animated ring.

## Testing

```bash
node --test tests/*.test.js         # all unit tests
node --test tests/settings.test.js  # one file
```

Pure-logic modules (settings, provider, time-slot, theme, anthropic prompt shape, layout chooser) get unit tests. DOM-coupled code (content scripts, popup wiring, overlay rendering) is verified manually using the enumerated scenarios in each implementation unit's "Test scenarios" section.

**Pinned URL test set for general-web replacement (Unit 5):**
- CNN article (replacement expected)
- Medium post (replacement expected)
- Pinterest board (replacement expected)
- news.ycombinator.com (zero-replacement control — flags false positives)

## Loading the extension

1. `chrome://extensions`
2. Enable Developer Mode (top right).
3. "Load unpacked" → select this repo's root directory.
4. Pin the Interlude icon.
5. (Optional) For AI quotes: open the popup, toggle AI on, paste an Anthropic key from console.anthropic.com.

## Day-1 gotchas (the things that wasted reviewer time)

- If a request to `api.anthropic.com` 4xxs with a CORS-looking error, you forgot the `anthropic-dangerous-direct-browser-access: true` header.
- If a content-script `sendMessage` callback is never called, the SW's listener is missing `return true`.
- If the popup theme "flashes" the default before yours appears, you're reading from `chrome.storage.sync` instead of `local` for the theme on popup boot. Theme is mirrored to local on every save for fast first-paint.
- If `ad-showing` mutations don't fire, you re-attached after a YouTube SPA navigation — listen for `yt-navigate-finish` on `document` to re-resolve the player.
- If the prompt-cache test passes but you don't see `cache_creation_input_tokens > 0` in real responses, the few-shot block is below the 1024-token cache minimum — expand it.
- If you find a `.ytp-skip-ad-button` on the YouTube player but clicking it does nothing, it's almost certainly hidden (`display: none`) — YouTube keeps stale skip buttons in the DOM. Filter for visibility (`offsetParent !== null` AND non-zero `getBoundingClientRect()`) before treating a match as clickable.
- Do NOT try to inject `<script>` tags inline on YouTube — its CSP blocks `unsafe-inline`. If you genuinely need main-world execution, use `chrome.scripting.executeScript({ world: 'MAIN', func })` from the background SW; it bypasses page CSP because it's a privileged extension API.

### YouTube ad-skip is best-effort by design

Synthetic events from content scripts have `isTrusted: false`. YouTube's player hardens against this — a synthetic `click()` on the skip button is silently ignored. `video.currentTime = video.duration` *does* take effect (the seek sticks), but YouTube's MSE-based ad pipeline doesn't always fire `ended` on a bare seek-to-end, so the ad doesn't transition out. Real industry ad-blockers (uBlock Origin, AdBlock Plus) ship updates weekly to keep up with YouTube's countermeasures.

The deliberate design choice for Interlude: our Skip button on the card runs a best-effort skip (synthetic click + `currentTime = duration` + `playbackRate = 16`), then unmounts our overlay regardless. If the skip took, the user goes straight to the real video; if it didn't, the user sees the ad with YouTube's own skip button and clicks that themselves. The `suppressUntilAdEnds` flag in `content/youtube.js` prevents our overlay from flashing back over them in that case. Don't rebuild this into a "wait for ended event then teardown" loop — we tried; YouTube's MSE pipeline doesn't fire `ended` reliably.

## Do not

- Add a build step or a framework. The plan and conventions assume vanilla.
- Use `display: none` to hide ad containers (breaks IO).
- Auto-click YouTube's skip button. The card mirrors skip semantics; the user clicks.
- Add ZenQuotes, JSDelivr-hosted libraries, or any third API beyond Anthropic + dog.ceo.
- Bundle `.woff2` font files.
- Use `import`/`export` in `shared/*.js` or content scripts.
- Silently fall back to non-AI content on Anthropic 401/403 — surface the banner.

## Skills to load during implementation

- **Unit 3 (Anthropic integration):** `claude-api` skill — model selection, prompt caching, error handling.
- **Unit 6 (popup + theme + overlay polish):** `compound-engineering:frontend-design` skill — taste, screenshot verification, Open-app aesthetic.
