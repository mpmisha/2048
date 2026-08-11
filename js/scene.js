// 2048 game scene: grid state, slide/merge engine, input (swipe + D-pad),
// undo stack, canvas render with slide/pop animations, and a soft round-over.
// Calm-first tuning for smaller kids — big tiles, forgiving swipes, undo, and
// no scary game-over.
import { SettingsStore } from './storage.js';
import { SoundPlayer, Haptics } from './audio.js';
import { SkinCatalog } from './skins.js';
import { css, rgb } from './color.js';
import { drawCandyTile, drawEmptyCell, roundRectPath } from './render.js';

const DIRS = {
  up: { dr: -1, dc: 0 },
  down: { dr: 1, dc: 0 },
  left: { dr: 0, dc: -1 },
  right: { dr: 0, dc: 1 },
};

const SPAWN_FOUR_CHANCE = 0.1;
const WIN_VALUE = 2048;
const MAX_UNDO = 8;

// Animation durations (ms).
const SLIDE_MS = 110;
const POP_MS = 130;

let TILE_SEQ = 1;

// Map a tile value to an on-brand Candy palette color. Each doubling steps to
// the next candy color so the board becomes a rewarding rainbow as it climbs.
function tileColor(value) {
  const colors = SkinCatalog.blockPalette.colors; // Candy: 8 colors
  // 2 -> index 0, 4 -> 1, 8 -> 2, ...
  const step = Math.max(0, Math.round(Math.log2(value)) - 1);
  return colors[step % colors.length];
}

class GameScene {
  constructor(canvas, dom) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dom = dom;

    this.sound = new SoundPlayer(SettingsStore);
    this.haptics = new Haptics(SettingsStore);

    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.overlayOpen = false;

    this.resize = this.resize.bind(this);
    this.tickFrame = this.tickFrame.bind(this);
    window.addEventListener('resize', this.resize);
    window.addEventListener('orientationchange', this.resize);

    this.anim = null;      // { start, slide:[], ghosts:[], pops:[], spawn }
    this.pendingDir = null;

    this.bindInput();
    this.resize();
    this.startNewGame();

