// SimpleAI.js
// Simple ball-tracking AI. Difficulty 0.0 = very slow reaction, 1.0 = near-
// perfect. To replace this with a smarter AI later, create a new class that
// extends BaseAI and swap it in GameScreen.js where SimpleAI is instantiated.
//
// HOW IT FEELS BEATABLE: three deliberate weaknesses, all scaled by difficulty:
//   1. REACTION DELAY — it only re-reads the ball's position every N frames,
//      so fast direction changes (curved digit bounces!) fool it.
//   2. SPEED CAP — it can only use a fraction of full paddle speed.
//   3. PREDICTION NOISE — its target has random error, larger at low
//      difficulty, so it sometimes lines up slightly wrong on purpose.
// It also drifts back to center when the ball is heading away, like a human
// resetting their position.

import { BaseAI } from './BaseAI.js';
import { lerp, randRange } from '../utils/MathUtils.js';

export class SimpleAI extends BaseAI {
  /**
   * @param {Paddle} paddle
   * @param {object} config       the CONFIG object
   * @param {number} difficulty   0.0–1.0
   */
  constructor(paddle, config, difficulty = 0.5) {
    super(paddle, config);
    this.difficulty = difficulty;

    // Re-evaluate the ball only every `reactionInterval` frames.
    // Easy ≈ every 24 frames (0.4s of "thinking"), Hard ≈ every 4 frames.
    this.reactionInterval = Math.round(lerp(24, 4, difficulty));
    this.framesSinceReaction = this.reactionInterval; // react immediately at start

    // Fraction of full paddle speed the AI is allowed to use.
    this.speedFraction = lerp(0.45, 0.95, difficulty);

    // Max pixels of aim error injected into the target each reaction.
    this.maxAimError = lerp(70, 8, difficulty);

    // Where the AI currently wants its paddle center to be.
    this.targetY = paddle.y;

    // Dead zone: if the paddle is already within this many px of target,
    // don't move — prevents nervous jittering on the spot.
    this.deadZone = 12;
  }

  /**
   * Decide a movement direction for this frame.
   * Returns -1 (up), 0 (stay), or 1 (down). GameScreen multiplies the
   * result by speedFraction when applying it, so the cap is enforced there.
   */
  update(gameState) {
    const { ball, aiPaddle } = gameState;
    this.framesSinceReaction += 1;

    // Only update the target on a "reaction" frame — this is the delay.
    if (this.framesSinceReaction >= this.reactionInterval) {
      this.framesSinceReaction = 0;

      // Is the ball coming toward us? Compare its x-velocity sign against
      // which side of the court our paddle is on.
      const ballApproaching = this.paddle.side === 'right'
        ? ball.vx > 0
        : ball.vx < 0;

      if (ballApproaching) {
        // Crude linear prediction: where will the ball's y be when it
        // reaches our x? (Ignores wall bounces — a deliberate blind spot
        // that makes banked shots an effective strategy against the AI.)
        const framesToArrive = Math.abs((this.paddle.x - ball.x) / (ball.vx || 1));
        const predictedY = ball.y + ball.vy * framesToArrive;
        this.targetY = predictedY + randRange(-this.maxAimError, this.maxAimError);
      } else {
        // Ball heading away → drift back toward center court, lazily.
        this.targetY = this.config.height / 2;
      }
    }

    // Move toward target with the dead zone.
    const diff = this.targetY - aiPaddle.y;
    if (Math.abs(diff) < this.deadZone) return 0;
    return diff > 0 ? 1 : -1;
  }
}
