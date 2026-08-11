// Entry point: wires the DOM HUD/overlays/controls to the canvas GameScene.
import { GameScene } from './scene.js';
import { SettingsStore } from './storage.js';

const $ = (id) => document.getElementById(id);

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

// ---- D-pad ----
const dpad = $('dpad');
dpad.addEventListener('touchstart', (e) => {
  const btn = e.target.closest('.dbtn');
  if (!btn) return;
  e.preventDefault();
  scene.press(btn.dataset.dir);
}, { passive: false });
dpad.addEventListener('click', (e) => {
  const btn = e.target.closest('.dbtn');
  if (!btn) return;
  scene.press(btn.dataset.dir);
});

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
const toggleSound = $('toggle-sound');
const toggleHaptics = $('toggle-haptics');
const resetBtn = $('btn-reset-best');
let resetArmed = false;
let resetTimer = null;

function syncSettingsUi() {
  settingsBest.textContent = `Best score: ${scene.visibleBestScore}`;
  for (const btn of boardSeg.querySelectorAll('button')) {
    btn.classList.toggle('active', Number(btn.dataset.size) === SettingsStore.boardSize);
  }
  toggleSound.classList.toggle('on', SettingsStore.isSoundEnabled);
  toggleHaptics.classList.toggle('on', SettingsStore.areHapticsEnabled);
  disarmReset();
}

function disarmReset() {
  resetArmed = false;
  if (resetTimer) { clearTimeout(resetTimer); resetTimer = null; }
  resetBtn.textContent = 'Reset Best Score';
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
    resetBtn.textContent = 'Tap again to confirm';
    resetTimer = setTimeout(disarmReset, 3000);
    return;
  }
  disarmReset();
  scene.resetBestScore();
  settingsBest.textContent = 'Best score: 0';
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
      window.parent.postMessage({ type: 'playground:back' }, '*');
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

function openGameOver({ score, bestScore, isNewBest, canUndo }) {
  $('go-emoji').textContent = isNewBest ? '🎉' : '🧩';
  $('go-title').textContent = isNewBest ? 'New Best!' : "Board's full!";
  $('go-score').textContent = String(score);
  $('go-best').textContent = `👑 Best: ${bestScore}`;
  undoMoveBtn.hidden = !canUndo;
  gameoverOverlay.hidden = false;
}

undoMoveBtn.addEventListener('click', () => {
  scene.sound.play('button');
  gameoverOverlay.hidden = true;
  scene.dismissOverlay();
  scene.undo();
});

$('btn-play-again').addEventListener('click', () => {
  scene.sound.play('button');
  gameoverOverlay.hidden = true;
  scene.dismissOverlay();
  scene.startNewGame();
});

// ---- Service worker (offline support) ----
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  });
}
