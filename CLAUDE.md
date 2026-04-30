# Interlude — Project Context for Claude

A Chrome extension (Manifest V3) that detects YouTube ads and replaces them with calming content (curated quotes, breathing exercises, a quiet creature image, custom user reminders, AI-generated mindful moments via the Anthropic API, or a clean themed card). Class project.

**Public release**: https://github.com/aluadesigns/interlude (latest tag `v0.2.0`).

## Where to start

The implementation plan is the source of truth. Read it before making changes:

- **Plan:** `docs/plans/2026-04-29-001-feat-interlude-chrome-extension-plan.md`

The plan is broken into 6 implementation units. Units 1, 2, 4, and 6 (renamed-and-refactored) have shipped. Units 3 (Anthropic integration) and 5 (general-web ad detection) are the natural next steps.

## Stack & build

- **Vanilla JavaScript, no framework, no build step.** No bundler, no transpiler. The repo is loadable directly as an unpacked extension.
- **Chrome Manifest V3.** Service worker background, two content scripts (YouTube + general-web stub), popup UI, **and a full options page** (opens in its own tab via `chrome.runtime.openOptionsPage`).
- **Tests:** `node:test` (Node 18+). Zero npm dependencies. Run with `node --test tests/*.test.js`.
- **Anthropic API:** raw `fetch` from the service worker (planned). No SDK — `@anthropic-ai/sdk` requires `dangerouslyAllowBrowser` and a bundler.

## Project layout (current)

```
manifest.json
background.js                       # Service worker (top-level onMessage listener)
LICENSE                             # MIT
README.md                           # Public-facing
CLAUDE.md                           # This file

popup/
  popup.html  popup.css  popup.js   # Quick toggle + content multi-select
options/
  options.html  options.css  options.js   # Full customize page

content/
  youtube.js                        # ad detection + skip mirror + mute + intro
  general.js                        # stub (Unit 5 will fill it in)
  overlay.css                       # base styles for shadow-DOM card

shared/
  namespace.js                      # globalThis.Interlude bootstrap
  constants.js                      # SETTINGS_VERSION, FONTS, DEFAULT_SETTINGS
  settings.js                       # Interlude.settings.{get,set,subscribe,migrate}
  saved-colors.js                   # Interlude.savedColors.{read,write,add,remove}
  render-card.js                    # Interlude.render.{create,applyTheme}; intro animation
  content/
    quotes-builtin.js   30 voice-anchored quotes
    breathing.js        box / 4-7-8 / deep patterns + sources
    animals.js          dog.ceo fetcher with bundled fallback
    custom.js           reads customReminders[] from chrome.storage.local
    minimal.js
    provider.js         Interlude.content.provider.next(settings)

icons/                              # 16 / 32 / 48 / 128 PNGs (real now, not placeholders)
tests/
  *.test.js                         # node --test
  _chrome-mock.js                   # in-memory chrome.storage mock

docs/plans/                         # planning artifacts (v2 plan)
preview/                            # static design preview, NOT loaded by the extension
```

## Settings schema (v2)

Stored in `chrome.storage.sync` under key `interludeSettings`. Migrations live in `shared/settings.js` and are idempotent.

```js
{
  version: 2,
  enabled: true,
  contentModes: ['quote'],            // multi-select: ['quote'|'image'|'breathing'|'custom'|'minimal']+
  quoteGenre: 'mindfulness',          // 'mindfulness'|'stoic'|'poetic'|'zen'|'ai'
  imageSource: 'random',              // 'random'|'nature'|'upload'
  breathingPattern: 'box',            // 'box'|'4-7-8'|'deep'
  aiEnabled: true,
  throttleMinutes: 10,
  theme: {
    font: 'helvetica',                // FONTS[].id from shared/constants.js
    cardBackground: '#e8e4f0',        // hex
    textColor: '#1a1a1a'              // hex
  }
}
```

`chrome.storage.local` holds the bigger / sensitive things:

- `customReminders` — array of strings the user types in the options page
- `savedBackgroundColors` — `[{ hex, name }]`, max 30, managed via `shared/saved-colors.js`
- `savedTextColors` — same shape
- `anthropicKey` — when Unit 3 lands; never synced
- `apiKeyStatus` — `'unset' | 'ok' | 'invalid'`
- `lastCardShownAt` — throttle gate timestamp

