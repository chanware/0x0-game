// UiHelpers.js
// Small shared building blocks for the menu-style screens (Menu, Options,
// Help, About, Pause, GameOver, Win). Keeping these in one place means
// every screen gets identical typography and identical keyboard/pointer
// behavior without copy-pasting the same 40 lines six times.

import { CONFIG } from '../../config.js';

// One typographic system: Source Code Pro everywhere, like the paddles.
const FONT = CONFIG.paddleFont;

/** Create a styled PIXI.Text. Options: size, color, bold, alpha. */
export function makeText(str, { size = 24, color = 0xffffff, bold = false, alpha = 1 } = {}) {
  const text = new PIXI.Text(str, new PIXI.TextStyle({
    fontFamily: FONT,
    fontWeight: bold ? 'bold' : 'normal',
    fontSize: size,
    fill: color,
    align: 'center',
  }));
  text.anchor.set(0.5);
  text.alpha = alpha;
  return text;
}

/** True if a KeyboardEvent matches a binding (string or array of strings). */
export function keyMatches(e, binding) {
  return Array.isArray(binding) ? binding.includes(e.code) : e.code === binding;
}

/**
 * MenuList — a vertical list of selectable items driven by keyboard
 * (Up/Down + confirm) AND pointer (hover + click). Both input methods stay
 * live at all times; whichever the player touches last wins.
 *
 * Each item: { label: string, action: fn, getLabel?: fn } — getLabel lets
 * Options rows re-render their current value ("MUSIC VOLUME: 70%").
 */
export class MenuList {
  /**
   * @param {PIXI.Container} parent
   * @param {Array} items
   * @param {object} opts { x, y, gap, size }
   */
  constructor(parent, items, { x, y, gap = 48, size = 28 } = {}) {
    this.items = items;
    this.selectedIndex = 0;
    this.container = new PIXI.Container();
    parent.addChild(this.container);

    this.texts = items.map((item, i) => {
      const t = makeText(item.label, { size });
      t.x = x;
      t.y = y + i * gap;
      // Pointer support: hovering selects, clicking confirms.
      t.eventMode = 'static';
      t.cursor = 'pointer';
      t.on('pointerover', () => { this.selectedIndex = i; this.refresh(); });
      t.on('pointertap', () => item.action());
      this.container.addChild(t);
      return t;
    });
    this.refresh();
  }

  /** Repaint labels + the selection highlight. */
  refresh() {
    const SELECTED_COLOR = 0x66f6ff; // Genesis cyan — the game's "UI accent"
    const NORMAL_COLOR = 0xffffff;
    this.texts.forEach((t, i) => {
      const item = this.items[i];
      const selected = i === this.selectedIndex;
      t.text = (selected ? '> ' : '') + (item.getLabel ? item.getLabel() : item.label);
      t.style.fill = selected ? SELECTED_COLOR : NORMAL_COLOR;
      t.alpha = selected ? 1 : 0.75;
    });
  }

  /** Route a keydown. Returns true if the event was consumed. */
  handleKey(e) {
    if (e.code === 'ArrowUp') {
      this.selectedIndex = (this.selectedIndex - 1 + this.items.length) % this.items.length;
      this.refresh();
      return true;
    }
    if (e.code === 'ArrowDown') {
      this.selectedIndex = (this.selectedIndex + 1) % this.items.length;
      this.refresh();
      return true;
    }
    if (keyMatches(e, CONFIG.input.confirm)) {
      this.items[this.selectedIndex].action();
      return true;
    }
    // Left/Right are forwarded to the item if it declares an adjust handler
    // (Options uses this for sliders and toggles).
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      const item = this.items[this.selectedIndex];
      if (item.adjust) {
        item.adjust(e.code === 'ArrowRight' ? 1 : -1);
        this.refresh();
        return true;
      }
    }
    return false;
  }

  destroy() { this.container.destroy({ children: true }); }
}
