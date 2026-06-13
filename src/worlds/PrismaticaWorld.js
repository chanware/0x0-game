// PrismaticaWorld.js — WORLD 4: PRISMATICA
// Aesthetic: shifting gradient color fields. Massive overlapping gradient
// blobs morphing slowly — Tetris Worlds' abstract levels energy. Nothing is
// flat; every element is a live gradient.
//
// IMPLEMENTATION NOTE on "radial gradients": PIXI.Graphics has no native
// radial-gradient fill, so each blob is a stack of concentric circles whose
// alpha falls off toward the rim — visually identical to a radial gradient
// once additive blending and bloom smear them together, and far cheaper
// than generating canvas gradient textures every frame. Color cycling is
// done by tinting the whole blob container, so the rings never need redraws.

import { CONFIG } from '../../config.js';
import { BaseWorld } from './BaseWorld.js';
import { randRange, TWO_PI, lerp } from '../utils/MathUtils.js';
import { hslToHex } from '../utils/ColorUtils.js';

const MIN_BLOBS = 5;
const MAX_BLOBS = 12;
const GRADIENT_RINGS = 6;     // concentric circles approximating the gradient
const STROBE_CHANCE = 0.004;  // per-frame chance of a brief pulse (×intensity)
const STROBE_FRAMES = 6;      // how long a strobe pulse lasts

export class PrismaticaWorld extends BaseWorld {
  init() {
    this.blobs = [];
    const count = Math.round(lerp(MIN_BLOBS, MAX_BLOBS, this.intensity));
    for (let i = 0; i < count; i++) {
      const g = new PIXI.Graphics();
      g.blendMode = PIXI.BLEND_MODES.ADD;
      const baseR = randRange(140, 320);
      // Draw the gradient stack in WHITE; the live color comes from .tint,
      // which is how we hue-rotate without redrawing geometry.
      for (let r = GRADIENT_RINGS; r >= 1; r--) {
        const ringAlpha = 0.06 * (1 - r / (GRADIENT_RINGS + 1));
        g.beginFill(0xffffff, ringAlpha);
        g.drawCircle(0, 0, (baseR * r) / GRADIENT_RINGS);
        g.endFill();
      }
      g.x = randRange(0, CONFIG.width);
      g.y = randRange(0, CONFIG.height);
      this.container.addChild(g);
      this.blobs.push({
        g,
        hue: randRange(0, 360),
        // Hue rotation speed grows with intensity ("faster hue rotation").
        hueSpeed: randRange(0.2, 0.6) * (0.5 + this.intensity),
        vx: randRange(-0.15, 0.15),
        vy: randRange(-0.1, 0.1),
        breathPhase: randRange(0, TWO_PI),
      });
    }

    this.strobeTimer = 0;       // counts down an active strobe pulse
    this.strobeOverlay = new PIXI.Graphics();
    this.strobeOverlay.blendMode = PIXI.BLEND_MODES.ADD;
    this.container.addChild(this.strobeOverlay);

    // "ColorMatrixFilter for saturation boost. Everything is oversaturated
    // intentionally." Stacked alongside the world bloom.
    const filters = [];
    if (PIXI.ColorMatrixFilter) { // core PIXI, but guarded like all filters
      const satFilter = new PIXI.ColorMatrixFilter();
      // Saturation boost scales with intensity: +30% → +80%.
      satFilter.saturate(0.3 + 0.5 * this.intensity, false);
      filters.push(satFilter);
    }
    if (PIXI.filters && PIXI.filters.AdvancedBloomFilter) {
      filters.push(new PIXI.filters.AdvancedBloomFilter({
        threshold: 0.25,
        bloomScale: 0.8 + 1.2 * this.intensity,
      }));
    }
    this.container.filters = filters;
  }

  /**
   * Live gradient color for the paddles. GameScreen polls this each frame
   * (only in this world) so "the number paddles themselves gain a gradient
   * color fill" — implemented as the paddle glow/stroke continuously hue-
   * cycling, offset per side so the two paddles never match exactly.
   * @param {'left'|'right'} side
   */
  getPaddleColor(side) {
    const HUE_OFFSET_RIGHT = 120; // degrees between the two paddles' hues
    const hue = this.t * 0.8 + (side === 'right' ? HUE_OFFSET_RIGHT : 0);
    return hslToHex(hue, 1, 0.65);
  }

  update(delta) {
    this.t += delta * this.speedScale;
    const move = delta * this.speedScale;

    for (const b of this.blobs) {
      // Hue rotation via tint — the heart of this world.
      b.hue = (b.hue + b.hueSpeed * move) % 360;
      b.g.tint = hslToHex(b.hue, 1, 0.6);
      // Drift + wrap.
      b.g.x += b.vx * move;
      b.g.y += b.vy * move;
      const M = 350; // wrap margin (blobs are huge)
      if (b.g.x < -M) b.g.x = CONFIG.width + M;
      if (b.g.x > CONFIG.width + M) b.g.x = -M;
      if (b.g.y < -M) b.g.y = CONFIG.height + M;
      if (b.g.y > CONFIG.height + M) b.g.y = -M;
      // Gentle size breathing so the fields feel alive.
      const BREATH_SPEED = 0.008;
      b.g.scale.set(1 + Math.sin(this.t * BREATH_SPEED + b.breathPhase) * 0.08);
    }

    // Brief strobing pulses at higher intensity: a full-screen additive
    // wash that pops in and decays over STROBE_FRAMES.
    if (this.strobeTimer > 0) {
      this.strobeTimer -= delta;
      const t = Math.max(this.strobeTimer / STROBE_FRAMES, 0);
      this.strobeOverlay.clear();
      this.strobeOverlay.beginFill(hslToHex(this.t * 2, 1, 0.5), 0.12 * t);
      this.strobeOverlay.drawRect(0, 0, CONFIG.width, CONFIG.height);
      this.strobeOverlay.endFill();
    } else {
      this.strobeOverlay.clear();
      if (Math.random() < STROBE_CHANCE * this.intensity) {
        this.strobeTimer = STROBE_FRAMES;
      }
    }
  }
}
