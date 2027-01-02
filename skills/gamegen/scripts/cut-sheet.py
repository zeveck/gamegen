#!/usr/bin/env python3
"""Cuts one picture of several poses into a sprite for each.

  cut-sheet.py <sheet.png> <folder> --names ready,windup,strike,hurt
               [--height 320] [--format webp|png] [--check check.png]

Names go in reading order: left to right, then the next row down. Poses are
found by their shapes, not by dividing the picture, so they can be near each
other or unevenly spaced; loose bits (a spark, a flying hat) go with the
nearest pose. All keep one scale: --height is how tall the first comes out.

Writes <folder>/<name>.webp for each, and <folder>/sprites.json with each one's
size and foot, the point that stands on the ground: draw at x - foot[0],
y - foot[1]. --check draws them all standing on one line, each with its name
under it, to see that every name is under the right picture.

The background must be transparent. If the number of poses found isn't the
number of names, it says what it found and writes nothing.
"""
import argparse
import json
import os
import re
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

SOLID = 40  # alpha that counts as drawn
BIG = 0.2  # a pose is at least this much of the largest one


def shapes(mask):
    """The connected shapes in a mask: a list of (area, box, runs)."""
    w, h = mask.size
    data = mask.tobytes()
    parent, runs, above = [], [], []

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for y in range(h):
        row, here, x = data[y * w:(y + 1) * w], [], 0
        while (a := row.find(b"\xff", x)) >= 0:
            b = row.find(b"\0", a)
            x = b = w if b < 0 else b
            n = len(parent)
            parent.append(n)
            runs.append((y, a, b))
            here.append(n)
        i = 0
        for n in here:  # join each run to those it touches in the row above
            _, a, b = runs[n]
            while i < len(above) and runs[above[i]][2] < a:
                i += 1
            j = i
            while j < len(above) and runs[above[j]][1] <= b:
                parent[root(above[j])] = root(n)
                j += 1
        above = here
    found = {}
    for n, run in enumerate(runs):
        found.setdefault(root(n), []).append(run)
    out = []
    for some in found.values():
        box = (min(r[1] for r in some), some[0][0], max(r[2] for r in some), some[-1][0] + 1)
        out.append((sum(b - a for _, a, b in some), box, some))
    return sorted(out, key=lambda s: -s[0])


