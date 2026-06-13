// GameOverScreen.js
// Shown when the last life is gone. The save is already cleared by
// GameScreen before routing here — a dead campaign leaves no CONTINUE.

import { CONFIG } from '../../config.js';
import { makeText, MenuList, keyMatches } from '../utils/UiHelpers.js';
import { AudioManager } from '../audio.js';

export class GameOverScreen {
  /** @param {object} params { worldIndex } — where the run ended */
  constructor(app, manager, params = {}) {
    this.app = app;
    this.manager = manager;
    this.container = new PIXI.Container();

    AudioManager.stopMusic();
    AudioManager.playSFX('sfx_game_over');

    const title = makeText('GAME OVER', { size: 96, bold: true, color: 0xff3344 });
    title.x = CONFIG.width / 2;
    title.y = CONFIG.height * 0.35;
    if (PIXI.filters && PIXI.filters.GlowFilter) {
      title.filters = [new PIXI.filters.GlowFilter({ outerStrength: 2.5, color: 0xff3344 })];
    }
    this.container.addChild(title);

    const worldName = params.worldIndex != null
      ? CONFIG.worlds[params.worldIndex].name
      : null;
    if (worldName) {
      const sub = makeText(`the signal died in ${worldName}`, { size: 20, alpha: 0.6 });
      sub.x = CONFIG.width / 2;
      sub.y = CONFIG.height * 0.35 + 80;
      this.container.addChild(sub);
    }

    this.menu = new MenuList(this.container, [
      {
        label: 'TRY AGAIN',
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

  destroy() { this.container.destroy({ children: true }); }
}
