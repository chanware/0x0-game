// config.js — All tuneable game values live here.
// Modify this file for playtesting without touching game logic.
//
// RULE FOR THE REST OF THE CODEBASE: no magic numbers. Anything a designer
// might want to tweak references CONFIG.<value>. Anything purely structural
// (e.g. "a hexagon has 6 sides") is defined as a named constant where it's
// used, with a comment.

export const CONFIG = {

  // --- CANVAS ---
  width: 1280,              // fixed internal resolution; CSS scales it to the window
  height: 720,
  backgroundColor: 0x000000, // pure black, always — the worlds paint on top of it

  // --- BALL ---
  ballRadius: 12,           // pixels — increase for easier tracking, decrease for harder
  ballBaseSpeed: 5,         // pixels per frame (at 60fps) at game start
  ballSpeedIncrement: 0.15, // added to speed each time ball hits a paddle
  ballMaxSpeed: 14,         // hard cap so the game doesn't become unplayable
  ballTrailLength: 18,      // number of trail particles behind ball

  // --- PADDLES ---
  paddleHeight: 180,        // bounding box height of digit paddle — scale for playtesting
  paddleWidth: 120,         // bounding box width of digit paddle
  paddleOffsetX: 80,        // distance from edge of screen to paddle center
  paddleSpeed: 7,           // pixels per frame for keyboard-controlled movement
  paddleFont: 'Source Code Pro',
  paddleFontWeight: 'bold',

  // --- SCORING ---
  pointsToWin: 10,          // first to this score wins the round (displays as X)

  // --- LIVES ---
  startingLives: 3,

  // --- WORLDS ---
  // Each world has 3 levels. Each level has an intensity float (0.0 to 1.0)
  // that the world's background renderer reads to scale density, speed, and
  // saturation. ballSpeedMultiplier scales BOTH the serve speed and the max
  // speed cap for that level, so later worlds genuinely play faster.
  worlds: [
    {
      id: 'genesis',
      name: 'GENESIS',
      music: 'sounds/music_genesis.mp3',
      // Glow color the paddles take on while in this world.
      paddleGlowColor: 0x66f6ff,
      levels: [
        { intensity: 0.2,  ballSpeedMultiplier: 1.0 },
        { intensity: 0.55, ballSpeedMultiplier: 1.1 },
        { intensity: 1.0,  ballSpeedMultiplier: 1.25 },
      ],
    },
    {
      id: 'arcadia',
      name: 'ARCADIA',
      music: 'sounds/music_arcadia.mp3',
      paddleGlowColor: 0xff44cc,
      levels: [
        { intensity: 0.2,  ballSpeedMultiplier: 1.3 },
        { intensity: 0.55, ballSpeedMultiplier: 1.45 },
        { intensity: 1.0,  ballSpeedMultiplier: 1.6 },
      ],
    },
    {
      id: 'voidspace',
      name: 'VOIDSPACE',
      music: 'sounds/music_voidspace.mp3',
      paddleGlowColor: 0xaa88ff,
      levels: [
        // gravityDrift: tiny downward acceleration applied to the ball each
        // frame (see GameScreen). Makes trajectories slightly parabolic.
        { intensity: 0.2,  ballSpeedMultiplier: 1.65, gravityDrift: 0 },
        { intensity: 0.55, ballSpeedMultiplier: 1.8,  gravityDrift: 0.012 },
        { intensity: 1.0,  ballSpeedMultiplier: 2.0,  gravityDrift: 0.02 },
      ],
    },
    {
      id: 'prismatica',
      name: 'PRISMATICA',
      music: 'sounds/music_prismatica.mp3',
      paddleGlowColor: 0xffffff, // Prismatica overrides this with live hue cycling
      levels: [
        { intensity: 0.2,  ballSpeedMultiplier: 2.1 },
        { intensity: 0.55, ballSpeedMultiplier: 2.3 },
        { intensity: 1.0,  ballSpeedMultiplier: 2.5 },
      ],
    },
    {
      id: 'terminus',
      name: 'TERMINUS',
      music: 'sounds/music_terminus.mp3',
      paddleGlowColor: 0xffd966, // failing-system gold
      levels: [
        { intensity: 0.2,  ballSpeedMultiplier: 2.6 },
        { intensity: 0.55, ballSpeedMultiplier: 2.85 },
        { intensity: 1.0,  ballSpeedMultiplier: 3.1 },
      ],
    },
  ],

  // --- BACKGROUND ---
  // Each world reads its level's intensity value. globalBackgroundSpeedScale
  // multiplies ALL background motion at once — handy if the backdrop ever
  // feels too busy relative to gameplay. 1.0 = full speed.
  globalBackgroundSpeedScale: 0.4,

  // --- MODES ---
  turboModeEnabled: false,   // stub — wire to Options toggle when implementing
  partyModeEnabled: false,   // stub — wire to Options toggle when implementing

  // --- INPUT ---
  // Default key bindings (KeyboardEvent.code values).
  // These can be changed live in OptionsScreen — the screen mutates this
  // object directly, so the rest of the code always reads the latest binding.
  input: {
    p1Up: 'ArrowUp',
    p1Down: 'ArrowDown',
    p2Up: 'KeyW',
    p2Down: 'KeyS',
    pause: ['Escape', 'Backspace'],
    confirm: ['Enter', 'Space'],
    back: ['Escape', 'Backspace'],
  },

  // --- RUNTIME SETTINGS ---
  // Mutable options controlled from OptionsScreen. Kept here (not in a
  // separate module) so there is exactly one place to look for "knobs".
  settings: {
    playerSide: 'left',   // which side Player 1 occupies: 'left' | 'right'
    mouseControlP1: false, // if true, P1 paddle tracks mouse Y 1:1
    aiEnabled: true,       // if true, Player 2 is driven by SimpleAI
    aiDifficulty: 0.5,     // 0.0–1.0 → Easy ≈ 0.25, Medium ≈ 0.5, Hard ≈ 0.85
    musicVolume: 0.7,      // 0.0–1.0
    sfxVolume: 0.9,        // 0.0–1.0
  },

  // --- ACCESSIBILITY ---
  // TODO: Implement these options in a future pass.
  // Wire them to the accessibility.js module.
  accessibility: {
    highContrastMode: false,
    colorblindMode: 'none', // options: 'none', 'deuteranopia', 'protanopia', 'tritanopia'
    reducedMotion: false,
  },
};
