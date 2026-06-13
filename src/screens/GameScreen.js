// GameScreen.js
// The conductor. Owns one level of play: the world background, the board,
// two digit paddles, the ball, input, AI, collision resolution, scoring,
// and the lives/level/world progression rules.
//
// PROGRESSION RULES (campaign follows Player 1):
//   - P1 reaches pointsToWin → level cleared → next level, or next world,
//     or the WinScreen after world 5 level 3.
//   - Opponent reaches pointsToWin → P1 loses a life → retry the SAME
//     level, or GameOverScreen at 0 lives.
//
// LAYERING (back to front): world container → board → paddles+ball layer →
// overlay layer (transitions / pause).

import { CONFIG } from '../../config.js';
import { Ball } from '../game/Ball.js';
import { Paddle } from '../game/Paddle.js';
import { GameBoard } from '../game/GameBoard.js';
import { ModeManager } from '../game/ModeManager.js';
import { ballVsPaddleHitbox } from '../game/CollisionSystem.js';
import { vecReflect } from '../utils/MathUtils.js';
import { WorldManager } from '../worlds/WorldManager.js';
import { SimpleAI } from '../ai/SimpleAI.js';
import { AudioManager } from '../audio.js';
import { SaveState } from '../saveState.js';
import { LevelTransition } from './LevelTransition.js';
import { PauseScreen } from './PauseScreen.js';
import { keyMatches } from '../utils/UiHelpers.js';

// After a paddle hit, ignore further hits against the SAME paddle for this
// many frames. Prevents the ball "buzzing" along a concave digit edge and
// re-colliding every frame.
const HIT_COOLDOWN_FRAMES = 6;

// Delay between a goal and the next serve, so the score animation reads.
const SERVE_DELAY_FRAMES = 70;

export class GameScreen {
  /** @param {object} params { worldIndex, levelIndex, lives } */
  constructor(app, manager, params) {
    this.app = app;
    this.manager = manager;
    this.worldIndex = params.worldIndex;
    this.levelIndex = params.levelIndex;
    this.lives = params.lives;

    this.container = new PIXI.Container();
    this.paused = false;
    this.roundOver = false;   // true once someone hits pointsToWin
    this.serveTimer = 0;      // counts down to the next serve
    this.pendingServeDir = 0; // -1 toward left paddle, +1 toward right
    this.transition = null;   // active LevelTransition overlay, if any
    this.pauseOverlay = null;

    this.levelConfig = WorldManager.getLevelConfig(this.worldIndex, this.levelIndex);
    this.worldConfig = WorldManager.getWorldConfig(this.worldIndex);

    // --- Build the scene, back to front -----------------------------------
    this.world = WorldManager.createWorld(app, this.worldIndex, this.levelIndex);
    this.container.addChild(this.world.container);

    this.board = new GameBoard(app, this.container);
    this.board.flickerAmount = this.world.courtFlickerAmount;

    this.gameLayer = new PIXI.Container();
    this.container.addChild(this.gameLayer);

    this.leftPaddle = new Paddle(app, this.gameLayer, 'left');
    this.rightPaddle = new Paddle(app, this.gameLayer, 'right');
    const glow = this.worldConfig.paddleGlowColor;
    this.leftPaddle.setGlowColor(glow);
    this.rightPaddle.setGlowColor(glow);

    this.ball = new Ball(app, this.gameLayer);
    this.ball.trailStyle = this.world.ballTrailStyle; // 'orb'|'comet'|'shard'

    // Per-paddle hit cooldown counters (see HIT_COOLDOWN_FRAMES).
    this.hitCooldown = { left: 0, right: 0 };

    // Mode manager (Turbo/Party stubs) — reads CONFIG flags.
    this.modeManager = new ModeManager(this.ball, [this.leftPaddle, this.rightPaddle]);
    this.modeManager.applyFromConfig(CONFIG);

    // --- Who is who --------------------------------------------------------
    // Player 1 occupies CONFIG.settings.playerSide; the opponent (AI or P2)
    // takes the other one. Campaign progression tracks playerPaddle's wins.
    const side = CONFIG.settings.playerSide;
    this.playerPaddle = side === 'left' ? this.leftPaddle : this.rightPaddle;
    this.opponentPaddle = side === 'left' ? this.rightPaddle : this.leftPaddle;

    this.ai = CONFIG.settings.aiEnabled
      ? new SimpleAI(this.opponentPaddle, CONFIG, CONFIG.settings.aiDifficulty)
      : null;

    // Round-won listeners fire when a paddle's X animation completes.
    this.leftPaddle.onRoundWon(() => this.resolveRound(this.leftPaddle));
    this.rightPaddle.onRoundWon(() => this.resolveRound(this.rightPaddle));

    // Overlay layer sits above everything.
    this.overlayLayer = new PIXI.Container();
    this.container.addChild(this.overlayLayer);

    // --- HUD: lives readout (top center, small, out of the way) -----------
    this.livesText = new PIXI.Text('', new PIXI.TextStyle({
      fontFamily: CONFIG.paddleFont, fontSize: 16, fill: 0xffffff,
    }));
    this.livesText.anchor.set(0.5, 0);
    this.livesText.x = CONFIG.width / 2;
    this.livesText.y = 8;
    this.livesText.alpha = 0.5;
    this.container.addChild(this.livesText);
    this.refreshHud();

    // --- Input -------------------------------------------------------------
    this.keysDown = new Set();
    // Mouse control: track pointer y over the canvas when enabled.
    this.mouseY = null;
    this.onPointerMove = (e) => {
      if (!CONFIG.settings.mouseControlP1) return;
      // Convert client coords → internal canvas coords (the canvas is CSS
      // scaled, so we map through its bounding box).
      const rect = this.app.view.getBoundingClientRect();
      this.mouseY = ((e.clientY - rect.top) / rect.height) * CONFIG.height;
    };
    window.addEventListener('pointermove', this.onPointerMove);

    // First serve: toward the player, gently — the campaign opens on offense.
    this.queueServe(this.playerPaddle.side === 'left' ? -1 : 1);
  }

