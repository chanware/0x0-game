// Paddle.js
// A paddle IS its score: a giant hollow Source Code Pro Bold digit.
//
// Two separate concerns live side by side here, on purpose:
//   1) VISUAL — a PIXI.Text glyph with transparent fill + glowing stroke.
//   2) HITBOX — polygon data from HitboxData.js, scaled to the bounding box.
// The visual is for the player's eyes; the hitbox is what the ball actually
// touches. They're tuned to match, but the hitbox is the source of truth.
//
// SIDE AWARENESS: only the side of the digit FACING the court is an active
// collision surface (plus the inner holes, which are always live). The
// filtering happens in acceptCollision() below — GameScreen asks the paddle
// whether a given collision result should count.

import { CONFIG } from '../../config.js';
import { HITBOX_DATA } from './HitboxData.js';
import { clamp } from '../utils/MathUtils.js';
import { ParticleBurst } from './Ball.js';

/** Animation phases for the digit-evolution / win state machine. */
const ANIM = {
  IDLE: 'idle',
  DISSOLVE: 'dissolve',  // current digit fading out + particle burst
  REFORM: 'reform',      // next digit fading in
  WIN_SHATTER: 'winShatter', // digit explodes...
  WIN_ASSEMBLE: 'winAssemble', // ...and X blooms in from the debris
};

// Frame counts for each animation phase (at 60fps; scaled by ticker delta).
const DISSOLVE_FRAMES = 14;
const REFORM_FRAMES = 14;
const WIN_SHATTER_FRAMES = 24;
const WIN_ASSEMBLE_FRAMES = 36;

export class Paddle {
  /**
   * @param {PIXI.Application} app
   * @param {PIXI.Container} parent  game layer container
   * @param {'left'|'right'} side    which goal this paddle defends
   */
  constructor(app, parent, side) {
    this.app = app;
    this.side = side;
    this.score = 0;
    this.width = CONFIG.paddleWidth;
    this.height = CONFIG.paddleHeight;

    // Horizontal position is fixed per side; only y moves.
    this.x = side === 'left'
      ? CONFIG.paddleOffsetX
      : CONFIG.width - CONFIG.paddleOffsetX;
    this.y = CONFIG.height / 2;

    this.glowColor = 0xffffff;     // world-specific; set via setGlowColor()
    this.visualStyle = 'normal';   // ModeManager hook: 'normal'|'turbo'|'party'

    // Animation state machine for digit evolution / win.
    this.animPhase = ANIM.IDLE;
    this.animClock = 0;
    this._pendingDigit = null;     // digit to show after a dissolve
    this._onRoundWon = null;       // callback registered via onRoundWon()

    // --- Display ---
    this.container = new PIXI.Container();
    parent.addChild(this.container);

    this.text = this.buildText('0');
    this.container.addChild(this.text);

    // Shared particle system for evolution bursts and the win shatter.
    this.burst = new ParticleBurst(app, parent);

    this.applyGlowFilter();
    this.updateTransform();
  }

  /** Create the styled glyph Text object. */
  buildText(digit) {
    const style = new PIXI.TextStyle({
      fontFamily: CONFIG.paddleFont,
      fontWeight: CONFIG.paddleFontWeight,
      // Font size chosen so the glyph fills the bounding box height. The
      // 1.32 factor compensates for the font's internal line-height padding
      // (a 180px box wants roughly a 238px font for Source Code Pro).
      fontSize: Math.round(CONFIG.paddleHeight * 1.32),
      // TRANSPARENT FILL — only the stroke shows. PIXI.Text renders via a
      // 2D canvas, so a CSS rgba() string with alpha 0 works as the fill.
      fill: 'rgba(0,0,0,0)',
      stroke: '#ffffff',           // recolored per world in setGlowColor()
      strokeThickness: 4,          // 3–4px per the visual standards
    });
    const text = new PIXI.Text(digit, style);
    text.anchor.set(0.5); // position by center so x/y math stays simple
    return text;
  }

