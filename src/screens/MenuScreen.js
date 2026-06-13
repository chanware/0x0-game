// MenuScreen.js
// The title screen: the game's name in giant glowing type, plus the main
// menu. CONTINUE only appears when a save exists. The first interaction
// here is also what unlocks Web Audio (AudioManager.init() needs a user
// gesture — browser autoplay policy).

import { CONFIG } from '../../config.js';
import { makeText, MenuList, keyMatches } from '../utils/UiHelpers.js';
import { AudioManager } from '../audio.js';
import { SaveState } from '../saveState.js';

export class MenuScreen {
  constructor(app, manager) {
    this.app = app;
    this.manager = manager;
    this.container = new PIXI.Container();
    this.t = 0;

    // --- Title: "0x0" in the paddle font, glowing ------------------------
    this.title = makeText('0x0', { size: 160, color: 0xffffff, bold: true });
    this.title.x = CONFIG.width / 2;
    this.title.y = CONFIG.height * 0.28;
    if (PIXI.filters && PIXI.filters.GlowFilter) {
      this.titleGlow = new PIXI.filters.GlowFilter({
        outerStrength: 3, innerStrength: 0.5, color: 0x66f6ff,
      });
      this.title.filters = [this.titleGlow];
    }
    this.container.addChild(this.title);

    const tagline = makeText('the score is the paddle', { size: 18, alpha: 0.5 });
    tagline.x = CONFIG.width / 2;
    tagline.y = CONFIG.height * 0.28 + 110;
    this.container.addChild(tagline);

    // --- Menu items --------------------------------------------------------
    // Every action funnels through pick() so AudioManager.init() is
    // guaranteed to run on the first gesture, whatever it is.
    const items = [
      {
        label: 'START',
        action: () => this.pick(() => {
          SaveState.clear(); // a fresh campaign invalidates the old save
          this.manager.go('worldTitle', {
            worldIndex: 0, levelIndex: 0, lives: CONFIG.startingLives,
          });
        }),
      },
    ];

    const save = SaveState.load();
    if (save) {
      items.push({
        label: 'CONTINUE',
        action: () => this.pick(() => {
          this.manager.go('worldTitle', {
            worldIndex: save.worldIndex,
            levelIndex: save.levelIndex,
            lives: save.lives,
          });
        }),
      });
    }

    items.push(
      { label: 'OPTIONS', action: () => this.pick(() => this.manager.go('options')) },
      { label: 'HELP',    action: () => this.pick(() => this.manager.go('help')) },
      { label: 'ABOUT',   action: () => this.pick(() => this.manager.go('about')) },
    );

    this.menu = new MenuList(this.container, items, {
      x: CONFIG.width / 2,
      y: CONFIG.height * 0.55,
    });

    const hint = makeText('arrows to navigate · enter to select', { size: 14, alpha: 0.35 });
    hint.x = CONFIG.width / 2;
    hint.y = CONFIG.height - 36;
    this.container.addChild(hint);
  }

  /** Wrap every menu action: unlock audio, click sound, then do the thing. */
  pick(fn) {
    AudioManager.init();
    AudioManager.playSFX('sfx_menu_select');
    fn();
  }

  handleKey(e) {
    // Any keypress is a gesture — try to unlock audio early.
    AudioManager.init();
    this.menu.handleKey(e);
    void keyMatches; // (imported for symmetry with other screens)
  }

  update(delta) {
    // Slow breathing glow on the title so the screen never feels frozen.
    this.t += delta;
    if (this.titleGlow) {
      this.titleGlow.outerStrength = 3 + Math.sin(this.t * 0.03) * 1.2;
    }
  }

  destroy() { this.container.destroy({ children: true }); }
}
