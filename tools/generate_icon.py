#!/usr/bin/env python3
"""Generates the 2048 app icon.

Original artwork in the shared beveled-candy style: a twilight gradient plate
with a couple of glossy candy number tiles (2 and 4) sitting like the start of a
merge, in on-brand Candy palette colors.

Usage:
    python3 tools/generate_icon.py

Writes: icons/icon-1024.png, icon-512.png, icon-192.png, icon-180.png
"""

from __future__ import annotations

import colorsys
import os

from PIL import Image, ImageDraw, ImageFont

SIZE = 1024
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "icons")

BACKGROUND_TOP = (92, 120, 219)
BACKGROUND_BOTTOM = (56, 66, 153)

# On-brand Candy palette colors (matches js/skins.js): value 2 -> purple,
# 4 -> green, 8 -> orange, 16 -> blue.
CANDY = [
    (153, 102, 237),   # 2  purple
    (82, 201, 102),    # 4  green
    (250, 153, 51),    # 8  orange
    (66, 158, 247),    # 16 blue
]

FONT_CANDIDATES = [
    "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf",
    "/Library/Fonts/Arial Rounded Bold.ttf",
    "/System/Library/Fonts/SFCompactRounded.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
]


def load_font(px):
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, px)
            except Exception:
                continue
    return ImageFont.load_default()


def scale_rgb(rgb, factor):
    r, g, b = (c / 255.0 for c in rgb)
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    v = max(0.0, min(1.0, v * factor))
    r, g, b = colorsys.hsv_to_rgb(h, s, v)
    return (int(r * 255), int(g * 255), int(b * 255))


def blend_white(rgb, amount):
    return tuple(int(c + (255 - c) * amount) for c in rgb)


def draw_gradient(image):
    draw = ImageDraw.Draw(image)
    for y in range(SIZE):
        ratio = y / (SIZE - 1)
        color = tuple(
            int(BACKGROUND_TOP[i] + (BACKGROUND_BOTTOM[i] - BACKGROUND_TOP[i]) * ratio)
            for i in range(3)
        )
        draw.line([(0, y), (SIZE, y)], fill=color)


def draw_tile(overlay, cx, cy, side, color, label, corner=0.24):
    """Draws one beveled candy tile centered at (cx, cy) with a number."""
    draw = ImageDraw.Draw(overlay)
    x = cx - side / 2
    y = cy - side / 2
    radius = side * corner

    body = [x, y, x + side, y + side]
    draw.rounded_rectangle(body, radius=radius, fill=scale_rgb(color, 0.62) + (255,))

    inset = side * 0.11
    face = [x + inset, y + inset * 0.7, x + side - inset, y + side - inset * 1.9]
    draw.rounded_rectangle(face, radius=radius * 0.64, fill=color + (255,))

    gloss_bottom = face[1] + (face[3] - face[1]) * 0.42
    draw.rounded_rectangle(
        [face[0], face[1], face[2], gloss_bottom],
        radius=radius * 0.6,
        fill=blend_white(color, 0.2) + (255,),
    )

    hs = side * 0.16
    hx = face[0] + side * 0.07
    hy = face[1] + side * 0.07
    draw.rounded_rectangle([hx, hy, hx + hs, hy + hs * 0.6], radius=hs * 0.3,
                           fill=blend_white(color, 0.55) + (255,))

    # Number, centered on the face.
    fcx = (face[0] + face[2]) / 2
    fcy = (face[1] + face[3]) / 2
    font = load_font(int(side * 0.42))
    bbox = draw.textbbox((0, 0), label, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    tx = fcx - tw / 2 - bbox[0]
    ty = fcy - th / 2 - bbox[1]
    draw.text((tx, ty + side * 0.012), label, font=font, fill=(24, 20, 50, 90))
    draw.text((tx, ty), label, font=font, fill=(255, 255, 255, 255))


def main():
    image = Image.new("RGB", (SIZE, SIZE), BACKGROUND_TOP)
    draw_gradient(image)
    overlay = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))

    # Twilight plate.
    plate = ImageDraw.Draw(overlay)
    m = SIZE * 0.13
    plate.rounded_rectangle([m, m, SIZE - m, SIZE - m], radius=SIZE * 0.16,
                            fill=(38, 45, 96, 235))

    tile = SIZE * 0.40
    gap = SIZE * 0.045
    # Two tiles side-ish, slightly offset like the moment before a merge.
    cx = SIZE * 0.5
    cy = SIZE * 0.5
    draw_tile(overlay, cx - (tile / 2 + gap / 2), cy - SIZE * 0.045, tile, CANDY[0], "2")
    draw_tile(overlay, cx + (tile / 2 + gap / 2), cy + SIZE * 0.045, tile, CANDY[1], "4")

    image = Image.alpha_composite(image.convert("RGBA"), overlay).convert("RGB")

    os.makedirs(OUT_DIR, exist_ok=True)
    master = os.path.join(OUT_DIR, "icon-1024.png")
    image.save(master, "PNG")
    print(f"Wrote {master} ({SIZE}x{SIZE})")
    for size in (512, 192, 180):
        resized = image.resize((size, size), Image.LANCZOS)
        path = os.path.join(OUT_DIR, f"icon-{size}.png")
        resized.save(path, "PNG")
        print(f"Wrote {path} ({size}x{size})")


if __name__ == "__main__":
    main()
