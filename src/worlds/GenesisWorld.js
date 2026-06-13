// GenesisWorld.js — WORLD 1: GENESIS
// Aesthetic: Rez Area 1–2. Dark void. White/cyan wireframe geometry drifting
// slowly. The tutorial world — sparse, clean, hypnotic.
//
// Layers (back to front):
//   1. A faint grid of dots, slowly scrolling downward.
//   2. Thin horizontal scan lines at very low opacity.
//   3. Drifting wireframe polygons (triangles, squares, hexagons) with a
//      subtle brightness pulse that grows with intensity.

import { CONFIG } from '../../config.js';
import { BaseWorld } from './BaseWorld.js';
import { randRange, TWO_PI, lerp } from '../utils/MathUtils.js';

// Palette: white, ice blue, dim cyan.
const PALETTE = [0xffffff, 0x00f0ff, 0x3a9aa8];

// Density/styling constants for this world.
const DOT_SPACING = 64;        // px between grid dots
const DOT_RADIUS = 1.5;
const DOT_ALPHA = 0.10;
const SCANLINE_SPACING = 6;    // px between horizontal scan lines
const SCANLINE_ALPHA = 0.03;
const MIN_POLYGONS = 5;        // polygon count at intensity 0
const MAX_POLYGONS = 16;       // polygon count at intensity 1
const POLY_LINE_WIDTH = 2;

export class GenesisWorld extends BaseWorld {
  init() {
    // --- Dot grid (one Graphics, redrawn each frame for the scroll). ---
    this.dotGrid = new PIXI.Graphics();
    this.dotGrid.blendMode = PIXI.BLEND_MODES.ADD;
    this.container.addChild(this.dotGrid);
    this.dotScroll = 0; // vertical scroll offset, wraps at DOT_SPACING

    // --- Scan lines (static, drawn once). ---
    const scan = new PIXI.Graphics();
    scan.blendMode = PIXI.BLEND_MODES.ADD;
    for (let y = 0; y < CONFIG.height; y += SCANLINE_SPACING) {
      scan.lineStyle(1, 0xffffff, SCANLINE_ALPHA);
      scan.moveTo(0, y);
      scan.lineTo(CONFIG.width, y);
    }
    this.container.addChild(scan);

    // --- Wireframe polygons. ---
    // Each is its own Graphics so it can rotate/drift independently.
    this.polys = [];
    const count = Math.round(lerp(MIN_POLYGONS, MAX_POLYGONS, this.intensity));
    const SIDE_OPTIONS = [3, 4, 6]; // triangles, squares, hexagons
    for (let i = 0; i < count; i++) {
      const sides = SIDE_OPTIONS[i % SIDE_OPTIONS.length];
      const radius = randRange(30, 110);
      const g = new PIXI.Graphics();
      g.blendMode = PIXI.BLEND_MODES.ADD;
      const color = PALETTE[i % PALETTE.length];
      // Draw a regular polygon outline centered on the Graphics origin.
      g.lineStyle(POLY_LINE_WIDTH, color, 1);
      for (let s = 0; s <= sides; s++) {
        const a = (TWO_PI * s) / sides;
        const px = Math.cos(a) * radius;
        const py = Math.sin(a) * radius;
        if (s === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.x = randRange(0, CONFIG.width);
      g.y = randRange(0, CONFIG.height);
      g.alpha = randRange(0.10, 0.28); // "outline only... white with low alpha"
      this.container.addChild(g);
      this.polys.push({
        g,
        // Drift velocity scales with intensity ("faster drift").
        vx: randRange(-0.3, 0.3) * (0.5 + this.intensity),
        vy: randRange(-0.2, 0.2) * (0.5 + this.intensity),
        spin: randRange(-0.003, 0.003),
        baseAlpha: g.alpha,
        pulsePhase: randRange(0, TWO_PI), // desync the brightness waves
      });
    }

    // Bloom: "Minimal bloom at intensity 0.2, moderate at 1.0."
    this.applyBloom(0.4, 1.2);
  }

  update(delta) {
    this.t += delta * this.speedScale;

    // Scroll the dot grid downward, wrapping seamlessly each DOT_SPACING px.
    const DOT_SCROLL_SPEED = 0.25;
    this.dotScroll = (this.dotScroll + DOT_SCROLL_SPEED * delta * this.speedScale)
      % DOT_SPACING;
    const g = this.dotGrid;
    g.clear();
    g.beginFill(0x00f0ff, DOT_ALPHA);
    for (let y = -DOT_SPACING; y < CONFIG.height + DOT_SPACING; y += DOT_SPACING) {
      for (let x = 0; x < CONFIG.width; x += DOT_SPACING) {
        g.drawCircle(x, y + this.dotScroll, DOT_RADIUS);
      }
    }
    g.endFill();

    // Drift + pulse the polygons; wrap them around screen edges.
    const WRAP_MARGIN = 150; // off-screen distance before wrapping
    for (const p of this.polys) {
      p.g.x += p.vx * delta * this.speedScale;
      p.g.y += p.vy * delta * this.speedScale;
      p.g.rotation += p.spin * delta * this.speedScale;
      if (p.g.x < -WRAP_MARGIN) p.g.x = CONFIG.width + WRAP_MARGIN;
      if (p.g.x > CONFIG.width + WRAP_MARGIN) p.g.x = -WRAP_MARGIN;
      if (p.g.y < -WRAP_MARGIN) p.g.y = CONFIG.height + WRAP_MARGIN;
      if (p.g.y > CONFIG.height + WRAP_MARGIN) p.g.y = -WRAP_MARGIN;
      // Brightness wave — stronger at higher intensity.
      const PULSE_SPEED = 0.04;
      const pulse = Math.sin(this.t * PULSE_SPEED + p.pulsePhase);
      p.g.alpha = p.baseAlpha * (1 + pulse * 0.4 * this.intensity);
    }
  }
}
