// LevelTransition.js
// NOT a full screen — a lightweight overlay GameScreen layers on top of
// the action between rounds ("LEVEL 2", "LEVEL FAILED — LIVES: 2", etc).
// It fades in, holds, fades out, then fires a completion callback. The
// GameScreen keeps the world rendering underneath so the transition feels
// like part of the same space, not a context switch.

import { CONFIG } from '../../config.js';
import { makeText } from '../utils/UiHelpers.js';

const FADE_IN_FRAMES = 18;
const HOLD_FRAMES = 70;
const FADE_OUT_FRAMES = 18;

export class LevelTransition {
  /**
   * @param {PIXI.Container} parent  layer to attach the overlay to
   * @param {string} mainLine        big text ("LEVEL 2")
   * @param {string} subLine         small text beneath ('' for none)
   * @param {function} onComplete    called once when fully faded out
   */
  constructor(parent, mainLine, subLine, onComplete) {
    this.onComplete = onComplete;
    this.clock = 0;
    this.finished = false;

    this.container = new PIXI.Container();
    parent.addChild(this.container);

    // Dim scrim so the banner reads against any world background.
    const scrim = new PIXI.Graphics();
    scrim.beginFill(0x000000, 0.55);
    scrim.drawRect(0, 0, CONFIG.width, CONFIG.height);
    scrim.endFill();
    this.container.addChild(scrim);

    const main = makeText(mainLine, { size: 64, bold: true });
    main.x = CONFIG.width / 2;
    main.y = CONFIG.height / 2 - 20;
    this.container.addChild(main);

    if (subLine) {
      const sub = makeText(subLine, { size: 22, alpha: 0.7 });
      sub.x = CONFIG.width / 2;
      sub.y = CONFIG.height / 2 + 40;
      this.container.addChild(sub);
    }

    this.container.alpha = 0;
  }

  /** Advance the fade timeline. Call every frame until isFinished(). */
  update(delta) {
    if (this.finished) return;
    this.clock += delta;
    const c = this.clock;
    if (c < FADE_IN_FRAMES) {
      this.container.alpha = c / FADE_IN_FRAMES;
    } else if (c < FADE_IN_FRAMES + HOLD_FRAMES) {
      this.container.alpha = 1;
    } else if (c < FADE_IN_FRAMES + HOLD_FRAMES + FADE_OUT_FRAMES) {
      this.container.alpha = 1 - (c - FADE_IN_FRAMES - HOLD_FRAMES) / FADE_OUT_FRAMES;
    } else {
      this.finished = true;
      this.container.destroy({ children: true });
      if (this.onComplete) this.onComplete();
    }
  }

  isFinished() { return this.finished; }

  destroy() {
    if (!this.finished) this.container.destroy({ children: true });
    this.finished = true;
  }
}
