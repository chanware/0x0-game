// WorldManager.js
// Factory that maps CONFIG.worlds entries to concrete world classes and
// kicks off the matching music track. GameScreen calls createWorld() once
// per level; worlds are destroyed and rebuilt rather than reused, which
// keeps each world class free of "reset" bookkeeping.

import { CONFIG } from '../../config.js';
import { GenesisWorld } from './GenesisWorld.js';
import { ArcadiaWorld } from './ArcadiaWorld.js';
import { VoidspaceWorld } from './VoidspaceWorld.js';
import { PrismaticaWorld } from './PrismaticaWorld.js';
import { TerminusWorld } from './TerminusWorld.js';
import { AudioManager } from '../audio.js';

// id → class. Adding a sixth world means: add the class, add a CONFIG.worlds
// entry with the same id, and add one line here.
const WORLD_CLASSES = {
  genesis: GenesisWorld,
  arcadia: ArcadiaWorld,
  voidspace: VoidspaceWorld,
  prismatica: PrismaticaWorld,
  terminus: TerminusWorld,
};

export const WorldManager = {
  /**
   * Build the world for a given (worldIndex, levelIndex) pair and start its
   * music. Returns the initialized world instance; caller owns destroy().
   */
  createWorld(app, worldIndex, levelIndex) {
    const worldConfig = CONFIG.worlds[worldIndex];
    const levelConfig = worldConfig.levels[levelIndex];
    const WorldClass = WORLD_CLASSES[worldConfig.id];

    // Voidspace's constructor takes the level config (for gravityDrift);
    // the extra argument is harmlessly ignored by the other worlds.
    const world = new WorldClass(app, levelConfig.intensity, levelConfig);
    world.init();

    // Music is per-WORLD, not per-level — AudioManager crossfades and
    // no-ops if the same track is already playing (so level 1→2 in the
    // same world doesn't restart the song).
    AudioManager.playMusic(worldConfig.id);

    return world;
  },

  /** Convenience lookups used by screens. */
  getWorldConfig(worldIndex) { return CONFIG.worlds[worldIndex]; },
  getLevelConfig(worldIndex, levelIndex) {
    return CONFIG.worlds[worldIndex].levels[levelIndex];
  },
  isLastLevel(worldIndex, levelIndex) {
    return levelIndex >= CONFIG.worlds[worldIndex].levels.length - 1;
  },
  isLastWorld(worldIndex) {
    return worldIndex >= CONFIG.worlds.length - 1;
  },
};
