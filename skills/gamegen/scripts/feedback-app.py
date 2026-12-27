#!/usr/bin/env python3
"""The reports app for "Report a bug" filed by the game (references/feedback.md),
made with GitHub's app-manifest flow. Run by publish.sh:

  feedback-app.py setup <name> [homepage]   prints "open: <url>", a page on
        gamegen's site that gives GitHub the app's description (it's after the
        #, so the site never gets it); the person presses "Create GitHub App";
        GitHub sends them to another page there, which shows a code to copy.
  feedback-app.py code <what they copied>   swaps that one-time code for the
        app's ID, name and key, saves them, and prints "app: <slug>",
        "saved: <file>" and "install: <url>".
  feedback-app.py save <id> <slug>          the same saving, for an app made
        by hand: its key (PEM) on stdin.

The app's details go in ~/.config/gamegen/env, which every game finds. Nothing
secret is ever printed.
"""
import base64, json, os, re, secrets, sys, urllib.error, urllib.parse, urllib.request

API = os.environ.get("FEEDBACK_GITHUB_API", "https://api.github.com")
WEB = os.environ.get("FEEDBACK_GITHUB_WEB", "https://github.com")
SITE = os.environ.get("FEEDBACK_SETUP_SITE", "https://gamegen.synapticnoise.com")
CONFIG = os.path.join(os.environ.get("XDG_CONFIG_HOME") or os.path.join(os.path.expanduser("~"), ".config"), "gamegen")
SHARED = os.path.join(CONFIG, "env")
STATE_FILE = os.path.join(CONFIG, "feedback-app-state")
APP_LINE = re.compile(r"\s*(export\s+)?FEEDBACK_APP_(ID|SLUG|KEY)\s*=")


def die(msg):
    print(msg, flush=True)
    sys.exit(1)


def private_write(path, text):
    os.makedirs(CONFIG, mode=0o700, exist_ok=True)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    os.fchmod(fd, 0o600)   # one made by hand may be open to others
    with os.fdopen(fd, "w") as f:
        f.write(text)


def nearest_env():
    d = os.getcwd()
    while True:
        p = os.path.join(d, ".env")
        if os.path.isfile(p):
            return p
        if d == os.path.dirname(d):
            return None
        d = os.path.dirname(d)


def save(app_id, slug, pem):
    lines = open(SHARED).read().splitlines() if os.path.isfile(SHARED) else [
        "# gamegen's keys for every game on this computer (secret: keep this file private).",
        "# A game's own .env wins over these."]
    kept = [l for l in lines if not APP_LINE.match(l)]
    kept += [f"FEEDBACK_APP_ID={app_id}", f"FEEDBACK_APP_SLUG={slug}",
             f"FEEDBACK_APP_KEY={base64.b64encode(pem.encode()).decode()}"]
    private_write(SHARED, "\n".join(kept) + "\n")
    # An earlier app's lines in the nearest .env would win over these: take them out.
    old = nearest_env()
    if old:
        text = open(old, errors="surrogateescape", newline="").read()
        left = "".join(l for l in text.splitlines(True) if not APP_LINE.match(l))
        if left != text:
            with open(old, "w", errors="surrogateescape", newline="") as f:
                f.write(left)
            print(f"moved: the old app's lines are out of {old}")
    print(f"app: {slug}")
    print(f"saved: {SHARED}")
    print(f"install: {WEB}/apps/{slug}/installations/new")
    print("next: if the report server is already there, give it this app: publish.sh feedback-server <owner/name> --new-key", flush=True)


def setup(name, homepage):
    state = secrets.token_hex(16)
    private_write(STATE_FILE, state)
    manifest = {
        "name": name,
        "url": homepage,
        "description": "Files players' bug reports from the games, as issues in their repos.",
        "public": False,
        "redirect_url": f"{SITE}/reports-app-code.html",
        "hook_attributes": {"url": homepage, "active": False},
        "default_permissions": {"issues": "write", "metadata": "read"},
        "default_events": [],
    }
    frag = urllib.parse.quote(json.dumps({"manifest": manifest, "state": state}, separators=(",", ":")))
    print(f"open: {SITE}/reports-app.html#{frag}", flush=True)


def from_pasted(text):
    text = text.strip()
    # What the page shows ("code=…&state=…"), the whole address, or the code alone.
    q = urllib.parse.parse_qs(urllib.parse.urlparse(text).query or text)
    code = q.get("code", [text])[0]
    if not re.fullmatch(r"[A-Za-z0-9_-]{8,100}", code):
        die("feedback: that isn't a code from GitHub (copy everything in the box on the page GitHub sent you to)")
    if "state" in q and os.path.isfile(STATE_FILE) and open(STATE_FILE).read().strip() != q["state"][0]:
        die("feedback: that code is from another try: use the newest one")
    req = urllib.request.Request(f"{API}/app-manifests/{code}/conversions", data=b"", method="POST",
                                 headers={"Accept": "application/vnd.github+json", "User-Agent": "gamegen"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            app = json.load(r)
    except urllib.error.HTTPError as e:
        die("feedback: GitHub didn't accept the code (it works once, within an hour: make the app again)"
            if e.code in (404, 422) else f"feedback: GitHub answered HTTP {e.code}")
    except Exception:
        die("feedback: couldn't reach api.github.com")
    if not all(app.get(k) for k in ("id", "slug", "pem")):
        die("feedback: GitHub's answer was missing the app's details")
    save(app["id"], app["slug"], app["pem"])
    if os.path.isfile(STATE_FILE):
        os.remove(STATE_FILE)


if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) in (2, 3) and a[0] == "setup":
        if not (1 <= len(a[1].strip()) <= 34):
            die("feedback: the app's name must be 1 to 34 characters")
        setup(a[1].strip(), a[2] if len(a) > 2 else "https://github.com")
    elif len(a) == 2 and a[0] == "code":
        from_pasted(a[1])
    elif len(a) == 3 and a[0] == "save":
        save(a[1], a[2], sys.stdin.read())
    else:
        die("usage: feedback-app.py setup <name> [homepage] | code <what the page shows> | save <id> <slug>")
