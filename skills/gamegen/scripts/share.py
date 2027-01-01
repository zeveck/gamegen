#!/usr/bin/env python3
"""The picture, title and words a link to a page shows when it's shared.

    python3 share.py add <page folder> --url https://.../ --about "..." [options]
    python3 share.py check https://.../

"add" works on any finished page (a design page, an older art sheet): it
makes a 1200x630 social.jpg beside the folder's index.html and writes the
tags for it into the page, replacing any it had. Run from the project folder.

    --url      the address the page will have (needed: shared pictures only
               work with full addresses)
    --about    a line or two about the page
    --title    otherwise the page's own <title>
    --picture  otherwise game/social-card.jpg. A game not built yet: its title
               mock picture, with --name
    --name     draw this on the picture (the game's name), in --font
    --font     a font file (.woff2, .ttf or .otf): the page's own
    --focus    where the main subject is in the picture, across and down, from
               0 to 1 (0.5,0.5 is the middle): it's put as near the middle as
               the picture allows, since some apps show only a square there
    --place    top, middle or bottom: where the name goes (otherwise bottom)
    --alt      what the picture shows
    --unlisted for an unlisted page, and a design or art page on the plans
               page: also ask search engines not to list it
               (a page that already asks keeps asking, with or without this)

"check" is for after publishing: it reads the live page's tags and loads the
picture from the address they give. With --unlisted, the page must also ask
search engines not to list it.

art-sheet.py and walkthrough.py do the same as "add" from their manifest's
"share": {"url", "about", "picture", "name", "focus", "place", "alt",
"unlisted"}, and
video.py uses the same tags for a trailer's page.
"""
import argparse
import hashlib
import html
import io
import os
import re
import sys
import urllib.error
import urllib.request

W, H = 1200, 630
SAFE = 570  # a name fits this wide, inside the middle 630x630
CARD = "game/social-card.jpg"
OURS = r'(?:description|(?:og|twitter):[\w:]+)'
HIDE = '<meta name="robots" content="noindex, nofollow, noarchive">'


def address(url):
    """The page's full address, ending in a slash. Raises ValueError."""
    if not re.match(r"^https://[^\s\"'<>?#]+$", str(url or "")):
        raise ValueError(f'"url" must be this page\'s full https address, not {url!r}')
    return str(url).rstrip("/") + "/"


def stamp(path):
    """A picture's ?v=...: it changes when the picture does, so apps that kept the old one fetch the new."""
    with open(path, "rb") as f:
        return "?v=" + hashlib.sha256(f.read()).hexdigest()[:8]


def short(text, most=200):
    """The first paragraph, cut at a sentence or a word if it's long: for pages given no "about"."""
    text = " ".join(re.split(r"\n\s*\n", str(text or "").strip())[0].split())
    if len(text) <= most:
        return text
    cut = text[:most]
    end = max(cut.rfind(p) for p in (". ", "! ", "? "))
    return cut[:end + 1] if end > 40 else cut[:cut.rfind(" ")].rstrip(",;:") + "…"


def tags(title, about="", url=None, image=None, size=(W, H), alt="", kind="website", extra=(), unlisted=False):
    """The page's tags, for its <head>. image: the picture's full address. unlisted: ask search engines not to list it."""
    out = []
    if about:
        out.append(("description", about))
    out += [("og:type", kind), ("og:title", title)]
    if about:
        out.append(("og:description", about))
    if url:
        out.append(("og:url", url))
        if image:
            out += [("og:image", image), ("og:image:width", size[0]), ("og:image:height", size[1])]
            if alt:
                out.append(("og:image:alt", alt))
        out += list(extra)
        if image:
            out.append(("twitter:card", "summary_large_image"))
    text = "".join(f'<meta {"property" if k.startswith("og:") else "name"}="{k}" content="{html.escape(str(v))}">' for k, v in out)
    return (HIDE if unlisted else "") + text + (f'<link rel="canonical" href="{html.escape(url)}">' if url else "")


