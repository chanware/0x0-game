// GameBoard.js
// The court itself: top/bottom boundary lines, dashed center line, and the
// goal-line flash effect when someone scores. Pure presentation — the actual
// wall-bounce physics is in Ball.js and goal detection is in GameScreen.

import { CONFIG } from '../../config.js';

// Court styling constants (structural, not gameplay — so they live here
// rather than in CONFIG, with comments per the no-magic-numbers rule).
const LINE_WIDTH = 2;          // thin, precise vector lines per the standards
const CENTER_DASH_LEN = 14;    // length of each dash in the center line
const CENTER_GAP_LEN = 12;     // gap between dashes
const LINE_ALPHA = 0.45;       // court lines sit behind the action, dimmed
const FLASH_FRAMES = 18;       // how long the goal flash lasts

export class GameBoard {
  /**
   * @param {PIXI.Application} app
   * @param {PIXI.Container} parent  game layer
   */
  constructor(app, parent) {
    this.app = app;
    this.container = new PIXI.Container();
    parent.addChild(this.container);

    // Static court lines, drawn once.
    this.lines = new PIXI.Graphics();
    this.lines.blendMode = PIXI.BLEND_MODES.ADD;
    this.container.addChild(this.lines);
    this.drawCourt();

    // Goal flash overlay — a vertical bar at the scored-on edge that blinks
    // bright then fades. Redrawn only while a flash is active.
    this.flashGfx = new PIXI.Graphics();
    this.flashGfx.blendMode = PIXI.BLEND_MODES.ADD;
    this.container.addChild(this.flashGfx);
    this.flashTimer = 0;
    this.flashSide = null; // 'left' | 'right'

    // Terminus hook: when > 0, the court lines flicker (alpha jitter).
    // Set by TerminusWorld via GameScreen each frame. Visual only.
    this.flickerAmount = 0;
  }

  /** Draw the static court geometry. */
  drawCourt() {
    const g = this.lines;
    g.clear();
    g.lineStyle(LINE_WIDTH, 0xffffff, LINE_ALPHA);

    // Top and bottom walls.
    g.moveTo(0, LINE_WIDTH / 2);
    g.lineTo(CONFIG.width, LINE_WIDTH / 2);
    g.moveTo(0, CONFIG.height - LINE_WIDTH / 2);
    g.lineTo(CONFIG.width, CONFIG.height - LINE_WIDTH / 2);

    // Dashed center line.
    const cx = CONFIG.width / 2;
    for (let y = 0; y < CONFIG.height; y += CENTER_DASH_LEN + CENTER_GAP_LEN) {
      g.moveTo(cx, y);
      g.lineTo(cx, Math.min(y + CENTER_DASH_LEN, CONFIG.height));
    }
  }

  /** Trigger the goal-line flash on the side that was scored on. */
  flashGoal(side) {
    this.flashSide = side;
    this.flashTimer = FLASH_FRAMES;
  }

  /** Per-frame: animate the flash and any Terminus flicker. */
  update(delta) {
    // Goal flash: bright bar that fades over FLASH_FRAMES.
    if (this.flashTimer > 0) {
      this.flashTimer -= delta;
      const t = Math.max(this.flashTimer / FLASH_FRAMES, 0);
      const g = this.flashGfx;
      g.clear();
      const FLASH_BAR_WIDTH = 24; // px width of the glow bar at the edge
      const x = this.flashSide === 'left' ? 0 : CONFIG.width - FLASH_BAR_WIDTH;
      g.beginFill(0xffffff, 0.6 * t);
      g.drawRect(x, 0, FLASH_BAR_WIDTH, CONFIG.height);
      g.endFill();
    } else if (this.flashSide) {
      this.flashGfx.clear();
      this.flashSide = null;
    }

    // Terminus flicker: random alpha dips, never below a visible floor
    // ("they don't disappear entirely — just flicker").
    if (this.flickerAmount > 0) {
      const FLICKER_CHANCE = 0.06; // per-frame probability of a flicker dip
      if (Math.random() < FLICKER_CHANCE * this.flickerAmount) {
        const MIN_VISIBLE = 0.18;
        this.lines.alpha = MIN_VISIBLE + Math.random() * 0.4;
      } else {
        this.lines.alpha = 1;
      }
    } else {
      this.lines.alpha = 1;
    }
  }

  destroy() {
    this.container.destroy({ children: true });
  }
}
