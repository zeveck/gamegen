#!/usr/bin/env python3
"""The character standing on every background, together on one sheet, to see
whether doors, beds, stairs, seats and counters fit them.

  scale-sheet.py <out.jpg> --sprite bo.webp --height 0.4 --ground 0.85
                 [--across 0.5] [--crop x,y,w,h] <background> [<background> ...]

--height is how tall the character is, head to feet, and --ground is how far
down their feet are. Both are shares of the background's height as the game
draws it, from 0 to 1; --across is a share of its width. The sprite's empty
edges don't count. --crop takes one frame out of a sheet of them.

A background can have numbers of its own, height,ground[,across], and more
than one spot, for a game that draws people smaller farther away:

  scale-sheet.py scale.jpg --sprite bo.webp --height 0.4 --ground 0.85 \\
    bg/street.webp bg/cellar.webp@0.55,0.9 bg/quay.webp@0.4,0.9,0.3@0.2,0.6,0.7

Up to 20 backgrounds go on a sheet; more go on <out>-2.jpg, and so on.
"""
import argparse
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ACROSS, CELL, TALL, EACH = 4, 480, 480, 20  # pictures in a row, their most width and height, and how many on a sheet
GAP, LABEL = 12, 22


def spot(text, default=0.5):
    """(height, ground, across) from "0.4,0.85" or "0.4,0.85,0.3"."""
    try:
        n = [float(x) for x in text.split(",")]
    except ValueError:
        n = []
    if len(n) not in (2, 3) or not 0 < n[0] <= 2 or not all(0 <= x <= 1 for x in n[1:]):
        raise ValueError(f"{text!r} should be height,ground or height,ground,across, as shares of the picture, such as 0.4,0.85")
    return n[0], n[1], n[2] if len(n) == 3 else default


def load(path):
    try:
        with Image.open(path) as im:
            return im.convert("RGBA")
    except OSError as e:
        raise ValueError(f"can't read {path}: {e.strerror or 'not a picture'}")


def figure(path, crop=None):
    """The character, trimmed to what's drawn, so a height is head to feet."""
    im = load(path)
    if crop:
        try:
            x, y, w, h = (int(n) for n in crop.split(","))
        except ValueError:
            raise ValueError("--crop is x,y,w,h in pixels: one frame of the sheet")
        if x < 0 or y < 0 or w < 1 or h < 1 or x + w > im.width or y + h > im.height:
            raise ValueError(f"--crop {crop} is outside {path}, which is {im.width}x{im.height}")
        im = im.crop((x, y, x + w, y + h))
    alpha = im.getchannel("A")
    if alpha.getextrema()[0] > 0:
        raise ValueError(f"{path} has no transparent background: give the character's own sprite")
    box = alpha.point(lambda v: 255 if v > 40 else 0).getbbox()
    if not box:
        raise ValueError(f"{path} is empty there")
    return im.crop(box)


def stand(path, who, spots):
    """A background, at the size it has on the sheet, with the character on each spot."""
    im = load(path)
    scale = min(CELL / im.width, TALL / im.height)
    im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
    page = Image.new("RGBA", im.size, (90, 90, 100, 255))
    page.alpha_composite(im)
    for height, ground, across in spots:
        h = max(1, round(height * im.height))
        one = who.resize((max(1, round(who.width * h / who.height)), h), Image.LANCZOS)
        page.paste(one, (round(across * im.width - one.width / 2), round(ground * im.height) - h), one)
    return page.convert("RGB")


def sheet(cells):
    rows = [cells[i:i + ACROSS] for i in range(0, len(cells), ACROSS)]
    wide = max(len(r) for r in rows) * (CELL + GAP) + GAP
    page = Image.new("RGB", (wide, sum(max(p.height for p, _ in r) + LABEL + GAP for r in rows) + GAP), "#22242c")
    pen, font, y = ImageDraw.Draw(page), ImageFont.load_default(), GAP
    for r in rows:
        for i, (picture, label) in enumerate(r):
            x = GAP + i * (CELL + GAP)
            pen.text((x, y + 4), label, fill="#fff", font=font)
            page.paste(picture, (x, y + LABEL))
        y += max(p.height for p, _ in r) + LABEL + GAP
    return page


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("out")
    p.add_argument("backgrounds", nargs="+")
    p.add_argument("--sprite", required=True)
    p.add_argument("--height", type=float)
    p.add_argument("--ground", type=float)
    p.add_argument("--across", type=float, default=0.5)
    p.add_argument("--crop")
    a = p.parse_args()
    try:
        who, cells = figure(a.sprite, a.crop), []
        for given in a.backgrounds:
            path, *own = given.split("@") if not os.path.isfile(given) else [given]
            if own:
                spots = [spot(s, a.across) for s in own]
            elif a.height is None or a.ground is None:
                raise ValueError(f"{path} has no numbers: give --height and --ground, or {path}@height,ground")
            else:
                spots = [spot(f"{a.height},{a.ground},{a.across}")]
            label = f"{os.path.basename(path)}  ({', '.join(f'{h:.0%}' for h, _, _ in spots)} tall)"
            cells.append((stand(path, who, spots), label))
        base, ext = os.path.splitext(a.out)
        if ext.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
            raise ValueError("the sheet's name should end in .jpg, .png or .webp")
        os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
        for n in range(0, len(cells), EACH):
            name = f"{base}-{n // EACH + 1}{ext}" if n else a.out
            sheet(cells[n:n + EACH]).save(name, quality=88)
            some = len(cells[n:n + EACH])
            print(f"{name}: the character on {some} background{'' if some == 1 else 's'}")
    except ValueError as e:
        sys.exit(f"scale-sheet: {e}")
    print("Look at each: could they walk through the doors, lie in the beds, climb the stairs, sit on the seats and reach the counters?")


if __name__ == "__main__":
    main()
