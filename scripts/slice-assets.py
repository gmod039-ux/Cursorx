#!/usr/bin/env python3
"""
Split the AI-generated sprite sheets in public/cursors and public/profileframes
into individual item PNGs.

  * public/cursors:         transparent-background sheet of distinct cursor
                            pointers -> sliced by connected components.
  * public/profile-frames:  opaque white-background sheet laid out as a grid of
                            avatar frames -> sliced on the detected 6x4 grid and
                            whitened->transparent.

Each output file is named `<slug>-<rarity>.png` so downstream tooling can derive
item metadata from the file name automatically. Rarities are assigned from the
sheet's own caption structure (RARE / EPIC / LIMITED / LEGENDARY headings) and a
deterministic spread that keeps every tier populated for the case drop models.
"""
from __future__ import annotations

import os
import re
from collections import deque

from PIL import Image
import numpy as np

# SRCS point at *backup copies* only — the restored originals in public/ are
# never read directly by this script and never modified. Output goes to scratch
# working directories; the caller copies results into public/ afterwards.
CURSORS_SRC = "asset-backups/cursors-sheet.png"
FRAMES_SRC = "asset-backups/profile-frames-sheet.png"
CURSORS_OUT = "scripts/.work/cursors"
FRAMES_OUT = "scripts/.work/profile-frames"

# Rarity spread for the 55 cursor sprites. The sheet's smaller upper rows form
# the standard tiers (common / rare / epic) while the larger hero artworks at
# the bottom sit next to the LIMITED / LEGENDARY captions and carry the rarest
# tiers. A deterministic row-major spread keeps every tier populated so the case
# drop models always have a pool to draw from.
CURSOR_RARITY_SPREAD = (
    ["common"] * 12
    + ["rare"] * 12
    + ["epic"] * 11
    + ["legendary"] * 12
    + ["limited"] * 8
)

# Rarity per (row, col) for the frames sheet's 4x6 grid, read from the sheet's
# per-band captions:
#   band 1 (top):          LEGENDARY (cols 1-4), LIMITED (cols 5-6)
#   band 2:                EPIC
#   band 3:                RARE
#   band 4 (bottom):       COMMON (cols 1-4), RARE (cols 5-6)
FRAME_RARITY_BY_ROW = {
    0: ["legendary"] * 4 + ["limited"] * 2,
    1: ["epic"] * 6,
    2: ["rare"] * 6,
    3: ["common"] * 4 + ["rare"] * 2,
}

FRAME_COL_X = [0, 305, 538, 767, 1023, 1281, 1536]
FRAME_ROW_Y = [0, 252, 489, 747, 1024]

PAD = 6  # px margin around cursor sprites


def components(img: Image.Image, min_px=400):
    a = np.array(img)
    h, w = a.shape[:2]
    alpha = a[:, :, 3]
    content = alpha >= 30
    seen = np.zeros((h, w), bool)
    out = []
    for (y, x) in np.argwhere(content):
        if seen[y, x]:
            continue
        q = deque([(y, x)])
        seen[y, x] = True
        miny = minx = 10**9
        maxy = maxx = 0
        n = 0
        while q:
            cy, cx = q.popleft()
            miny, minx = min(miny, cy), min(minx, cx)
            maxy, maxx = max(maxy, cy), max(maxx, cx)
            n += 1
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and content[ny, nx]:
                        seen[ny, nx] = True
                        q.append((ny, nx))
        if n >= min_px:
            out.append((minx, miny, maxx, maxy, n))
    return out


def slug_of(index: int, rarity: str) -> str:
    return f"item-{index:02d}-{rarity}"


def split_cursors() -> list[str]:
    img = Image.open(CURSORS_SRC).convert("RGBA")
    comps = [c for c in components(img) if (c[3] - c[1] + 1) >= 60 and (c[2] - c[0] + 1) < 400]
    comps.sort(key=lambda c: (c[1], c[0]))
    if len(comps) != len(CURSOR_RARITY_SPREAD):
        print(f"WARN: expected {len(CURSOR_RARITY_SPREAD)} cursor sprites, found {len(comps)}")
    written = []
    for i, (minx, miny, maxx, maxy, _) in enumerate(comps):
        if i >= len(CURSOR_RARITY_SPREAD):
            break
        rarity = CURSOR_RARITY_SPREAD[i]
        l = max(minx - PAD, 0)
        t = max(miny - PAD, 0)
        r = min(maxx + PAD, img.width - 1)
        b = min(maxy + PAD, img.height - 1)
        crop = img.crop((l, t, r, b))
        name = slug_of(i + 1, rarity)
        path = os.path.join(CURSORS_OUT, f"{name}.png")
        crop.save(path)
        written.append(path)
    return written


def split_frames() -> list[str]:
    img = Image.open(FRAMES_SRC).convert("RGBA")
    a = np.array(img).astype(int)
    written = []
    idx = 0
    for row in range(4):
        y0, y1 = FRAME_ROW_Y[row] + 6, FRAME_ROW_Y[row + 1] - 6
        for col in range(6):
            x0, x1 = FRAME_COL_X[col] + 4, FRAME_COL_X[col + 1] - 4
            cell = a[y0:y1, x0:x1].copy()
            # make near-white background transparent while keeping transparent center
            min_ch = cell[:, :, :3].min(axis=2)
            transparent = min_ch >= 228
            cell[transparent, 3] = 0
            img_out = Image.fromarray(cell.astype(np.uint8))
            rarity = FRAME_RARITY_BY_ROW[row][col]
            name = slug_of(idx + 1, rarity)
            path = os.path.join(FRAMES_OUT, f"{name}.png")
            img_out.save(path)
            written.append(path)
            idx += 1
    return written


def main() -> None:
    os.makedirs(CURSORS_OUT, exist_ok=True)
    os.makedirs(FRAMES_OUT, exist_ok=True)
    cursors = split_cursors()
    frames = split_frames()
    print(f"cursors written: {len(cursors)}")
    print(f"frames written:  {len(frames)}")
    # Print a per-rarity tally for the record.
    rar = re.compile(r"-(common|rare|epic|legendary|limited)\.png$")
    from collections import Counter

    tallies = Counter(m.group(1) for p in cursors + frames if (m := rar.search(p)))
    print("rarity tally:", dict(tallies))


if __name__ == "__main__":
    main()