def find(alpha, count):
    """Shapes at the first closeness that tells `count` poses apart."""
    best = None
    first = max(1, -(-max(alpha.size) // 512))
    for step, solid in [(first, SOLID), (max(1, first // 2), 90), (1, 160)]:
        size = (-(-alpha.width // step), -(-alpha.height // step))
        padded = Image.new("L", (size[0] * step, size[1] * step))
        padded.paste(alpha, (0, 0))
        mask = padded.resize(size, Image.BOX).point(lambda v: 255 if v > solid else 0)
        some = shapes(mask)
        big = [s for s in some if s[0] >= some[0][0] * BIG] if some else []
        if best is None or abs(len(big) - count) < abs(len(best[1]) - count):
            best = (step, big, some, size)
        if len(big) == count:
            break
    return best


def reading_order(big):
    middle = lambda s: (s[1][1] + s[1][3]) / 2
    tall = sorted(s[1][3] - s[1][1] for s in big)[len(big) // 2]
    rows = []
    for s in sorted(big, key=middle):
        if rows and middle(s) - middle(rows[-1][0]) < tall * 0.5:
            rows[-1].append(s)
        else:
            rows.append([s])
    return [s for row in rows for s in sorted(row, key=lambda s: s[1][0] + s[1][2])]


def gap(a, b):
    return max(b[0] - a[2], a[0] - b[2], 0) + max(b[1] - a[3], a[1] - b[3], 0)


def cut(sheet, count):
    """One trimmed picture for each pose, in reading order, and any warnings."""
    alpha = sheet.getchannel("A")
    if alpha.getextrema()[0] > 0:
        sys.exit("cut-sheet: the background isn't transparent. Make the sheet with a transparent background.")
    step, big, some, size = find(alpha, count)
    if len(big) != count:
        where = "; ".join(f"{(b[2] - b[0]) * step}x{(b[3] - b[1]) * step} at {b[0] * step},{b[1] * step}" for _, b, _ in big)
        why = "Two may touch: make the sheet again, asking for wide gaps." if len(big) < count else "One may be in pieces, or the sheet has more poses than names."
        sys.exit(f"cut-sheet: found {len(big)} pose{'' if len(big) == 1 else 's'}, not {count} ({where or 'an empty picture'}). {why}")
    big = reading_order(big)
    masks = [Image.new("L", size) for _ in big]
    pens = [ImageDraw.Draw(m) for m in masks]
    poses = {id(s): i for i, s in enumerate(big)}
    for s in some:
        i = poses.get(id(s))
        if i is None:
            i = min(range(len(big)), key=lambda k: gap(s[1], big[k][1]))
        for y, a, b in s[2]:
            pens[i].line((a, y, b - 1, y), fill=255)
    # Room for soft edges, except where a neighbour's begin.
    grown = [m.filter(ImageFilter.MaxFilter(3)) for m in masks]
    pictures, warnings = [], []
    for i, mask in enumerate(masks):
        edge = grown[i]
        for k, other in enumerate(grown):
            if k != i:
                edge = ImageChops.subtract(edge, other)
        full = ImageChops.lighter(mask, edge).resize((size[0] * step, size[1] * step), Image.NEAREST).crop((0, 0, *sheet.size))
        one = sheet.copy()
        one.putalpha(ImageChops.multiply(alpha, full))
        box = one.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
        if box[0] == 0 or box[1] == 0 or box[2] == sheet.width or box[3] == sheet.height:
            warnings.append(f"pose {i + 1} touches the picture's edge: it may be cut off")
        pictures.append(one.crop(box))
    return pictures, warnings


def foot(picture):
    """The middle of what touches the ground, and the bottom."""
    low = picture.getchannel("A").crop((0, int(picture.height * 0.88), picture.width, picture.height))
    box = low.point(lambda v: 255 if v > 60 else 0).getbbox() or (0, 0, picture.width, 0)
    return [round((box[0] + box[2]) / 2, 1), picture.height]


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("sheet")
    p.add_argument("folder")
    p.add_argument("--names", required=True)
    p.add_argument("--height", type=int)
    p.add_argument("--format", choices=["webp", "png"], default="webp")
    p.add_argument("--check")
    args = p.parse_args()
    names = [n.strip() for n in args.names.split(",")]
    if len(set(names)) != len(names) or not all(re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", n) for n in names):
        p.error("--names needs a different name for each pose: letters, digits, - and _")
    if args.height is not None and args.height < 1:
        p.error("--height must be 1 or more")

    pictures, warnings = cut(Image.open(args.sheet).convert("RGBA"), len(names))
    scale = args.height / pictures[0].height if args.height else 1
    if scale > 1:
        warnings.append(f"made {scale:.1f} times larger than drawn: it will look soft")
    os.makedirs(args.folder, exist_ok=True)
    listing = os.path.join(args.folder, "sprites.json")
    sprites = json.load(open(listing, encoding="utf-8")) if os.path.exists(listing) else {}
    done = []
    for name, picture in zip(names, pictures):
        if scale != 1:
            picture = picture.resize((max(1, round(picture.width * scale)), max(1, round(picture.height * scale))), Image.LANCZOS)
        file = f"{name}.{args.format}"
        picture.save(os.path.join(args.folder, file), **({"quality": 90, "method": 4} if args.format == "webp" else {}))
        sprites[name] = {"file": file, "w": picture.width, "h": picture.height, "foot": foot(picture)}
        done.append((picture, sprites[name]))
        print(f"{file}: {picture.width}x{picture.height}, foot at {sprites[name]['foot'][0]:g}")
    with open(listing, "w", encoding="utf-8") as f:
        json.dump(sprites, f, indent=1)
        f.write("\n")
    if args.check:
        font = ImageFont.load_default()
        half = max(max(s["foot"][0], s["w"] - s["foot"][0], font.getlength(n) / 2) for n, (_, s) in zip(names, done)) + 10
        tall = max(s["h"] for _, s in done)
        page = Image.new("RGB", (round(half * 2 * len(done)), tall + 40), "#8a93a0")
        pen = ImageDraw.Draw(page)
        pen.line((0, tall + 10, page.width, tall + 10), fill="#fff")
        for i, (picture, s) in enumerate(done):
            middle = half * (2 * i + 1)
            page.paste(picture, (round(middle - s["foot"][0]), tall + 10 - s["h"]), picture)
            pen.text((middle - font.getlength(names[i]) / 2, tall + 18), names[i], fill="#000", font=font)
        page.save(args.check)
    for w in warnings:
        print("warning:", w)


if __name__ == "__main__":
    main()
