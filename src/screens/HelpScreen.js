// HelpScreen.js
// Static reference card: the one-paragraph pitch, the rules, the controls.
// Reads live key bindings from CONFIG.input so the text stays accurate
// after a rebind in Options.

import { CONFIG } from '../../config.js';
import { makeText, keyMatches } from '../utils/UiHelpers.js';

export class HelpScreen {
  constructor(app, manager) {
    this.app = app;
    this.manager = manager;
    this.container = new PIXI.Container();

    const title = makeText('HELP', { size: 48, bold: true });
    title.x = CONFIG.width / 2;
    title.y = 70;
    this.container.addChild(title);

    const keyName = (code) => code.replace('Key', '').replace('Arrow', '');
    const lines = [
      'YOUR SCORE IS YOUR PADDLE.',
      '',
      'Every point you score, your paddle morphs into the next digit —',
      'and every digit blocks differently. A 1 is a sliver. An 8 is a wall',
      'with two pockets. The better you do, the stranger your shape gets.',
      '',
      `First to ${CONFIG.pointsToWin} wins the level. Lose a level, lose a life.`,
      `You have ${CONFIG.startingLives} lives for the whole 5-world campaign.`,
      '',
      'The ball can bounce INSIDE the holes of 0, 4, 6, 8 and 9.',
      'Use your shape. It is the only defense you get.',
      '',
      '— CONTROLS —',
      `P1: ${keyName(CONFIG.input.p1Up)} / ${keyName(CONFIG.input.p1Down)}    ` +
      `P2: ${keyName(CONFIG.input.p2Up)} / ${keyName(CONFIG.input.p2Down)}`,
      'PAUSE: Esc    (mouse control for P1 available in Options)',
    ];

    lines.forEach((line, i) => {
      const t = makeText(line, { size: 20, alpha: line.startsWith('—') ? 0.9 : 0.75 });
      t.x = CONFIG.width / 2;
      t.y = 150 + i * 30;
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
