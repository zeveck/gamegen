#!/usr/bin/env python3
"""Build a game's walkthrough: a page that follows one full run of the game.

    python3 walkthrough.py <manifest.json>

Run from the project folder. The manifest (written by the skill, from a real
playthrough) holds the chapters; this script makes web-sized copies of every
screenshot, copies the font, and writes index.html, all next to the manifest
(usually .gamegen/walkthrough/). It never changes the game's own files.
Paths in the manifest are relative to the project folder.

Manifest:
{
  "title": "Bloom Hop: Walkthrough",
  "intro": "One full run of the game, start to finish. ...",
  "play": "https://bloomhop.example.com/",     (the game's address: a Play now button)
  "font": "game/fonts/Fredoka.woff2",       (optional: headings, menu, names, buttons)
  "body_font": "game/fonts/Nunito.woff2",   (optional: the game's readable text font)
  "colors": {"bg": "#16241c", "text": "#f3ead8", "accent": "#e0a030"},
  "hero": {"file": ".gamegen/walkthrough/shots/title.png", "alt": "...",
           "caption": "The title screen"},                    (optional; beside the intro)
  "chapters": [
    {"title": "The first pond", "blocks": [
      {"text": "Paragraphs of plain text.\\n\\nA blank line starts a new one."},
      {"shot": ".gamegen/walkthrough/shots/01-pond.png", "alt": "...",
       "caption": "..."},
      {"say": "Hop quickly, the pads are sinking!", "who": "Old Toad"}
    ]}
  ],
  "share": {"url": "https://example.com/plans/bloom-hop/walkthrough/", "about": "..."}
                                (on the plans page: how a link to it looks when shared; see share.py)
}
"""
import html
import json
import os
import re
import shutil
import sys

sys.dont_write_bytecode = True  # no __pycache__ in the plugin's folder
import share  # noqa: E402  (beside this script)

WIDTH = 1280  # screenshots are shown up to this wide
HEX = re.compile(r"^#(?:[0-9a-fA-F]{3}){1,2}$")
MAX_FILES, MAX_BYTES = 256, 60_000_000  # per publish: the artifact tools' limits, with room


def colour(value, default):
    """A #rgb or #rrggbb colour, as #rrggbb; anything else gives the default."""
    if not isinstance(value, str) or not HEX.match(value):
        return default
    if len(value) == 4:
        value = "#" + "".join(ch * 2 for ch in value[1:])
    return value.lower()


def fail(msg):
    sys.exit(f"walkthrough: {msg}")


