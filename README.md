# Locked In

A clean, minimal aim trainer for Mac and the web.

**Play in your browser:** https://astronomic0.github.io/locked-in/

- Flicking, Tracking, Target switching, Precision and Reaction, each in 3D and 2D.
- Separate Mouse and Trackpad profiles, with Roblox Rivals sensitivity matching.
- Saved progress, beta ranks, a daily streak and a customizable crosshair, targets, theme and sounds.
- No accounts, server or tracking. Everything stays on your device.

## Install on a Mac

1. Download the `.dmg` from the [latest release](https://github.com/astronomic0/locked-in/releases/latest), open it and drag **Locked In** into **Applications**.
2. First launch only: macOS blocks apps without a paid Apple signature. Try to open it once, then go to **System Settings → Privacy & Security** and click **Open Anyway**.

## The web version

Install it from your browser's address bar or menu; it then works offline. Use a Chromium browser such as
Chrome or Edge: others may not turn mouse acceleration off, and mouse runs without raw input are not ranked.

The Mac app and the web version keep separate data. Use **Progress and data** to export from one and import into the other.

## Controls

| Key | Action |
|---|---|
| Click or F | Shoot |
| R | Restart the run |
| Esc | Pause |
| ` (backtick) | Show frame rate and input status |

## Run from source

```sh
npm install
npm run dev        # web version
npm run desktop    # Mac app
npm test
npm run dist:mac   # universal .dmg in release/
python3 scripts/make-icons.py
```
