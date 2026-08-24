# 2048 — a calm, kid-friendly merge puzzle

Part of the [Playground](https://mpmisha.github.io/playground/) hub of calm games
for little kids. Slide the tiles, merge matching numbers, and watch them grow into
a candy rainbow — no timers, no scary game-over, and **Undo** whenever you want.

**Play:** https://mpmisha.github.io/2048/

## Screenshots

<p align="center">
  <img src="docs/screenshots/gameplay.png" width="30%" alt="A 2048 board with merged 128, 64 and 32 candy tiles">
  <img src="docs/screenshots/bigtiles.png" width="30%" alt="A 2048 board with high-value 512, 256 and 128 tiles">
  <img src="docs/screenshots/settings.png" width="30%" alt="2048 settings panel">
</p>

## How to play
- **Swipe** up / down / left / right (or tap the big on-screen **arrow buttons**) to
  slide every tile that way until it hits a wall or another tile.
- Two tiles with the **same number** merge into one of double the value (2 + 2 → 4,
  4 + 4 → 8, …). Each move spawns a new **2** (or occasionally a **4**).
- Reach **2048** for a soft celebration — then keep going for bigger tiles!
- Tap **↺ Undo** to take back a move — nobody gets punished for a wrong swipe.

## Calm rules
No ads, no purchases, no accounts, no analytics, no timers, and no harsh game-over.
When the board is full with no moves left, the round ends softly with an Undo /
Play-Again choice. Gentle, mutable sound + vibration. Works fully offline.

## Settings
- **Board size:** 3 × 3 (easier, faster merges for the youngest) or 4 × 4 (classic,
  default).
- Sound and Vibration toggles.

## Add to Home Screen
Open the play link in Safari (iOS) or Chrome (Android) and choose **Add to Home
Screen** to install it as a full-screen, offline app.

## Local development
It's a self-contained static PWA (plain HTML/CSS/JS, relative paths only):

```sh
cd 2048
python3 -m http.server 8000
# then open http://localhost:8000/
```

## Regenerate the app icon
```sh
python3 tools/generate_icon.py   # needs Pillow: pip install pillow
```

## Design system
Shares the Playground house style: **Baloo 2** font, the `#20264f` twilight palette,
the beveled-candy block look, and the shared panel / toggle / segmented / button UI
kit. Tile colors walk the Candy palette from `js/skins.js` as values climb.
