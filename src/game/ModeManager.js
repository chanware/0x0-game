// ModeManager.js
// Controls visual effect modes for the ball and paddles.
// Modes only affect rendering — hitboxes and physics are never modified.
// To add a new mode: add a new preset object to MODES and call
// activateMode(modeName).
//
// WHY THIS EXISTS AS A SEPARATE LAYER: Turbo and Party are pure "skins".
// Routing them through one manager (instead of sprinkling if-statements in
// Ball and Paddle) means a future mode — say, "retro CRT" — is one preset
// object plus its rendering branches, and the toggle wiring is already done.

const MODES = {
  normal: {
    ballStyle: 'normal',
    paddleStyle: 'normal',
  },
  turbo: {
    // TODO: Implement turbo visual preset
    // Ball: hollow outline, rapid pulse between white and hot pink
    // Paddles: strobe effect, chromatic aberration on stroke
    ballStyle: 'turbo',
    paddleStyle: 'turbo',
  },
  party: {
    // TODO: Implement party visual preset
    // Ball: rainbow hue cycle, sparkle burst trail, geometric shard particles
    // Paddles: hue rotation, sparkle emission
    ballStyle: 'party',
    paddleStyle: 'party',
  },
};

export class ModeManager {
  /**
   * @param {Ball} ball
   * @param {Paddle[]} paddles  both paddles
   */
  constructor(ball, paddles) {
    this.ball = ball;
    this.paddles = paddles;
    this.currentMode = 'normal';
  }

  /**
   * Switch the active visual mode. Unknown names fall back to 'normal'
   * (loudly, via console.warn) rather than crashing mid-game.
   */
  activateMode(modeName) {
    const preset = MODES[modeName];
    if (!preset) {
      console.warn(`[ModeManager] Unknown mode "${modeName}" — using normal.`);
      this.activateMode('normal');
      return;
    }
    this.currentMode = modeName;
    this.ball.setVisualState(preset.ballStyle);
    for (const paddle of this.paddles) {
      paddle.setVisualStyle(preset.paddleStyle);
    }
  }

  /**
   * Read CONFIG toggles and apply the matching mode. Called once when the
   * GameScreen starts; when the Options toggles are un-stubbed, call this
   * again after any change.
   */
  applyFromConfig(config) {
    if (config.partyModeEnabled) this.activateMode('party');
    else if (config.turboModeEnabled) this.activateMode('turbo');
    else this.activateMode('normal');
  }
}