  refreshHud() {
    this.livesText.text = `LIVES ${'\u25cf'.repeat(this.lives)}${'\u25cb'.repeat(CONFIG.startingLives - this.lives)}`;
  }

  /** Schedule a serve after the standard delay. dir: -1 left, +1 right. */
  queueServe(dir) {
    this.pendingServeDir = dir;
    this.serveTimer = SERVE_DELAY_FRAMES;
    // Park the ball at center, motionless, while we wait.
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.x = CONFIG.width / 2;
    this.ball.y = CONFIG.height / 2;
  }

  // ==========================================================================
  // INPUT
  // ==========================================================================

  handleKey(e) {
    if (this.pauseOverlay) { this.pauseOverlay.handleKey(e); return; }
    if (keyMatches(e, CONFIG.input.pause) && !this.roundOver) {
      this.openPause();
      return;
    }
    this.keysDown.add(e.code);
  }

  handleKeyUp(e) { this.keysDown.delete(e.code); }

  openPause() {
    this.paused = true;
    this.pauseOverlay = new PauseScreen(
      this.overlayLayer,
      () => { // resume
        this.pauseOverlay.destroy();
        this.pauseOverlay = null;
        this.paused = false;
      },
      () => { // save & quit
        SaveState.save(this.worldIndex, this.levelIndex, this.lives);
        this.manager.go('menu');
      }
    );
  }

  /** Read held keys / mouse / AI into paddle movement. */
  applyInput(delta) {
    const input = CONFIG.input;

    // Player 1 — mouse takes priority when enabled and we have a position.
    if (CONFIG.settings.mouseControlP1 && this.mouseY != null) {
      this.playerPaddle.setY(this.mouseY);
    } else {
      let dir = 0;
      if (this.keysDown.has(input.p1Up)) dir -= 1;
      if (this.keysDown.has(input.p1Down)) dir += 1;
      this.playerPaddle.move(dir, delta);
    }

    // Opponent — AI or human P2.
    if (this.ai) {
      const aiDir = this.ai.update({ ball: this.ball, aiPaddle: this.opponentPaddle });
      // speedFraction caps the AI's effective paddle speed (difficulty knob).
      this.opponentPaddle.move(aiDir * this.ai.speedFraction, delta);
    } else {
      let dir = 0;
      if (this.keysDown.has(input.p2Up)) dir -= 1;
      if (this.keysDown.has(input.p2Down)) dir += 1;
      this.opponentPaddle.move(dir, delta);
    }
  }

  // ==========================================================================
  // SIMULATION
  // ==========================================================================

  update(delta) {
    // The world keeps breathing even while paused or transitioning — a
    // frozen background reads as a crash, not a pause.
    this.world.update(delta);
    this.board.update(delta);

    if (this.paused) return;

    // Prismatica: paddles take on the live cycling hue.
    if (this.world.getPaddleColor) {
      this.leftPaddle.setGlowColor(this.world.getPaddleColor('left'));
      this.rightPaddle.setGlowColor(this.world.getPaddleColor('right'));
    }

    this.leftPaddle.update(delta);
    this.rightPaddle.update(delta);

    // Transition overlay runs the show between rounds — gameplay halts.
    if (this.transition) {
      this.transition.update(delta);
      return;
    }
    if (this.roundOver) return; // waiting on the X animation → resolveRound

    this.applyInput(delta);

    // Pending serve countdown.
    if (this.serveTimer > 0) {
      this.serveTimer -= delta;
      if (this.serveTimer <= 0) {
        this.ball.serve(this.pendingServeDir, this.levelConfig.ballSpeedMultiplier);
      }
      // Ball is parked; still update it so the trail collapses neatly.
      this.ball.update(delta, 0);
      return;
    }

    // Physics step. gravityDrift comes from the world (Voidspace 2–3).
    this.ball.update(delta, this.world.gravityDrift);

    this.resolvePaddleCollisions(delta);
    this.checkGoals();
  }