## Hard conventions (load-bearing — don't break)

1. **All shared code attaches to `globalThis.Interlude.<area>.<fn>`.** Do NOT use `import` / `export` syntax in `shared/*.js`. MV3 content scripts are not ES modules and the service worker is loaded as a classic worker. Use a UMD-style wrapper so the same file works in browser contexts AND `node --test`:
   ```js
   (function (root) {
     const settings = { /* get, set, subscribe, ... */ };
     if (typeof module !== 'undefined' && module.exports) {
       module.exports = settings;
     } else {
       root.Interlude = root.Interlude || {};
       root.Interlude.settings = settings;
     }
   })(typeof globalThis !== 'undefined' ? globalThis : this);
   ```
   The popup, options page, and content scripts load these files via plain `<script>` tags or via the manifest's `content_scripts[].js` array (in dependency order).
2. **Anthropic browser header is required.** Every request to `api.anthropic.com` MUST include `anthropic-dangerous-direct-browser-access: true`. Without it, the API rejects extension-origin requests.
3. **`chrome.runtime.onMessage` async handlers MUST `return true`** (or have the listener return a Promise). Without this, async responses are silently dropped after the first await.
4. **Listener registration in `background.js` is top-level.** Don't wrap it in an init function — the service worker may be killed and re-spun, and only top-level listeners are restored.
5. **Storage split:** `chrome.storage.sync` holds `interludeSettings` (small, syncable). `chrome.storage.local` holds everything bigger or sensitive — `customReminders`, `savedBackgroundColors`, `savedTextColors`, `anthropicKey`, `apiKeyStatus`, `lastCardShownAt`. The 8KB sync per-item quota is real.
6. **Hide host-page ad nodes with `visibility: hidden; position: absolute; pointer-events: none; clip-path: inset(50%)`,** NOT `display: none`. Display-none breaks IntersectionObserver semantics on host pages (analytics, lazy-loaders, etc.).
7. **Card mirrors ad skip semantics 1:1.** No auto-skip ever. When YouTube's skip button appears, surface our own button on the card; clicking it triggers a click on YouTube's. When the ad is non-skippable, the card has no skip button. Read the "YouTube ad-skip is best-effort by design" gotcha below before changing this.
8. **Honest degradation only.** On Anthropic 401/403, set `apiKeyStatus = 'invalid'` and show the popup banner. Never silently swap to non-AI content if the user enabled AI.
9. **Voice anchors for AI quotes:** Mary Oliver, Marcus Aurelius, Thich Nhat Hanh. Prohibited register: imperative self-help ("you can do it"), exclamation marks, hashtag-friendly quips, fake attribution. ≤2 sentences.
10. **Throttle is real.** Default max 1 card per 10 minutes (user-adjustable in settings). Beyond that, ads get a minimal "Throttled" card, not full content. The provider gates this; content scripts don't reach into storage themselves.
11. **No bundled `.woff2` fonts.** System font stacks only. The font picker offers id-keyed stacks defined in `shared/constants.js` `FONTS`; `render-card.js` maps id → CSS family.
12. **No ZenQuotes or other quote APIs.** Anthropic + built-in curated quotes only.
13. **`prefers-reduced-motion: reduce`** must be honored in the breathing card — render static text, not animated ring.
14. **Logo intro animation runs once per session.** A `globalThis.__interludeIntroShown` flag set early (not on completion) prevents replay on subsequent ads in the same tab.
15. **The intro stage uses a fixed width** (`width: 7em` at `font-size: 60px`) so the brackets can animate to true outer-edge positions. Do NOT use `inline-block` width-shrinking with `left: calc(100% - …)` — the right bracket will track the shrinking edge and visually disappear before fadeout.

## Color palette feature (v0.2.0 onwards)

- Two independent palettes: `savedBackgroundColors` and `savedTextColors`, both `[{ hex, name }]` arrays in `chrome.storage.local`.
- UX flow (in `options/options.js`): click rainbow conic-gradient `pick` wheel → native `<input type="color">` opens → on `change`, an inline naming pill shows with a name input + save / cancel buttons → on save, color is added to the palette via `Interlude.savedColors.add(palette, hex, name)` AND set as the active color via `Interlude.settings.set({ theme: { cardBackground|textColor: hex } })`.
- Saved colors persist across sessions. Hover any saved color → black `×` button appears top-right; click to remove.
- The active color is whatever `theme.cardBackground` / `theme.textColor` says; the palette is just a personal history.

