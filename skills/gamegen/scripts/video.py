#!/usr/bin/env python3
"""Make a game's trailer or video: an mp4 of real play, with its sound.

    python3 video.py check            is ffmpeg here? (says how to get it if not)
    python3 video.py <manifest.json>  build the mp4 the manifest describes
    python3 video.py page <page.json> build the trailer's web page (see page())
    python3 video.py trailers <trailers.json>   the page of every trailer (see trailers())

Run from the project folder; paths in the manifest are relative to it. The
clips come from video-capture.cjs: a folder of frames (000000.jpg, ...) and
clip.json, with the sounds the game started during the clip. This script
puts the parts in order (clips, trimmed, and title cards), fades between
them, mixes the game's own audio files where the game played them (plus an
optional music track under everything), and encodes H.264 + AAC at 48 kHz,
which Steam, browsers and social sites all take.

Manifest:
{
  "out": "media/trailer.mp4",
  "size": [1920, 1080],                  (optional; [1080, 1920] vertical, [1080, 1080] square)
  "root": "game",                        (the folder the game was served from: sound URLs map into it)
  "font": "game/fonts/Fredoka.ttf",      (optional, for the cards)
  "colors": {"bg": "#16241c", "text": "#f3ead8", "accent": "#e0a030"},
  "music": {"file": "game/audio/theme.mp3", "volume": 0.8},   (optional: one track under it all;
                                          the clips' own logged music (sounds 20 s or longer) is
                                          then left out; a clip's recorded audio.wav is kept whole,
                                          so record with the game's music setting off)
  "fade": 0.3,                           (seconds, through black, between parts; 0 for cuts)
  "crf": 18,                             (optional: picture quality; 23 makes a busy trailer a
                                          third to a half smaller)
  "game_area": [655, 0, 610, 1080],      (optional: where the game is in the clips' frames, for a
                                          game narrower than the video, such as a portrait game
                                          in a wide trailer: it fills the height, over a blurred,
                                          darkened copy of itself)
  "parts": [
    {"clip": ".gamegen/video/clips/01-pond", "from": 0.5, "to": 6},   ("game_area" here: this clip's own)
    {"card": "Bloom Hop", "sub": "hop every pad · eat every fly", "seconds": 2.5},
    {"image": "game/social-card.jpg", "seconds": 3}
  ]
}
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import unquote, urlparse

sys.dont_write_bytecode = True  # no __pycache__ in the plugin's folder
import share  # noqa: E402  (beside this script)

FPS = 30
RATE = 48000
MUSIC_SECONDS = 20  # a sound this long (looping or not) counts as the clip's music
HEX = re.compile(r"^#(?:[0-9a-fA-F]{3}){1,2}$")
INSTALL = """video: ffmpeg isn't installed, so there's no video this time. To get it:
  Mac: brew install ffmpeg
  Ubuntu or Debian: sudo apt install ffmpeg
  Windows: winget install ffmpeg"""


def fail(msg):
    sys.exit(f"video: {msg}")


def have_ffmpeg():
    return shutil.which("ffmpeg") and shutil.which("ffprobe")


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        fail(f"ffmpeg failed:\n{r.stderr[-1500:]}")
    return r


def colour(value, default):
    if not isinstance(value, str) or not HEX.match(value):
        return default
    if len(value) == 4:
        value = "#" + "".join(ch * 2 for ch in value[1:])
    return value.lower()


def length_of(path, cache={}):
    if path not in cache:
        r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                           capture_output=True, text=True)
        try:
            cache[path] = float(r.stdout.strip())
        except ValueError:
            cache[path] = 0.0
    return cache[path]


def share_menu(url, vname, title, bg, fg, accent, head):
    """The trailer page's Share button and its menu: the video's own link, the
    page's link, the device's share menu where it has one, and the file.
    Returns (css, html)."""
    import html
    from urllib.parse import quote
    e = html.escape
    v = e(url + quote(vname))
    css = f"""
