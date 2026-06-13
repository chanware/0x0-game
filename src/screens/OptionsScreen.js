// OptionsScreen.js
// Live settings editor. Rows fall into three flavors:
//   - SLIDERS  (volumes, AI difficulty): Left/Right adjusts in steps.
//   - TOGGLES  (player side, mouse control, AI on/off): Left/Right or
//              confirm flips them.
//   - REBINDS  (movement keys): confirm enters "press a key" capture mode;
//              the next keydown becomes the new binding.
// Everything mutates CONFIG directly — CONFIG.settings and CONFIG.input are
// the single source of truth, so GameScreen picks changes up automatically.
//
// Accessibility rows are shown grayed out as honest placeholders — the
// options exist in CONFIG.accessibility but aren't implemented yet (see
// accessibility.js).

import { CONFIG } from '../../config.js';
import { makeText, MenuList, keyMatches } from '../utils/UiHelpers.js';
import { AudioManager } from '../audio.js';
import { clamp } from '../utils/MathUtils.js';

const VOLUME_STEP = 0.1;     // one Left/Right press = 10%
const DIFFICULTY_STEP = 0.05;

export class OptionsScreen {
  constructor(app, manager) {
    this.app = app;
    this.manager = manager;
    this.container = new PIXI.Container();

    // When non-null, we're waiting for a keypress to rebind this slot.
    this.rebindTarget = null; // 'p1Up' | 'p1Down' | 'p2Up' | 'p2Down'

    const title = makeText('OPTIONS', { size: 48, bold: true });
    title.x = CONFIG.width / 2;
    title.y = 70;
    this.container.addChild(title);

    const pct = (v) => Math.round(v * 100) + '%';
    const keyName = (code) => code.replace('Key', '').replace('Arrow', '');
    const S = CONFIG.settings;

    const items = [
      // --- Sliders ---
      {
        label: 'MUSIC VOLUME',
        getLabel: () => `MUSIC VOLUME: ${pct(S.musicVolume)}`,
        adjust: (dir) => {
          S.musicVolume = clamp(S.musicVolume + dir * VOLUME_STEP, 0, 1);
          AudioManager.setMusicVolume(S.musicVolume);
        },
        action: () => {}, // sliders have no confirm action
      },
      {
        label: 'SFX VOLUME',
        getLabel: () => `SFX VOLUME: ${pct(S.sfxVolume)}`,
        adjust: (dir) => {
          S.sfxVolume = clamp(S.sfxVolume + dir * VOLUME_STEP, 0, 1);
          AudioManager.setSFXVolume(S.sfxVolume);
          AudioManager.playSFX('sfx_menu_select'); // instant audible feedback
        },
        action: () => {},
      },
      // --- Toggles ---
      {
        label: 'PLAYER SIDE',
        getLabel: () => `PLAYER SIDE: ${S.playerSide.toUpperCase()}`,
        adjust: () => { S.playerSide = S.playerSide === 'left' ? 'right' : 'left'; },
        action: () => { S.playerSide = S.playerSide === 'left' ? 'right' : 'left'; this.menu.refresh(); },
      },
      {
        label: 'MOUSE CONTROL (P1)',
        getLabel: () => `MOUSE CONTROL (P1): ${S.mouseControlP1 ? 'ON' : 'OFF'}`,
        adjust: () => { S.mouseControlP1 = !S.mouseControlP1; },
        action: () => { S.mouseControlP1 = !S.mouseControlP1; this.menu.refresh(); },
      },
      {
        label: 'OPPONENT',
        getLabel: () => `OPPONENT: ${S.aiEnabled ? 'COMPUTER' : 'HUMAN (P2)'}`,
        adjust: () => { S.aiEnabled = !S.aiEnabled; },
        action: () => { S.aiEnabled = !S.aiEnabled; this.menu.refresh(); },
      },
      {
        label: 'AI DIFFICULTY',
        getLabel: () => `AI DIFFICULTY: ${pct(S.aiDifficulty)}`,
        adjust: (dir) => {
          S.aiDifficulty = clamp(S.aiDifficulty + dir * DIFFICULTY_STEP, 0, 1);
        },
        action: () => {},
      },
      // --- Key rebinds (confirm → capture next key) ---
      ...['p1Up', 'p1Down', 'p2Up', 'p2Down'].map((slot) => ({
        label: slot,
        getLabel: () => {
          const pretty = { p1Up: 'P1 UP', p1Down: 'P1 DOWN', p2Up: 'P2 UP', p2Down: 'P2 DOWN' }[slot];
          const value = this.rebindTarget === slot
            ? 'PRESS A KEY...'
            : keyName(CONFIG.input[slot]);
          return `${pretty}: ${value}`;
        },
        action: () => { this.rebindTarget = slot; this.menu.refresh(); },
      })),
      { label: 'BACK', action: () => this.manager.go('menu') },
    ];

    this.menu = new MenuList(this.container, items, {
      x: CONFIG.width / 2,
      y: 160,
      gap: 38,
      size: 22,
    });

    // Grayed-out accessibility placeholders — visible so players know these
    // are planned, non-interactive so nobody thinks they're broken toggles.
    const a11y = makeText(
      'ACCESSIBILITY (coming soon): high contrast · colorblind palettes · reduced motion',
      { size: 14, alpha: 0.3 }
    );
    a11y.x = CONFIG.width / 2;
    a11y.y = CONFIG.height - 60;
    this.container.addChild(a11y);

    const hint = makeText('left/right to adjust · enter to toggle or rebind · esc to go back', { size: 14, alpha: 0.35 });
    hint.x = CONFIG.width / 2;
    hint.y = CONFIG.height - 30;
    this.container.addChild(hint);
  }

  handleKey(e) {
    // Capture mode: the very next key becomes the binding (Escape cancels).
    if (this.rebindTarget) {
      if (e.code !== 'Escape') CONFIG.input[this.rebindTarget] = e.code;
      this.rebindTarget = null;
      this.menu.refresh();
      return;
    }
    if (keyMatches(e, CONFIG.input.back)) {
      this.manager.go('menu');
      return;
    }
    this.menu.handleKey(e);
  }

  destroy() { this.container.destroy({ children: true }); }
}
