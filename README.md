# PadPlay — Browser Game Controller Extension

Play keyboard-and-mouse browser games using any USB or Bluetooth game controller (Xbox, PlayStation, Switch Pro, or generic third-party gamepads).

PadPlay reads your controller via the browser's Gamepad API and translates button presses, triggers, and analog sticks into realistic keyboard and mouse inputs—including inside embedded game `<iframe>`s on game portals.

## Screenshots

### Extension Popup & In-Game Virtual Cursor
![PadPlay Popup Preview](screenshots/popup-preview.png)

### Full Remapper & Live Controller Tester
![PadPlay Remapper and Tester](screenshots/remapper-tester.png)

## Features

- **Works in Keyboard-Only Browser Games**: Dispatches `keydown`/`keyup` (`key`, `code`, `keyCode`, `which`) and mouse/pointer events (`mousemove`, `mousedown`, `mouseup`, `click`).
- **Cross-Origin Game Iframe Support**: Content script runs across all frames (`all_frames: true`) and syncs with the active tab's hostname so games inside `<iframe>`s respect your per-site settings.
- **Built-In Presets**:
  - **WASD + Mouse (Action / 3D)**: Left stick moves (`W/A/S/D`), right stick controls virtual mouse cursor or camera look, `RT` = Left Click, `LT` = Right Click, `A` = Space.
  - **Platformer / Retro (Arrows)**: Left stick & D-pad map to Arrow keys, `A` = Space, `B` = Shift, `X/Y` = `Z/X`.
  - **Racing / Driving**: Left stick steers (`Left/Right`), `RT` accelerates (`Up`), `LT` brakes (`Down`), `A` = Space handbrake.
- **Per-Site Profiles & Quick Toggle**: Enable/disable or pick a different preset for each game website (`poki.com`, `itch.io`, etc.).
- **Non-Standard Controller Support**: Built-in **Live Controller Tester** shows raw buttons and axes in real time, plus **+ Detect Any Button / Axis** to map generic/non-standard controllers.
- **Custom Profiles & Backup**: Create, duplicate, rename, export, and import profiles as JSON.

## Installation (Chrome / Edge / Brave)

1. Clone or download this repository.
2. Open `chrome://extensions` in your browser.
3. Turn on **Developer mode** (top-right corner).
4. Click **Load unpacked** and select the project root folder (the folder containing `manifest.json`).
5. Open a browser game, click inside the game canvas once, and press any button on your controller to activate it.

## Project Structure

```text
├── manifest.json                 # Chrome Extension Manifest V3 configuration
├── background/
│   └── service-worker.js         # Badge updates, storage initialization, tab host lookup
├── content/
│   └── content.js                # Frame-aware input dispatcher, virtual cursor, HUD toast
├── shared/
│   ├── key-codes.js              # Keyboard/mouse binding catalog & event helpers
│   ├── presets.js                # Built-in presets & per-site profile resolution
│   └── mapper-engine.js          # Deadzone, stick, trigger, & state-transition engine
├── popup/
│   ├── popup.html / .css / .js   # Quick toggle, preset switcher, & live button preview
├── options/
│   ├── options.html / .css / .js # Full remapper, raw input detector, & live tester
├── icons/
│   └── icon-{16,48,128}.png      # Extension icons
├── screenshots/
│   ├── popup-preview.png         # Popup & HUD preview screenshot
│   └── remapper-tester.png       # Remapper & live tester screenshot
└── tests/
    └── mapper-engine.test.mjs    # Node unit tests for the mapping engine
```

## Running Tests

Requires Node.js 18+:

```bash
node --test tests/mapper-engine.test.mjs
```
