// ArcadiaWorld.js — WORLD 2: ARCADIA
// Aesthetic: 80s arcade cabinet art as a living wallpaper. Dense overlapping
// neon geometry — hexagons, triangles, rings — all outlined, pulsing with
// additive color so intersections burn toward hot white.
//
// Layers:
//   1. Breathing rings + hexagons: rotate slowly, scale in/out like lungs.
//   2. Diagonal light streaks crossing the screen.
// Everything blooms harder than any other world.

import { CONFIG } from '../../config.js';
import { BaseWorld } from './BaseWorld.js';
import { randRange, TWO_PI, lerp } from '../utils/MathUtils.js';

// Palette: hot pink, electric blue, yellow-green.
const PALETTE = [0xff00aa, 0x0044ff, 0xaaff00];

const MIN_SHAPES = 8;        // shape count at intensity 0
const MAX_SHAPES = 26;       // shape count at intensity 1
const SHAPE_LINE_WIDTH = 3;
const STREAK_COUNT_MIN = 2;
const STREAK_COUNT_MAX = 6;
const STREAK_LENGTH = 500;   // px length of each diagonal streak
const HEX_SIDES = 6;

export class ArcadiaWorld extends BaseWorld {
  init() {
    // --- Breathing neon shapes (rings + hexagons + triangles). ---
    this.shapes = [];
    const count = Math.round(lerp(MIN_SHAPES, MAX_SHAPES, this.intensity));
    for (let i = 0; i < count; i++) {
      const g = new PIXI.Graphics();
      g.blendMode = PIXI.BLEND_MODES.ADD; // hot white at intersections
      const color = PALETTE[i % PALETTE.length];
      const radius = randRange(40, 180);
      // Alternate ring / hexagon / triangle for variety.
      const kind = i % 3;
      g.lineStyle(SHAPE_LINE_WIDTH, color, 1);
      if (kind === 0) {
        g.drawCircle(0, 0, radius); // ring
      } else {
        const sides = kind === 1 ? HEX_SIDES : 3;
        for (let s = 0; s <= sides; s++) {
          const a = (TWO_PI * s) / sides;
          const px = Math.cos(a) * radius;
          const py = Math.sin(a) * radius;
          if (s === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
      }
      g.x = randRange(0, CONFIG.width);
      g.y = randRange(0, CONFIG.height);
      // Saturation/visibility grows with intensity ("colors saturate").
      g.alpha = randRange(0.12, 0.22) * (0.6 + this.intensity * 0.8);
      this.container.addChild(g);
      this.shapes.push({
        g,
        spin: randRange(-0.004, 0.004),
        breathPhase: randRange(0, TWO_PI),
        breathSpeed: randRange(0.01, 0.025),
        breathDepth: randRange(0.08, 0.22), // how much it scales in/out
      });
    }

    // --- Diagonal light streaks. ---
    // Each streak is a thin gradient-ish line that travels corner-to-corner.
    this.streaks = [];
    const streakCount = Math.round(
      lerp(STREAK_COUNT_MIN, STREAK_COUNT_MAX, this.intensity)
    );
    for (let i = 0; i < streakCount; i++) {
      const g = new PIXI.Graphics();
      g.blendMode = PIXI.BLEND_MODES.ADD;
      const color = PALETTE[i % PALETTE.length];
      // A 45° line segment; we move the whole Graphics across the screen.
      g.lineStyle(2, color, 0.35);
      g.moveTo(0, 0);
      g.lineTo(STREAK_LENGTH, STREAK_LENGTH);
      this.container.addChild(g);
      this.streaks.push({
        g,
        speed: randRange(0.4, 1.0),
        // Stagger starting progress so they don't march in lockstep.
        progress: randRange(0, 1),
      });
      this.resetStreak(this.streaks[i]);
    }

    // Bloom "cranked higher than any other world".
    this.applyBloom(1.2, 2.6);
  }

  /** Place a streak at a random start point above/left of the screen. */
  resetStreak(s) {
    // Travel path: enters from the top-left band, exits bottom-right.
    s.g.x = randRange(-CONFIG.width, CONFIG.width * 0.5) - STREAK_LENGTH;
    s.g.y = -STREAK_LENGTH;
  }

  update(delta) {
    this.t += delta * this.speedScale;

    // Breathe + rotate the shapes.
    for (const s of this.shapes) {
      s.g.rotation += s.spin * delta * this.speedScale;
      const breath = Math.sin(this.t * s.breathSpeed + s.breathPhase);
      s.g.scale.set(1 + breath * s.breathDepth);
    }

    // Drive the streaks down-right; respawn once fully off screen.
    for (const s of this.streaks) {
      const v = s.speed * delta * this.speedScale;
      s.g.x += v;
      s.g.y += v;
      if (s.g.x > CONFIG.width + STREAK_LENGTH || s.g.y > CONFIG.height + STREAK_LENGTH) {
        this.resetStreak(s);
      }
    }
  }
}