  /** Test the ball against both digit hitboxes and bounce if accepted. */
  resolvePaddleCollisions(delta) {
    for (const paddle of [this.leftPaddle, this.rightPaddle]) {
      const cd = this.hitCooldown[paddle.side];
      if (cd > 0) { this.hitCooldown[paddle.side] = cd - delta; continue; }

      const hitbox = paddle.getHitbox();
      if (!hitbox) continue; // mid win-animation → digit is intangible

      const result = ballVsPaddleHitbox(this.ball, hitbox);
      if (!result.hit) continue;
      if (!paddle.acceptCollision(result)) continue; // back-side hit → ignore

      // Reflect velocity across the surface normal, then push the ball out
      // of the surface by the penetration depth so it can't re-trigger.
      const reflected = vecReflect(
        { x: this.ball.vx, y: this.ball.vy }, result.normal
      );
      this.ball.vx = reflected.x;
      this.ball.vy = reflected.y;
      const PUSH_MARGIN = 1; // extra pixel of clearance beyond the surface
      this.ball.x += result.normal.x * (result.penetration + PUSH_MARGIN);
      this.ball.y += result.normal.y * (result.penetration + PUSH_MARGIN);

      this.ball.applyHitSpeedup();
      this.hitCooldown[paddle.side] = HIT_COOLDOWN_FRAMES;

      AudioManager.playSFX('sfx_ball_hit');
      // World flavor hook (Terminus gold shards, etc).
      this.world.onPaddleHit(this.ball.x, this.ball.y);
    }
  }

  /** Left/right edges are goals. Score, animate, queue the next serve. */
  checkGoals() {
    let scorer = null;
    if (this.ball.x + this.ball.radius < 0) {
      scorer = this.rightPaddle;          // ball exited LEFT → right scores
      this.board.flashGoal('left');
    } else if (this.ball.x - this.ball.radius > CONFIG.width) {
      scorer = this.leftPaddle;           // ball exited RIGHT → left scores
      this.board.flashGoal('right');
    }
    if (!scorer) return;

    AudioManager.playSFX('sfx_score');
    scorer.incrementScore();              // digit evolution (or X win anim)
    this.world.onScore(scorer);           // world flavor hook

    if (scorer.score >= CONFIG.pointsToWin) {
      // Round is decided — freeze serves; resolveRound() fires when the
      // winner's X animation finishes.
      this.roundOver = true;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.x = -1000; // park offscreen so it can't be seen or collide
      this.ball.y = -1000;
    } else {
      // Serve goes TOWARD the conceder's opponent... which is the scorer's
      // side's opposite — i.e. toward whoever just gave up the point, per
      // classic Pong convention the conceder receives.
      this.queueServe(scorer.side === 'left' ? 1 : -1);
    }
  }

  // ==========================================================================
  // PROGRESSION
  // ==========================================================================

  /** A paddle finished its X animation — apply campaign consequences. */
  resolveRound(winner) {
    if (winner === this.playerPaddle) {
      this.advanceLevel();
    } else {
      this.loseLife();
    }
  }

  advanceLevel() {
    AudioManager.playSFX('sfx_level_up');

    if (!WorldManager.isLastLevel(this.worldIndex, this.levelIndex)) {
      // Next level, same world: quick banner then rebuild in place.
      const next = { worldIndex: this.worldIndex, levelIndex: this.levelIndex + 1, lives: this.lives };
      SaveState.save(next.worldIndex, next.levelIndex, next.lives);
      this.transition = new LevelTransition(
        this.overlayLayer,
        `LEVEL ${next.levelIndex + 1}`,
        this.worldConfig.name,
        () => this.manager.go('game', next)
      );
    } else if (!WorldManager.isLastWorld(this.worldIndex)) {
      // New world: route through the WorldTitleScreen for the full reveal.
      const next = { worldIndex: this.worldIndex + 1, levelIndex: 0, lives: this.lives };
      SaveState.save(next.worldIndex, next.levelIndex, next.lives);
      this.manager.go('worldTitle', next);
    } else {
      // World 5, level 3 cleared — that's the whole campaign.
      SaveState.clear();
      this.manager.go('win');
    }
  }

  loseLife() {
    this.lives -= 1;
    this.refreshHud();

    if (this.lives <= 0) {
      SaveState.clear(); // dead campaign → no CONTINUE
      this.manager.go('gameOver', { worldIndex: this.worldIndex });
      return;
    }

    // Retry the same level with a "level failed" banner.
    SaveState.save(this.worldIndex, this.levelIndex, this.lives);
    const retry = { worldIndex: this.worldIndex, levelIndex: this.levelIndex, lives: this.lives };
    this.transition = new LevelTransition(
      this.overlayLayer,
      'LEVEL FAILED',
      `LIVES REMAINING: ${this.lives}`,
      () => this.manager.go('game', retry)
    );
  }

  destroy() {
    window.removeEventListener('pointermove', this.onPointerMove);
    if (this.transition) this.transition.destroy();
    if (this.pauseOverlay) this.pauseOverlay.destroy();
    this.ball.destroy();
    this.leftPaddle.destroy();
    this.rightPaddle.destroy();
    this.world.destroy();
    this.container.destroy({ children: true });
  }
}