## Testing

```bash
node --test tests/*.test.js         # all 22 unit tests
node --test tests/settings.test.js  # one file
```

Pure-logic modules (settings + migrations, content providers, throttle, multi-select dispatcher, time slot boundaries, animals fallback) are unit-tested. DOM-coupled code (content scripts, popup wiring, overlay rendering, options page palette UI) is verified manually using the enumerated scenarios in each implementation unit's "Test scenarios" section.

**Pinned URL test set for general-web replacement (Unit 5, when it lands):**
- CNN article (replacement expected)
- Medium post (replacement expected)
- Pinterest board (replacement expected)
- news.ycombinator.com (zero-replacement control — flags false positives)

## Loading the extension

1. `chrome://extensions`
2. Enable Developer Mode (top right).
3. "Load unpacked" → select this repo's root directory.
4. Pin the Interlude icon from the puzzle-piece menu.
5. (Optional, when Unit 3 lands) For AI quotes: options page → AI section → paste an Anthropic key from console.anthropic.com.

## Day-1 gotchas (the things that wasted time)

- If a request to `api.anthropic.com` 4xxs with a CORS-looking error, you forgot the `anthropic-dangerous-direct-browser-access: true` header.
- If a content-script `sendMessage` callback is never called, the SW's listener is missing `return true`.
- If the popup theme "flashes" the default before yours appears, you're reading from `chrome.storage.sync` instead of `local` for the theme on popup boot. Theme is mirrored to local on every save for fast first-paint.
- If `ad-showing` mutations don't fire, you re-attached after a YouTube SPA navigation — listen for `yt-navigate-finish` on `document` to re-resolve the player.
- If the prompt-cache test passes but you don't see `cache_creation_input_tokens > 0` in real responses, the few-shot block is below the 1024-token cache minimum — expand it.
- If you find a `.ytp-skip-ad-button` on the YouTube player but clicking it does nothing, it's almost certainly hidden (`display: none`) — YouTube keeps stale skip buttons in the DOM. Filter for visibility (`offsetParent !== null` AND non-zero `getBoundingClientRect()` AND computed `display`/`visibility`/`opacity`) before treating a match as clickable.
- Do NOT try to inject `<script>` tags inline on YouTube — its CSP blocks `unsafe-inline`. If you genuinely need main-world execution, use `chrome.scripting.executeScript({ world: 'MAIN', func })` from the background SW; it bypasses page CSP because it's a privileged extension API.
- If you write `applyAccent(...)` (or anything that touches a `const` element ref) before declaring that ref later in the same IIFE, you'll get **"Cannot access X before initialization"** (TDZ). Declare DOM refs BEFORE any code that calls into helpers that close over them.
- The **logo intro stage** has a fixed `width: 7em`. If the right bracket "vanishes" before the fade-out, you switched its positioning back to `left: calc(100% - …)` on a shrinking parent — that's the bug we already burned cycles on. Use `right: …` instead.
- **The "INTERLUDE" small-caps thing** users sometimes see is the **throttled** minimal payload, NOT the intro logo. The 10-minute throttle is engaged. Clear it for testing with `chrome.storage.local.remove('lastCardShownAt')` in DevTools.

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
- Touch the `preview/` directory expecting it to ship — it's design-only and excluded from the release zip.

## Skills used during implementation

- **`/ce-plan`** — generated the v1 plan.
- **`compound-engineering:document-review`** — six parallel reviewer personas (coherence, feasibility, product, design, scope, adversarial) on the v1 plan, producing the changes that became v2.
- **`compound-engineering:frontend-design`** — used during the popup + options page polish (Unit 6 work). The static `preview/` workflow came out of this iteration.
- **`claude-api`** — to be loaded for Unit 3 when the real Anthropic integration lands. Sets the prompt-caching + model-selection conventions referenced in the plan.

## Release artifacts

- **GitHub repo:** https://github.com/aluadesigns/interlude
- **Latest release:** https://github.com/aluadesigns/interlude/releases/tag/v0.2.0
- The release zip excludes `preview/`, `tests/`, `docs/`, `.git/`, `.claude/` — only what Chrome needs at runtime.