  /** Attach the glow filter (guarded — game runs without the filters CDN). */
  applyGlowFilter() {
    if (PIXI.filters && PIXI.filters.GlowFilter) {
      this.glowFilter = new PIXI.filters.GlowFilter({
        outerStrength: 2,
        innerStrength: 1,
        color: this.glowColor,
      });
      this.text.filters = [this.glowFilter];
    }
  }

  /** Recolor the stroke + glow for the current world. */
  setGlowColor(color) {
    this.glowColor = color;
    // PIXI.TextStyle wants a CSS string for stroke.
    this.text.style.stroke = '#' + color.toString(16).padStart(6, '0');
    if (this.glowFilter) this.glowFilter.color = color;
  }

  /**
   * ModeManager hook — visual style only, hitbox/physics untouched.
   * TODO: Party mode — paddle digit cycles through hue rotation, emits
   *       sparkle particles.
   * TODO: Turbo mode — paddle digit strobes and has chromatic aberration
   *       offset on stroke.
   */
  setVisualStyle(style) {
    this.visualStyle = style;
  }

  /** Register the round-won listener (GameScreen subscribes). */
  onRoundWon(callback) {
    this._onRoundWon = callback;
  }

  /**
   * Move the paddle by direction (-1 up, 0 stay, +1 down), clamped so the
   * digit's bounding box never leaves the canvas.
   */
  move(direction, delta) {
    this.y += direction * CONFIG.paddleSpeed * delta;
    this.clampY();
  }

  /** Direct vertical positioning (mouse control). Still clamped. */
  setY(y) {
    this.y = y;
    this.clampY();
  }

  clampY() {
    const half = this.height / 2;
    this.y = clamp(this.y, half, CONFIG.height - half);
  }

  /** Sync display object to logical position. */
  updateTransform() {
    this.container.x = this.x;
    this.container.y = this.y;
  }

  /**
   * Build the hitbox for the CURRENT digit, scaled and translated into
   * absolute screen coordinates. Returns { outer: pts[], inners: pts[][] }.
   * Returns null while a win animation is playing (X has no hitbox).
   */
  getHitbox() {
    const key = String(this.score);
    const data = HITBOX_DATA[key];
    if (!data || !data.outer) return null; // 'X' or unknown → no hitbox

    // Top-left corner of the bounding box in screen space.
    const left = this.x - this.width / 2;
    const top = this.y - this.height / 2;
    const scalePoint = (p) => ({
      x: left + p.x * this.width,
      y: top + p.y * this.height,
    });

    const outer = data.outer.map(scalePoint);
    // `inner` may be: null, one polygon, or (for '8') an array of polygons.
    // Normalize to an array of polygons either way.
    let inners = [];
    if (Array.isArray(data.inner) && data.inner.length > 0) {
      inners = Array.isArray(data.inner[0])
        ? data.inner.map((hole) => hole.map(scalePoint)) // array of polygons
        : [data.inner.map(scalePoint)];                  // single polygon
    }
    return { outer, inners };
  }

  /**
   * SIDE-AWARENESS filter. GameScreen calls this with a collision result
   * before resolving it. Rules:
   *  - Inner-hole collisions are ALWAYS accepted (the bowl mechanic).
   *  - Outer collisions are accepted only if the surface normal does not
   *    point away from the court — i.e. the ball touched the facing side,
   *    the top, or the bottom of the digit, not its back.
   */
  acceptCollision(result) {
    if (result.surface === 'inner') return true;
    // For a LEFT paddle the court is to the RIGHT, so a back-side hit has a
    // normal pointing LEFT (negative x). Mirror logic for the right paddle.
    // The small -0.1 tolerance keeps top/bottom edges (normal.x ≈ 0) live.
    const BACKSIDE_TOLERANCE = -0.1;
    return this.side === 'left'
      ? result.normal.x > BACKSIDE_TOLERANCE
      : -result.normal.x > BACKSIDE_TOLERANCE;
  }

