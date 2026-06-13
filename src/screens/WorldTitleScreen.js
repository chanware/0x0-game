// WorldTitleScreen.js
// Full-screen interstitial shown when entering a world: the world's name in
// its glow color, a flavor line beneath, lives remaining. Fades in, holds,
// fades out, then auto-advances into GameScreen. Confirm skips ahead.

import { CONFIG } from '../../config.js';
import { makeText, keyMatches } from '../utils/UiHelpers.js';

// One line of lore per world — tone-setting, nothing mechanical.
const FLAVOR = {
  genesis: 'Where the first signal woke the void.',
  arcadia: 'Neon ghosts of a thousand cabinets burn forever.',
  voidspace: 'Out here, even the light is lonely.',
  prismatica: 'Color is the only law that survives.',
  terminus: 'The system is failing. Finish the game anyway.',
};

// Timing (frames at 60fps).
const FADE_IN_FRAMES = 30;
const HOLD_FRAMES = 110;
const FADE_OUT_FRAMES = 30;

export class WorldTitleScreen {
  /** @param {object} params { worldIndex, levelIndex, lives } */
  constructor(app, manager, params) {
    this.app = app;
    this.manager = manager;
    this.params = params;
    this.container = new PIXI.Container();
    this.clock = 0;
    this.done = false;

    const world = CONFIG.worlds[params.worldIndex];

    this.nameText = makeText(world.name, {
      size: 96, bold: true, color: world.paddleGlowColor,
    });
    this.nameText.x = CONFIG.width / 2;
    this.nameText.y = CONFIG.height * 0.4;
    if (PIXI.filters && PIXI.filters.GlowFilter) {
      this.nameText.filters = [new PIXI.filters.GlowFilter({
        outerStrength: 3, color: world.paddleGlowColor,
      })];
    }
    this.container.addChild(this.nameText);

    this.flavorText = makeText(FLAVOR[world.id] || '', { size: 22, alpha: 0.7 });
    this.flavorText.x = CONFIG.width / 2;
    this.flavorText.y = CONFIG.height * 0.4 + 90;
    this.container.addChild(this.flavorText);

    this.metaText = makeText(
      `LEVEL ${params.levelIndex + 1} / ${world.levels.length}   ·   LIVES: ${params.lives}`,
      { size: 18, alpha: 0.5 }
    );
    this.metaText.x = CONFIG.width / 2;
    this.metaText.y = CONFIG.height * 0.4 + 140;
    this.container.addChild(this.metaText);

    this.container.alpha = 0;
  }

  /** Hand off to the actual game (guard against double-fire). */
  advance() {
    if (this.done) return;
    this.done = true;
    this.manager.go('game', this.params);
  }

  handleKey(e) {
    if (keyMatches(e, CONFIG.input.confirm)) this.advance(); // skip
  }

  update(delta) {
    this.clock += delta;
    const c = this.clock;
    if (c < FADE_IN_FRAMES) {
      this.container.alpha = c / FADE_IN_FRAMES;
    } else if (c < FADE_IN_FRAMES + HOLD_FRAMES) {
      this.container.alpha = 1;
    } else if (c < FADE_IN_FRAMES + HOLD_FRAMES + FADE_OUT_FRAMES) {
      this.container.alpha = 1 - (c - FADE_IN_FRAMES - HOLD_FRAMES) / FADE_OUT_FRAMES;
    } else {
      this.advance();
    }
  }

  destroy() { this.container.destroy({ children: true }); }
}
