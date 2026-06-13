// TerminusWorld.js
// World 5: TERMINUS — "The system is failing. Finish the game anyway."
//
// The visual language is decay: gold (0xffd966) wireframes that stutter,
// horizontal glitch bars that tear across the screen, and a court that
// flickers (via the courtFlickerAmount hook consumed by GameBoard).
// At intensity 1.0 the whole place feels like a CRT about to give up.
//
// Gameplay hooks this world exposes:
//   - courtFlickerAmount: GameBoard reads this to jitter court-line alpha.
//   - ballTrailStyle 'shard': the ball leaves angular debris, not soft orbs.
//   - onPaddleHit(): gold shard burst at the contact point.
//   - onScore(): a brief full-screen RGB-split glitch flash.

import { CONFIG } from '../../config.js';
import { BaseWorld } from './BaseWorld.js';
import { randRange, randSign } from '../utils/MathUtils.js';

// Palette — failing-system gold with dim rust accents.
const GOLD = 0xffd966;
const RUST = 0x8a5a20;
const GHOST = 0x3a3320; // barely-there background tone

export class TerminusWorld extends BaseWorld {
  init() {
    // Tell the rest of the game how broken things are here.
    this.courtFlickerAmount = this.intensity;       // GameBoard consumes this
    this.ballTrailStyle = 'shard';                  // Ball consumes this

    // --- Decaying wireframe grid -----------------------------------------
    // A sparse grid of gold rectangles, some of which randomly "die"
    // (vanish) and resurrect. Density scales with intensity.
    this.cells = [];
    const COLS = 8;
    const ROWS = 5;
    const cellW = CONFIG.width / COLS;
    const cellH = CONFIG.height / ROWS;
    // At intensity 0.2 only ~30% of cells exist; at 1.0, ~80%.
    const cellChance = 0.3 + this.intensity * 0.5;
    for (let cx = 0; cx < COLS; cx++) {
      for (let cy = 0; cy < ROWS; cy++) {
        if (Math.random() > cellChance) continue;
        const g = new PIXI.Graphics();
        const inset = 8; // gap between cells so the grid reads as separate panels
        g.lineStyle(1, Math.random() < 0.8 ? GHOST : RUST, 0.5);
        g.drawRect(inset, inset, cellW - inset * 2, cellH - inset * 2);
        g.x = cx * cellW;
        g.y = cy * cellH;
        g.alpha = randRange(0.2, 0.6);
        this.container.addChild(g);
        this.cells.push({
          g,
          baseAlpha: g.alpha,
          deadTimer: 0, // counts down while the cell is "dead" (invisible)
        });
      }
    }

    // --- Glitch bars -------------------------------------------------------
    // Thin horizontal rectangles that flash into existence, tear sideways
    // for a few frames, then vanish. Count and frequency scale with
    // intensity. Pre-allocate a pool so update() never allocates.
    this.glitchBars = [];
    const BAR_POOL = Math.round(2 + this.intensity * 6); // 2..8 bars
    for (let i = 0; i < BAR_POOL; i++) {
      const g = new PIXI.Graphics();
      g.visible = false;
      this.container.addChild(g);
      this.glitchBars.push({ g, life: 0, vx: 0 });
    }

    // --- Score-glitch overlay -----------------------------------------------
    // Two full-screen tinted rectangles offset in opposite directions to
    // fake an RGB-split. Hidden until onScore() fires.
    this.glitchOverlay = new PIXI.Container();
    this.glitchOverlay.visible = false;
    const makeSheet = (color) => {
      const s = new PIXI.Graphics();
      s.beginFill(color, 0.10);
      s.drawRect(0, 0, CONFIG.width, CONFIG.height);
      s.endFill();
      s.blendMode = PIXI.BLEND_MODES.ADD;
      this.glitchOverlay.addChild(s);
      return s;
    };
    this.redSheet = makeSheet(0xff0000);
    this.cyanSheet = makeSheet(0x00ffff);
    this.container.addChild(this.glitchOverlay);
    this.scoreGlitchTimer = 0;

    // Shard particles for onPaddleHit — simple Graphics pool.
    this.shards = [];

    // Bloom is restrained here; the look is dying light, not radiance.
    this.applyBloom(0.3, 0.9);
  }

