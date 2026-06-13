# 0x0

**The score is the paddle.** A vector-glow Pong variant where each paddle is a
giant glowing digit showing its own score. Every point you score reshapes your
paddle into the next digit — a `1` is a sliver, an `8` is a wall with two
pockets the ball can rattle around inside. First to 10 takes the level; the
winning digit shatters into an `X`.

Five worlds, three levels each, three lives for the whole run.

## Running it

ES modules don't load over the `file://` protocol, so the folder needs a
static server. Any one will do; the zero-install option:

```
cd 0x0
python3 -m http.server 8000
```

Then open **http://localhost:8000** in a modern browser.

Internet is needed on first load for three CDN resources: the Source Code Pro
font, PixiJS, and the pixi-filters glow pack. If pixi-filters fails to load
the game still runs — every filter usage is guarded — it just loses the glow.

## Controls (defaults — remappable in Options)

| Action | Key |
| --- | --- |
| P1 up / down | Arrow Up / Arrow Down |
| P2 up / down (2-player mode) | W / S |
| Pause | Esc |
| Menu navigate / confirm | Arrows / Enter |

Options also offers mouse control for P1, player side selection (left/right),
AI on/off, and AI difficulty.

**Two-player note:** campaign progression follows Player 1. If P2 (or the AI)
wins a level, that costs P1 a life — P1 is the protagonist; everyone else is
an obstacle.

## Project layout

```
0x0/
├── index.html            CDN scripts, font preload, canvas styling
├── config.js             EVERY tuneable number — playtest from here
├── assets/               logo placeholder (swap for the real mark)
├── sounds/               drop mp3s here — see sounds/README.md
└── src/
    ├── main.js           boot + ScreenManager (the router)
    ├── audio.js          Web Audio manager; synth-beep fallbacks if mp3s missing
    ├── saveState.js      localStorage save/continue (world, level, lives)
    ├── accessibility.js  documented stubs for future a11y options
    ├── utils/            math, color, shared menu-UI helpers
    ├── game/             Ball, Paddle, GameBoard, hitboxes, collision, modes
    ├── ai/               SimpleAI (reaction delay + aim error, scales 0–1)
    ├── worlds/           5 worlds + BaseWorld + WorldManager factory
    └── screens/          menu, options, help, about, game, overlays, end states
```

### How the digit hitboxes work

`src/game/HitboxData.js` holds hand-tuned polygons for `0`–`9` in normalized
0–1 space — an outer silhouette plus inner hole polygons for the digits with
counters (`0 4 6 8 9`). `Paddle.getHitbox()` scales them to screen space, and
`CollisionSystem.js` does circle-vs-polygon math against them. Holes are
non-solid: the ball can live inside one and bounce off its walls, which is
the game's signature mechanic. Only the court-facing side of a digit is an
active surface (plus the holes) — `Paddle.acceptCollision()` filters
back-side hits by surface normal.

### Tuning

Everything a designer would touch lives in `config.js`: ball speed curve,
paddle size, world intensity ramps, per-level speed multipliers, lives,
key bindings, background motion scale. No magic numbers elsewhere — structural
constants are named where they're used.

### Adding audio

See `sounds/README.md` for the expected filenames and formats. Until the
files exist, the game synthesizes simple beeps for SFX and runs silent music
(with one console warning per missing file, not a spam stream).

### Stubs left intentionally open

- **Turbo / Party modes** — `ModeManager.js` plus TODO-marked visual hooks in
  `Ball.js` and `Paddle.js`. Physics untouched by design; modes are skins.
- **Accessibility** — `accessibility.js` documents the plan (high contrast,
  colorblind palettes via ColorMatrixFilter, reduced motion). Options shows
  them grayed out so players know they're coming.
- **Video backgrounds** — `BaseWorld.js` has step-by-step swap instructions
  at the top of the file.
