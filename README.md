# Teams → Meet Style

A small Chrome/Edge extension that restyles **Microsoft Teams on the web** so
its in-call controls look like **Google Meet** — circular dark buttons, a
red mic/camera state, a red leave pill, a floating centered control bar, and
a Meet-ish dark theme.

It only changes the *look*. All the real Teams buttons keep working exactly as
before — the extension just overlays Meet-style icons and restyles the
controls on top.

> **Heads up:** this is a cosmetic hack, not an official Microsoft or Google
> product. Teams' web UI uses framework-generated class names that change
> often, so the extension targets buttons by their accessibility labels
> (`aria-label`) instead. That's reasonably durable but can still need small
> tweaks after a Teams update — see [Troubleshooting](#troubleshooting).

## What it changes

- Mic and camera buttons → Meet-style circular icons (red when muted / camera
  off).
- Leave / hang-up button → Meet's wide red pill.
- The in-call control toolbar is floated bottom-center like Meet.
- A near-black theme and rounded video tiles (rough approximation).
- Only activates **during a call** — the pre-join / "Join now" screen is left
  untouched.

## Install

This extension isn't on the Chrome Web Store — you load it "unpacked." It
works in Chrome, Edge, Brave, and other Chromium browsers.

1. **Download the code.** Click the green **Code** button on this repo →
   **Download ZIP** (or grab the latest [Release](../../releases)). Unzip it.
2. Open your browser's extensions page: go to `chrome://extensions`
   (or `edge://extensions`).
3. Turn on **Developer mode** (toggle, usually top-right).
4. Click **Load unpacked** and select the unzipped folder — the one that
   contains `manifest.json`.
5. Open Teams in your browser (`teams.microsoft.com` or `teams.live.com`) and
   **join a call**. The mic/camera/leave controls should now look like Meet.

Use the extension's toolbar icon to toggle the styling on/off. Reload the
Teams tab after toggling.

> Keep the unzipped folder somewhere permanent — the browser loads the
> extension directly from those files, so deleting the folder uninstalls it.

## Usage notes

- The styling is applied only once you're actually in a call, so your normal
  Teams setup screen is unaffected.
- It covers the call control bar (mic, camera, leave, and the surrounding
  icon buttons). It does **not** reproduce Meet's exact three-cluster layout
  (effects left / controls center / chat + apps right), because that would
  require moving DOM nodes and fights Teams' rendering.

## Troubleshooting

The extension logs to the browser console so you can see what it detects.
While in a call, open DevTools (**F12**) → **Console** and look for lines
starting with `[Teams→Meet]`.

- **Nothing happens in a call, and you don't see a `content script loaded`
  line.** The call is probably running on a domain the extension doesn't
  cover. Check the URL in your address bar during the call and add it to the
  `matches` list in `manifest.json` (Microsoft has been moving Teams onto
  `*.cloud.microsoft` domains).
- **You see `in-call: false` while clearly in a call.** The mic/camera button
  labels differ in your Teams build. Adjust the keyword matching in
  `classify()` in `content.js`.
- **A text button looks squished into a circle.** Tweak the length cutoff in
  `isIconOnly()` in `content.js`.
- **The dark theme looks wrong.** Delete the `.gm-meet-theme` rules in
  `content.css`.

To silence the console logs once things work, set `DEBUG = false` near the
top of `content.js`.

## How it works

- `manifest.json` — Manifest V3 config; declares which Teams URLs to run on.
- `content.js` — finds the mic/camera/leave buttons by `aria-label`, overlays
  Meet-style SVG icons, detects the toolbar via the common ancestor of the
  mic + camera buttons, and floats/restyles it. Activation is gated to
  in-call.
- `content.css` — the visual styling (circular buttons, red states, floating
  bar, dark theme).
- `popup.html` / `popup.js` — a small on/off toggle.

## Contributing

Issues and PRs welcome — especially label fixes for different Teams builds and
locales. Because the matching keys off `aria-label` text, non-English Teams
will need the keywords in `classify()` translated/extended.

## License

[MIT](LICENSE) — do whatever you like; no warranty.