  update(delta) {
    this.t += delta * this.speedScale;

    // Cells randomly die and come back — the system failing in real time.
    // Death probability scales with intensity.
    const DEATH_CHANCE = 0.002 * (0.5 + this.intensity);
    const DEAD_FRAMES_MIN = 20;
    const DEAD_FRAMES_MAX = 90;
    for (const cell of this.cells) {
      if (cell.deadTimer > 0) {
        cell.deadTimer -= delta;
        if (cell.deadTimer <= 0) cell.g.alpha = cell.baseAlpha; // resurrect
      } else if (Math.random() < DEATH_CHANCE) {
        cell.deadTimer = randRange(DEAD_FRAMES_MIN, DEAD_FRAMES_MAX);
        cell.g.alpha = 0;
      } else {
        // Subtle breathing so live cells never look static.
        cell.g.alpha = cell.baseAlpha * (0.85 + 0.15 * Math.sin(this.t * 0.05 + cell.g.x));
      }
    }

    // Spawn glitch bars probabilistically from the pool.
    const BAR_SPAWN_CHANCE = 0.01 + this.intensity * 0.04; // per frame
    for (const bar of this.glitchBars) {
      if (bar.life > 0) {
        bar.life -= delta;
        bar.g.x += bar.vx * delta;
        bar.g.alpha = Math.min(1, bar.life / 6); // quick fade at end of life
        if (bar.life <= 0) bar.g.visible = false;
      } else if (Math.random() < BAR_SPAWN_CHANCE) {
        const BAR_LIFE = randRange(4, 14); // frames — glitches are brief
        bar.life = BAR_LIFE;
        bar.vx = randSign() * randRange(6, 20); // horizontal tear speed
        const h = randRange(2, 8 + this.intensity * 10);
        bar.g.clear();
        bar.g.beginFill(Math.random() < 0.7 ? GOLD : 0xffffff, 0.25);
        bar.g.drawRect(0, 0, CONFIG.width, h);
        bar.g.endFill();
        bar.g.blendMode = PIXI.BLEND_MODES.ADD;
        bar.g.x = 0;
        bar.g.y = randRange(0, CONFIG.height);
        bar.g.visible = true;
      }
    }

    // Animate the score-glitch RGB split, if running.
    if (this.scoreGlitchTimer > 0) {
      this.scoreGlitchTimer -= delta;
      const offset = this.scoreGlitchTimer; // shrinks as the effect dies
      this.redSheet.x = offset;
      this.cyanSheet.x = -offset;
      this.glitchOverlay.visible = this.scoreGlitchTimer > 0;
    }

    // Drift + fade hit shards.
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.g.x += s.vx * delta;
      s.g.y += s.vy * delta;
      s.g.rotation += s.vr * delta;
      s.life -= delta;
      s.g.alpha = Math.max(0, s.life / s.maxLife);
      if (s.life <= 0) {
        s.g.destroy();
        this.shards.splice(i, 1);
      }
    }
  }

  /** Gold shards burst from paddle contact — Terminus flavor. */
  onPaddleHit(x, y) {
    const SHARD_COUNT = 6;
    const SHARD_LIFE = 25; // frames
    for (let i = 0; i < SHARD_COUNT; i++) {
      const g = new PIXI.Graphics();
      // Angular triangle shard, not a soft circle.
      const size = randRange(3, 8);
      g.beginFill(GOLD, 0.9);
      g.moveTo(0, -size);
      g.lineTo(size * 0.7, size);
      g.lineTo(-size * 0.7, size);
      g.closePath();
      g.endFill();
      g.blendMode = PIXI.BLEND_MODES.ADD;
      g.x = x;
      g.y = y;
      this.container.addChild(g);
      this.shards.push({
        g,
        vx: randRange(-4, 4),
        vy: randRange(-4, 4),
        vr: randRange(-0.3, 0.3),
        life: SHARD_LIFE,
        maxLife: SHARD_LIFE,
      });
    }
  }

  /** Full-screen RGB-split flash when a point lands. */
  onScore() {
    const GLITCH_FRAMES = 10;
    this.scoreGlitchTimer = GLITCH_FRAMES;
    this.glitchOverlay.visible = true;
  }
}
