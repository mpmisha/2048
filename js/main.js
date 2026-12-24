import './telemetry.js';
// Entry point: wires the DOM HUD/overlays/controls to the canvas GameScene.
import { GameScene } from './scene.js';
import { SettingsStore } from './storage.js';
import { initI18n, setLang, getLang, t, dir, onChange } from './i18n.js';

const $ = (id) => document.getElementById(id);

// Resolve locale + set <html lang/dir> before first paint of dynamic strings.
initI18n();

const canvas = $('game');

const dom = {
  header: $('hud'),
  hudScore: $('hud-score'),
  hudBest: $('hud-best'),
  bestBadge: $('best-badge'),
  undoButton: $('undo'),
  onPresentSettings: openSettings,
  onPresentGameOver: openGameOver,
  onPresentWin: openWin,
};

const scene = new GameScene(canvas, dom);

// Optional debug hook for automated smoke tests (only when ?debug is present).
if (new URLSearchParams(location.search).has('debug')) {
  window.__scene = scene;
}

// ---- Undo ----
$('undo').addEventListener('click', () => {
  scene.undo();
});

// ---- Gear ----
$('gear').addEventListener('click', () => {
  scene.sound.unlock();
  scene.sound.play('button');
  scene.presentSettings();
});

// ---- Settings overlay ----
const settingsOverlay = $('settings-overlay');
const settingsBest = $('settings-best');
const boardSeg = $('board-seg');
const langSeg = $('lang-seg');
const toggleSound = $('toggle-sound');
const toggleHaptics = $('toggle-haptics');
const resetBtn = $('btn-reset-best');
let resetArmed = false;
let resetTimer = null;

function syncSettingsUi() {
  settingsBest.textContent = t('bestTile', { n: scene.visibleBestTile });
  for (const btn of boardSeg.querySelectorAll('button')) {
    btn.classList.toggle('active', Number(btn.dataset.size) === SettingsStore.boardSize);
  }
  for (const btn of langSeg.querySelectorAll('button')) {
    btn.classList.toggle('active', btn.dataset.lang === getLang());
  }
  toggleSound.classList.toggle('on', SettingsStore.isSoundEnabled);
  toggleHaptics.classList.toggle('on', SettingsStore.areHapticsEnabled);
  disarmReset();
}

function disarmReset() {
  resetArmed = false;
  if (resetTimer) { clearTimeout(resetTimer); resetTimer = null; }
  resetBtn.textContent = t('resetBest');
}

function openSettings() {
  syncSettingsUi();
  settingsOverlay.hidden = false;
}

function closeSettings() {
  settingsOverlay.hidden = true;
  scene.dismissOverlay();
  disarmReset();
}

// Changing board size starts a fresh game at that size.
boardSeg.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  scene.sound.play('button');
  const size = Number(btn.dataset.size);
  if (size !== SettingsStore.boardSize) {
    SettingsStore.boardSize = size;
    scene.startNewGame();
  }
  syncSettingsUi();
});

// Language switch — persists to the shared 'lang' key and re-applies live.
langSeg.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  scene.sound.play('button');
  if (btn.dataset.lang !== getLang()) {
    setLang(btn.dataset.lang, { persist: true });
  }
  syncSettingsUi();
});

toggleSound.addEventListener('click', () => {
  SettingsStore.isSoundEnabled = !SettingsStore.isSoundEnabled;
  toggleSound.classList.toggle('on', SettingsStore.isSoundEnabled);
  scene.sound.play('button');
});

toggleHaptics.addEventListener('click', () => {
  SettingsStore.areHapticsEnabled = !SettingsStore.areHapticsEnabled;
  toggleHaptics.classList.toggle('on', SettingsStore.areHapticsEnabled);
  scene.haptics.eat();
});

$('btn-new-game').addEventListener('click', () => {
  scene.sound.play('button');
  closeSettings();
  scene.startNewGame();
});

resetBtn.addEventListener('click', () => {
  scene.sound.play('button');
  if (!resetArmed) {
    resetArmed = true;
    resetBtn.textContent = t('resetConfirm');
    resetTimer = setTimeout(disarmReset, 3000);
    return;
  }
  disarmReset();
  scene.resetBestTile();
  settingsBest.textContent = t('bestTile', { n: 0 });
});