.links{{position:relative}}
.share summary{{display:inline-block;padding:10px 26px;border:2px solid {accent};border-radius:999px;color:{accent};font:bold 20px {head};cursor:pointer;list-style:none}}
.share summary::-webkit-details-marker{{display:none}}
.share div{{position:absolute;left:0;bottom:calc(100% + 12px);z-index:2;width:min(300px,100%);padding:8px;border:2px solid {accent};border-radius:16px;background:{bg};box-shadow:0 10px 30px #0008}}
.share div>*{{display:block;width:100%;padding:11px 14px;border:0;border-radius:10px;background:none;color:{fg};font:inherit;line-height:1.3;text-align:left;text-decoration:none;cursor:pointer}}
.share div>:hover{{background:color-mix(in srgb,{accent} 22%,transparent)}}
.share [hidden]{{display:none}}
.share summary:focus-visible,.share button:focus-visible{{outline:3px solid {accent};outline-offset:3px}}"""
    menu = (f'<details class="share"><summary>Share</summary><div>'
            f'<button type="button" data-copy="{v}">Copy video link</button>'
            f'<button type="button" data-copy="{e(url)}">Copy page link</button>'
            f'<button type="button" data-share="{v}" data-title="{e(title)}: Trailer" hidden>Share…</button>'
            f'<a href="{e(quote(vname))}" download="{e(re.sub(r"[^A-Za-z0-9]+", "-", title).strip("-").lower() or "game")}-trailer.mp4">Download video</a>'
            f'</div></details>' + """<script>
{ const box = document.querySelector('.share'), send = box.querySelector('[data-share]');
  send.hidden = !navigator.share;
  send.addEventListener('click', () => { navigator.share({ title: send.dataset.title, url: send.dataset.share }).catch(() => {}); box.open = false; });
  box.querySelectorAll('[data-copy]').forEach((b) => { const name = b.textContent; let back;
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Link copied'; }
      catch { prompt('Copy this link:', b.dataset.copy); }
      clearTimeout(back); back = setTimeout(() => { b.textContent = name; }, 2000);
    }); });
  addEventListener('click', (ev) => { if (!box.contains(ev.target)) box.open = false; });
  addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && box.open) { box.open = false; box.querySelector('summary').focus(); } }); }
</script>""")
    return css, menu


def page():
    """The trailer's own page: the video, large, with the game's name, a line
    about it, Play now, and a link to the walkthrough. Written next to
    page.json (in a .gamegen folder): index.html, the video, its poster
    picture and the fonts. Paths are relative to the project folder.

    {
      "title": "Bloom Hop",
      "about": "Hop every pad, eat every fly, make the pond bloom.",
      "video": "media/trailer.mp4",
      "poster": "game/social-card.jpg",       (optional: the share picture; else a frame a third in)
      "play": "https://bloomhop.example.com/", (optional: the Play now button)
      "walkthrough": "../walkthrough/",        (optional)
      "url": "https://example.com/plans/bloom-hop/trailer/", (optional: where this page will be, so a
                                                shared link shows the picture and video,
                                                and the page has a Share button)
      "unlisted": true,                        (optional: ask search engines not to list it)
      "font": "game/fonts/Fredoka.ttf",        (optional: headings and buttons)
      "body_font": "game/fonts/Nunito.ttf",    (optional: the line about it)
      "colors": {"bg": "#16241c", "text": "#f3ead8", "accent": "#e0a030"}
    }
    """
    import html
    from urllib.parse import quote
    from PIL import Image
    if len(sys.argv) != 3:
        fail("usage: video.py page <page.json>")
    try:
        with open(sys.argv[2]) as f:
            m = json.load(f)
    except (OSError, ValueError) as e:
        fail(f"can't read {sys.argv[2]}: {e}")
    out = os.path.dirname(os.path.abspath(sys.argv[2]))
    if "/.gamegen/" not in out.replace(os.sep, "/") + "/":
        fail(f"page.json must be in a .gamegen folder (such as .gamegen/trailer/), not {out}")
    video = m.get("video") or ""
    missing = [p for p in (video, m.get("poster"), m.get("font"), m.get("body_font")) if p and not os.path.isfile(p)]
    if not video:
        missing.append("(no video)")
    if missing:
        fail("these files don't exist:\n  " + "\n  ".join(missing))
    for key in ("play", "walkthrough"):
        v = m.get(key)
        if v and not re.match(r"^(https?://|\.\./|/)[^\s\"'<>]*$", str(v)):
            fail(f'"{key}" must be a web address or a path like ../walkthrough/, not {v!r}')
    url = m.get("url")
    if url:
        if not re.match(r"^https://[^\s\"'<>?#]+$", str(url)):
            fail(f'"url" must be this page\'s full https address, not {url!r}')
        url = url.rstrip("/") + "/"
    for name in os.listdir(out):
        if name in ("index.html", "fonts") or name.endswith((".mp4", ".jpg")):
            p = os.path.join(out, name)
            shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    vname = os.path.basename(video)
    shutil.copyfile(video, os.path.join(out, vname))
    poster = m.get("poster") or ("game/social-card.jpg" if os.path.isfile("game/social-card.jpg") else None)
    if poster:
        with Image.open(poster) as im:
            im.convert("RGB").save(os.path.join(out, "poster.jpg"), quality=90)
    else:
        if not have_ffmpeg():
            print(INSTALL)
            sys.exit(1)
        run(["ffmpeg", "-y", "-v", "error", "-ss", f"{length_of(video) / 3:.2f}", "-i", video, "-frames:v", "1", "-q:v", "3",
             os.path.join(out, "poster.jpg")])
    w, h = 1920, 1080
    if have_ffmpeg():
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height", "-of", "csv=p=0", video],
                           capture_output=True, text=True).stdout.strip().split(",")
        if len(r) == 2 and all(x.isdigit() for x in r):
            w, h = int(r[0]), int(r[1])
    e = html.escape
    c = m.get("colors", {})
    bg, fg, accent = colour(c.get("bg"), "#15171c"), colour(c.get("text"), "#f2efe8"), colour(c.get("accent"), "#e0a030")
    os.makedirs(os.path.join(out, "fonts"), exist_ok=True)
    font_css, head, body = "", "system-ui, sans-serif", "system-ui, sans-serif"
    for key, face in (("font", "Game"), ("body_font", "GameText")):
        if m.get(key):
            dest = os.path.basename(m[key]).lower()
            shutil.copyfile(m[key], os.path.join(out, "fonts", dest))
            font_css += f"@font-face{{font-family:{face};src:url(fonts/{e(dest)})}}"
            if key == "font":
                head = f"{face}, {head}"
            else:
                body = f"{face}, {body}"
    title = m.get("title") or "Trailer"
    links = ""
    if m.get("play"):
        links += f'<a class="play" href="{e(m["play"])}">Play now</a>'
    share_css = ""
    if url:
        share_css, menu = share_menu(url, vname, title, bg, fg, accent, head)
        links += menu
    if m.get("walkthrough"):
        links += f'<a class="more" href="{e(m["walkthrough"])}">Read the walkthrough</a>'
    tall = h > w
    css = f"""{font_css}
