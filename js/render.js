// Canvas drawing helpers for the 2048 game — reuses the shared bevel/gloss
// "candy block" shading language so numbered tiles match the house style.
import { css, adjustBrightness, lightened } from './color.js';

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

// Draws one beveled candy block filling [x,y,side], with an optional number
// centered on the raised face. Mirrors the Block Grid bevel: dark body, raised
// face, top gloss, corner glint.
function drawCandyTile(ctx, x, y, side, color, value, opts = {}) {
  const scale = opts.scale ?? 1;
  if (scale !== 1) {
    const cx = x + side / 2;
    const cy = y + side / 2;
    const s = side * scale;
    x = cx - s / 2;
    y = cy - s / 2;
    side = s;
  }

  const cornerRatio = opts.cornerRatio ?? 0.24;
  const bodyInset = side * 0.03;
  const bodyRadius = side * cornerRatio;

  // Dark body (bevel).
  ctx.fillStyle = css(adjustBrightness(color, 0.62));
  roundRectPath(ctx, x + bodyInset, y + bodyInset, side - bodyInset * 2, side - bodyInset * 2, bodyRadius);
  ctx.fill();

  // Raised face, nudged up so the bottom edge reads as shadow.
  const faceInset = side * 0.11;
  const fx = x + faceInset;
  const fy = y + faceInset * 0.70;
  const fw = side - faceInset * 2;
  const fh = side - faceInset * 2.1;
  const faceRadius = bodyRadius * 0.64;

  ctx.fillStyle = css(color);
  roundRectPath(ctx, fx, fy, fw, fh, faceRadius);
  ctx.fill();

  ctx.save();
  roundRectPath(ctx, fx, fy, fw, fh, faceRadius);
  ctx.clip();
  // Top gloss.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(fx, fy, fw, fh * 0.42);
  // Small corner highlight.
  const hs = side * 0.15;
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  roundRectPath(ctx, fx + side * 0.06, fy + side * 0.06, hs, hs * 0.6, hs * 0.3);
  ctx.fill();
  ctx.restore();

  // Number, centered on the face.
  if (value) {
    const label = String(value);
    // Shrink text as the number gets longer so big values still fit.
    let fontFrac = 0.42;
    if (label.length === 3) fontFrac = 0.34;
    else if (label.length === 4) fontFrac = 0.27;
    else if (label.length >= 5) fontFrac = 0.21;
    const fontPx = Math.round(side * fontFrac);
    const cx = fx + fw / 2;
    const cy = fy + fh / 2;

    ctx.font = `800 ${fontPx}px "Baloo 2", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Soft dark shadow for legibility on bright candy colors.
    ctx.fillStyle = 'rgba(24,20,50,0.32)';
    ctx.fillText(label, cx, cy + Math.max(1, side * 0.015));
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, cx, cy);
  }
}

// Draws an empty board cell (recessed slot).
function drawEmptyCell(ctx, x, y, side, color) {
  const inset = side * 0.05;
  ctx.fillStyle = css(color);
  roundRectPath(ctx, x + inset, y + inset, side - inset * 2, side - inset * 2, side * 0.20);
  ctx.fill();
}

export { roundRectPath, drawCandyTile, drawEmptyCell, lightened };
