// audio.js
// Central audio manager using the Web Audio API.
// All sounds go through this module — nothing else in the codebase touches
// audio directly.
//
// HOW TO ADD MUSIC:
// 1. Export your track as an .mp3 file
// 2. Place it in the sounds/ folder with the filename matching
//    CONFIG.worlds[n].music
// 3. Recommended format: stereo MP3, 192kbps, seamlessly loopable
// 4. The track will automatically crossfade in when the world loads
//
// HOW TO ADD SOUND EFFECTS:
// 1. Export your SFX as a short .mp3 (under 3 seconds for hits/scores)
// 2. Place in sounds/ folder
// 3. Call AudioManager.playSFX('sfx_ball_hit') etc. — key matches filename
//    without extension
//
// NOTE: Browsers require a user gesture before audio can play.
// This is handled by triggering AudioManager.init() on the first menu
// button click (see MenuScreen.js / main.js).
//
// MISSING-FILE BEHAVIOR: the sounds/ folder ships empty (the mp3 names in
// the spec are placeholders). Rather than throwing, this module:
//   - logs ONE warning per missing file,
//   - substitutes a tiny synthesized beep for SFX so the game is still
//     audible during development,
//   - silently skips music.
// Drop real mp3s in and the synth fallbacks disappear automatically.

import { CONFIG } from '../config.js';

// Crossfade duration when switching world music, in seconds.
const MUSIC_FADE_SECONDS = 1.5;

// Synth fallback recipes per SFX name: [frequency Hz, duration s, wave type].
// Chosen to roughly evoke each event so playtesting reads correctly by ear.
const SYNTH_FALLBACKS = {
  sfx_ball_hit:    [320, 0.06, 'square'],
  sfx_score:       [180, 0.25, 'sawtooth'],
  sfx_level_up:    [660, 0.30, 'triangle'],
  sfx_game_over:   [110, 0.60, 'sawtooth'],
  sfx_menu_select: [880, 0.05, 'square'],
};

class AudioManagerClass {
  constructor() {
    this.ctx = null;            // AudioContext — created on first user gesture
    this.musicGain = null;      // master gain node for music
    this.sfxGain = null;        // master gain node for SFX
    this.buffers = new Map();   // name → decoded AudioBuffer
    this.missing = new Set();   // names we already warned about
    this.currentMusic = null;   // { source, gain, worldId }
    this.initialized = false;
  }

  /**
   * Unlock the AudioContext. MUST be called from inside a user-gesture
   * event handler (click/keydown) or the browser will keep it suspended.
   * Safe to call repeatedly.
   */
  init() {
    if (this.initialized) {
      // A context can re-suspend (e.g. tab backgrounded) — resume it.
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    // Guard: if Web Audio is unavailable (ancient browser, locked-down
    // environment) the game simply runs silent rather than crashing.
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      console.warn('[0x0 audio] Web Audio unavailable — running silent.');
      return;
    }
    this.ctx = new Ctx();

    // Routing: [music sources] → musicGain → destination
    //          [sfx sources]   → sfxGain   → destination
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = CONFIG.settings.musicVolume;
    this.musicGain.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = CONFIG.settings.sfxVolume;
    this.sfxGain.connect(this.ctx.destination);

    this.initialized = true;
  }

  /** Fetch + decode an mp3 into an AudioBuffer, with caching. */
  async loadBuffer(url, name) {
    if (this.buffers.has(name)) return this.buffers.get(name);
    if (this.missing.has(name)) return null; // don't re-fetch known-missing
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const arrayBuf = await res.arrayBuffer();
      const audioBuf = await this.ctx.decodeAudioData(arrayBuf);
      this.buffers.set(name, audioBuf);
      return audioBuf;
    } catch (err) {
      this.missing.add(name);
      console.warn(
        `[audio] "${url}" missing or undecodable (${err.message}). ` +
        `See sounds/README.md to add real audio.`
      );
      return null;
    }
  }

  /**
   * Start (or switch to) a world's looping music with a crossfade.
   * `worldId` is matched against CONFIG.worlds to find the file path.
   */
  async playMusic(worldId) {
    if (!this.initialized) return; // no gesture yet — nothing we can do
    if (this.currentMusic && this.currentMusic.worldId === worldId) return;

    const world = CONFIG.worlds.find((w) => w.id === worldId);
    if (!world) return;

    const buffer = await this.loadBuffer(world.music, `music_${worldId}`);

    // Fade out whatever is currently playing, even if the new track is
    // missing — silence is better than the wrong world's music.
    this.stopMusic();
    if (!buffer) return;

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    // Per-track gain so we can fade THIS track without touching the master.
    const trackGain = this.ctx.createGain();
    trackGain.gain.setValueAtTime(0, this.ctx.currentTime);
    trackGain.gain.linearRampToValueAtTime(
      1, this.ctx.currentTime + MUSIC_FADE_SECONDS
    );
    source.connect(trackGain).connect(this.musicGain);
    source.start();

    this.currentMusic = { source, gain: trackGain, worldId };
  }

  /** Fade out and stop the current music track. */
  stopMusic() {
    if (!this.currentMusic) return;
    const { source, gain } = this.currentMusic;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + MUSIC_FADE_SECONDS);
    // Stop the source after the fade completes; ignore double-stop errors.
    source.stop(now + MUSIC_FADE_SECONDS);
    this.currentMusic = null;
  }

  /**
   * Play a one-shot sound effect by name (filename minus ".mp3").
   * Falls back to a synthesized beep if the file is missing.
   */
  playSFX(name) {
    if (!this.initialized) return;
    const url = `sounds/${name}.mp3`;
    // Kick off the (cached) load; play when ready. SFX latency from the
    // first-ever load is acceptable; subsequent plays are instant.
    this.loadBuffer(url, name).then((buffer) => {
      if (buffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(this.sfxGain);
        src.start();
      } else {
        this.playSynthFallback(name);
      }
    });
  }

  /** Tiny oscillator beep used when an SFX file is absent. */
  playSynthFallback(name) {
    const recipe = SYNTH_FALLBACKS[name];
    if (!recipe) return;
    const [freq, duration, type] = recipe;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = this.ctx.createGain();
    // Quick attack, exponential decay — reads as a clean "blip".
    const FALLBACK_PEAK = 0.25; // keep synth beeps quieter than real SFX
    gain.gain.setValueAtTime(FALLBACK_PEAK, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001, this.ctx.currentTime + duration
    );
    osc.connect(gain).connect(this.sfxGain);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  /** Set music volume, 0.0–1.0. Also persists into CONFIG.settings. */
  setMusicVolume(v) {
    CONFIG.settings.musicVolume = v;
    if (this.musicGain) this.musicGain.gain.value = v;
  }

  /** Set SFX volume, 0.0–1.0. Also persists into CONFIG.settings. */
  setSFXVolume(v) {
    CONFIG.settings.sfxVolume = v;
    if (this.sfxGain) this.sfxGain.gain.value = v;
  }
}

// Singleton — the whole game shares one audio pipeline.
export const AudioManager = new AudioManagerClass();
