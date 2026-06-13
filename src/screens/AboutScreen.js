// AboutScreen.js
// Credits card. Loads the placeholder logo from assets/ — swap that PNG
// for the real Chanware mark whenever it exists; nothing else needs to
// change.

import { CONFIG } from '../../config.js';
import { makeText, keyMatches } from '../utils/UiHelpers.js';

const LOGO_PATH = 'assets/logo_placeholder.png';
const LOGO_SIZE = 128; // displayed square size in px

export class AboutScreen {
  constructor(app, manager) {
    this.app = app;
    this.manager = manager;
    this.container = new PIXI.Container();

    const title = makeText('ABOUT', { size: 48, bold: true });
    title.x = CONFIG.width / 2;
    title.y = 70;
    this.container.addChild(title);

    // Logo — PIXI.Texture.from handles async loading; the sprite simply
    // pops in when the image finishes.
    const logo = PIXI.Sprite.from(LOGO_PATH);
    logo.anchor.set(0.5);
    logo.width = LOGO_SIZE;
    logo.height = LOGO_SIZE;
    logo.x = CONFIG.width / 2;
    logo.y = 220;
    this.container.addChild(logo);

    const lines = [
      ['0x0', 36, 1, true],
      ['a CHANWARE game', 22, 0.9, false],
      ['', 16, 0, false],
      ['Built with PixiJS · type set in Source Code Pro', 16, 0.5, false],
      ['The paddles are the scoreboard. There is no other scoreboard.', 16, 0.5, false],
    ];
    lines.forEach(([str, size, alpha, bold], i) => {
      const t = makeText(str, { size, alpha, bold });
      t.x = CONFIG.width / 2;
      t.y = 330 + i * 36;
      this.container.addChild(t);
    });

    const hint = makeText('esc to go back', { size: 14, alpha: 0.35 });
    hint.x = CONFIG.width / 2;
    hint.y = CONFIG.height - 30;
    this.container.addChild(hint);
  }

  handleKey(e) {
    if (keyMatches(e, CONFIG.input.back) || keyMatches(e, CONFIG.input.confirm)) {
      this.manager.go('menu');
    }
  }

  destroy() { this.container.destroy({ children: true }); }
}
