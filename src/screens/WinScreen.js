// WinScreen.js
// All 15 levels cleared. A slow rain of glowing X glyphs in the five world
// colors — the victory mark, multiplied. Save is cleared by GameScreen
// before routing here (the campaign is over; nothing to continue).

import { CONFIG } from '../../config.js';
import { makeText, MenuList, keyMatches } from '../utils/UiHelpers.js';
import { AudioManager } from '../audio.js';
import { randRange } from '../utils/MathUtils.js';

const RAIN_COUNT = 24; // falling X glyphs

export class WinScreen {
  constructor(app, manager) {
    this.app = app;
    this.manager = manager;
    this.container = new PIXI.Container();

    AudioManager.stopMusic();
    AudioManager.playSFX('sfx_level_up');

    // Background X rain, one glyph per world color, recycled at the bottom.
    this.rain = [];
    const colors = CONFIG.worlds.map((w) => w.paddleGlowColor);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const x = makeText('X', {
        size: randRange(20, 60),
        bold: true,
        color: colors[i % colors.length],
        alpha: randRange(0.15, 0.4),
      });
      x.x = randRange(0, CONFIG.width);
      x.y = randRange(0, CONFIG.height);
      this.container.addChild(x);
      this.rain.push({ t: x, vy: randRange(0.3, 1.2) });
    }

    const title = makeText('SYSTEM CLEARED', { size: 72, bold: true, color: 0xffd966 });
    title.x = CONFIG.width / 2;
    title.y = CONFIG.height * 0.32;
    if (PIXI.filters && PIXI.filters.GlowFilter) {
      title.filters = [new PIXI.filters.GlowFilter({ outerStrength: 3, color: 0xffd966 })];
    }
    this.container.addChild(title);

    const sub = makeText('Five worlds. Fifteen levels. The signal made it through.', {
      size: 22, alpha: 0.7,
    });
    sub.x = CONFIG.width / 2;
    sub.y = CONFIG.height * 0.32 + 70;
    this.container.addChild(sub);

    this.menu = new MenuList(this.container, [
      {
        label: 'PLAY AGAIN',
        action: () => this.manager.go('worldTitle', {
          worldIndex: 0, levelIndex: 0, lives: CONFIG.startingLives,
        }),
      },
      { label: 'MENU', action: () => this.manager.go('menu') },
    ], { x: CONFIG.width / 2, y: CONFIG.height * 0.6 });
  }

  handleKey(e) {
    if (keyMatches(e, CONFIG.input.back)) { this.manager.go('menu'); return; }
    this.menu.handleKey(e);
  }

  update(delta) {
    for (const drop of this.rain) {
      drop.t.y += drop.vy * delta;
      if (drop.t.y > CONFIG.height + 40) drop.t.y = -40; // recycle at top
    }
  }

  destroy() { this.container.destroy({ children: true }); }
}