*{{box-sizing:border-box}}body{{margin:0;background:{bg};color:{fg};font:18px/1.6 {body}}}
main{{max-width:{"min(560px,calc(42vh + 10vw))" if tall else "min(1280px,calc(118vh + 10vw))"};margin:0 auto;padding:clamp(16px,4vw,48px) 5vw 64px}}
h1{{font-family:{head};margin:0 0 8px;font-size:clamp(28px,5vw,48px);line-height:1.1}}
p{{margin:0 0 20px;max-width:70ch}}
video{{display:block;width:100%;height:auto;border-radius:12px;background:#000}}
.links{{display:flex;flex-wrap:wrap;gap:16px 24px;align-items:center;margin-top:24px}}
.play{{display:inline-block;padding:12px 28px;border-radius:999px;background:{accent};color:{bg};font:bold 20px {head};text-decoration:none}}
.more{{color:{accent};font-family:{head}}}
a:focus-visible{{outline:3px solid {accent};outline-offset:3px}}""" + share_css
    about = f"<p>{e(m['about'])}</p>" if m.get("about") else ""
    name, still = f"{title}: Trailer", os.path.join(out, "poster.jpg")
    if url:  # shared pictures and videos need full addresses
        with Image.open(still) as im:
            size = im.size
        v = url + quote(vname)
        tags = share.tags(name, m.get("about"), url, url + "poster.jpg" + share.stamp(still), size, m.get("alt") or title, "video.other",
                          [("og:video", v), ("og:video:secure_url", v), ("og:video:type", "video/mp4"),
                           ("og:video:width", w), ("og:video:height", h)], bool(m.get("unlisted")))
    else:
        tags = share.tags(name, m.get("about"), kind="video.other", unlisted=bool(m.get("unlisted")))
    doc = (f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
           f'<meta name="viewport" content="width=device-width, initial-scale=1">'
           f'<title>{e(title)}: Trailer</title>{tags}<style>{css}</style></head><body><main>'
           f'<h1>{e(title)}</h1>{about}'
           f'<video controls playsinline preload="metadata" poster="poster.jpg" width="{w}" height="{h}">'
           f'<source src="{e(vname)}" type="video/mp4"></video>'
           + (f'<div class="links">{links}</div>' if links else "") + "</main></body></html>")
    with open(os.path.join(out, "index.html"), "w") as f:
        f.write(doc)
    size = sum(os.path.getsize(os.path.join(d, n)) for d, _, ns in os.walk(out) for n in ns if n != "page.json") / 1e6
    print(f"video: {out}/index.html, with {vname} and its poster, {size:.1f} MB")


def trailers():
    """A page of every game's trailer, on the gallery's site: a still for
    each, which plays the trailer right there when clicked (or opens its
    page without JavaScript), with Play now. Written as index.html next to
    trailers.json, which lists them, newest first; links are as the page
    will use them (relative to it, or full addresses).

    {
      "title": "Synaptic Noise: trailers",     (the browser tab's title)
      "brand": {                               (optional: the site's own heading, copied as it is
        "head": "<link href=... rel=stylesheet>",   from the gallery's page, its fonts and style;
        "css": ".logo { ... }",                     without it, the title is the heading)
        "header": "<h1 class=\"logo\"><img src=\"/logo.png\" alt=\"\">...</h1>",
        "foot": "<script src=/search.js></script>"   (the site's own scripts that its gallery has too,
      },                                             such as a search: the cards are article.game)
      "order": "daily",                        (optional: a shuffle that stays the same all day,
                                                and changes each day; otherwise as listed)
      or "order": {"script": "/daily-order.js", "from": "/"}
                                               (the site's own daily order, shared with its gallery:
                                                the script defines dailyOrder.arrange(container, cards,
                                                titleOf, newest) and dailyOrder.titles(doc), and the
                                                gallery page at "from" lists the games newest first)
      "games": [
        {"title": "Bloom Hop", "about": "Hop every pad...", "video": "../plans/bloom-hop/trailer/trailer.mp4",
         "poster": "../plans/bloom-hop/trailer/poster.jpg", "page": "../plans/bloom-hop/trailer/",
         "play": "https://bloomhop.example.com/"}
      ]
    }
    """
    import html
    if len(sys.argv) != 3:
        fail("usage: video.py trailers <trailers.json>")
    try:
        with open(sys.argv[2]) as f:
            m = json.load(f)
    except (OSError, ValueError) as e:
        fail(f"can't read {sys.argv[2]}: {e}")
    e = html.escape
    ok = re.compile(r"^(https?://|\.\./|\./|/)?[^\s\"'<>:]*$|^https?://[^\s\"'<>]+$")
    cards = []
    for g in m.get("games", []):
        for key in ("video", "poster", "page", "play"):
            if g.get(key) and not ok.match(str(g[key])):
                fail(f'{g.get("title", "a game")}: "{key}" must be a web address or a path, not {g[key]!r}')
        if not g.get("video") or not g.get("title"):
            fail(f"each game needs a title and a video: {json.dumps(g)[:80]}")
        t = e(g["title"])
        poster = f'<img src="{e(g["poster"])}" alt="" loading="lazy">' if g.get("poster") else ""
        # Beside a video, "Play now" could mean the trailer.
        play = f'<a class="play" href="{e(g["play"])}">Play the game</a>' if g.get("play") else ""
        about = f'<p>{e(g["about"])}</p>' if g.get("about") else ""
        cards.append(f'<article class="game"><a class="watch" href="{e(g.get("page") or g["video"])}" data-video="{e(g["video"])}" '
                     f'aria-label="Watch the {t} trailer">{poster}<span class="btn" aria-hidden="true"></span></a>'
                     f'<div class="info"><h2>{t}</h2>{about}{play}</div></article>')
    title = m.get("title") or "Trailers"
    brand = m.get("brand") or {}
    shared = m.get("order") if isinstance(m.get("order"), dict) else None
    for key in ("script", "from"):
        if shared and not ok.match(str(shared.get(key, ""))):
            fail(f'order: "{key}" must be a path or web address, not {shared.get(key)!r}')
    shared_js = "" if not shared else (
        f'<script src="{e(shared["script"])}"></script>\n<script>\n'
        "// The site's own order for today, shared with its gallery (whose list, newest first, it reads).\n"
        "{ const main = document.querySelector('main'), show = () => { main.style.visibility = ''; };\n"
        "  main.style.visibility = 'hidden'; setTimeout(show, 1500);\n"
        f"  fetch({json.dumps(shared.get('from') or '/')}).then((r) => r.text()).then((h) => {{\n"
        "    const newest = dailyOrder.titles(new DOMParser().parseFromString(h, 'text/html'));\n"
        "    // Again whenever the site's own scripts change the order (a star, say).\n"
        "    window.arrangeGames = () => dailyOrder.arrange(main, main.querySelectorAll('.game'), (c) => c.querySelector('h2').textContent.trim(), newest);\n"
        "    arrangeGames();\n"
        "  }).catch(() => {}).finally(show); }\n</script>\n")
    # The site's own heading, copied from its gallery page (the person's own
    # markup, so it goes in as it is); otherwise the title.
    heading = brand.get("header") or f"<h1>{e(title)}</h1>" + (f"<p>{e(m['about'])}</p>" if m.get("about") else "")
    doc = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title><meta property="og:title" content="{e(title)}">
{brand.get("head", "")}
<style>
:root {{ --bg: #14161f; --panel: #1f2230; --text: #f2f2f5; --muted: #a9adbd; --accent: #ffb238; }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; background: var(--bg); color: var(--text); font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }}
header, main {{ max-width: 1200px; margin: 0 auto; padding: 0 16px; }}
header {{ padding-top: 48px; padding-bottom: 24px; }}
h1 {{ margin: 0; font-size: clamp(28px, 5vw, 44px); }}
header p {{ margin: 8px 0 0; color: var(--muted); }}
main {{ padding-bottom: 48px; display: grid; gap: 28px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 460px), 1fr)); }}
.game {{ background: var(--panel); border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; }}
.watch {{ position: relative; display: block; aspect-ratio: 16 / 9; min-height: 0; overflow: hidden; background: #000; }}
.watch img, .watch video {{ position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: contain; }}
.watch img {{ object-fit: cover; }}
.btn {{ position: absolute; inset: 0; margin: auto; width: 72px; height: 72px; border-radius: 50%; background: #000a; border: 3px solid #fff; }}
.btn::after {{ content: ""; position: absolute; left: 50%; top: 50%; transform: translate(-38%, -50%); border-style: solid; border-width: 16px 0 16px 26px; border-color: transparent transparent transparent #fff; }}
.watch:hover .btn, .watch:focus-visible .btn {{ background: var(--accent); }}
.watch:focus-visible, .play:focus-visible {{ outline: 3px solid var(--accent); outline-offset: 3px; }}
.info {{ padding: 14px 18px 20px; display: flex; flex-direction: column; gap: 8px; flex: 1; }}
.game h2 {{ margin: 0; font-size: 21px; }}
.game p {{ margin: 0; color: var(--muted); flex: 1; }}
.play {{ align-self: flex-start; margin-top: 6px; padding: 8px 20px; border-radius: 999px; background: var(--accent); color: #1a1205; font-weight: 700; text-decoration: none; }}
{brand.get("css", "")}
</style></head><body>
<header>{heading}</header>
<main>{"".join(cards)}</main>
{shared_js}<script>
{"" if m.get("order") != "daily" else """// The day's order: a shuffle seeded by today's date (the viewer's own), so
// it holds all day and changes at midnight. Without scripts: newest first.
{
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const main = document.querySelector('main'), cards = [...main.children];
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  main.append(...cards);
}
"""}
// A click plays the trailer right there, in place of its still; one at a time.
document.querySelectorAll('.watch').forEach((a) => a.addEventListener('click', (ev) => {{
  if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return; // a new tab: the trailer's page
  ev.preventDefault();
  document.querySelectorAll('.watch video').forEach((v) => v.pause());
  const v = document.createElement('video');
  v.src = a.dataset.video; v.controls = true; v.autoplay = true; v.playsInline = true;
  const img = a.querySelector('img'); if (img) v.poster = img.src;
  const box = document.createElement('div'); box.className = 'watch'; box.append(v);
  a.replaceWith(box); v.focus();
  v.play().catch(() => {{}}); // phones start a video only from the tap itself
}}));
</script>
{brand.get("foot", "")}
</body></html>
"""
    out = os.path.join(os.path.dirname(os.path.abspath(sys.argv[2])), "index.html")
    with open(out, "w") as f:
        f.write(doc)
    print(f"video: {out}, {len(cards)} trailers")


def main():
    if len(sys.argv) >= 2 and sys.argv[1] == "page":
        page()
        return
    if len(sys.argv) >= 2 and sys.argv[1] == "trailers":
        trailers()
        return
    if len(sys.argv) != 2:
        fail("usage: video.py check | video.py <manifest.json> | video.py page <page.json>")
    if sys.argv[1] == "check":
        if not have_ffmpeg():
            print(INSTALL)
            sys.exit(1)
        print("video: ok (" + subprocess.run(["ffmpeg", "-version"], capture_output=True, text=True).stdout.split("\n")[0][:40] + ")")
        return
    if not have_ffmpeg():
        print(INSTALL)
        sys.exit(1)
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        fail("needs Pillow (pip install Pillow)")
    try:
        with open(sys.argv[1]) as f:
            m = json.load(f)
    except (OSError, ValueError) as e:
        fail(f"can't read {sys.argv[1]}: {e}")

    W, H = (m.get("size") or [1920, 1080])[:2]
    W, H = int(W) // 2 * 2, int(H) // 2 * 2  # H.264 wants even sizes
    out = m.get("out") or "media/video.mp4"
    root = m.get("root") or "game"
    c = m.get("colors", {})
    bg, fg, accent = colour(c.get("bg"), "#101114"), colour(c.get("text"), "#f2efe8"), colour(c.get("accent"), "#e0a030")
    fade = max(0.0, float(m.get("fade", 0.3)))
    crf = min(35, max(14, int(m.get("crf", 18))))  # higher is smaller, softer: 23 makes a busy trailer a third to a half smaller
    music = m.get("music")
    parts = m.get("parts") or []
    if not parts:
        fail("the manifest has no parts")

    missing, unmatched = [], set()
    if music and not os.path.isfile(music.get("file", "")):
        missing.append(music.get("file") or "(music with no file)")
    if m.get("font") and not os.path.isfile(m["font"]):
        missing.append(m["font"])

    def font(size, bold=False):
        try:
            if m.get("font"):
                f = ImageFont.truetype(m["font"], size)
                try:  # a variable font starts at its lightest weight
                    names = [n.decode() if isinstance(n, bytes) else n for n in f.get_variation_names()]
                    pick = [n for n in ("Bold", "SemiBold", "Medium", "Regular") if n in names]
                    if pick:
                        f.set_variation_by_name(pick[0] if bold else ("Medium" if "Medium" in names else pick[-1]))
                except (OSError, AttributeError):
                    pass
                return f
        except OSError:
            pass
        try:
            return ImageFont.truetype("DejaVuSans-Bold.ttf", size)
        except OSError:
            return ImageFont.load_default(size)

    def fit(im):
        """The picture scaled to fit W x H, centred on the background."""
        im = im.convert("RGB")
        if im.size == (W, H):
            return im
        s = min(W / im.width, H / im.height)
        im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
        canvas = Image.new("RGB", (W, H), bg)
        canvas.paste(im, ((W - im.width) // 2, (H - im.height) // 2))
        return canvas

    def card(title, sub, image):
        canvas = fit(Image.open(image)) if image else Image.new("RGB", (W, H), bg)
        d = ImageDraw.Draw(canvas)
        lines = [(t, font(int(H * 0.11), bold=True), fg, True) if i == 0 else (t, font(int(H * 0.045)), accent, False)
                 for i, t in enumerate([title, sub]) if t]
        if image:  # words go along the bottom, on a band, so the picture shows
            lines = [(t, font(int(H * 0.05), bold=True), fg, True) for t, *_ in lines]
        heights = [d.textbbox((0, 0), t, font=f)[3] for t, f, *_ in lines]
        gap = int(H * 0.03)
        total = sum(heights) + gap * (len(lines) - 1)
        y = H - total - int(H * 0.08) if image else (H - total) // 2
        if image and lines:
            band = Image.new("RGBA", (W, total + int(H * 0.08)), bg + "d9")
            canvas.paste(band, (0, y - int(H * 0.04)), band)
        for (t, f, col, bold), h in zip(lines, heights):
            w = d.textlength(t, font=f)
            if w > W * 0.9:  # too wide: smaller
                f = font(int(f.size * W * 0.9 / w), bold)  # (font_variant would lose the bold)
                w = d.textlength(t, font=f)
            d.text(((W - w) / 2, y), t, font=f, fill=col)
            y += h + gap
        return canvas

    def to_file(url):
        p = urlparse(url)
        if p.scheme not in ("http", "https", "file"):
            return None
        rel = unquote(p.path).lstrip("/")
        for cand in (os.path.join(root, rel), rel):
            if os.path.isfile(cand):
                return cand
        # Served from a subfolder: drop leading folders until it matches.
        bits = rel.split("/")
        for i in range(1, len(bits)):
            cand = os.path.join(root, *bits[i:])
            if os.path.isfile(cand):
                return cand
        return None

    work = tempfile.mkdtemp(prefix="gamegen-video-")
    try:
        frames_dir = os.path.join(work, "frames")
        os.makedirs(frames_dir)
        n = 0  # frames written so far
        events = []  # (file, start s in the video, offset s into the file, duration s, loop, rate, gain)
        code_sounds = 0
        recorded = 0  # clips with their sound recorded whole
        bounds = []  # (first frame, frame count) per part, for the fades

        def check_area(a):
            if a and not (isinstance(a, list) and len(a) == 4 and all(isinstance(v, (int, float)) for v in a)):
                fail('"game_area" must be [x, y, width, height] in the clips\' frames')
            return a

        area = check_area(m.get("game_area"))  # a clip's own "game_area" overrides it; null for none

        def framed(im, area):
            """The game area at full height, over a blurred, darkened copy that fills the rest."""
            from PIL import ImageFilter, ImageEnhance
            x, y, w, h = (int(v) for v in area)
            g = im.convert("RGB").crop((x, y, x + w, y + h))
            s = H / g.height
            fg = g.resize((max(1, round(g.width * s)), H), Image.LANCZOS)
            cover = max(W / g.width, H / g.height)
            small = g.resize((max(1, round(g.width * cover / 8)), max(1, round(g.height * cover / 8))))
            back = small.filter(ImageFilter.GaussianBlur(4)).resize((round(g.width * cover), round(g.height * cover)), Image.BILINEAR)
            back = ImageEnhance.Brightness(back).enhance(0.45)
            canvas = Image.new("RGB", (W, H))
            canvas.paste(back, ((W - back.width) // 2, (H - back.height) // 2))
            canvas.paste(fg, ((W - fg.width) // 2, 0))
            return canvas

        def put(img_or_path, count=1, area=None):
            nonlocal n
            first = os.path.join(frames_dir, f"{n:06d}.jpg")
            if isinstance(img_or_path, str) and area:
                with Image.open(img_or_path) as im:
                    framed(im, area).save(first, quality=92)
            elif isinstance(img_or_path, str):
                with Image.open(img_or_path) as im:
                    if im.size == (W, H) and im.format == "JPEG":
                        shutil.copyfile(img_or_path, first)
                    else:
                        fit(im).save(first, quality=92)
            else:
                img_or_path.save(first, quality=92)
            for k in range(1, count):
                os.link(first, os.path.join(frames_dir, f"{n + k:06d}.jpg"))
            n += count

        for part in parts:
            start_frame = n
            if "clip" in part:
                d = part["clip"]
                try:
                    with open(os.path.join(d, "clip.json")) as f:
                        info = json.load(f)
                except (OSError, ValueError):
                    missing.append(os.path.join(d, "clip.json"))
                    continue
                total = info.get("frames", 0)
                a = max(0, round(float(part.get("from", 0)) * FPS))
                b = min(total, round(float(part.get("to", total / FPS)) * FPS))
                own = check_area(part["game_area"]) if "game_area" in part else area
                for i in range(a, b):
                    src = os.path.join(d, f"{i:06d}.jpg")
                    if not os.path.isfile(src):
                        missing.append(src)
                        break
                    put(src, area=own)
                lo, hi = a / FPS, b / FPS
                code_sounds += info.get("codeSounds", 0)
                if info.get("audio"):  # everything the game's Web Audio made, recorded with the clip
                    wav = os.path.join(d, info["audio"])
                    if os.path.isfile(wav):
                        events.append((wav, start_frame / FPS, lo, hi - lo, False, 1, 1.0))
                        recorded += 1
                    else:
                        missing.append(wav)
                for s in info.get("sounds", []):
                    begin, stop = s["start"], s["stop"] if s.get("stop") is not None else hi
                    if s.get("duration"):
                        stop = min(stop, begin + s["duration"] / max(s.get("rate", 1), 0.01))
                    if stop <= lo or begin >= hi:
                        continue
                    path = to_file(s["url"])
                    if not path:
                        unmatched.add(s["url"])
                        continue
                    flen = length_of(path)
                    is_music = (flen if s.get("loop") else flen - s.get("offset", 0)) >= MUSIC_SECONDS \
                        or (music and os.path.abspath(path) == os.path.abspath(music.get("file", "")))
                    if music and is_music and not part.get("keep_music"):
                        continue
                    rate = s.get("rate", 1) or 1
                    offset = s.get("offset", 0) + max(0.0, lo - begin) * rate  # into the file
                    at = start_frame / FPS + max(0.0, begin - lo)
                    dur = min(stop, hi) - max(begin, lo)
                    if not s.get("loop") and flen:
                        if offset >= flen:
                            continue
                        dur = min(dur, (flen - offset) / rate)
                    if s.get("loop") and flen:
                        offset %= flen
                    if dur > 0.01:
                        events.append((path, at, offset, dur, bool(s.get("loop")), rate, float(s.get("gain", 1))))
            elif "card" in part or "image" in part:
                img = part.get("image")
                if img and not os.path.isfile(img):
                    missing.append(img)
                    continue
                put(card(part.get("card", ""), part.get("sub", ""), img), max(1, round(float(part.get("seconds", 2.5)) * FPS)))
            else:
                fail(f"a part needs a clip, card or image: {json.dumps(part)[:80]}")
            if n > start_frame:
                bounds.append((start_frame, n - start_frame))

        if missing:
            fail("these files don't exist:\n  " + "\n  ".join(dict.fromkeys(missing)))
        if not n:
            fail("no frames: check the clips' from/to")

        # Fades through black at each join (and in and out at the ends).
        nf = round(fade * FPS)
        if nf:
            from PIL import ImageEnhance
            for first, count in bounds:
                k = min(nf, count // 3)
                for j in range(k):
                    for idx in (first + j, first + count - 1 - j):
                        p = os.path.join(frames_dir, f"{idx:06d}.jpg")
                        im = Image.open(p)
                        im.load()
                        os.remove(p)  # it may be a link shared with other frames
                        ImageEnhance.Brightness(im).enhance((j + 0.5) / k).save(p, quality=92)

        seconds = n / FPS
        mix = os.path.join(work, "mix.wav")
        mix_audio(events, music, seconds, fade, mix, work)  # held to -1 dB: 256k AAC stays under 0 dB

        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        run(["ffmpeg", "-y", "-v", "error", "-framerate", str(FPS), "-i", os.path.join(frames_dir, "%06d.jpg"), "-i", mix,
             "-vf", f"scale={W}:{H}:force_original_aspect_ratio=decrease,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color={bg},scale=out_range=tv,format=yuv420p",
             "-c:v", "libx264", "-preset", "medium", "-crf", str(crf), "-r", str(FPS),
             "-c:a", "aac", "-b:a", "256k", "-ar", str(RATE), "-ac", "2", "-shortest", "-movflags", "+faststart", out])
        loud = run(["ffmpeg", "-v", "info", "-i", out, "-af", "volumedetect", "-vn", "-f", "null", "-"]).stderr
        peak = re.search(r"max_volume: (-?[\d.]+) dB", loud)
        size = os.path.getsize(out) / 1e6
        print(f"video: {out}, {seconds:.1f} s, {W}x{H}, {len(parts)} parts, "
              + (f"recorded sound in {recorded} of them, " if recorded else "") + f"{len(events) - recorded} sounds"
              + (" plus music" if music else "") + f", {size:.1f} MB"
              + (f", loudest {peak.group(1)} dB" if peak else ""))
        if not events and not music:
            print("video: no sound was found: check the game's sound was on during the clips")
        if code_sounds:
            print(f"video: {code_sounds} sounds the game makes in code (not from files) aren't in it")
        if unmatched:
            print("video: these sounds' files weren't found under " + root + ", so they're left out:\n  " + "\n  ".join(sorted(unmatched)[:10]))
        if size > 50:
            print("video: it's over 50 MB: GitHub refuses files over 100 MB; make it shorter if it has to go in the repo")
    finally:
        shutil.rmtree(work, ignore_errors=True)


def mix_audio(events, music, seconds, fade, dest, work, batch=120):
    """Mixes the sounds (and the music) into one 48 kHz stereo WAV, `seconds` long."""
    def chain(i, label, path, dur, loop, rate, gain, at):
        f = [f"[{i}:a]aformat=sample_fmts=fltp:sample_rates={RATE}:channel_layouts=stereo"]
        if rate != 1:
            f.append(f"asetrate={RATE * rate:.0f},aresample={RATE}")
        f.append(f"atrim=duration={dur:.3f},asetpts=PTS-STARTPTS")
        if path.endswith("audio.wav") and dur > 0.2:  # a clip's whole sound: no click at the cut
            f.append(f"afade=t=in:d=0.05,afade=t=out:st={dur - 0.06:.3f}:d=0.06")
        f.append(f"volume={gain:.4f}")
        if at > 0:
            ms = round(at * 1000)
            f.append(f"adelay={ms}|{ms}")
        return ",".join(f) + f"[{label}]"

    def one_pass(items, out_path, music_item=None):
        args, filters, labels = ["ffmpeg", "-y", "-v", "error"], [], []
        for i, (path, at, off, dur, loop, rate, gain) in enumerate(items):
            if loop:
                args += ["-stream_loop", "-1"]
            args += ["-ss", f"{off:.3f}", "-i", path]
            filters.append(chain(i, f"s{i}", path, dur, loop, rate, gain, at))
            labels.append(f"[s{i}]")
        k = len(items)
        if music_item:
            args += ["-stream_loop", "-1", "-i", music_item["file"]]
            v = float(music_item.get("volume", 0.8))
            fo = max(0.5, fade * 3)
            filters.append(f"[{k}:a]aformat=sample_fmts=fltp:sample_rates={RATE}:channel_layouts=stereo,atrim=duration={seconds:.3f},"
                           f"asetpts=PTS-STARTPTS,volume={v:.3f},afade=t=out:st={max(0, seconds - fo):.3f}:d={fo:.3f}[m]")
            labels.append("[m]")
            k += 1
        args += ["-f", "lavfi", "-t", f"{seconds:.3f}", "-i", f"anullsrc=r={RATE}:cl=stereo"]
        labels.append(f"[{k}:a]")
        filters.append("".join(labels) + f"amix=inputs={len(labels)}:normalize=0:duration=longest,atrim=duration={seconds:.3f},"
                       "alimiter=limit=0.89:level=0[out]")
        args += ["-filter_complex", ";".join(filters), "-map", "[out]", "-ar", str(RATE), "-ac", "2", out_path]
        run(args)

    if len(events) <= batch:
        one_pass(events, dest, music)
        return
    parts = []
    for b in range(0, len(events), batch):
        p = os.path.join(work, f"part{b // batch}.wav")
        one_pass(events[b:b + batch], p)
        parts.append((p, 0.0, 0.0, seconds, False, 1, 1.0))
    one_pass(parts, dest, music)


if __name__ == "__main__":
    main()
