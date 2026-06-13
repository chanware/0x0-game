// VoidspaceWorld.js — WORLD 3: VOIDSPACE
// Aesthetic: deep space. Vast and lonely. Calm but eerie.
//
// Layers:
//   1. Soft nebula blobs — huge, very low alpha, slowly "morphing" via
//      alpha/scale oscillation.
//   2. Three star layers at different parallax scroll speeds (near = fast).
//   3. Occasional slow irregular asteroid polygons drifting across.
//
// Gameplay hooks set by this world (GameScreen consumes them):
//   - gravityDrift  → subtle downward pull on the ball (levels 2–3)
//   - ballTrailStyle 'comet' → long tapered white streak

import { CONFIG } from '../../config.js';
import { BaseWorld } from './BaseWorld.js';
import { randRange, TWO_PI, lerp } from '../utils/MathUtils.js';

// Palette: deep purple, teal, crimson accent. Very dark overall.
const NEBULA_COLORS = [0x2a0050, 0x003344, 0x440011];

const STAR_LAYERS = [
  // {count, speed, radius, alpha} — far → near. Near stars: bigger, faster.
  { count: 70, speed: 0.10, radius: 1.0, alpha: 0.35 },
  { count: 45, speed: 0.25, radius: 1.6, alpha: 0.55 },
  { count: 25, speed: 0.55, radius: 2.4, alpha: 0.85 },
];
const NEBULA_COUNT = 4;
const ASTEROID_MAX = 3;          // simultaneous asteroids at intensity 1
const ASTEROID_SPAWN_CHANCE = 0.002; // per frame, scaled by intensity

export class VoidspaceWorld extends BaseWorld {
  /**
   * @param {object} levelConfig the full level entry, so we can read the
   *                             optional gravityDrift value.
   */
  constructor(app, intensity, levelConfig = {}) {
    super(app, intensity);
    // gravityDrift defaults to 0 (level 1 keeps straight-line physics).
    this.gravityDrift = levelConfig.gravityDrift || 0;
    this.ballTrailStyle = 'comet';
  }

  init() {
    // --- Nebulae (behind everything). ---
    // Approximated as stacked concentric circles fading outward — cheap and
    // convincing at very low alpha. "Morphing" = slow alpha + scale waves.
    this.nebulae = [];
    for (let i = 0; i < NEBULA_COUNT; i++) {
      const g = new PIXI.Graphics();
      g.blendMode = PIXI.BLEND_MODES.ADD;
      const color = NEBULA_COLORS[i % NEBULA_COLORS.length];
      const baseR = randRange(180, 360);
      const RINGS = 5; // concentric fade rings per blob
      for (let r = RINGS; r >= 1; r--) {
        g.beginFill(color, 0.05 * (1 - r / (RINGS + 1)));
        g.drawCircle(0, 0, (baseR * r) / RINGS);
        g.endFill();
      }
      g.x = randRange(0, CONFIG.width);
      g.y = randRange(0, CONFIG.height);
      this.container.addChild(g);
      this.nebulae.push({
        g,
        phase: randRange(0, TWO_PI),
        morphSpeed: randRange(0.004, 0.01),
        driftX: randRange(-0.05, 0.05),
      });
    }

    // --- Star layers. One Graphics per layer, redrawn each frame. ---
    // Star positions live in plain arrays; the parallax scroll moves them
    // leftward (a slow sideways glide past a starfield).
    this.starLayers = STAR_LAYERS.map((layer) => {
      const gfx = new PIXI.Graphics();
      gfx.blendMode = PIXI.BLEND_MODES.ADD;
      this.container.addChild(gfx);
      const stars = [];
      // Star count rises slightly with intensity (denser space later).
      const count = Math.round(layer.count * (0.8 + this.intensity * 0.4));
      for (let i = 0; i < count; i++) {
        stars.push({
          x: randRange(0, CONFIG.width),
          y: randRange(0, CONFIG.height),
          // "Isolated color pops on bright stars only": a few near-layer
          // stars get a faint teal/purple tint instead of white.
          color: layer.radius > 2 && Math.random() < 0.2
            ? (Math.random() < 0.5 ? 0x66ffee : 0xbb88ff)
            : 0xffffff,
          twinklePhase: randRange(0, TWO_PI),
        });
      }
      return { ...layer, gfx, stars };
    });

    // --- Asteroids: spawned lazily during update. ---
    this.asteroids = [];

    // Glow: "desaturated, faint" — the weakest bloom of the five worlds.
    this.applyBloom(0.2, 0.7);
  }

  /** Build one irregular polygon asteroid drifting across the screen. */
  spawnAsteroid() {
    const g = new PIXI.Graphics();
    const VERTS = 8;             // jagged enough to read as a rock
    const baseR = randRange(20, 55);
    g.lineStyle(2, 0x8899aa, 0.25); // faint outline only
    for (let i = 0; i <= VERTS; i++) {
      const a = (TWO_PI * i) / VERTS;
      // Irregularity: each vertex radius jitters ±35%.
      const r = baseR * randRange(0.65, 1.35);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    // Enter from the right edge, drift left.
    g.x = CONFIG.width + baseR * 2;
    g.y = randRange(0, CONFIG.height);
    this.container.addChild(g);
    this.asteroids.push({
      g,
      vx: -randRange(0.15, 0.4),
      spin: randRange(-0.002, 0.002),
      radius: baseR,
    });
  }

  update(delta) {
    this.t += delta * this.speedScale;
    const move = delta * this.speedScale;

    // Nebula morphing: alpha + scale slow-breathe, tiny horizontal drift.
    for (const n of this.nebulae) {
      const wave = Math.sin(this.t * n.morphSpeed + n.phase);
      n.g.alpha = 0.7 + wave * 0.3;
      n.g.scale.set(1 + wave * 0.06);
      n.g.x += n.driftX * move;
      // Wrap nebulae horizontally so the void never empties out.
      if (n.g.x < -400) n.g.x = CONFIG.width + 400;
      if (n.g.x > CONFIG.width + 400) n.g.x = -400;
    }

    // Stars: scroll left at the layer's parallax speed, wrap, twinkle.
    for (const layer of this.starLayers) {
      const g = layer.gfx;
      g.clear();
      for (const s of layer.stars) {
        s.x -= layer.speed * move;
        if (s.x < 0) {
          s.x = CONFIG.width;            // wrap to the right edge
          s.y = randRange(0, CONFIG.height); // fresh row so wrapping isn't obvious
        }
        const TWINKLE_SPEED = 0.05;
        const twinkle = 0.75 + 0.25 * Math.sin(this.t * TWINKLE_SPEED + s.twinklePhase);
        g.beginFill(s.color, layer.alpha * twinkle);
        g.drawCircle(s.x, s.y, layer.radius);
        g.endFill();
      }
    }

    // Asteroids: spawn occasionally (more at high intensity), drift, cull.
    const maxAsteroids = Math.ceil(ASTEROID_MAX * (0.4 + this.intensity * 0.6));
    if (
      this.asteroids.length < maxAsteroids &&
      Math.random() < ASTEROID_SPAWN_CHANCE * (0.5 + this.intensity)
    ) {
      this.spawnAsteroid();
    }
    for (let i = this.asteroids.length - 1; i >= 0; i--) {
      const a = this.asteroids[i];
      a.g.x += a.vx * move;
      a.g.rotation += a.spin * move;
      if (a.g.x < -a.radius * 3) { // fully off the left edge → remove
        this.container.removeChild(a.g);
        a.g.destroy();
        this.asteroids.splice(i, 1);
      }
    }
  }
}
