// saveState.js
// Saves and loads game progress to localStorage.
// Data saved: current world index, current level index, remaining lives.
// Called from PauseScreen on "Save & Quit".
// Called from main.js / MenuScreen on startup — if a save exists, the menu
// shows a CONTINUE option.
//
// WHY localStorage: it's synchronous, survives refreshes, and the payload is
// three small integers — no need for IndexedDB. Everything is wrapped in
// try/catch because localStorage can throw (private browsing, quota, or a
// browser with storage disabled) and a save failure should never crash play.

const SAVE_KEY = '0x0_save';

export const SaveState = {
  /**
   * Persist progress. Returns true on success.
   * @param {number} worldIndex 0–4
   * @param {number} levelIndex 0–2
   * @param {number} lives      remaining lives
   */
  save(worldIndex, levelIndex, lives) {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({ worldIndex, levelIndex, lives })
      );
      return true;
    } catch (err) {
      console.warn('[saveState] Could not save:', err.message);
      return false;
    }
  },

  /**
   * Load progress. Returns {worldIndex, levelIndex, lives} or null if no
   * save exists (or the stored value is corrupt — corrupt saves are treated
   * as "no save" rather than crashing the menu).
   */
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      // Minimal validation: all three fields must be finite numbers.
      if (
        !Number.isFinite(data.worldIndex) ||
        !Number.isFinite(data.levelIndex) ||
        !Number.isFinite(data.lives)
      ) {
        return null;
      }
      return data;
    } catch (err) {
      console.warn('[saveState] Could not load:', err.message);
      return null;
    }
  },

  /** Remove the save (used after winning the game / starting fresh). */
  clear() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (err) {
      console.warn('[saveState] Could not clear:', err.message);
    }
  },
};