    this.lastFrame = performance.now();
    requestAnimationFrame(this.tickFrame);
  }

  // ---- Lifecycle ----

  get size() {
    return SettingsStore.boardSize;
  }

  startNewGame() {
    this.N = this.size;
    this.grid = this.emptyGrid();
    this.score = 0;
    this.won = false;
    this.stuck = false;
    this.undoStack = [];
    this.anim = null;
    this.pendingDir = null;
    this.resize();
    this.spawnTile();
    this.spawnTile();
    this.updateHud(false);
    this.updateUndoButton();
  }

  emptyGrid() {
    return Array.from({ length: this.N }, () => Array.from({ length: this.N }, () => null));
  }

  spawnTile() {
    const empties = [];
    for (let r = 0; r < this.N; r++) {
      for (let c = 0; c < this.N; c++) {
        if (!this.grid[r][c]) empties.push([r, c]);
      }
    }
    if (!empties.length) return null;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    const value = Math.random() < SPAWN_FOUR_CHANCE ? 4 : 2;
    const tile = { id: TILE_SEQ++, value, r, c };
    this.grid[r][c] = tile;
    return tile;
  }

  // ---- Input ----

  bindInput() {
    let sx = 0, sy = 0, tracking = false, fired = false;
    // Generous threshold so a slightly-imperfect swipe still registers.
    const threshold = 22;

    const onStart = (e) => {
      this.sound.unlock();
      const p = pointFrom(e);
      sx = p.x; sy = p.y; tracking = true; fired = false;
    };
    const onMove = (e) => {
      if (!tracking || fired) return;
      const p = pointFrom(e);
      const dx = p.x - sx;
      const dy = p.y - sy;
      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.queueMove(dx > 0 ? 'right' : 'left');
      } else {
        this.queueMove(dy > 0 ? 'down' : 'up');
      }
      fired = true; // one move per swipe gesture
    };
    const onEnd = () => { tracking = false; };

    this.canvas.addEventListener('touchstart', onStart, { passive: true });
    this.canvas.addEventListener('touchmove', onMove, { passive: true });
    this.canvas.addEventListener('touchend', onEnd, { passive: true });
    this.canvas.addEventListener('mousedown', onStart);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);

    window.addEventListener('keydown', (e) => {
      const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
      if (map[e.key]) { this.queueMove(map[e.key]); e.preventDefault(); }
    });
  }

  queueMove(dir) {
    if (this.overlayOpen || this.stuck) return;
    if (this.anim) {
      // Buffer a single follow-up move; snap current animation to finish.
      this.pendingDir = dir;
      return;
    }
    this.doMove(dir);
  }

  // ---- Engine ----

  // Slide + merge in the given direction. Returns true if anything moved.
  doMove(dir) {
    const v = DIRS[dir];
    const before = this.snapshot();

    // Clear merge flags for this move.
    for (let r = 0; r < this.N; r++) {
      for (let c = 0; c < this.N; c++) {
        const t = this.grid[r][c];
        if (t) { t.mergedThisMove = false; t.fromR = r; t.fromC = c; }
      }
    }

    const order = this.traversalOrder(v);
    let moved = false;
    let gained = 0;
    const slide = [];   // survivors: {tile, fromR, fromC, toR, toC}
    const ghosts = [];  // merged-away tiles: {value, fromR, fromC, toR, toC}
    const pops = [];    // {r, c} cells that received a merge

    for (const [r, c] of order) {
      const tile = this.grid[r][c];
      if (!tile) continue;
      const { farR, farC, nextR, nextC } = this.findFarthest(r, c, v);
      const next = (nextR >= 0 && nextR < this.N && nextC >= 0 && nextC < this.N)
        ? this.grid[nextR][nextC] : null;

      if (next && next.value === tile.value && !next.mergedThisMove) {
        // Merge tile into next.
        const mergedValue = tile.value * 2;
        next.value = mergedValue;
        next.mergedThisMove = true;
        this.grid[r][c] = null;
        gained += mergedValue;
        moved = true;
        ghosts.push({ value: tile.value, fromR: r, fromC: c, toR: nextR, toC: nextC });
        pops.push({ r: nextR, c: nextC });
        if (mergedValue === WIN_VALUE && !this.won) this.won = true;
      } else if (farR !== r || farC !== c) {
        // Slide into farthest empty cell.
        this.grid[r][c] = null;
        this.grid[farR][farC] = tile;
        tile.r = farR; tile.c = farC;
        moved = true;
      }
    }

    if (!moved) return false;

    // Record survivor slides (tiles that ended somewhere), for animation.
    for (let r = 0; r < this.N; r++) {
      for (let c = 0; c < this.N; c++) {
        const t = this.grid[r][c];
        if (t) slide.push({ tile: t, fromR: t.fromR, fromC: t.fromC, toR: r, toC: c });
      }
    }

    // Commit score + undo history.
    this.undoStack.push(before);
    if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
    this.score += gained;

    // Spawn after the slide lands (added to grid now; animated via anim.spawn).
    const spawn = this.spawnTile();

    // Feedback.
    if (ghosts.length) { this.sound.play('merge'); this.haptics.eat(); }
    else { this.sound.play('slide'); this.haptics.turn(); }

    const justWonNow = this.won && ghosts.some((g) => g.value * 2 === WIN_VALUE);
    if (justWonNow) { this.sound.play('levelUp'); this.haptics.grow(); }

    this.anim = {
      start: performance.now(),
      slide,
      ghosts,
      pops,
      spawn: spawn ? { r: spawn.r, c: spawn.c } : null,
      justWon: justWonNow,
    };

    this.updateHud(gained > 0);
    this.updateUndoButton();
    return true;
  }

  // Order cells so tiles closest to the target edge are processed first.
  traversalOrder(v) {
    const rows = [...Array(this.N).keys()];
    const cols = [...Array(this.N).keys()];
    if (v.dr > 0) rows.reverse();
    if (v.dc > 0) cols.reverse();
    const out = [];
    for (const r of rows) for (const c of cols) out.push([r, c]);
    return out;
  }

  findFarthest(r, c, v) {
    let farR = r, farC = c;
    let nr = r + v.dr, nc = c + v.dc;
    while (nr >= 0 && nr < this.N && nc >= 0 && nc < this.N && !this.grid[nr][nc]) {
      farR = nr; farC = nc;
      nr += v.dr; nc += v.dc;
    }
    return { farR, farC, nextR: nr, nextC: nc };
  }

  snapshot() {
    const cells = [];
    for (let r = 0; r < this.N; r++) {
      for (let c = 0; c < this.N; c++) {
        const t = this.grid[r][c];
        cells.push(t ? t.value : 0);
      }
    }
    return { cells, score: this.score };
  }

  restore(snap) {
    this.grid = this.emptyGrid();
    let i = 0;
    for (let r = 0; r < this.N; r++) {
      for (let c = 0; c < this.N; c++) {
        const value = snap.cells[i++];
        if (value) this.grid[r][c] = { id: TILE_SEQ++, value, r, c };
      }
    }
    this.score = snap.score;
    this.stuck = false;
  }

  undo() {
    if (!this.undoStack.length) return;
    this.anim = null;
    this.pendingDir = null;
    const snap = this.undoStack.pop();
    this.restore(snap);
    this.sound.play('button');
    this.haptics.turn();
    this.updateHud(false);
    this.updateUndoButton();
  }

  hasAnyMove() {
    for (let r = 0; r < this.N; r++) {
      for (let c = 0; c < this.N; c++) {
        const t = this.grid[r][c];
        if (!t) return true;
        for (const v of Object.values(DIRS)) {
          const nr = r + v.dr, nc = c + v.dc;
          if (nr < 0 || nr >= this.N || nc < 0 || nc >= this.N) continue;
          const nt = this.grid[nr][nc];
          if (!nt || nt.value === t.value) return true;
        }
      }
    }
    return false;
  }

  onAnimComplete() {
    const wasWin = this.anim && this.anim.justWon;
    this.anim = null;

    // Persist the record: the highest tile ever reached (not the point sum).
    const maxTile = this.currentMaxTile();
    const prevBest = SettingsStore.bestTile;
    if (maxTile > prevBest) SettingsStore.bestTile = maxTile;
    this.updateHud(false);

    // Soft win celebration — but keep playing.
    if (wasWin && this.dom.onPresentWin) {
      this.overlayOpen = true;
      this.dom.onPresentWin({ tile: maxTile });
      return;
    }

    // Follow-up buffered move.
    if (this.pendingDir) {
      const d = this.pendingDir;
      this.pendingDir = null;
      this.doMove(d);
      return;
    }

    // No-moves check → soft round-over.
    if (!this.hasAnyMove()) {
      this.stuck = true;
      this.sound.play('bonk');
      this.haptics.bonk();
      const isNewBest = maxTile > prevBest && maxTile > 0;
      setTimeout(() => {
        if (this.dom.onPresentGameOver) {
          this.overlayOpen = true;
          this.dom.onPresentGameOver({
            tile: maxTile,
            bestTile: SettingsStore.bestTile,
            isNewBest,
            canUndo: this.undoStack.length > 0,
          });
        }
      }, 420);
    }
  }

  // ---- HUD / overlays ----

  // The highest tile currently on the board.
  currentMaxTile() {
    let m = 0;
    for (let r = 0; r < this.N; r++) {
      for (let c = 0; c < this.N; c++) {
        const t = this.grid[r][c];
        if (t && t.value > m) m = t.value;
      }
    }
    return m;
  }

  updateHud(scored) {
    const cur = this.currentMaxTile();
    if (this.dom.hudScore) this.dom.hudScore.textContent = String(cur);
    const best = Math.max(SettingsStore.bestTile, cur);
    if (this.dom.hudBest) this.dom.hudBest.textContent = String(best);
    if (scored && this.dom.hudScore) {
      this.dom.hudScore.classList.remove('pulse');
      void this.dom.hudScore.offsetWidth;
      this.dom.hudScore.classList.add('pulse');
    }
  }

  updateUndoButton() {
    if (this.dom.undoButton) this.dom.undoButton.disabled = this.undoStack.length === 0;
  }

  get visibleBestTile() {
    return Math.max(SettingsStore.bestTile, this.currentMaxTile());
  }

  resetBestTile() {
    SettingsStore.bestTile = 0;
    this.updateHud(false);
  }

  presentSettings() {
    this.overlayOpen = true;
    if (this.dom.onPresentSettings) this.dom.onPresentSettings();
  }

  dismissOverlay() {
    this.overlayOpen = false;
    this.lastFrame = performance.now();
  }

  // ---- Layout & render ----

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.viewW = w;
    this.viewH = h;

    const N = this.N || this.size;

    // Read the device safe-area insets from the #safe-probe element so the
    // board never collides with the notch/Dynamic Island or the home
    // indicator. Inside the hub iframe these are ~0 (the hub owns the chrome).
    const { safeTop, safeBottom } = readSafeInsets();

    // Reserve space that matches the CSS: HUD sits at (safeTop + 14) and is
    // 52px tall; the Undo button sits at (safeBottom + 26) and is ~54px tall.
    // Add a comfortable gap on each side so the board is clearly separated.
    const topInset = safeTop + 14 + 52 + 22;      // safe + HUD offset + HUD + gap
    const bottomInset = safeBottom + 26 + 54 + 22; // safe + Undo offset + Undo + gap

    const avail = Math.min(w - 28, h - topInset - bottomInset);
    this.boardSide = Math.max(160, avail);
    this.pad = this.boardSide * 0.03;
    this.cell = (this.boardSide - this.pad * (N + 1)) / N;
    this.boardX = (w - this.boardSide) / 2;
    // Center the board within the free band between HUD and Undo.
    this.boardY = topInset + Math.max(0, (h - topInset - bottomInset - this.boardSide) / 2);
  }

  cellXY(r, c) {
    const x = this.boardX + this.pad + c * (this.cell + this.pad);
    const y = this.boardY + this.pad + r * (this.cell + this.pad);
    return { x, y };
  }

  tickFrame(now) {
    this.lastFrame = now;
    if (this.anim && now - this.anim.start >= SLIDE_MS + POP_MS) {
      this.onAnimComplete();
    }
    this.render(now);
    requestAnimationFrame(this.tickFrame);
  }

  render(now) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    // Twilight background gradient.
    const grad = ctx.createLinearGradient(0, 0, 0, this.viewH);
    grad.addColorStop(0, 'rgb(92,120,219)');
    grad.addColorStop(1, 'rgb(56,66,153)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    this.drawBoard(ctx);
    this.drawTiles(ctx, now);

    ctx.restore();
  }

  drawBoard(ctx) {
    const surf = SkinCatalog.surfacePalette;
    ctx.fillStyle = css({ ...surf.boardBackground, a: 0.92 });
    roundRectPath(ctx, this.boardX, this.boardY, this.boardSide, this.boardSide, this.boardSide * 0.06);
    ctx.fill();

    for (let r = 0; r < this.N; r++) {
      for (let c = 0; c < this.N; c++) {
        const { x, y } = this.cellXY(r, c);
        drawEmptyCell(ctx, x, y, this.cell, surf.emptyCell);
      }
    }
  }

  drawTiles(ctx, now) {
    const a = this.anim;
    if (!a) {
      // Static render.
      for (let r = 0; r < this.N; r++) {
        for (let c = 0; c < this.N; c++) {
          const t = this.grid[r][c];
          if (!t) continue;
          const { x, y } = this.cellXY(r, c);
          drawCandyTile(ctx, x, y, this.cell, tileColor(t.value), t.value);
        }
      }
      return;
    }

    const t = now - a.start;
    const slideT = Math.min(1, t / SLIDE_MS);
    const ease = easeOutCubic(slideT);
    const spawnT = Math.max(0, Math.min(1, (t - SLIDE_MS) / POP_MS));
    const popT = Math.max(0, Math.min(1, (t - SLIDE_MS) / POP_MS));

    // Sliding ghosts (merged-away tiles slide under the survivor, then vanish).
    for (const g of a.ghosts) {
      const from = this.cellXY(g.fromR, g.fromC);
      const to = this.cellXY(g.toR, g.toC);
      const x = from.x + (to.x - from.x) * ease;
      const y = from.y + (to.y - from.y) * ease;
      drawCandyTile(ctx, x, y, this.cell, tileColor(g.value), g.value);
    }

    // Sliding survivors.
    const popCells = new Set(a.pops.map((p) => `${p.r},${p.c}`));
    const spawnKey = a.spawn ? `${a.spawn.r},${a.spawn.c}` : null;
    for (const s of a.slide) {
      const key = `${s.toR},${s.toC}`;
      // The freshly-spawned tile is handled separately.
      if (spawnKey && key === spawnKey && slideT >= 1) continue;
      const from = this.cellXY(s.fromR, s.fromC);
      const to = this.cellXY(s.toR, s.toC);
      const x = from.x + (to.x - from.x) * ease;
      const y = from.y + (to.y - from.y) * ease;
      // Merge pop: after sliding lands, briefly scale up the merged tile.
      let scale = 1;
      if (popCells.has(key) && slideT >= 1) {
        scale = 1 + 0.16 * Math.sin(popT * Math.PI);
      }
      drawCandyTile(ctx, x, y, this.cell, tileColor(s.tile.value), s.tile.value, { scale });
    }

    // New tile pop-in (after the slide completes).
    if (a.spawn && slideT >= 1) {
      const t2 = this.grid[a.spawn.r][a.spawn.c];
      if (t2) {
        const { x, y } = this.cellXY(a.spawn.r, a.spawn.c);
        const scale = 0.2 + 0.8 * easeOutBack(spawnT);
        drawCandyTile(ctx, x, y, this.cell, tileColor(t2.value), t2.value, { scale });
      }
    }
  }
}

function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeOutBack(t) {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// Reads env(safe-area-inset-*) via the #safe-probe element's padding.
function readSafeInsets() {
  const probe = document.getElementById('safe-probe');
  let safeTop = 0, safeBottom = 0;
  if (probe) {
    const cs = getComputedStyle(probe);
    safeTop = parseFloat(cs.paddingTop) || 0;
    safeBottom = parseFloat(cs.paddingBottom) || 0;
  }
  return { safeTop, safeBottom };
}

function pointFrom(e) {
  if (e.touches && e.touches.length) {
    return { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }
  if (e.changedTouches && e.changedTouches.length) {
    return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
  }
  return { x: e.clientX, y: e.clientY };
}

export { GameScene };
