// Playground i18n (contract v1): English (LTR, fallback) + Hebrew (RTL).
// Same-origin as the hub, so localStorage 'lang' is shared across all games.
//
// Resolution order on load:
//   1) URL ?lang= if valid  (persisted to localStorage)
//   2) localStorage 'lang' if set
//   3) auto-detect navigator.language(s) ('he'/'iw' -> Hebrew) else 'en'
// Auto-detect never overwrites an explicit stored choice.
//
// Live updates: the hub can postMessage({type:'playground:lang', lang}) to a
// game embedded in its iframe player; we re-apply the locale live.

const VALID = ['en', 'he'];
const STORE_KEY = 'lang';

const STRINGS = {
  en: {
    // Settings
    settings: 'Settings',
    board: 'Board',
    sound: 'Sound',
    vibration: 'Vibration',
    language: 'Language',
    newGame: 'New Game',
    resetBest: 'Reset Best Tile',
    resetConfirm: 'Tap again to confirm',
    close: 'Close',
    backToGames: 'Back to Games',
    // Best label in settings; {n} is a numeral.
    bestTile: 'Best tile: {n}',
    // Round-over overlay
    boardFull: "Board's full!",
    newBest: 'New Best!',
    gameoverCaption: 'Your best block',
    bestBadge: '👑 Best: {n}',
    undoLastMove: 'Undo Last Move',
    playAgain: 'Play Again',
    // Win overlay
    youMade2048: 'You made 2048!',
    winCaption: 'Nice work — keep going for more!',
    keepGoing: 'Keep Going',
    // Undo control
    undo: 'Undo',
    // Language names (shown untranslated per contract)
    langEnglish: 'English',
    langHebrew: 'עברית',
  },
  he: {
    settings: 'הגדרות',
    board: 'לוח',
    sound: 'צליל',
    vibration: 'רטט',
    language: 'שפה',
    newGame: 'משחק חדש',
    resetBest: 'איפוס שיא',
    resetConfirm: 'הקישו שוב לאישור',
    close: 'סגירה',
    backToGames: 'חזרה למשחקים',
    bestTile: 'שיא: {n}',
    boardFull: 'הלוח מלא!',
    newBest: 'שיא חדש!',
    gameoverCaption: 'האריח הכי גדול שלכם',
    bestBadge: '👑 שיא: {n}',
    undoLastMove: 'בטלו מהלך אחרון',
    playAgain: 'שחקו שוב',
    youMade2048: 'הגעתם ל‑2048!',
    winCaption: 'כל הכבוד — המשיכו לעוד!',
    keepGoing: 'המשיכו',
    undo: 'ביטול',
    langEnglish: 'English',
    langHebrew: 'עברית',
  },
};

let current = 'en';
const listeners = new Set();

function detect() {
  const langs = (navigator.languages && navigator.languages.length)
    ? navigator.languages
    : [navigator.language];
  for (const l of langs) {
    if (!l) continue;
    const p = String(l).toLowerCase();
    if (p.startsWith('he') || p.startsWith('iw')) return 'he';
  }
  return 'he';
}

function resolveInitial() {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q && VALID.includes(q)) {
      try { localStorage.setItem(STORE_KEY, q); } catch { /* ignore */ }
      return q;
    }
    let stored = null;
    try { stored = localStorage.getItem(STORE_KEY); } catch { /* ignore */ }
    if (stored && VALID.includes(stored)) return stored;
  } catch { /* ignore */ }
  return detect();
}

function getLang() { return current; }
function dir() { return current === 'he' ? 'rtl' : 'ltr'; }

// Translate a key; {n}-style tokens are filled from vars. Falls back to English
// then to the raw key so nothing ever renders blank.
function t(key, vars) {
  let s = (STRINGS[current] && STRINGS[current][key]);
  if (s == null) s = (STRINGS.en && STRINGS.en[key]);
  if (s == null) s = key;
  if (vars) {
    for (const k of Object.keys(vars)) {
      s = s.replace(new RegExp(`\\{${k}\\}`, 'g'), String(vars[k]));
    }
  }
  return s;
}

function setLang(lang, { persist = false } = {}) {
  if (!VALID.includes(lang)) return;
  current = lang;
  const el = document.documentElement;
  el.lang = lang;
  el.dir = dir();
  if (persist) {
    try { localStorage.setItem(STORE_KEY, lang); } catch { /* ignore */ }
  }
  for (const fn of listeners) {
    try { fn(current); } catch { /* ignore */ }
  }
}

function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Initialise locale and wire the hub live-language channel. Returns the lang.
function initI18n() {
  const lang = resolveInitial();
  setLang(lang);
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin) return;
    const d = e.data;
    if (d && d.type === 'playground:lang' && VALID.includes(d.lang)) {
      setLang(d.lang, { persist: true });
    }
  });
  return lang;
}

export { initI18n, setLang, getLang, t, dir, onChange, VALID };
