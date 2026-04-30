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

## Status (Unit 1 — scaffolding)

Loadable extension skeleton with:

- Manifest V3 with the right permissions, host permissions, content-script declarations, and `web_accessible_resources` setup.
- `globalThis.Interlude` namespace bootstrapped across popup, content scripts, and service worker (the SW uses `importScripts`).
- `Interlude.settings` with `get` / `set` / `subscribe` / `migrate`, backed by `chrome.storage.sync` under the key `interludeSettings`. Versioned schema, idempotent migrations, deep-merged patches.
- A render-card stub (`Interlude.render.create`) that builds a Shadow DOM card with skip-button affordance. The theme-application function is a no-op until Unit 6.
- Popup with a working master toggle and content-mode picker (other sections render headers only — they get their controls in Unit 6).
- Background service worker with a top-level `onMessage` listener that returns `true` correctly.
- Tests covering settings round-trip, deep-merge, migration, and subscribe.

Subsequent units (see the plan) add: content providers, Anthropic integration, YouTube ad detection + skip mirroring, general-web ad detection + replacement, and the full popup polish + theming.
