// accessibility.js
// DEFERRED MODULE — stubbed for a future pass.
//
// This is where the three accessibility options declared in
// CONFIG.accessibility will be implemented. The OptionsScreen already shows
// them (grayed out) so the UI slot exists; wiring them up means:
//
// TODO: highContrastMode
//   - Force all stroke colors to pure white, raise LINE_ALPHA on the court,
//     and disable the dim/low-alpha background elements in every world.
//   - Suggested approach: expose applyHighContrast(stage) here that walks
//     known containers and swaps a "contrast" palette in; have each world
//     read CONFIG.accessibility.highContrastMode in its init().
//
// TODO: colorblindMode ('deuteranopia' | 'protanopia' | 'tritanopia')
//   - Apply a PIXI.ColorMatrixFilter with a daltonization matrix at the
//     stage level so EVERYTHING is corrected in one place. Matrices for the
//     three common types are well documented; store them in this file.
//
// TODO: reducedMotion
//   - Worlds should check CONFIG.accessibility.reducedMotion and (a) freeze
//     or drastically slow background motion, (b) skip the glitch flashes in
//     TerminusWorld entirely, and (c) shorten/skip the digit-evolution
//     animations in Paddle.js. The simplest hook: multiply
//     CONFIG.globalBackgroundSpeedScale by ~0.1 and gate the Terminus
//     glitch code behind this flag.
//
// Nothing imports functionality from this module yet — it exports a no-op
// apply() so the wiring point already exists and is documented.

import { CONFIG } from '../config.js';

export const Accessibility = {
  /**
   * Apply the current CONFIG.accessibility settings to the running app.
   * Currently a documented no-op — see the TODOs above.
   * @param {PIXI.Application} app
   */
  apply(app) {
    // TODO: implement per the notes above. Intentionally empty for now.
    void app;
    void CONFIG;
  },
};
