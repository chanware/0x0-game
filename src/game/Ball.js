// Ball.js
// The ball entity: position/velocity physics, glowing render, particle trail.
// Physics lives here; COLLISION RESOLUTION lives in GameScreen (it owns the
// relationships between entities), and COLLISION MATH lives in CollisionSystem.
//
// Also exports ParticleBurst — a small shared one-shot particle effect used
// by the ball, the paddles (digit evolution), and the goal-line score flash.
// It lives in this file because the ball is its heaviest user; if particle
// needs grow, promote it to its own module.

import { CONFIG } from '../../config.js';
import {
  clamp, randRange, randSign, degToRad, TWO_PI,
} from '../utils/MathUtils.js';
import { hslToHex } from '../utils/ColorUtils.js';

// Shared 16x16 white-disc texture for all particle sprites. Generated once,
// lazily, from a Graphics circle. ParticleContainer requires Sprites (it
// can't batch Graphics), and sharing one texture keeps everything in a
// single GPU batch.
let _particleTexture = null;
function getParticleTexture(app) {
  if (!_particleTexture) {
    const PARTICLE_TEX_RADIUS = 8; // texture-space radius; sprites scale it down
    const g = new PIXI.Graphics();
    g.beginFill(0xffffff);
    g.drawCircle(PARTICLE_TEX_RADIUS, PARTICLE_TEX_RADIUS, PARTICLE_TEX_RADIUS);
    g.endFill();
    _particleTexture = app.renderer.generateTexture(g);
    g.destroy();
  }
  return _particleTexture;
}

/**
 * ParticleBurst — fire-and-forget radial particle explosion.
 * Uses a PIXI.ParticleContainer for performance (per the rendering
 * standards): all particles share one texture and batch into one draw call.
 *
 * Usage:
 *   const burst = new ParticleBurst(app, parentContainer);
 *   burst.spawn(x, y, { count: 24, color: 0x00f0ff, speed: 4 });
 *   // call burst.update(delta) every frame; it cleans itself up.
 */
export class ParticleBurst {
  constructor(app, parent) {
    this.app = app;
    // tint/alpha/scale enabled so each particle can fade and shrink.
    this.container = new PIXI.ParticleContainer(500, {
      tint: true, alpha: true, scale: true, position: true,
    });
    this.container.blendMode = PIXI.BLEND_MODES.ADD; // glow on overlap
    parent.addChild(this.container);
    this.particles = []; // live particle records: {sprite, vx, vy, life, maxLife}
  }

  /**
   * Spawn a radial burst at (x, y).
   * opts: count, color, speed (max launch speed), life (frames),
   *       size (sprite scale), angular (true → square shards, used by Terminus)
   */
  spawn(x, y, opts = {}) {
    const {
      count = 16, color = 0xffffff, speed = 4, life = 40, size = 0.5,
    } = opts;
    const tex = getParticleTexture(this.app);
    for (let i = 0; i < count; i++) {
      const sprite = new PIXI.Sprite(tex);
      sprite.anchor.set(0.5);
      sprite.x = x;
      sprite.y = y;
      sprite.tint = color;
      sprite.scale.set(size * randRange(0.5, 1.2));
      this.container.addChild(sprite);
      const ang = randRange(0, TWO_PI);
      const spd = randRange(speed * 0.3, speed);
      this.particles.push({
        sprite,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life,
        maxLife: life,
      });
    }
  }

  /** Advance and fade all particles; remove the dead ones. */
  update(delta) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= delta;
      p.sprite.x += p.vx * delta;
      p.sprite.y += p.vy * delta;
      // Mild drag so bursts bloom then settle rather than flying forever.
      const DRAG = 0.96;
      p.vx *= DRAG;
      p.vy *= DRAG;
      const t = Math.max(p.life / p.maxLife, 0);
      p.sprite.alpha = t;          // fade out
      p.sprite.scale.set(p.sprite.scale.x * 0.985); // shrink
      if (p.life <= 0) {
        this.container.removeChild(p.sprite);
        p.sprite.destroy();
        this.particles.splice(i, 1);
      }
    }
  }

  destroy() {
    this.container.destroy({ children: true });
    this.particles = [];
  }
}

/** Visual states the ModeManager can switch the ball between. */
export const BALL_STATES = {
  NORMAL: 'normal',
  TURBO: 'turbo',
  PARTY: 'party',
};

