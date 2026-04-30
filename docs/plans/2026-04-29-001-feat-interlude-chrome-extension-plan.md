---
title: "feat: Interlude — Chrome extension that replaces ads with calming content"
type: feat
status: active
date: 2026-04-29
deepened: 2026-04-29
---

# feat: Interlude — Chrome extension that replaces ads with calming content

> **Plan v2** — revised after a parallel document review (coherence, feasibility, product, design, scope, adversarial). All review fixes are integrated below; rationale lives in `docs/plans/notes/2026-04-29-review-decisions.md` if/when generated. Key shape changes from v1: AI quotes are the **headline content mode**, theming uses a **curated 12-color accent palette** (no freeform input), the calm card mirrors the underlying ad's skip behavior **1:1** (skippable when ad is, full duration when not), Interlude **throttles** to max 1 card per 10 minutes, ZenQuotes was cut, bundled `.woff2` fonts were cut in favor of system stacks, AI cache lives only in memory in the service worker, and shared modules attach to a `globalThis.Interlude.*` namespace (no ES modules in content scripts).

## Overview

Interlude is a Chrome extension (Manifest V3) that detects ads on YouTube and across the general web, and replaces them with calming, mindful content rather than blank space. The user picks what fills that space — AI-generated time-of-day-aware "Mindful Moments" (Anthropic API), curated mindfulness quotes, guided breathing exercises, cute animal images, their own custom reminders, OR a clean themed gradient (Minimal mode) — and lightly customizes the visual theme (gradient + font + accent from a curated palette).

The card behaves *exactly like the ad it replaces*: skippable when the ad becomes skippable, full-duration when the ad is non-skippable. Interlude never extends or shortens the ad — it substitutes the *content* the user sees during that window.

This is a class project. The plan emphasizes a clean, learnable architecture (vanilla JS, no build step, modular shared code) over production-grade hardening.

## Problem Frame

Ads are a constant interruption in attention and mood. Most ad blockers eliminate the interruption but leave nothing in its place. Interlude reframes the unavoidable pause itself: when an ad would have played, a calming moment plays instead — but the user never loses their existing skip-ad reflex, because the card honors the same skip semantics.

The core user is someone who wants their browsing experience to feel calmer and more personal. Customization is therefore central, not decorative — a user reading a stoic quote they wrote themselves is meaningfully different from passively consuming a generic motivational poster.

## Requirements Trace

Priority markers: **P0** = required for a credible class demo. **P1** = important but cuttable under time pressure. **P2** = polish; ship if time remains.

- **R1 (P0).** Detect when a YouTube video ad is playing (pre-roll, mid-roll) and overlay the player with a calming card. The card mirrors the ad's skip semantics 1:1: when YouTube's skip button appears, the card shows its own "Skip" button that triggers the underlying skip; when the ad is non-skippable, the card has no skip button and persists for the ad's duration.
- **R2 (P1).** Detect common ad containers on general websites (AdSense iframes, `.adsbygoogle`, named ad-network divs) and replace their content with a calm card sized to the container.
- **R3 (P0).** Provide content modes: **Mindful Moment (AI-generated, time-of-day aware via Anthropic API)** [headline mode], built-in mindfulness quotes, breathing exercises, cute animal images, **Minimal** (clean themed card, no text/animation), and a Surprise mode that rotates across enabled types.
- **R4 (P1).** Allow users to write their own reminders (free-text) and choose how they mix with the active content type (only-mine / mix / built-in-only). Provide a "save this as a reminder" affordance on the overlay card so users can capture quotes they like in the moment.
- **R5 (P1).** Theming: gradient picker (5–6 named gradients), font picker (4 named font *stacks* using system fonts — no bundled `.woff2`), accent color picker constrained to a curated 12-color palette. Theme applies consistently to popup chrome AND overlay cards.
- **R6 (P2).** Surprise mix mode that randomly rotates content types so the experience stays fresh.
- **R7 (P0).** Calm, immersive aesthetic: soft gradients, elegant typography, smooth fade-ins, no cheesy/motivational-poster vibes. Specifically: AI-generated quotes are anchored to a defined voice (Mary Oliver, Marcus Aurelius, Thich Nhat Hanh) and explicitly avoid imperative self-help register and fake attribution.
- **R8 (P1).** Quote-card layout adapts to ad container dimensions (horizontal banner → horizontal layout; sidebar/skyscraper → vertical layout). Containers smaller than 200×60 are skipped (text would not be legible).
- **R9 (P0).** Extension popup with master toggle, content-type picker, theme controls, custom-reminders editor, optional API-key field. First-run state shows a one-line welcome above the master toggle and renders all sections except Content collapsed.
- **R10 (P1).** Frequency control: max 1 calming card per 10 minutes by default, user-adjustable. Three pre-rolls in 10 minutes is uninstall-bait; substitution should feel like a gift.
- **R11 (P0).** Honest degradation: when AI is enabled but the API key is invalid (401/403), the popup surfaces a banner. AI quotes never silently swap to non-AI content without user-visible signaling.
- **R12 (P0).** `prefers-reduced-motion` respect: when set, the breathing animation degrades to static text ("Inhale. Hold. Exhale.") with phase advancing on a slow timer, no scale/opacity tweens.

## Scope Boundaries

**In scope**
- Manifest V3 extension with a service-worker background, content scripts for YouTube and general web, a popup UI.
- Vanilla JS + CSS, no framework, no bundler.
- Anthropic API as the headline content source; built-in curated quotes as the no-key/auth-failure fallback.
- Manual end-to-end verification in a real browser (load unpacked) plus unit tests for pure-logic modules using `node:test`.

