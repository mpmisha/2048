// Player settings + best-score persistence via localStorage.
// Small, self-contained store for the 2048 game.

const KEYS = {
  sound: '2048.soundEnabled',
  haptics: '2048.hapticsEnabled',
  boardSize: '2048.boardSize', // 3 | 4
  bestTile: '2048.bestTile',   // highest tile value ever reached (128, 256, ...)
};

const BOARD_SIZES = [3, 4];

function readBool(key, fallback) {
  const v = localStorage.getItem(key);
  if (v === null) return fallback;
  return v === 'true';
}

const SettingsStore = {
  get isSoundEnabled() {
    return readBool(KEYS.sound, true);
  },
  set isSoundEnabled(value) {
    localStorage.setItem(KEYS.sound, value ? 'true' : 'false');
  },

  get areHapticsEnabled() {
    return readBool(KEYS.haptics, true);
  },
  set areHapticsEnabled(value) {
    localStorage.setItem(KEYS.haptics, value ? 'true' : 'false');
  },

  // Board size: 4x4 (classic, default) or 3x3 (easier/faster for little kids).
  get boardSize() {
    const n = parseInt(localStorage.getItem(KEYS.boardSize) || '4', 10);
    return BOARD_SIZES.includes(n) ? n : 4;
  },
  set boardSize(value) {
    const n = value | 0;
    if (!BOARD_SIZES.includes(n)) return;
    localStorage.setItem(KEYS.boardSize, String(n));
  },

  // The record is the highest tile the player has ever built (not a point sum).
  get bestTile() {
    const n = parseInt(localStorage.getItem(KEYS.bestTile) || '0', 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  },
  set bestTile(value) {
    localStorage.setItem(KEYS.bestTile, String(Math.max(0, value | 0)));
  },
};

export { SettingsStore };
