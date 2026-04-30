# Interlude

> **time for a pause.**

A Chrome extension that replaces ads with calming content — a curated quote, a guided breathing exercise, a quiet creature, your own words, or just clean themed space. The replacement card mirrors the underlying ad's skip behavior, so you can skip it the way you'd skip a YouTube ad.

Class project, vanilla JavaScript, Manifest V3, no build step.

---

## Install (load unpacked)

1. **Download** — clone this repo, or grab the latest `interlude-vX.Y.Z.zip` from [Releases](../../releases) and unzip it.
2. Open **`chrome://extensions`** in Chrome.
3. Toggle **Developer mode** on (top right of that page).
4. Click **Load unpacked** and pick the unzipped folder (the one containing `manifest.json`).
5. Click the puzzle-piece icon in your Chrome toolbar → pin **Interlude** so it stays visible.

That's it. Visit YouTube, hit play on a video, and when an ad would play you'll see the calming card instead.

---

## Customize

Click the Interlude toolbar icon for the popup (master toggle + content picker), or click **customize** to open the full options page.

In options you can:

- Pick one or more **content modes**: a calming quote (with genre — mindfulness, stoic, poetic, zen, or AI-generated time-of-day), a quiet creature image, a breathing exercise (box / 4-7-8 / diaphragmatic deep), your own custom reminders, or nothing
- Pick a **font** for the calming card (Helvetica, Inter, Iowan Old Style, Georgia, Arial, Arial Narrow)
- Pick a **card background color** and **text color** by clicking the color wheel, naming the color, and saving it to your personal palette
- Type your own reminders, one per line, that show during ads when "your own" is selected

Settings save automatically.

## (Optional) AI quotes

If you want the **AI · time of day** quote genre to use real Anthropic-generated mindful moments:

1. Get an API key at [console.anthropic.com](https://console.anthropic.com/).
2. *(coming soon — the AI genre currently shows curated quotes labeled with the time-of-day slot. The real Anthropic integration is the next planned unit.)*

---

## What's under the hood

- **Manifest V3** with a service-worker background, two content scripts (YouTube + general web), popup UI, and full options page.
- **Pure logic** (settings store, content providers, dispatcher, throttle) is unit-tested with `node:test`. Run the suite with `node --test tests/*.test.js`.
- **Multi-ad pod handling** on YouTube — the calming card stays muted continuously across back-to-back ads in a pod and only restores audio when the whole pod ends.
- **Honest skip behavior** — clicking the card's Skip button best-efforts to fast-forward the underlying ad video. YouTube's hardening (isTrusted, MSE) means this isn't 100% reliable, but the visual + audio replacement always works.
- **Logo intro animation** — a 2-second `inter [ ] lude` opener that slides into `[ interlude ]` before each session's first calming card.

## Privacy

Interlude runs entirely on your machine. No analytics, no tracking, no data leaves your browser except for:

- **dog.ceo** — only when you select "image" content mode and a card mounts; we fetch a random dog image. No identifying info is sent.
- **api.anthropic.com** — only when you enable AI quotes AND have entered your own API key. Requests go directly from your browser to Anthropic.

Your settings, custom reminders, named color palette, and (if entered) Anthropic API key live in `chrome.storage` on your machine. Nothing is uploaded.

## Tested on

- Google Chrome (Manifest V3) on macOS

## License

MIT.