**Out of scope**
- Defeating sophisticated anti-adblock detection.
- Full IAB ad-tech coverage (we target the common surfaces, not the long tail).
- ZenQuotes or any third API beyond Anthropic + the animal image API. (Cut in v2 to reduce dependencies.)
- Bundled `.woff2` fonts. (Cut in v2 — system font stacks deliver equivalent visual quality without 2MB binary weight or shadow-DOM CSP gotchas.)
- Backend proxy for the Anthropic API (BYOK is acceptable for the class project; explicitly noted as a production gap).
- Cross-browser support (Firefox/Safari) — Chrome MV3 only.
- Automated end-to-end tests of content-script behavior in a headless browser (heavy infrastructure for a class project; manual verification scenarios used instead).
- A web-app companion. The "web app" is the **extension popup itself** — i.e., the customization UI lives in the popup, not at a separate URL.
- Per-slot persistent AI cache. (Cut in v2 — in-memory cache in the SW only, simpler and acceptable at class-project usage.)

## Context & Research

### Relevant Code and Patterns

- Empty repository — no existing patterns. The plan establishes conventions from scratch.

### Institutional Learnings

- None applicable (no `docs/solutions/`).

### External References

The plan does not depend on external research agents. Below are well-established patterns the implementation will follow:

- **YouTube ad detection** — the YouTube player adds the class `ad-showing` to the `.html5-video-player` element while an ad plays, and exposes a skip button (`.ytp-ad-skip-button`, `.ytp-skip-ad-button`, or `.ytp-ad-skip-button-modern` depending on YouTube's current experiment) once skipping is available. A `MutationObserver` on the player's class list is the standard, low-cost approach. SPA navigation is signaled by the `yt-navigate-finish` custom event on `document`.
- **General web ad detection** — Google AdSense uses `<ins class="adsbygoogle">` and iframes from `googlesyndication.com` / `doubleclick.net`. IAB-standard banner sizes (728×90, 300×250, 160×600, 970×250, 320×50) help size the *replacement card layout*; size alone never triggers detection (too high false-positive risk on Pinterest grids, Twitter embeds, Disqus, etc.).
- **MV3 service worker** — non-persistent. `chrome.runtime.onMessage` async handlers must `return true` (or have the listener return a Promise) to keep the message channel alive while async work runs. The listener registration itself must be top-level in `background.js`.
- **Anthropic API from a Chrome extension** — direct `fetch('https://api.anthropic.com/v1/messages', ...)` works with `host_permissions` and the header `anthropic-dangerous-direct-browser-access: true` (the Anthropic API rejects browser-origin requests by default). The official `@anthropic-ai/sdk` will not run in this environment without `dangerouslyAllowBrowser: true`; we use raw fetch instead, no SDK, no bundler.
- **Anthropic prompt caching** — the cache minimum is 1024 tokens for Haiku-class models. A few-shot block of 8 short quotes is below threshold; we expand to 30 quotes (~1500+ tokens) and verify caching engaged via `usage.cache_creation_input_tokens` / `usage.cache_read_input_tokens` in the response.
- **Shadow DOM** — used to isolate overlay CSS from host-page styles. `chrome.runtime.getURL('content/overlay.css')` resolves to `chrome-extension://<id>/...`, which is fetchable from any host page when the file is declared in `web_accessible_resources` with `matches: ["<all_urls>"]`.
- **Hiding host-page ad elements** — we use `visibility: hidden; position: absolute; pointer-events: none; clip-path: inset(50%);` rather than `display: none`. This keeps the element in the layout tree so any host-page IntersectionObserver semantics aren't broken (analytics, lazy-loaders, etc.) while removing the visual presence.

## Key Technical Decisions

- **MV3 over MV2.** Required by Chrome going forward; non-persistent service worker is acceptable since our background work is bursty.
- **Vanilla JS, no build step.** Faster iteration, lower complexity, easier to grade and read.
- **Shared modules attach to `globalThis.Interlude.<area>.<fn>`**, NOT ES modules. Content scripts are not modules in MV3, so `import`/`export` would force either a build step or a parallel module system. The popup loads the same shared scripts via plain `<script>` tags. This is documented as a class-project tradeoff vs. ergonomic ES modules.
- **`chrome.storage.sync` for compact settings, `chrome.storage.local` for everything else.** `interludeSettings` (under sync) holds: version, enabled, contentMode, remindersMode, theme.gradient, theme.accent, theme.font, aiEnabled, breathingPattern (only when contentMode=breathing), throttleMinutes. `customReminders[]` and `apiKeyStatus` and `anthropicKey` and any in-memory SW cache mirror live in `chrome.storage.local` to dodge the 8KB sync per-item quota (50×280 reminders ~14KB).
- **Shadow DOM for overlay isolation.** Stylesheet declared in `web_accessible_resources`. If a host CSP blocks the stylesheet, fall back to inline `<style>` injection inside the shadow root (mitigation; accept system-font fallback on strict-CSP sites).
- **Custom reminders as a first-class content type**, not a sub-feature of quotes. Three modes (`only-mine | mix | builtin-only`). `remindersMode` is preserved across `contentMode` changes — the popup hides the control when `contentMode !== 'quotes'` but keeps the value.
- **AI is the headline content mode, labeled "Mindful Moment · AI" in the popup.** Time-of-day-aware: morning [5:00, 11:00) → energizing; afternoon [11:00, 17:00) → focusing; evening [17:00, 22:00) → calming/reflective; night [22:00, 5:00) → grounding. The card itself shows a small source label ("Mindful Moment · morning, 7:42 AM") so users can see the AI is actually running.
- **Voice-anchored AI prompt**, not generic mindfulness. System prompt explicitly anchors voice to: Mary Oliver, Marcus Aurelius, Thich Nhat Hanh. Prohibited register: imperative self-help ("you can do it!"), hashtag-friendly quips, fake attribution, exclamation marks. Required format: ≤2 sentences, attribution from a fixed canon or omit. The 30-quote few-shot block is selected from the curated library specifically to train this voice.
- **AI cache lives in memory in the service worker only.** A simple `Map<slot, { quotes, createdAt }>`. On SW kill, the next message re-fetches. At class-project usage volumes (maybe 5–20 ad impressions per session) this is fine. Production-scale persistent caching is documented as a noted improvement.
- **Honest degradation, not silent fallback.** `apiKeyStatus: 'unset' | 'ok' | 'invalid'` lives in `chrome.storage.local`. On 401/403 from Anthropic → set `invalid` and the popup surfaces a banner. On first 200 → set `ok`. Auth failures never fall through silently; rate-limit (429) and 5xx do (transient). Source label on the card always reflects what's actually rendered ("AI" vs "Curated").
- **Calm card mirrors ad skip semantics 1:1.** No auto-skip; we observe YouTube's skip button and surface our own "Skip" button on the card when the underlying skip becomes available; clicking our button triggers a click on YouTube's. When the ad is non-skippable, our card is non-skippable.
- **Throttle: max 1 card per 10 minutes by default.** A timestamp in `chrome.storage.local` (`lastCardShownAt`) gates content scripts. When throttled, ads are *concealed* with a minimal blank-themed card (no quote, no animation) — the user still gets the visual relief but isn't bombarded with content. Throttle interval is user-adjustable (0 = always on, up to 60 minutes).
- **System fonts only, four named "personalities."** `font: 'serif-elegant'` → `Georgia, "Hoefler Text", serif`; `'serif-modern'` → `ui-serif, Charter, serif`; `'sans-clean'` → `system-ui, sans-serif`; `'sans-warm'` → `"Avenir Next", "Segoe UI", sans-serif`. No `.woff2` files, no font-loading flash.
- **Curated 12-color accent palette.** Hex values picked to read on all 6 gradients. No HTML5 `<input type="color">`. Users pick from a swatch grid in the popup.
- **6 gradient presets** (Lavender Dusk, Sage Garden, Warm Earth, Ocean Calm, Sandstone, Slate Mist). 12 accents × 6 gradients = 72 visually-tested combinations.
- **Ad replacement preserves layout**, using `visibility: hidden + position: absolute + clip-path: inset(50%)` on matched ad nodes (not `display: none` — preserves IntersectionObserver semantics on host pages).
- **`node:test` for unit tests.** No custom test runner. Run via `node --test tests/`.
- **No automated browser tests.** Pure-logic modules unit tested. Browser-coupled units use enumerated *manual* verification scenarios on a pinned URL test set.

## Open Questions

### Resolved During Planning (or by review)

- *Anthropic API key handling?* — BYOK in `chrome.storage.local`. Class submission additionally records a video walkthrough demonstrating the AI feature working, so the grader sees AI quotes without setup.
- *Custom reminders interaction with content?* — Three explicit modes (`only-mine | mix | builtin-only`); preserved across contentMode changes; "save this as a reminder" button available on overlay quote cards.
- *Free-form vs curated theming?* — 6 curated gradients, 4 system-font personalities, 12 curated accent colors. No freeform inputs.
- *Shadow DOM or scoped class names?* — Shadow DOM.
- *Where do user fonts come from?* — System fonts only; no bundled files.
- *Web app beyond popup?* — No.
- *Shared module loading style?* — `globalThis.Interlude.<area>.<fn>` namespace globals.
- *Time-slot boundary inclusivity?* — Half-open intervals: `[start, end)`.
- *AI cache architecture?* — In-memory only in SW. Lost on SW kill; re-fetched on next message.
- *Auto-skip behavior?* — No auto-skip. Card mirrors underlying ad skip semantics 1:1.
- *ZenQuotes?* — Removed. Built-in curated quotes are the sole non-AI fallback.
- *Frequency?* — 10-minute default throttle, user-adjustable.

### Deferred to Implementation

- Final list of curated quote-library entries (target 30 for v1; usable both as content and as few-shot examples for AI). Will be assembled during Unit 2 from public-domain / widely-cited sources with attribution.
- Exact CSS selector list for general-web ad detection. Start from a small core (AdSense + 5–10 known ad-container classes + iframe `src` substring matchers) plus an exclusion list (`.disqus-thread`, `iframe[src*="twitter.com"]`, `iframe[src*="x.com"]`, `iframe[src*="reddit.com"]`, `iframe[src*="youtube.com"]`).
- Exact prompt text for Anthropic generation. Direction is fixed (voice anchors, prohibited register, format), wording iterated against actual outputs.
- Whether to add a "report a missed ad / falsely replaced element" flow. Defer until manual testing surfaces real failure rates.

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

```
                      ┌──────────────────────────────┐
                      │       popup/popup.html       │
                      │  (settings, theming, AI key, │
                      │   custom reminders, banner   │
                      │   on apiKeyStatus = invalid) │
                      └──────────────┬───────────────┘
                                     │ globalThis.Interlude.settings.set(...)
                                     ▼
        ┌────────────────────────────────────────────────────────┐
        │  chrome.storage  (sync = settings, local = sensitive)  │
        │  sync.interludeSettings: { contentMode, theme, ... }       │
        │  local.customReminders[]                               │
        │  local.anthropicKey                                    │
        │  local.apiKeyStatus                                    │
        │  local.lastCardShownAt   (throttle)                    │
        └───┬─────────────────────────┬──────────────────────────┘
            │ onChanged               │ get/set
            │                         │
   ┌────────▼─────────┐       ┌───────▼────────┐
   │ content/youtube  │       │ background.js  │
   │ MutationObserver │       │ (service worker)│
   │ on .ad-showing,  │       │ - in-memory     │
   │ yt-navigate-     │       │   AI cache Map  │
   │ finish           │       │ - Anthropic     │
   │ → overlay player │       │   raw fetch w/  │
   │ → mirror skip    │       │   dangerous-    │
   │   semantics      │       │   direct-       │
   └────────┬─────────┘       │   browser hdr   │
            │                 │ - apiKeyStatus  │
   ┌────────▼─────────┐       │   set on 401    │
   │ content/general  │  ◀── messages: ───┐
   │ scan + Intersect │      'request-ai-quote'│
   │ + Mutation obs;  │      'set-api-key-status'│
   │ replace ad       │                          │
   │ container        │                          │
   └────────┬─────────┘                          │
            │                                    │
            ▼                                    │
   ┌──────────────────────────────────────────────────┐
   │  Shadow DOM card  (globalThis.Interlude.render.card)     │
   │   if throttled → blank themed card                │
   │   else: provider.next(settings) → render          │
   │   reduced-motion → static breathing text          │
   │   source label always shown for transparency      │
   └──────────────────────────────────────────────────┘
```

Decision matrix — what shows, when:

| `contentMode` | `remindersMode` | `apiKeyStatus` | rendered |
|---|---|---|---|
| `mindful` (AI) | builtin-only | ok | AI quote, label "AI · <slot>, <time>" |
| `mindful` (AI) | mix | ok | 70% AI, 30% custom reminder |
| `mindful` (AI) | only-mine | ok | random custom reminder |
| `mindful` (AI) | any | invalid | curated quote + popup banner "Check your API key" |
| `quotes` | any | (n/a) | curated quote |
| `breathing` | (n/a) | (n/a) | breathing animation (or static text under reduced-motion) |
| `animals` | (n/a) | (n/a) | image + short caption |
| `minimal` | (n/a) | (n/a) | clean themed gradient card, no text |
| `surprise` | (n/a) | (n/a) | weighted random across enabled modes |
| (any) | (any) | (any) | if throttled within last 10 min → blank themed card |

## Implementation Units

- [ ] **Unit 1: Extension scaffolding, manifest, settings module, render stub**

**Goal:** Loadable MV3 extension skeleton. Define `globalThis.Interlude` namespace; `Interlude.settings` (sync read/write/migration); stub `Interlude.render.card` factory (Shadow DOM host; theme application is a no-op until Unit 6); stub content scripts and popup.

**Requirements:** R9 (popup exists), foundation for all others.

**Dependencies:** None.

**Files:**
- Create: `manifest.json`
- Create: `background.js`
- Create: `popup/popup.html`, `popup/popup.css`, `popup/popup.js`
- Create: `content/youtube.js`, `content/general.js`, `content/overlay.css`
- Create: `shared/namespace.js` (initializes `globalThis.Interlude = globalThis.Interlude || {}` shape)
- Create: `shared/settings.js`
- Create: `shared/constants.js`
- Create: `shared/render-card.js` (stub: Shadow DOM host creation, mount/unmount, no-op `applyTheme(shadowRoot, theme)`)
- Create: `icons/icon16.png`, `icons/icon32.png`, `icons/icon48.png`, `icons/icon128.png` (placeholders)
- Create: `tests/settings.test.js`
- Create: `README.md` (load-unpacked instructions, BYOK note, video walkthrough placeholder)

**Approach:**
- Manifest declares: `permissions: ["storage", "activeTab", "scripting"]`; `host_permissions` for `*.youtube.com` and `api.anthropic.com` and `dog.ceo`. Two content-script entries (YouTube specific + general with sensible exclusions: `mail.google.com`, `docs.google.com`, `meet.google.com`, `claude.ai`, `*.anthropic.com`, `chrome.google.com`). Both content scripts: `run_at: "document_idle"`, `all_frames: true` (so AdSense iframes are reachable on the general script). YouTube script: `all_frames: false`.
- `web_accessible_resources`: `{ resources: ["content/overlay.css", "shared/*"], matches: ["<all_urls>"] }`.
- All shared scripts listed in the content-script `js` array in dependency order: `shared/namespace.js`, `shared/constants.js`, `shared/settings.js`, `shared/render-card.js`, then content/* scripts.
- `Interlude.settings` exposes `get()`, `set(patch)`, `subscribe(cb)`, `DEFAULT_SETTINGS`, `SETTINGS_VERSION`. Single object stored under sync key `"interludeSettings"`. Migrations switch on version (idempotent — re-running a migration is safe). `customReminders[]`, `anthropicKey`, `apiKeyStatus`, `lastCardShownAt` live in `chrome.storage.local`.
- Settings default schema (sync):
  ```
  { version: 1, enabled: true, contentMode: 'mindful',
    remindersMode: 'builtin-only',
    theme: { gradient: 'lavender-dusk', accent: 'sage-12-04', font: 'serif-elegant' },
    breathingPattern: 'box',
    aiEnabled: true,
    throttleMinutes: 10 }
  ```
- `Interlude.render.card.create({ host, payload, theme, sourceLabel, onSkip })` returns a handle with `mount()`, `unmount()`. Theme is applied by writing CSS variables onto the shadow root. Until Unit 6, `applyTheme` is a no-op stub that doesn't fail.

**Test scenarios:**
- *Happy path:* `Interlude.settings.get()` on fresh install returns `DEFAULT_SETTINGS` with current version.
- *Happy path:* `set({ enabled: false })` merges into the stored object; subsequent `get()` reflects the change.
- *Edge case:* loading a v0 stored object triggers idempotent migration to current version; unknown fields are dropped.
- *Edge case:* `subscribe()` callback fires when storage changes externally.

**Verification:**
- Extension loads via `chrome://extensions → Load unpacked` with no manifest errors.
- Popup opens and renders the empty shell; first-run welcome line visible.
- `node --test tests/settings.test.js` exits 0.

---

- [ ] **Unit 2: Content providers (built-in quotes, breathing, animals, custom reminders, minimal, surprise dispatcher)**

**Goal:** `Interlude.content.provider.next(settings)` returns the next "calm card payload" given the settings state. One provider per content type; dispatcher honors `contentMode`, `remindersMode`, `surprise` weighting, and the throttle gate.

**Requirements:** R3, R4, R6, R10.

**Dependencies:** Unit 1.

**Files:**
- Create: `shared/content/quotes-builtin.js` (curated 30 quotes with attribution; tagged for AI few-shot use)
- Create: `shared/content/breathing.js` (patterns: box 4-4-4-4, 4-7-8, deep)
- Create: `shared/content/animals.js` (calls dog.ceo, falls back to a small bundled set; short captions)
- Create: `shared/content/custom.js` (reads `customReminders[]` from `chrome.storage.local`)
- Create: `shared/content/minimal.js` (returns `{ type: 'minimal' }` — no payload)
- Create: `shared/content/provider.js` (dispatcher; throttle check; weighted random for surprise; mix percentage)
- Create: `tests/provider.test.js`

**Approach:**
- Each provider exposes `next(settings) → { type, payload, sourceLabel }`. `payload` shape varies (`{ text, author }`, `{ pattern, durations }`, `{ imageUrl, caption }`, `{}` for minimal).
- Dispatcher: pure function; random source injectable for tests; reads `lastCardShownAt` from `chrome.storage.local`. If `now - lastCardShownAt < throttleMinutes * 60_000`, returns `{ type: 'minimal', sourceLabel: 'throttled' }` regardless of settings. On a non-throttled return, the dispatcher writes `lastCardShownAt = now`.
- `customReminders` are `string[]` with no embedded newlines (the popup editor enforces this on save). The provider checks length; if `only-mine` and array is empty, falls back to built-in with a one-time console warning.
- The 30 curated quotes are tagged so the AI module (Unit 3) can pull them as voice-anchored few-shot examples (see voice anchors in Key Technical Decisions).

**Test scenarios:**
- *Happy path:* `next({ contentMode: 'quotes', remindersMode: 'builtin-only' })` returns a `{ type: 'quote' }` payload.
- *Happy path:* `contentMode: 'quotes', remindersMode: 'only-mine'` with two custom reminders returns one of them with `type: 'reminder'`.
- *Happy path:* `contentMode: 'minimal'` returns `{ type: 'minimal' }`.
- *Edge case:* `remindersMode: 'mix'` with seeded RNG distributes ~70/30 across 1000 calls (with tolerance).
- *Edge case:* `remindersMode: 'only-mine'` with zero custom reminders falls back to built-in.
- *Edge case:* `contentMode: 'surprise'` returns each enabled type at least once over many calls.
- *Edge case (throttle):* `lastCardShownAt = now - 5min` and `throttleMinutes = 10` → returns `{ type: 'minimal', sourceLabel: 'throttled' }` regardless of contentMode.
- *Edge case (throttle):* `throttleMinutes = 0` → throttle never engages.
- *Error path:* animal `fetcher` throws → returns a bundled-fallback image without raising.

**Verification:**
- All provider unit tests pass via `node --test`.

---

- [ ] **Unit 3: Background service worker — Anthropic API integration with prompt caching, apiKeyStatus**

**Goal:** Background SW message-handler that, when AI is enabled and a key is present, generates time-of-day-aware Mindful Moments via Anthropic with a voice-anchored prompt and prompt caching. Sets `apiKeyStatus` honestly. Built-in curated quotes are the auth-failure fallback.

**Requirements:** R3 (AI), R7 (voice), R11 (honest degradation).

**Dependencies:** Unit 1, Unit 2 (uses curated quotes as voice-anchored few-shot examples).

**Files:**
- Modify: `background.js`
- Create: `shared/api/anthropic.js`
- Create: `shared/time-slot.js`
- Create: `tests/time-slot.test.js`
- Create: `tests/anthropic-prompt.test.js` (asserts request shape — system block + 30-quote few-shot block + cache_control on both — and that combined prompt token count clears 1024)

**Approach:**
- Listener registration is **top-level** in `background.js`. The handler is async and the listener returns `true` (or returns a promise) to keep the message channel alive across the await.
- Messages: `'request-ai-quote' { slot }`, `'set-api-key' { key }`, `'set-api-key-status' { status }` (internal).
- In-memory cache: `Map<slot, { quotes: [...], createdAt, slot }>` on the SW global. On message: check cache for slot; if present and quotes nonempty, pop one (or return random without removing — go with random-without-removing for simplicity). If absent or empty: fetch from Anthropic.
- Fetch shape:
  ```
  POST https://api.anthropic.com/v1/messages
  headers:
    x-api-key: <key>
    anthropic-version: 2023-06-01
    anthropic-dangerous-direct-browser-access: true
    content-type: application/json
  body:
    { model: "claude-haiku-4-5-20251001",
      max_tokens: 600,
      system: [
        { type: "text", text: "<system prompt: voice = Mary Oliver, Marcus Aurelius, Thich Nhat Hanh; prohibited: imperative self-help, exclamation marks, hashtag quips, fake attribution; format: ≤2 sentences; slot = <slot>>",
          cache_control: { type: "ephemeral" } },
        { type: "text", text: "<30 curated quote examples, each 'Q. A.'>",
          cache_control: { type: "ephemeral" } }
      ],
      messages: [{ role: "user", content: "Generate 5 mindful moments for the <slot> slot. Return JSON: { quotes: [{ text, author? }] }" }]
    }
  ```
- Verify the model identifier is current at implementation time (the `claude-api` skill, loaded for this unit, handles model selection per the latest knowledge).
- Response handling: parse JSON from the assistant message; defensively strip code fences. On parse failure → log + use built-in curated quote.
- Auth handling: on 401/403 → `chrome.storage.local.set({ apiKeyStatus: 'invalid' })`, return built-in curated quote. On first 200 → `apiKeyStatus: 'ok'`. On 429/5xx → return built-in curated quote without changing status (transient).
- Verify caching engaged: log `usage.cache_creation_input_tokens` and `usage.cache_read_input_tokens`. If creation is 0 across calls, caching never engaged — implementer flags as bug.

**Execution note:** Implement the prompt-shape unit test before wiring real network calls — it pins the cache_control structure and the 30-quote few-shot block so refactors don't silently lose cache hits.

**Test scenarios:**
- *Happy path:* `getSlot(date)` returns `morning|afternoon|evening|night` per half-open intervals.
- *Edge case:* slot boundaries (5:00, 11:00, 17:00, 22:00) — verify exact transition (start inclusive, end exclusive).
- *Happy path (with key):* request body contains a system block array with `cache_control: ephemeral` on BOTH the system instructions AND the 30-quote few-shot block. Combined token count > 1024 (mocked tokenizer counts characters / 4 as approximation).
- *Auth failure:* mock 401 → `apiKeyStatus` set to `invalid`; result is a built-in curated quote.
- *Auth success after failure:* mock 200 after a prior 401 → `apiKeyStatus` set to `ok`.
- *Transient failure:* mock 429 → returns built-in quote, does NOT change `apiKeyStatus`.
- *Parse failure:* mock 200 with malformed JSON → caught, returns built-in.
- *Cache:* second message for same slot returns from in-memory map without a network call.

**Verification:**
- All tests pass. Manually: enter a real key in popup, observe a card with "AI · <slot>, <time>" source label. Inspect `chrome://extensions → service worker` console to confirm `cache_creation_input_tokens > 0` on first call, `cache_read_input_tokens > 0` on subsequent calls in the same slot.

---

- [ ] **Unit 4: YouTube ad detection and overlay with skip-mirroring**

**Goal:** When an ad plays on YouTube, overlay the player with a calm card. The card mirrors the ad's skip semantics: when YouTube's skip button appears, the card shows its own "Skip" button that triggers the underlying click. When the ad ends or is skipped, the overlay fades out. Card teardown on master-toggle-off.

**Requirements:** R1, R7, R10 (throttle gate via provider), R12 (reduced-motion).

**Dependencies:** Unit 1, Unit 2.

**Files:**
- Modify: `content/youtube.js`
- Modify: `shared/render-card.js` (add skip button affordance support)
- Modify: `content/overlay.css`

**Approach:**
- On `document_idle`, find `.html5-video-player` (retry briefly if absent; SPA navigation handled below).
- Create a host element appended to the player; attach Shadow DOM via `Interlude.render.card.create(...)`.
- `MutationObserver` on player's `class` attribute. When `ad-showing` is added: `Interlude.content.provider.next(settings)` → render via card factory → fade in (200 ms).
- Skip-mirroring: separate poll (every 250 ms while ad is showing) for `.ytp-ad-skip-button, .ytp-skip-ad-button, .ytp-ad-skip-button-modern`. On appearance: surface the card's own "Skip" button. When the user clicks it, simulate a click on the underlying YouTube button. The card NEVER auto-skips on its own.
- When `ad-showing` removed: fade out (200 ms), unmount.
- SPA navigation: `document.addEventListener('yt-navigate-finish', ...)` re-resolves player. Sentinel attribute `data-interlude-host` on host element prevents double-attach. On orphan host (parent player removed from DOM), unmount.
- Master-toggle-off teardown: subscribed to `chrome.storage.onChanged`; on `enabled: true→false`, immediately fade out and unmount any visible overlay.
- Reduced-motion: `Interlude.render.card` checks `window.matchMedia('(prefers-reduced-motion: reduce)').matches` for breathing-mode payloads and renders static text instead of animated ring.

**Test scenarios:**
- *Manual happy path:* Visit a YouTube video with a pre-roll ad → calming card appears full-bleed over player. If skippable, "Skip" button appears on the card at the same moment YouTube's would; clicking it skips the ad and fades the overlay.
- *Manual happy path:* Non-skippable ad → no skip button on the card; overlay fades when ad ends.
- *Manual edge case:* SPA navigation between videos → overlay re-attaches; no duplicate hosts (`data-interlude-host` sentinel works).
- *Manual edge case:* Master toggle flipped off mid-ad → overlay fades out within 200ms; the underlying ad is visible again immediately.
- *Manual edge case:* Switch contentMode in popup mid-ad → next ad reflects new mode (current overlay does not rerender mid-flight).
- *Manual edge case:* `prefers-reduced-motion: reduce` set in Chrome → breathing mode shows static text, not animated ring.
- *Manual edge case:* Throttled (within 10 min of last card) → minimal blank-themed card shown, no quote/breath/animal, source label "throttled".
- *Manual error path:* If skip selectors break (simulate by removing class via devtools), card simply doesn't show a skip button. Overlay still works; no console exceptions.

**Verification:**
- All manual scenarios above pass on at least 3 different YouTube videos with real pre-roll ads. No console errors.

---

- [ ] **Unit 5: General-web ad detection and replacement**

**Goal:** Identify common ad containers on arbitrary sites and replace them with a calming card sized to the original. Preserve host-page IntersectionObserver semantics.

**Requirements:** R2, R8, R10 (throttle gate via provider).

**Dependencies:** Unit 1, Unit 2, render-card from Unit 1.

**Files:**
- Modify: `content/general.js`
- Create: `shared/ad-selectors.js` (curated CSS selector list + iframe `src` substring matchers + exclusion list for Disqus/Twitter/Reddit/YouTube/Mastodon embeds)
- Create: `tests/layout-chooser.test.js` (`chooseLayout` lives inside `content/general.js`; tests imported via test harness)
- Modify: `content/overlay.css`

**Approach:**
- On `document_idle`, query `Interlude.adSelectors.list` selectors and inspect iframes for known ad-network sources. Maintain a `WeakSet` of already-replaced nodes. Skip nodes that match the exclusion list, are 0×0, or whose smallest dimension is below a minimum legible threshold (200×60 → `chooseLayout` returns `'skip'`).
- For each match: capture bounding box; create a host element with the same width/height, positioned at the same offset; insert as a sibling; apply `visibility: hidden; position: absolute; pointer-events: none; clip-path: inset(50%);` on the original ad node (preserves IntersectionObserver semantics).
- `chooseLayout({ width, height })`:
  - `width < 200 || height < 60` → `'skip'`
  - `height / width > 1.66` (e.g., 160×600 ratio 0.27 inverse 3.75) → `'vertical'`
  - `width / height > 1.66` (e.g., 728×90 ratio 8.09) → `'horizontal'` with `max-width: 970px; margin: 0 auto;`
  - else → `'square'`
- A `MutationObserver` watches `document.body` (subtree, childList) for newly inserted ad containers (lazy ads).
- An `IntersectionObserver` defers heavy work (animal image fetch, AI request) until the replacement is near-viewport.
- Master-toggle-off teardown: same as Unit 4; on `enabled: true→false`, restore `visibility` on hidden ad nodes and unmount all hosts.

**Test scenarios:**
- *Unit:* `chooseLayout({ w: 728, h: 90 })` → `'horizontal'`; `{ w: 160, h: 600 }` → `'vertical'`; `{ w: 300, h: 250 }` → `'square'`; `{ w: 0, h: 0 }` → `'skip'`; `{ w: 320, h: 50 }` → `'skip'` (below legible).
- *Manual happy path (pinned URL test set):* CNN article, Medium post, Pinterest board, news.ycombinator.com (zero-replacement control). On the three ad-bearing sites, banner/sidebar ad containers are replaced; on HN, no replacements occur.
- *Manual edge case:* Page lazy-loads ads on scroll → MutationObserver picks them up; replacements fade in.
- *Manual edge case:* Page reflows (responsive resize) → cards do not duplicate.
- *Manual edge case:* Twitter embed iframe is NOT replaced (exclusion list works).
- *Manual edge case:* Disqus comments iframe is NOT replaced.
- *Manual edge case:* Master toggle off → all replacements removed; original ads restored; no console errors.
- *Manual error path:* Animal image fetch fails → bundled fallback shown; no broken-image icon.

**Verification:**
- Pinned-URL test set passes. No false positives on HN. No exceptions thrown.

---

- [ ] **Unit 6: Popup UI, theming system, custom reminders editor, AI status banner**

**Goal:** Polished popup. First-run state with welcome line + Content section open, others collapsed. Theme picker (gradients + system-font personalities + 12-color accent palette). Custom reminders editor. AI key field with status banner on `apiKeyStatus = 'invalid'`. Theme applies to popup chrome AND overlay cards via shared CSS variables.

**Requirements:** R5, R7, R9, R11, R12 (popup-side reduced-motion treatment).

**Dependencies:** Unit 1, Unit 2, Unit 3.

**Files:**
- Modify: `popup/popup.html`, `popup/popup.css`, `popup/popup.js`
- Create: `shared/theme.js` (gradient presets, font personalities, accent palette, `applyTheme(rootEl, theme)`)
- Create: `tests/theme.test.js`
- Modify: `shared/render-card.js` (replace stub `applyTheme` with real implementation)
- Modify: `manifest.json` if any new resources need WAR

**Approach:**
- The `frontend-design` skill must be loaded during this unit's implementation. The card and popup styling are the visible surface of the product — generic AI-styled UI would undermine the entire product premise. Verify visually with screenshots before declaring done.
- Theme application must happen synchronously before first paint to avoid theme flash. Strategy: read theme from `chrome.storage.local` (faster than sync) at the very top of `popup.js`; settings reads happen after. The theme is mirrored from sync to local on every `set()` so `local` is always fresh for popup boot.
- Layout: 360 px wide single column.
  - Top: one-line welcome (first-run only, dismissible).
  - Master toggle (large pill).
  - Sections (collapsible; first-run shows only Content open):
    - **Content** (radio: Mindful Moment / Quotes / Breathing / Animals / Minimal / Surprise; with sub-options when relevant — e.g., breathing pattern selector under Breathing)
    - **My Reminders** (textarea with one-per-line semantics; counter shows char count of currently focused line; max 280 chars per line; Enter inserts a newline normally; trim + drop empty lines on save)
    - **Theme** (6 gradient swatches as a row of selectable circles; 4 font-personality buttons styled in their own font; 12-color accent palette as a 4×3 grid)
    - **Frequency** (slider 0–60 minutes, default 10)
    - **AI** (toggle + key field; collapsed unless toggle on; banner at top of section if `apiKeyStatus === 'invalid'`: "Your API key was rejected. Check that it's valid in console.anthropic.com.")
  - Bottom: status indicator + version.
- All controls bound to `Interlude.settings`. Saves debounced 200 ms. Custom reminders save to `chrome.storage.local`.
- `Interlude.theme.applyTheme(rootEl, theme)` sets CSS custom properties (`--grad`, `--accent`, `--font`) on `rootEl`. Used both on the popup `<body>` and on each Shadow DOM root.

**Test scenarios:**
- *Unit:* `applyTheme(el, { gradient: 'lavender-dusk', accent: 'sage-12-04', font: 'serif-elegant' })` sets the three CSS variables.
- *Unit:* settings round-trip via `Interlude.settings.set()` → `get()`.
- *Unit:* `applyTheme` rejects accent values not in the curated palette (defensive).
- *Manual happy path:* Open popup; flip master toggle off → on; load a YouTube ad and confirm overlay appears.
- *Manual happy path:* Change gradient → both popup background and the next overlay card use it.
- *Manual happy path:* Type 3 custom reminders, set `remindersMode = only-mine` → next ad shows one of them.
- *Manual happy path:* `remindersMode = mix` → over several ads, see both built-in and custom.
- *Manual happy path:* Change font personality → popup heading and overlay card both reflect it.
- *Manual happy path:* Switch contentMode away from Quotes and back → `remindersMode` preserved.
- *Manual edge case:* Empty reminders + only-mine → popup shows inline warning ("Add a reminder to use this mode").
- *Manual edge case:* Toggle AI without entering a key → popup shows "Add your Anthropic key to enable" inline.
- *Manual edge case:* Enter an invalid key, trigger one ad → popup shows banner "Your API key was rejected." Source label on the rendered card reads "Curated", not "AI".
- *Manual edge case:* Theme flash test — open popup repeatedly with cleared cache. The configured theme should be visible from the first frame, not after a default-theme flash.
- *Manual edge case:* Set browser to `prefers-reduced-motion: reduce`; breathing-mode preview in popup (if any) shows static text not animation.
- *Manual visual:* Side-by-side screenshots of popup and overlay show consistent theme.

**Verification:**
- All scenarios above pass. Visual review against the design intent (Open-app aesthetic) confirms calm, immersive, non-cheesy presentation.

## System-Wide Impact

- **Interaction graph:** popup → `chrome.storage` (sync settings, local sensitive) → content scripts (via `onChanged`) → overlay cards. Background SW handles network calls and is invoked via `chrome.runtime.sendMessage` from content scripts.
- **Error propagation:** Network failures (Anthropic transient, animal API) never throw into the content script; the provider layer always returns a usable payload via fallback chains. Auth failures (Anthropic 401/403) DO surface to the user via the popup banner — silence here would erode trust.
- **State lifecycle risks:** Content scripts persist across YouTube SPA navigations — guarded against double-attach by `data-interlude-host` sentinel. `apiKeyStatus` is a finite-state machine: `unset → ok | invalid` and `invalid ↔ ok`; the popup reflects current status.
- **API surface parity:** Same content provider, theme system, and rendering module power both YouTube and general-web overlays. Theming must look right in *every* embedded context (Shadow DOM in arbitrary host pages with arbitrary surrounding CSS).
- **Integration coverage:** The longest cross-layer path is "general-web ad detected → IntersectionObserver fires → content script messages SW for AI quote → SW returns from in-memory cache or fetches from Anthropic → card renders with source label". Manual scenario "AI enabled, fresh SW (cache empty), ad scrolls into view" covers it end-to-end.
- **Unchanged invariants:** No host-page DOM is mutated except (a) the inserted overlay/host element and (b) `visibility/position/clip-path` set on the matched ad node. `display: none` is explicitly avoided to preserve any host-page IntersectionObserver semantics.

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| YouTube changes selectors / class names | `MutationObserver` on `class` is broad; skip selectors are observed not auto-clicked; if selectors break, the card simply omits the skip button. Manual verification after major YouTube updates. |
| BYOK exposes the user's Anthropic key on their machine | Stored in `chrome.storage.local` (not sync), documented in README, AI strictly optional. Class submission also includes a video walkthrough so the grader sees the AI feature without setup. |
| False-positive ad replacements | Curated selector list + iframe-src matchers + explicit exclusion list (Disqus, Twitter, Reddit, YouTube, Mastodon embeds) + size minimums; `visibility: hidden` instead of `display: none` so any false positive is recoverable. Pinned URL test set including HN as a zero-replacement control. |
| Shadow DOM CSS not loading on strict-CSP host pages | Stylesheet declared in `web_accessible_resources` with `matches: ["<all_urls>"]`; if blocked, fall back to inline `<style>` injection inside the shadow root; if `@font-face` is blocked, system-font stack falls back automatically (we don't bundle fonts). |
| Anthropic API rate limit or outage | In-memory cache amortizes within a session; transient failures (429, 5xx) show built-in quote without changing `apiKeyStatus`. Auth failures show the popup banner explicitly. |
| MV3 service worker being killed mid-fetch (paid tokens lost) | Cap retries per slot per session in memory; cache is keyed by slot only and any prior write persists — duplicate paid call on rare SW thrash is acceptable at class-project scope. Documented in risk table for production gap. |
| `chrome.runtime.onMessage` async lifecycle bug | Listener registration top-level; handler returns `true`/Promise. Pinned in code review checklist for Unit 3. |
| AI silently produces motivational-poster slop | Voice anchors (Mary Oliver, Marcus Aurelius, Thich Nhat Hanh) + prohibited register (no imperative self-help, no exclamation, no fake attribution) baked into system prompt. 30-quote few-shot block selected to train this voice. Card shows source label so anomalous output is obvious. |
| Visual quality drift from Open-app aesthetic | `frontend-design` skill loaded for Unit 6; manual screenshot review part of verification; explicit non-cheesy guideline in plan. |
| Throttle confuses users ("why didn't the quote show?") | Source label on minimal/throttled card reads "throttled" so the behavior is visible. Setting is user-adjustable in popup. |

## Documentation / Operational Notes

- **README.md** at repo root: load-unpacked instructions, screenshot of popup, BYOK setup steps with link to console.anthropic.com, list of supported sites, brief architecture diagram (the one above), known-limitation note about MV3-only.
- **CLAUDE.md** at repo root: project context for future Claude/agent sessions — stack, conventions (`globalThis.Interlude.*` namespace, no ES modules in content scripts), test command, where the plan lives, gotchas list (Anthropic browser header, `return true` on message handlers, etc.).
- **Class-submission notes:** a short "How AI is used in this project" section explaining the prompt-cached time-of-day generation, including a sample request body and a link to a recorded video walkthrough demonstrating the AI feature working with a key. The video is mandatory for the submission since BYOK means the grader may not have a key.

## Sources & References

- Origin document: none (direct planning from feature description).
- Related code: none (greenfield).
- External docs (referenced by knowledge, not fetched in this planning pass):
  - Chrome Extensions Manifest V3 documentation
  - Anthropic API documentation (prompt caching, model identifiers, browser-direct header)
  - dog.ceo random image API
- Skills to load during implementation: `claude-api` (Unit 3), `compound-engineering:frontend-design` (Unit 6).
- Document review (this plan): coherence + feasibility + product-lens + design-lens + scope-guardian + adversarial reviewers, 2026-04-29. Plan v2 incorporates 25 auto-fixes and 12 strategic decisions from the review.
