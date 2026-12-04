#!/usr/bin/env python3
"""Make a game's trailer or video: an mp4 of real play, with its sound.

    python3 video.py check            is ffmpeg here? (says how to get it if not)
    python3 video.py <manifest.json>  build the mp4 the manifest describes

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
                                          the clips' own music (sounds 20 s or longer) is then left
                                          out, their sounds kept)
  "fade": 0.3,                           (seconds, through black, between parts; 0 for cuts)
  "parts": [
    {"clip": ".gamegen/video/clips/01-pond", "from": 0.5, "to": 6},
    {"card": "Bloom Hop", "sub": "hop every pad · eat every fly", "seconds": 2.5},
    {"image": "game/social-card.jpg", "sub": "Play free at bloomhop.example.com", "seconds": 3}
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


def main():
    if len(sys.argv) != 2:
        fail("usage: video.py check | video.py <manifest.json>")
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
        lines = [(t, font(int(H * 0.11), bold=True), fg) if i == 0 else (t, font(int(H * 0.045)), accent)
                 for i, t in enumerate([title, sub]) if t]
        if image:  # words go along the bottom, on a band, so the picture shows
            lines = [(t, font(int(H * 0.05), bold=True), fg) for t, _, _ in lines]
        heights = [d.textbbox((0, 0), t, font=f)[3] for t, f, _ in lines]
        gap = int(H * 0.03)
        total = sum(heights) + gap * (len(lines) - 1)
        y = H - total - int(H * 0.08) if image else (H - total) // 2
        if image and lines:
            band = Image.new("RGBA", (W, total + int(H * 0.08)), bg + "d9")
            canvas.paste(band, (0, y - int(H * 0.04)), band)
        for (t, f, col), h in zip(lines, heights):
            w = d.textlength(t, font=f)
            if w > W * 0.9:  # too wide: smaller
                f = f.font_variant(size=int(f.size * W * 0.9 / w))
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
        bounds = []  # (first frame, frame count) per part, for the fades

        def put(img_or_path, count=1):
            nonlocal n
            first = os.path.join(frames_dir, f"{n:06d}.jpg")
            if isinstance(img_or_path, str):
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
                for i in range(a, b):
                    src = os.path.join(d, f"{i:06d}.jpg")
                    if not os.path.isfile(src):
                        missing.append(src)
                        break
                    put(src)
                lo, hi = a / FPS, b / FPS
                code_sounds += info.get("codeSounds", 0)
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
        mix_audio(events, music, seconds, fade, mix, work)

        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        run(["ffmpeg", "-y", "-v", "error", "-framerate", str(FPS), "-i", os.path.join(frames_dir, "%06d.jpg"), "-i", mix,
             "-vf", f"scale={W}:{H}:force_original_aspect_ratio=decrease,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color={bg},scale=out_range=tv,format=yuv420p",
             "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-r", str(FPS),
             "-c:a", "aac", "-b:a", "192k", "-ar", str(RATE), "-ac", "2", "-shortest", "-movflags", "+faststart", out])
        loud = run(["ffmpeg", "-v", "info", "-i", out, "-af", "volumedetect", "-vn", "-f", "null", "-"]).stderr
        peak = re.search(r"max_volume: (-?[\d.]+) dB", loud)
        size = os.path.getsize(out) / 1e6
        print(f"video: {out}, {seconds:.1f} s, {W}x{H}, {len(parts)} parts, {len(events)} sounds"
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
    def chain(i, label, off, dur, loop, rate, gain, at):
        f = [f"[{i}:a]aformat=sample_fmts=fltp:sample_rates={RATE}:channel_layouts=stereo"]
        if rate != 1:
            f.append(f"asetrate={RATE * rate:.0f},aresample={RATE}")
        f.append(f"atrim=duration={dur:.3f},asetpts=PTS-STARTPTS")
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
            filters.append(chain(i, f"s{i}", off, dur, loop, rate, gain, at))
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
                       "alimiter=limit=0.95[out]")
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