export class Ball {
  /**
   * @param {PIXI.Application} app
   * @param {PIXI.Container} parent  container to render into (game layer)
   */
  constructor(app, parent) {
    this.app = app;
    this.radius = CONFIG.ballRadius;
    this.x = CONFIG.width / 2;
    this.y = CONFIG.height / 2;
    this.vx = 0;
    this.vy = 0;
    // Current speed scalar — the LENGTH of the velocity vector. Kept
    // separately so paddle hits can grow it and serves can reset it.
    this.speed = CONFIG.ballBaseSpeed;
    this.maxSpeed = CONFIG.ballMaxSpeed;
    this.visualState = BALL_STATES.NORMAL;

    // --- Trail: a ring buffer of recent positions, redrawn each frame as
    // fading, shrinking circles. A ring buffer avoids allocating arrays
    // every frame: we overwrite the oldest slot and rotate a head index.
    this.trailPositions = new Array(CONFIG.ballTrailLength)
      .fill(null)
      .map(() => ({ x: this.x, y: this.y }));
    this.trailHead = 0;

    // Trail style hook — worlds can override this. 'orb' = soft circles
    // (default), 'comet' = long tapered streak (Voidspace),
    // 'shard' = angular fragments (Terminus).
    this.trailStyle = 'orb';

    // --- Display objects ---
    this.trailGfx = new PIXI.Graphics();
    this.trailGfx.blendMode = PIXI.BLEND_MODES.ADD;
    this.gfx = new PIXI.Graphics();
    parent.addChild(this.trailGfx);
    parent.addChild(this.gfx);

    // Glow filter (guarded — the game runs without the filter CDN).
    if (PIXI.filters && PIXI.filters.GlowFilter) {
      this.gfx.filters = [new PIXI.filters.GlowFilter({
        outerStrength: 2,
        innerStrength: 1,
        color: 0xbffcff, // light cyan
      })];
    }

    this._pulseT = 0; // animation clock for turbo/party stubs
    this.drawBall();
  }

  /** Set the ball's visual mode. Called by ModeManager only. */
  setVisualState(state) {
    this.visualState = state;
    this.drawBall();
  }

  /**
   * Serve the ball from center court toward `direction` (-1 = left, +1 =
   * right, 0/undefined = random). `speedMultiplier` comes from the current
   * level config so later worlds serve faster.
   */
  serve(direction = 0, speedMultiplier = 1.0) {
    this.x = CONFIG.width / 2;
    this.y = CONFIG.height / 2;
    this.speed = CONFIG.ballBaseSpeed * speedMultiplier;
    this.maxSpeed = CONFIG.ballMaxSpeed * speedMultiplier;

    const dir = direction === 0 ? randSign() : direction;
    // Random serve angle within ±45° of horizontal so it always heads
    // meaningfully toward a paddle instead of bouncing between the walls.
    const MAX_SERVE_ANGLE_DEG = 45;
    const angle = degToRad(randRange(-MAX_SERVE_ANGLE_DEG, MAX_SERVE_ANGLE_DEG));
    this.vx = Math.cos(angle) * this.speed * dir;
    this.vy = Math.sin(angle) * this.speed;

    // Snap the whole trail to the new position so we don't draw a streak
    // teleporting across the court.
    for (const p of this.trailPositions) { p.x = this.x; p.y = this.y; }
  }

  /** Speed up after a paddle hit, respecting the level's speed cap. */
  applyHitSpeedup() {
    this.speed = clamp(this.speed + CONFIG.ballSpeedIncrement, 0, this.maxSpeed);
    // Re-scale the velocity vector to the new speed without changing direction.
    const len = Math.hypot(this.vx, this.vy) || 1;
    this.vx = (this.vx / len) * this.speed;
    this.vy = (this.vy / len) * this.speed;
  }

