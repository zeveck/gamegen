#!/usr/bin/env python3
"""Lists the pictures in a game that were never shown while it was played.

  unseen-art.py <game folder> <seen.txt> [<seen.txt> ...]

Each seen.txt is what seen-art.js's window.__artSeen() answered in one
play-test session ("Art that's never shown" in references/playtest-guide.md).
Give all of them: a picture counts as shown if any session showed it.

This is a list to look into, not a list of mistakes: a picture may be on a
path nobody took. App icons, preview pictures and the style anchor aren't
listed. Numbered pictures share a line, which says which ones and how many.
"""
import os
import re
import sys

PICTURES = (".png", ".webp", ".jpg", ".jpeg", ".gif", ".svg", ".avif")


def read(path):
    with open(path, encoding="utf-8", errors="replace") as f:
        return f.read()


def page_pictures(folder):
    """What the page names for its icon, its previews and the installed app, and whether a file is one."""
    here, online = set(), []
    for name in os.listdir(folder):
        if name.endswith(".html"):
            tags = re.findall(r"<(?:link|meta)\b[^>]*>", read(os.path.join(folder, name)))
            text = " ".join(t for t in tags if re.search(r"""rel=["']?[^"'>]*icon|(?:og|twitter):image""", t))
        elif name.endswith(".webmanifest") or name == "manifest.json":
            text = read(os.path.join(folder, name))
        else:
            continue
        for address in re.findall(r"""[^"'\s=<>]+\.(?:png|webp|jpe?g|svg|gif|avif)""", text):
            if "://" in address:
                online.append(address)
            else:
                here.add(re.sub(r"^(\./|/)+", "", address))
    return lambda file: file in here or any(o.endswith("/" + file) for o in online)


def numbers(files, have):
    """"run-#.webp: 2, 10 (2 of 12)" for numbered pictures; one alone keeps its name."""
    if have == 1:
        return files[0]
    found = sorted(int(re.search(r"(\d+)\.\w+$", f)[1]) for f in files)
    runs = []
    for n in found:
        if runs and n == runs[-1][1] + 1:
            runs[-1][1] = n
        else:
            runs.append([n, n])
    which = ", ".join(str(a) if a == b else f"{a}-{b}" for a, b in runs)
    return f"{numbered(files[0])}: {which} ({len(files)} of {have})"


def numbered(file):
    return re.sub(r"\d+(?=\.\w+$)", "#", file)


def main():
    if len(sys.argv) < 3 or sys.argv[1].startswith("-"):
        sys.exit(__doc__.strip())
    folder, notes = sys.argv[1], sys.argv[2:]
    if not os.path.isdir(folder):
        sys.exit(f"unseen-art: no folder {folder}")
    drawn, texture = set(), set()
    for path in notes:
        try:
            found = re.findall(r'(drawn|texture) /([^"\\\n]+)', read(path))
        except OSError as e:
            sys.exit(f"unseen-art: can't read {path}: {e.strerror}")
        if not found:
            sys.exit(f"unseen-art: {path} has no pictures in it. Was seen-art.js loaded before the game?")
        for kind, name in found:
            parts = name.split("/")  # the game may be served from a folder
            (drawn if kind == "drawn" else texture).update("/".join(parts[i:]) for i in range(len(parts)))

    known, total, groups, have, in3d = page_pictures(folder), 0, {}, {}, 0
    for where, folders, names in os.walk(folder):
        folders[:] = sorted(d for d in folders if not d.startswith(".") and d != "node_modules")
        for name in sorted(names):
            if not name.lower().endswith(PICTURES) or name.startswith("style-anchor."):
                continue
            file = os.path.relpath(os.path.join(where, name), folder).replace(os.sep, "/")
            if known(file):
                continue
            total += 1
            have[numbered(file)] = have.get(numbered(file), 0) + 1
            if file in drawn:
                continue
            if file in texture:
                in3d += 1
                continue
            groups.setdefault(numbered(file), []).append(file)

    unseen = sum(len(g) for g in groups.values())
    print(f"{unseen} of {total} pictures were never shown in {len(notes)} session{'' if len(notes) == 1 else 's'}{':' if unseen else '.'}")
    for name, files in groups.items():
        print(f"  {numbers(files, have[name])}")
    if in3d:
        print(f"{in3d} more went to WebGL, where this can't tell if they were shown.")
    if unseen:
        print('Look at each one and decide: "Art that\'s never shown" in playtest-guide.md.')


if __name__ == "__main__":
    main()