  /**
   * Increment score → digit evolution animation (dissolve, burst, reform).
   * If the new score reaches CONFIG.pointsToWin, play the X win animation
   * instead and fire 'roundWon' when it completes.
   */
  incrementScore() {
    this.score += 1;
    if (this.score >= CONFIG.pointsToWin) {
      this.animPhase = ANIM.WIN_SHATTER;
      this.animClock = 0;
      // Heavy shatter burst — the digit "explodes into particles".
      const SHATTER_PARTICLES = 60;
      this.burst.spawn(this.x, this.y, {
        count: SHATTER_PARTICLES, color: this.glowColor, speed: 6, life: 50, size: 0.6,
      });
    } else {
      this.animPhase = ANIM.DISSOLVE;
      this.animClock = 0;
      this._pendingDigit = String(this.score);
      const EVOLVE_PARTICLES = 22;
      this.burst.spawn(this.x, this.y, {
        count: EVOLVE_PARTICLES, color: this.glowColor, speed: 3.5, life: 35, size: 0.45,
      });
    }
  }

  /** Hard reset for a new level/round. */
  resetScore() {
    this.score = 0;
    this.animPhase = ANIM.IDLE;
    this.text.text = '0';
    this.text.alpha = 1;
    this.text.scale.set(1);
  }

  /** Per-frame: advance animations and sync transforms. */
  update(delta) {
    this.updateTransform();
    this.burst.update(delta);

    if (this.animPhase === ANIM.IDLE) return;
    this.animClock += delta;

    switch (this.animPhase) {
      case ANIM.DISSOLVE: {
        // Digit fades and slightly inflates as it "dissolves".
        const t = Math.min(this.animClock / DISSOLVE_FRAMES, 1);
        this.text.alpha = 1 - t;
        this.text.scale.set(1 + t * 0.25);
        if (t >= 1) {
          this.text.text = this._pendingDigit; // swap glyph while invisible
          this.animPhase = ANIM.REFORM;
          this.animClock = 0;
        }
        break;
      }
      case ANIM.REFORM: {
        // New digit condenses in from slightly oversized + transparent.
        const t = Math.min(this.animClock / REFORM_FRAMES, 1);
        this.text.alpha = t;
        this.text.scale.set(1.25 - t * 0.25);
        if (t >= 1) {
          this.text.alpha = 1;
          this.text.scale.set(1);
          this.animPhase = ANIM.IDLE;
        }
        break;
      }
      case ANIM.WIN_SHATTER: {
        // Old digit blows apart: rapid fade + expansion.
        const t = Math.min(this.animClock / WIN_SHATTER_FRAMES, 1);
        this.text.alpha = 1 - t;
        this.text.scale.set(1 + t * 0.6);
        if (t >= 1) {
          this.text.text = 'X'; // the victory Roman numeral
          this.animPhase = ANIM.WIN_ASSEMBLE;
          this.animClock = 0;
        }
        break;
      }
      case ANIM.WIN_ASSEMBLE: {
        // X assembles with a bloom flash: overshoot-scale in, glow spike.
        const t = Math.min(this.animClock / WIN_ASSEMBLE_FRAMES, 1);
        this.text.alpha = t;
        // Ease-out with a small overshoot for the "bloom" pop.
        const ease = 1 + Math.sin(t * Math.PI) * 0.3;
        this.text.scale.set(ease);
        if (this.glowFilter) {
          // Glow spikes mid-animation, settles back to standard strength 2.
          this.glowFilter.outerStrength = 2 + Math.sin(t * Math.PI) * 6;
        }
        if (t >= 1) {
          this.text.alpha = 1;
          this.text.scale.set(1);
          if (this.glowFilter) this.glowFilter.outerStrength = 2;
          this.animPhase = ANIM.IDLE;
          // Round is officially over — tell whoever is listening.
          if (this._onRoundWon) this._onRoundWon(this);
        }
        break;
      }
    }
  }

  destroy() {
    this.burst.destroy();
    this.container.destroy({ children: true });
  }
}