$('btn-close').addEventListener('click', () => {
  scene.sound.play('button');
  closeSettings();
});

// ---- Back to hub ----
const HUB_URL = (() => {
  const param = new URLSearchParams(location.search).get('hub');
  if (param) { try { return new URL(param, location.href).href; } catch { /* ignore */ } }
  return 'https://mpmisha.github.io/playground/';
})();
const backHubBtn = $('btn-back-hub');
const hubParamPresent = new URLSearchParams(location.search).has('hub');
const embeddedInHub = window.self !== window.top;
backHubBtn.href = HUB_URL;
backHubBtn.hidden = !hubParamPresent;
backHubBtn.addEventListener('click', (e) => {
  scene.sound.play('button');
  if (embeddedInHub) {
    e.preventDefault();
    try {
      window.parent.postMessage({ type: 'playground:back' }, new URL(HUB_URL).origin);
    } catch {
      // No fallback broadcast if the supplied hub origin is invalid.
    }
  }
});

settingsOverlay.querySelector('[data-dismiss="settings"]').addEventListener('click', closeSettings);

// ---- Win overlay (soft, keep playing) ----
const winOverlay = $('win-overlay');
$('btn-keep-going').addEventListener('click', () => {
  scene.sound.play('button');
  winOverlay.hidden = true;
  scene.dismissOverlay();
});

function openWin() {
  winOverlay.hidden = false;
}

// ---- Round-over overlay ----
const gameoverOverlay = $('gameover-overlay');
const undoMoveBtn = $('btn-undo-move');
let lastGameOver = null;

function openGameOver(data) {
  lastGameOver = data;
  const { tile, bestTile, isNewBest, canUndo } = data;
  $('go-emoji').textContent = isNewBest ? '🎉' : '🧩';
  $('go-title').textContent = isNewBest ? t('newBest') : t('boardFull');
  $('go-score').textContent = String(tile);
  $('go-best').textContent = t('bestBadge', { n: bestTile });
  undoMoveBtn.textContent = `↺ ${t('undoLastMove')}`;
  undoMoveBtn.hidden = !canUndo;
  gameoverOverlay.hidden = false;
}

undoMoveBtn.addEventListener('click', () => {
  scene.sound.play('button');
  gameoverOverlay.hidden = true;
  lastGameOver = null;
  scene.dismissOverlay();
  scene.undo();
});

$('btn-play-again').addEventListener('click', () => {
  scene.sound.play('button');
  gameoverOverlay.hidden = true;
  lastGameOver = null;
  scene.dismissOverlay();
  scene.startNewGame();
});

// ---- Apply locale to all DOM chrome (called on init + every language change) ----
const backHubArrowLtr = '←';
const backHubArrowRtl = '→';

function applyLocale() {
  // Static text nodes.
  for (const el of document.querySelectorAll('[data-i18n]')) {
    el.textContent = t(el.dataset.i18n);
  }
  // aria-labels.
  for (const el of document.querySelectorAll('[data-i18n-aria]')) {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  }
  // Back-to-Games button: label + a direction-appropriate arrow.
  const arrow = dir() === 'rtl' ? backHubArrowRtl : backHubArrowLtr;
  backHubBtn.textContent = `${arrow} ${t('backToGames')}`;
  // Re-render any dynamic/open UI in the new language.
  if (!settingsOverlay.hidden) syncSettingsUi();
  if (!gameoverOverlay.hidden && lastGameOver) openGameOver(lastGameOver);
}

// Apply now, and re-apply whenever the locale changes (hub message or in-game).
applyLocale();
onChange(applyLocale);

// ---- Service worker (offline support + reliable auto-update) ----
// The SW caches the whole shell, so without an update path an old build can
// keep running. We check for updates, promote a freshly-installed worker to
// active, and reload once it takes control so users always get the new build.
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Skip the very first install (no prior controller) — nothing to refresh.
    if (!hadController || refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').then((reg) => {
      reg.update().catch(() => {});

      const promote = (worker) => {
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            worker.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      };
      // A worker already waiting from a previous check.
      if (reg.waiting && navigator.serviceWorker.controller) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      reg.addEventListener('updatefound', () => promote(reg.installing));

      // Re-check for updates when the app returns to the foreground.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    }).catch(() => {});
  });
}