def main():
    if len(sys.argv) != 2:
        fail("usage: walkthrough.py <manifest.json>")
    try:
        from PIL import Image
    except ImportError:
        fail("needs Pillow (pip install Pillow)")
    manifest_path = sys.argv[1]
    try:
        with open(manifest_path) as f:
            m = json.load(f)
    except (OSError, ValueError) as e:
        fail(f"can't read {manifest_path}: {e}")
    out = os.path.dirname(os.path.abspath(manifest_path))
    # It clears img/ and fonts/ next to the manifest, so it only ever works in
    # a .gamegen folder, never in the game's own.
    if "/.gamegen/" not in out.replace(os.sep, "/") + "/":
        fail(f"the manifest must be in a .gamegen folder (such as .gamegen/walkthrough/), not {out}")
    for sub in ("img", "fonts"):
        shutil.rmtree(os.path.join(out, sub), ignore_errors=True)
        os.makedirs(os.path.join(out, sub))

    missing, unreadable, used = [], [], set()

    def name_for(src, ext):
        stem = re.sub(r"[^a-z0-9_-]+", "-", os.path.splitext(os.path.basename(src))[0].lower()).strip("-") or "shot"
        n, i = stem, 2
        while f"{n}{ext}" in used:
            n, i = f"{stem}-{i}", i + 1
        used.add(f"{n}{ext}")
        return f"{n}{ext}"

    def picture(src):
        if not src or not os.path.isfile(src):
            missing.append(src or "(a screenshot with no file)")
            return None, 0, 0
        try:
            im = Image.open(src)
        except Exception:
            unreadable.append(src)
            return None, 0, 0
        if getattr(im, "is_animated", False):  # a short clip: keep it as it is
            dest = name_for(src, os.path.splitext(src)[1].lower())
            shutil.copyfile(src, os.path.join(out, "img", dest))
            return f"img/{dest}", im.width, im.height
        im.thumbnail((WIDTH, WIDTH))
        dest = name_for(src, ".jpg")
        im.convert("RGB").save(os.path.join(out, "img", dest), quality=85, optimize=True)
        return f"img/{dest}", im.width, im.height

    e = html.escape

    def paragraphs(text):
        return "".join(f"<p>{e(p.strip())}</p>" for p in re.split(r"\n\s*\n", str(text)) if p.strip())

    c = m.get("colors", {})
    bg, fg, accent = colour(c.get("bg"), "#15171c"), colour(c.get("text"), "#f2efe8"), colour(c.get("accent"), "#e0a030")
    # The game's font for headings, the menu, names and buttons; paragraphs
    # in a plain font (or the game's own readable one, "body_font"), since a
    # pixel or display font is hard to read at length.
    font_css, family, head_font = "", "system-ui, sans-serif", "system-ui, sans-serif"
    for key, face in (("font", "Game"), ("body_font", "GameText")):
        if m.get(key):
            if os.path.isfile(m[key]):
                dest = name_for(m[key], os.path.splitext(m[key])[1].lower())
                shutil.copyfile(m[key], os.path.join(out, "fonts", dest))
                font_css += f"@font-face{{font-family:{face};src:url(fonts/{dest})}}"
                if key == "font":
                    head_font = f"{face}, {head_font}"
                else:
                    family = f"{face}, {family}"
            else:
                missing.append(m[key])

    title = m.get("title", "Walkthrough")
    play = m.get("play") or ""
    if play and not re.match(r"^https?://[^\s\"'<>]+$", str(play)):
        fail(f'"play" must be the game\'s web address (https://...), not {play!r}')
    button = f'<p class="play"><a href="{e(play)}">Play now</a></p>' if play else ""
    body, nav, chapters = [], [], []
    hero = m.get("hero")
    head, under_title = "", button
    if hero:
        src, w, h = picture(hero.get("file"))
        if src:
            # A framed picture beside the intro, not a full-width banner: a
            # title screen that fills the page looks like the game itself.
            head = (f'<figure><img src="{e(src)}" alt="{e(hero.get("alt", ""))}" width="{w}" height="{h}">'
                    f'<figcaption>{e(hero.get("caption") or "The title screen")}</figcaption></figure>')
            head, under_title = f'<div class="shot">{head}{button}</div>', ""  # Play now under the picture
    body.append(f'<header class="hero">{head}<div><h1>{e(title)}</h1>{under_title}{paragraphs(m.get("intro", ""))}</div></header>')

    for n, ch in enumerate(m.get("chapters", []), 1):
        sid = f"ch{n}"
        nav.append(f'<a href="#{sid}">{n}. {e(ch.get("title", ""))}</a>')
        parts = [f'<section id="{sid}"><h2>{n}. {e(ch.get("title", ""))}</h2>']
        for b in ch.get("blocks", []):
            if "shot" in b:
                src, w, h = picture(b["shot"])
                if src:
                    cap = f"<figcaption>{e(b['caption'])}</figcaption>" if b.get("caption") else ""
                    parts.append(f'<figure><img src="{e(src)}" alt="{e(b.get("alt") or b.get("caption", ""))}" '
                                 f'width="{w}" height="{h}" loading="lazy">{cap}</figure>')
            elif "say" in b:
                who = f"<cite>{e(b['who'])}</cite>" if b.get("who") else ""
                parts.append(f"<blockquote>{who}<p>{e(str(b['say']))}</p></blockquote>")
            elif "text" in b:
                parts.append(paragraphs(b["text"]))
        parts.append("</section>")
        chapters.append("".join(parts))

    problems = []
    if missing:
        problems.append("these files don't exist:\n  " + "\n  ".join(dict.fromkeys(missing)))
    if unreadable:
        problems.append("these can't be read as pictures:\n  " + "\n  ".join(dict.fromkeys(unreadable)))
    if problems:
        fail("\n".join(problems))

    # As on the art sheet: the menu stays one row (it scrolls sideways if it
    # must), so the 64px scroll margin always clears it.
    css = f"""{font_css}
*{{box-sizing:border-box}}body{{margin:0;background:{bg};color:{fg};font:18px/1.6 {family}}}
img{{max-width:100%;height:auto;display:block}}a{{color:{accent}}}
.hero{{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:clamp(24px,3vw,48px);align-items:start;padding:32px 5vw 24px;max-width:1500px;margin:0 auto}}
.hero:not(:has(figure)){{display:block;max-width:none}}.hero figure{{margin:0}}.hero img{{width:auto;max-height:80vh;margin:0 auto}}.hero div{{max-width:80ch}}.shot .play{{text-align:center;margin:16px 0 0}}
@media (max-width:820px){{.hero{{grid-template-columns:1fr;gap:16px;padding-top:20px}}}}
h1{{margin:0 0 12px;font-size:clamp(28px,5vw,48px);line-height:1.1}}
nav{{position:sticky;top:0;z-index:1;display:flex;gap:18px;overflow-x:auto;white-space:nowrap;scrollbar-width:thin;padding:10px 5vw;font-size:16px;background:{bg}ee;border-bottom:1px solid {accent}55}}
main{{padding:0 5vw 64px;max-width:960px;margin:0 auto}}section{{padding-top:40px;scroll-margin-top:64px}}h2{{color:{accent};margin:0 0 12px}}
p{{max-width:70ch}}figure{{margin:20px 0;background:#ffffff0d;border-radius:10px;overflow:hidden}}
figure img{{max-height:80vh;width:auto;margin:0 auto}}
figcaption{{padding:8px 12px;font-size:16px;opacity:.85}}
blockquote{{margin:16px 0;padding:8px 16px;border-left:4px solid {accent};background:#ffffff0d;border-radius:0 10px 10px 0}}
blockquote p{{margin:4px 0;font-style:italic}}cite{{font-style:normal;font-weight:bold;color:{accent}}}
a:focus-visible{{outline:3px solid {accent};outline-offset:3px}}
h1,h2,nav,cite,.play a{{font-family:{head_font}}}
.play a{{display:inline-block;padding:12px 28px;border-radius:999px;background:{accent};color:{bg};font-weight:bold;font-size:20px;text-decoration:none}}
main>.play{{margin-top:48px;text-align:center;max-width:none}}"""
    try:
        tags = share.make(out, m.get("share"), title, m.get("font"), m.get("intro", ""))
    except ValueError as err:
        fail(err)
    page = (f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<title>{e(title)}</title>{tags}<style>{css}</style></head><body>'
            + "".join(body) + f'<nav aria-label="Chapters">{"".join(nav)}</nav><main>'
            + "".join(chapters) + button + "</main></body></html>")
    with open(os.path.join(out, "index.html"), "w") as f:
        f.write(page)

    files = sorted(os.path.relpath(os.path.join(d, n), out) for d, _, ns in os.walk(out) for n in ns
                   if os.path.relpath(d, out).split(os.sep)[0] in ("img", "fonts") or os.path.join(d, n) == os.path.join(out, "social.jpg"))
    files.insert(0, "index.html")
    total = sum(os.path.getsize(os.path.join(out, f)) for f in files)
    shots = sum(1 for f in files if f.startswith("img"))
    if not play:
        print('walkthrough: no "play" address, so no Play now button: add it once the game is published')
    print(f"walkthrough: {out}/index.html, {len(chapters)} chapters, {shots} pictures, {total / 1e6:.1f} MB")
    # Batches that fit one publish each, index.html in the first.
    batches, cur, size = [], [], 0
    for f in files:
        b = os.path.getsize(os.path.join(out, f))
        if cur and (len(cur) >= MAX_FILES or size + b > MAX_BYTES):
            batches.append(cur)
            cur, size = [], 0
        cur.append(f)
        size += b
    batches.append(cur)
    with open(os.path.join(out, "batches.json"), "w") as f:
        json.dump(batches, f, indent=1)
    if len(batches) > 1:
        print(f"walkthrough: {len(batches)} batches to publish, listed in {out}/batches.json")


if __name__ == "__main__":
    main()
