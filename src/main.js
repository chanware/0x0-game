// main.js
// Entry point. Three jobs:
//   1. Wait for Source Code Pro to load (the paddles ARE that font — if we
//      render before it's ready, PIXI.Text bakes a fallback font into its
//      texture and the digits look wrong until something forces a redraw).
//   2. Create the PIXI application.
//   3. Run the ScreenManager — a tiny router that owns exactly one active
//      screen at a time and forwards ticker updates + keyboard events to it.

import { CONFIG } from '../config.js';
import { MenuScreen } from './screens/MenuScreen.js';
import { OptionsScreen } from './screens/OptionsScreen.js';
import { HelpScreen } from './screens/HelpScreen.js';
import { AboutScreen } from './screens/AboutScreen.js';
import { WorldTitleScreen } from './screens/WorldTitleScreen.js';
import { GameScreen } from './screens/GameScreen.js';
import { GameOverScreen } from './screens/GameOverScreen.js';
import { WinScreen } from './screens/WinScreen.js';

// Route name → screen class. go('game', params) instantiates with params.
const SCREENS = {
  menu: MenuScreen,
  options: OptionsScreen,
  help: HelpScreen,
  about: AboutScreen,
  worldTitle: WorldTitleScreen,
  game: GameScreen,
  gameOver: GameOverScreen,
  win: WinScreen,
};

/**
 * Owns the active screen. Screens get (app, manager, params) and expose:
 *   container        — added to / removed from the stage
 *   update(delta)?   — called by the shared ticker
 *   handleKey(e)?    — keydown routing
 *   handleKeyUp(e)?  — keyup routing (GameScreen uses held-key movement)
 *   destroy()        — teardown
 */
class ScreenManager {
  constructor(app) {
    this.app = app;
    this.current = null;
  }

  go(name, params) {
    // Destroy-then-create keeps screens stateless between visits; nothing
    // lingers, nothing needs a reset() method.
    if (this.current) {
      this.app.stage.removeChild(this.current.container);
      this.current.destroy();
    }
    const ScreenClass = SCREENS[name];
    this.current = new ScreenClass(this.app, this, params);
    this.app.stage.addChild(this.current.container);
  }

  update(delta) {
    if (this.current && this.current.update) this.current.update(delta);
  }

  handleKey(e) {
    if (this.current && this.current.handleKey) this.current.handleKey(e);
  }

  handleKeyUp(e) {
    if (this.current && this.current.handleKeyUp) this.current.handleKeyUp(e);
  }
}

async function boot() {
  // --- 1. Font preload ----------------------------------------------------
  // index.html includes a hidden span using the font, which triggers the
  // download; document.fonts.load() lets us await the result. If the Fonts
  // API is missing (very old browser) we just proceed — worst case the
  // digits render in a fallback monospace.
  if (document.fonts && document.fonts.load) {
    try {
      await document.fonts.load(`bold 100px "${CONFIG.paddleFont}"`);
      await document.fonts.ready;
    } catch (err) {
      console.warn('[0x0] font preload failed, continuing with fallback:', err);
    }
  }

  // --- 2. PIXI application -------------------------------------------------
  const app = new PIXI.Application({
    width: CONFIG.width,
    height: CONFIG.height,
    backgroundColor: CONFIG.backgroundColor,
    antialias: true,
  });
  document.body.appendChild(app.view);

  // --- 3. Router + global input -------------------------------------------
  const manager = new ScreenManager(app);

  window.addEventListener('keydown', (e) => {
    // Keep the page from scrolling on arrows/space while playing.
    const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'Space'];
    if (SCROLL_KEYS.includes(e.code)) e.preventDefault();
    manager.handleKey(e);
  });
  window.addEventListener('keyup', (e) => manager.handleKeyUp(e));

  // One shared ticker; the active screen decides what "a frame" means.
  app.ticker.add((delta) => manager.update(delta));

  manager.go('menu');
}

boot();
