// PauseScreen.js
// Like LevelTransition, this is an overlay GameScreen owns, not a routed
// screen — the frozen game stays visible underneath. Offers RESUME and
// SAVE & QUIT (which writes the current campaign position and returns to
// the menu).

import { CONFIG } from '../../config.js';
import { makeText, MenuList, keyMatches } from '../utils/UiHelpers.js';

export class PauseScreen {
  /**
   * @param {PIXI.Container} parent
   * @param {function} onResume
   * @param {function} onSaveQuit
   */
  constructor(parent, onResume, onSaveQuit) {
    this.onResume = onResume;
    this.container = new PIXI.Container();
    parent.addChild(this.container);

    const scrim = new PIXI.Graphics();
    scrim.beginFill(0x000000, 0.7);
    scrim.drawRect(0, 0, CONFIG.width, CONFIG.height);
    scrim.endFill();
    this.container.addChild(scrim);

    const title = makeText('PAUSED', { size: 56, bold: true });
    title.x = CONFIG.width / 2;
    title.y = CONFIG.height * 0.35;
    this.container.addChild(title);

    this.menu = new MenuList(this.container, [
      { label: 'RESUME', action: onResume },
      { label: 'SAVE & QUIT', action: onSaveQuit },
    ], { x: CONFIG.width / 2, y: CONFIG.height * 0.52 });
  }

  handleKey(e) {
    // Esc resumes directly — fastest way back into the action.
    if (keyMatches(e, CONFIG.input.pause)) { this.onResume(); return; }
    this.menu.handleKey(e);
  }

  destroy() { this.container.destroy({ children: true }); }
}