  /**
   * Per-frame physics + visuals.
   * `delta` is PixiJS ticker delta (1.0 at a perfect 60fps) — multiplying
   * all movement by it keeps speed identical on 144Hz monitors.
   * `gravityDrift` is Voidspace's optional downward acceleration.
   */
  update(delta, gravityDrift = 0) {
    // Optional gravity (Voidspace levels 2–3). "Partially counteracted":
    // we cap vertical speed contribution so the arc stays subtle.
    if (gravityDrift > 0) {
      this.vy += gravityDrift * delta;
      const maxVy = this.speed * 1.1; // never let gravity dominate the vector
      this.vy = clamp(this.vy, -maxVy, maxVy);
    }

    this.x += this.vx * delta;
    this.y += this.vy * delta;

    // Bounce off the top and bottom walls. (Left/right are GOALS — the
    // GameScreen watches for those.)
    if (this.y - this.radius < 0) {
      this.y = this.radius;
      this.vy = Math.abs(this.vy);
    } else if (this.y + this.radius > CONFIG.height) {
      this.y = CONFIG.height - this.radius;
      this.vy = -Math.abs(this.vy);
    }

    // Record position into the ring buffer (overwrite oldest slot).
    this.trailHead = (this.trailHead + 1) % this.trailPositions.length;
    this.trailPositions[this.trailHead].x = this.x;
    this.trailPositions[this.trailHead].y = this.y;

    this._pulseT += delta;
    this.gfx.x = this.x;
    this.gfx.y = this.y;

    this.drawTrail();
    if (this.visualState !== BALL_STATES.NORMAL) {
      // Animated states redraw each frame; normal state is static.
      this.drawBall();
    }
  }

  /** Draw the ball body according to the current visual state. */
  drawBall() {
    const g = this.gfx;
    g.clear();
    switch (this.visualState) {
      case BALL_STATES.TURBO:
        // TODO: Turbo mode visual — ball outline only (hollow), no fill,
        // stroke pulses rapidly between white and hot pink.
        // Physics body unchanged — only rendering changes.
        // (Minimal placeholder pulse so the toggle is testable when wired.)
        {
          const t = (Math.sin(this._pulseT * 0.6) + 1) / 2; // 0..1 pulse
          const STROKE_W = 3;
          g.lineStyle(STROKE_W, t > 0.5 ? 0xffffff : 0xff2d95, 1);
          g.drawCircle(0, 0, this.radius);
        }
        break;
      case BALL_STATES.PARTY:
        // TODO: Party mode visual — ball cycles through rainbow hue rotation,
        // trail becomes multi-colored sparkle burst, ball emits random
        // geometric particle shards on each frame.
        // Physics body unchanged — only rendering changes.
        {
          const HUE_SPEED = 6; // degrees of hue per ticker frame
          g.beginFill(hslToHex(this._pulseT * HUE_SPEED, 1, 0.6));
          g.drawCircle(0, 0, this.radius);
          g.endFill();
        }
        break;
      case BALL_STATES.NORMAL:
      default:
        // Solid glowing disc, white core with a light-cyan rim.
        g.beginFill(0xffffff);
        g.drawCircle(0, 0, this.radius);
        g.endFill();
        g.lineStyle(2, 0xbffcff, 0.9);
        g.drawCircle(0, 0, this.radius);
        break;
    }
  }

  /** Redraw the trail from the ring buffer. */
  drawTrail() {
    const g = this.trailGfx;
    g.clear();
    const n = this.trailPositions.length;

    // Trail hue subtly shifts with travel direction: rightward = cyan-ish,
    // leftward = magenta-ish, vertical motion warms it slightly.
    const dirAngle = Math.atan2(this.vy, this.vx);            // -π..π
    const baseHue = 190 + (dirAngle / Math.PI) * 50;          // 140..240

    for (let i = 0; i < n; i++) {
      // Walk from newest (i=0) to oldest, wrapping around the ring buffer.
      const idx = (this.trailHead - i + n) % n;
      const p = this.trailPositions[idx];
      const t = 1 - i / n; // 1 at the ball, 0 at the tail

      if (this.trailStyle === 'shard') {
        // Terminus: sharp angular fragments — small rotated squares.
        const size = this.radius * 0.5 * t;
        g.beginFill(0xffffff, 0.5 * t);
        g.drawRect(p.x - size / 2, p.y - size / 2, size, size);
        g.endFill();
      } else if (this.trailStyle === 'comet') {
        // Voidspace: long tapered white-to-transparent streak.
        g.beginFill(0xffffff, 0.35 * t * t);
        g.drawCircle(p.x, p.y, this.radius * t);
        g.endFill();
      } else {
        // Default soft orbs with the direction-shifted hue.
        g.beginFill(hslToHex(baseHue + i * 2, 0.9, 0.65), 0.4 * t);
        g.drawCircle(p.x, p.y, this.radius * 0.8 * t);
        g.endFill();
      }
    }
  }

  destroy() {
    this.gfx.destroy();
    this.trailGfx.destroy();
  }
}