def picture(source, dest, name="", font=None, focus=(0.5, 0.5), place="bottom"):
    """Make the 1200x630 picture, with the name on it if one is given."""
    from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
    with Image.open(source) as im:
        im = im.convert("RGBA")
        back = Image.new("RGBA", im.size, (21, 23, 28, 255))
        im = Image.alpha_composite(back, im).convert("RGB")
    scale = max(W / im.width, H / im.height)
    w, h = max(W, round(im.width * scale)), max(H, round(im.height * scale))
    if (w, h) != im.size:
        im = im.resize((w, h), Image.LANCZOS)
    left = min(max(round(focus[0] * w - W / 2), 0), w - W)
    top = min(max(round(focus[1] * h - H / 2), 0), h - H)
    im = im.crop((left, top, left + W, top + H))
    if name:
        def face(size):
            if not font:
                try:
                    return ImageFont.load_default(size)
                except TypeError:  # Pillow before 10.1 has one tiny default font
                    raise ValueError("this Pillow has no font big enough to draw the name: give a font file")
            f = ImageFont.truetype(font, size)
            try:  # a font with a range of weights: its bold
                axes = f.get_variation_axes()
                f.set_variation_by_axes([min(700, a["maximum"]) if a.get("name") in (b"Weight", "Weight") else a["default"] for a in axes])
            except OSError:
                pass
            return f

        draw = ImageDraw.Draw(im)
        words = name.split()

        def rows(f, most):  # the fewest lines that fit, or None
            lines, line = [], ""
            for word in words:
                longer = f"{line} {word}".strip()
                if draw.textlength(longer, font=f) <= SAFE:
                    line = longer
                    continue
                if not line or draw.textlength(word, font=f) > SAFE:
                    return None
                lines.append(line)
                line = word
            lines.append(line)
            return lines if len(lines) <= most else None

        # One line if it fits at a good size, otherwise as large as two or three allow.
        for size, most in [(s, 1) for s in range(120, 79, -4)] + [(s, 2 if s > 56 else 3) for s in range(120, 23, -4)]:
            f = face(size)
            lines = rows(f, most)
            if lines:
                break
        else:
            raise ValueError(f"the name is too long to draw on the picture: {name!r}")
        up, down = f.getmetrics()
        step = round((up + down) * 1.02)
        box = draw.textbbox((0, 0), lines[0], font=f)
        end = draw.textbbox((0, step * (len(lines) - 1)), lines[-1], font=f)
        tall = end[3] - box[1]  # from the first line's top to the last one's bottom, as drawn
        y = {"top": 44, "middle": (H - tall) / 2, "bottom": H - 44 - tall}[place] - box[1]
        spots = [((W - draw.textlength(line, font=f)) / 2, y + step * i, line) for i, line in enumerate(lines)]
        # A soft shadow behind it, so it reads on any picture: a close one round the letters, and a wide faint one.
        shade = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(shade)
        for x, at, line in spots:
            d.text((x, at), line, font=f, fill=255, stroke_width=size // 14, stroke_fill=255)
        near = shade.filter(ImageFilter.GaussianBlur(size / 14)).point(lambda v: min(170, round(v * 1.3)))
        wide = shade.filter(ImageFilter.GaussianBlur(size / 2.2)).point(lambda v: min(120, round(v * 1.1)))
        im = Image.composite(Image.new("RGB", (W, H), (12, 12, 18)), im, ImageChops.screen(near, wide))
        d = ImageDraw.Draw(im)
        for x, at, line in spots:
            d.text((x, at), line, font=f, fill=(255, 255, 255))
    im.save(dest, quality=88, optimize=True)


def make(folder, share, title, font=None, about=""):
    """social.jpg in the folder, and the tags for its page. share: the manifest's "share" (or None: words only)."""
    share = share or {}
    about = short(share.get("about") or about)
    dest = os.path.join(folder, "social.jpg")
    unlisted = bool(share.get("unlisted"))
    if not share.get("url"):
        if os.path.isfile(dest):
            os.remove(dest)
        return tags(title, about, unlisted=unlisted)
    url = address(share["url"])
    source, name = share.get("picture") or CARD, share.get("name") or ""
    if not os.path.isfile(source):
        raise ValueError(f"there's no picture to share the page with: {source} doesn't exist"
                         + ("" if share.get("picture") else ' (give "picture": the title mock picture, with the game\'s "name")'))
    focus = share.get("focus") or (0.5, 0.5)
    if len(focus) != 2 or not all(isinstance(x, (int, float)) and 0 <= x <= 1 for x in focus):
        raise ValueError('"focus" is two numbers from 0 to 1, across and down')
    if share.get("place", "bottom") not in ("top", "middle", "bottom"):
        raise ValueError('"place" is top, middle or bottom')
    if os.path.realpath(source) == os.path.realpath(dest):
        raise ValueError(f"{source} is the picture this makes: give the one it's made from")
    try:
        picture(source, dest, name, font, focus, share.get("place", "bottom"))
    except OSError as e:
        raise ValueError(f"can't make the picture from {source}{' and ' + font if font and name else ''}: {e}")
    return tags(title, about, url, url + "social.jpg" + stamp(dest), alt=share.get("alt") or name or title, unlisted=unlisted)


def put(page, new):
    """The page with these tags in its head, in place of any it had."""
    m = re.search(r"</head\s*>", page, re.I)
    if not m:
        raise ValueError("the page has no </head>")
    head, rest = page[:m.start()], page[m.start():]
    quoted = r"""(?:"[^"]*"|'[^']*'|[^'">])*"""
    ours = f"(?:robots|{OURS})" if HIDE in new else OURS
    head = re.sub(rf"""\s*<meta\b(?={quoted}\s(?:name|property)\s*=\s*["']?{ours}["'\s/>]){quoted}>""", "", head, flags=re.I)
    head = re.sub(rf"""\s*<link\b(?={quoted}\srel\s*=\s*["']?canonical\b){quoted}>""", "", head, flags=re.I)
    t = re.search(r"</title\s*>", head, re.I)
    at = t.end() if t else len(head)
    return head[:at] + new + head[at:] + rest


def add(a):
    path = os.path.join(a.folder, "index.html")
    try:
        with open(path, encoding="utf-8", newline="") as f:
            page = f.read()
    except OSError as e:
        raise ValueError(f"can't read {path}: {e.strerror}")
    title = a.title
    if not title:
        t = re.search(r"<title[^>]*>(.*?)</title\s*>", page, re.I | re.S)
        title = " ".join(html.unescape(t[1]).split()) if t else ""
    if not title:
        raise ValueError("the page has no <title>: give --title")
    try:
        focus = [float(x) for x in a.focus.split(",")]
    except ValueError:
        focus = []
    if len(focus) != 2:
        raise ValueError("--focus is two numbers from 0 to 1, such as 0.3,0.5")
    new = make(a.folder, {"url": address(a.url), "about": a.about, "picture": a.picture, "name": a.name, "focus": focus,
                          "place": a.place, "alt": a.alt, "unlisted": a.unlisted}, title, a.font)
    page = put(page, new)
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(page)
    print(f"share: {path} and its social.jpg, for {address(a.url)}")
    print("share: look at the picture, and at its middle square alone (630x630): the name and the main subject belong inside it")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (gamegen page check)", "Cache-Control": "no-cache"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.read(20_000_000)
    except urllib.error.HTTPError as e:
        raise ValueError(f"{url} answers {e.code}")
    except (OSError, ValueError) as e:
        raise ValueError(f"can't load {url}: {getattr(e, 'reason', e)}")


def check(url, unlisted=False):
    page = get(url).decode("utf-8", "replace")
    found = {}
    for tag in re.findall(r"""<meta\b(?:"[^"]*"|'[^']*'|[^'">])*>""", page, re.I):
        at = {k.lower(): html.unescape(v[1:-1]) for k, v in re.findall(r"""([\w:-]+)\s*=\s*("[^"]*"|'[^']*')""", tag)}
        found.setdefault(at.get("property") or at.get("name"), at.get("content", ""))
    lost = [k for k in ("description", "og:title", "og:description", "og:url", "og:image", "og:image:width",
                        "og:image:height", "og:image:alt", "twitter:card") if not found.get(k)]
    if lost:
        raise ValueError(f"{url} has no {', '.join(lost)}")
    if found["og:url"].rstrip("/") != url.split("#")[0].split("?")[0].rstrip("/"):
        raise ValueError(f"{url} says its address is {found['og:url']}")
    if unlisted and "noindex" not in (found.get("robots") or "").lower():
        raise ValueError(f"{url} doesn't ask search engines not to list it (share.py add ... --unlisted)")
    from PIL import Image
    try:
        with Image.open(io.BytesIO(get(found["og:image"]))) as im:
            size = im.size
    except OSError:
        raise ValueError(f"{found['og:image']} isn't a picture")
    said = (found["og:image:width"], found["og:image:height"])
    if tuple(map(str, size)) != said:
        raise ValueError(f"{found['og:image']} is {size[0]}x{size[1]}, but the page says {said[0]}x{said[1]}")
    print(f"share: ok: {found['og:title']} | {found['og:image']} loads, {size[0]}x{size[1]}")


def main():
    p = argparse.ArgumentParser(prog="share.py", description="The picture, title and words a link to a page shows when it's shared.")
    sub = p.add_subparsers(dest="do", required=True)
    a = sub.add_parser("add")
    a.add_argument("folder")
    a.add_argument("--url", required=True)
    a.add_argument("--about", required=True)
    for k in ("title", "picture", "name", "font", "alt"):
        a.add_argument(f"--{k}")
    a.add_argument("--focus", default="0.5,0.5")
    a.add_argument("--place", default="bottom", choices=("top", "middle", "bottom"))
    c = sub.add_parser("check")
    c.add_argument("url")
    for q in (a, c):
        q.add_argument("--unlisted", action="store_true")
    o = p.parse_args()
    try:
        add(o) if o.do == "add" else check(o.url, o.unlisted)
    except ValueError as e:
        sys.exit(f"share: {e}")


if __name__ == "__main__":
    main()
