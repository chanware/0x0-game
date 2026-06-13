// BaseWorld.js
// Abstract base class for all world backgrounds.
// Each world manages its own PixiJS container of background elements.
// The GameScreen adds this container behind all game elements.
//
// HOW TO SWAP TO A VIDEO BACKGROUND:
// If you want to replace a world's particle/vector background with a looping
// video:
// 1. Add a <video> element to index.html (hidden, muted, loop, autoplay)
// 2. Create a PixiJS Texture from the video: PIXI.Texture.from(videoElement)
// 3. Create a Sprite from that texture, sized to CONFIG.width x CONFIG.height
// 4. In the world's init(), add that sprite as the first child instead of
//    drawing shapes
// 5. In update(), you don't need to do anything — PixiJS auto-updates video
//    textures
// 6. Remove or disable the existing particle/geometry drawing code for that
//    world
//
// THE INTENSITY CONTRACT: every level passes an `intensity` float (0.0–1.0)
// from CONFIG.worlds[n].levels[m]. Worlds read it in init()/update() to
// scale element COUNT, motion SPEED, and color SATURATION. Level 1 of a
// world should feel sparse; level 3 should feel like the same place at full
// boil. Multiply every motion speed by this.speedScale (which already folds
// in CONFIG.globalBackgroundSpeedScale).

import { CONFIG } from '../../config.js';

export class BaseWorld {
  /**
   * @param {PIXI.Application} app
   * @param {number} intensity  0.0–1.0, from the level config
   */
  constructor(app, intensity) {
    this.app = app;
    this.intensity = intensity;
    this.container = new PIXI.Container();

    // Convenience: every world multiplies its motion by this single factor.
    this.speedScale = CONFIG.globalBackgroundSpeedScale;

    // Internal animation clock, advanced by update(delta) in subclasses
    // (call super-style: this.t += delta * this.speedScale).
    this.t = 0;

    // Optional gameplay hooks worlds can expose; GameScreen reads these.
    this.gravityDrift = 0;       // Voidspace sets this from level config
    this.courtFlickerAmount = 0; // Terminus sets this; GameBoard consumes it
    this.ballTrailStyle = 'orb'; // 'orb' | 'comet' | 'shard'
  }

  /** Build all display objects. Must be implemented by every world. */
  init() { throw new Error('init() must be implemented'); }

  /** Animate. `delta` is the PixiJS ticker delta. Must be implemented. */
  update(delta) { throw new Error('update() must be implemented'); }

  /**
   * Optional hook: called by GameScreen when the ball hits a paddle, so a
   * world can add its own flavor (Terminus emits gold shards). Default: noop.
   * @param {number} x, y  collision point
   */
  onPaddleHit(x, y) { void x; void y; }

  /**
   * Optional hook: called when a point is scored. Terminus uses this for
   * the RGB-split glitch on the scoring digit. Default: noop.
   * @param {Paddle} paddle the paddle that scored
   */
  onScore(paddle) { void paddle; }

  /** Tear down. Subclasses with extra resources should extend this. */
  destroy() { this.container.destroy({ children: true }); }

  /**
   * Shared helper: apply the world-level bloom filter, strength scaled by
   * intensity (per the visual standards: "BloomFilter at the world container
   * level, not per-element"). Guarded — runs fine without the filters CDN.
   * @param {number} baseStrength bloom at intensity 0
   * @param {number} maxStrength  bloom at intensity 1
   */
  applyBloom(baseStrength, maxStrength) {
    if (PIXI.filters && PIXI.filters.AdvancedBloomFilter) {
      const strength = baseStrength + (maxStrength - baseStrength) * this.intensity;
      this.bloom = new PIXI.filters.AdvancedBloomFilter({
        threshold: 0.3,
        bloomScale: strength,
        brightness: 1.0,
      });
      this.container.filters = [this.bloom];
    }
  }
}
