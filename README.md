# Interlude

A Chrome extension that replaces ads with calming content — AI-generated mindful moments, curated quotes, breathing exercises, cute animals, your own custom reminders, or a clean themed card. The replacement card mirrors the underlying ad's skip behavior 1:1, so you can skip it the same way you'd skip a YouTube ad.

> Class project. Vanilla JS, no build step, Manifest V3. The plan lives in [`docs/plans/2026-04-29-001-feat-interlude-chrome-extension-plan.md`](docs/plans/2026-04-29-001-feat-interlude-chrome-extension-plan.md).

## Load the extension

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and pick this repo's root directory.
4. Pin the Interlude icon for easy access.

## (Optional) Enable AI quotes

Interlude uses your own Anthropic API key (BYOK) to generate time-of-day-aware "Mindful Moments." Without a key, you still get curated quotes, breathing, animals, etc.

1. Get a key at [console.anthropic.com](https://console.anthropic.com/).
2. Open the Interlude popup → **AI** section → paste the key.

The key is stored in `chrome.storage.local` on your machine and is never synced anywhere.

## Run tests

```bash
node --test tests/*.test.js
```

No npm install. No dependencies. Pure-logic modules use Node's built-in `node:test`. DOM-coupled code is verified manually using the scenarios listed per implementation unit in the plan.

## Status

**Units 1, 2, and 4 landed.** What works today:

- **Loadable MV3 extension** with manifest, service worker, popup, and two content scripts (YouTube + general-web stub).
- **`Interlude.settings`** — `chrome.storage.sync`-backed settings with versioned schema, idempotent migrations, deep-merge patches, onChanged subscription.
- **Content providers** — 30 voice-anchored curated quotes (Mary Oliver / Marcus Aurelius / Thich Nhat Hanh+), three breathing patterns (box / 4-7-8 / deep), `dog.ceo` cute-animal fetcher with bundled fallback, custom-reminders provider, minimal mode, and a dispatcher that honors `contentMode` × `remindersMode` with a 10-minute throttle gate.
- **YouTube ad detection** — MutationObserver on `.html5-video-player`'s `ad-showing` class. Card mounts on ad start; audio mutes (with a `volumechange` enforcer that fights YouTube re-enabling it); breathing animation respects `prefers-reduced-motion`. Multi-ad-pod handling via `ended` event listener. SPA navigation handled via `yt-navigate-finish`. Master-toggle teardown.
- **Skip mirroring** (best-effort) — our Skip button surfaces only when YouTube's own skip is visible; clicking it tries `clickElementHard` + `video.currentTime = duration` + `playbackRate = 16`, then unmounts. If the skip "took," the user goes straight to the real video; if YouTube's hardening rejected it, the user briefly sees the ad with YouTube's own skip button and clicks it themselves. The `suppressUntilAdEnds` flag prevents the overlay from flashing back over them.
- **20 unit tests** passing (`node --test tests/*.test.js`) — settings, content providers, throttle, time slot boundaries, animals fallback, surprise distribution.

**Not yet built** (see the plan for details):
- Unit 3: Anthropic API integration with prompt caching for time-of-day-aware "Mindful Moments"
- Unit 5: General-web ad detection + replacement
- Unit 6: Popup polish + full theming + custom-reminders editor + AI-status banner
