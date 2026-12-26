#!/usr/bin/env python3
"""The reports app for "Report a bug" filed by the game (references/feedback.md),
made with GitHub's app-manifest flow, so it takes one click. Run by publish.sh:

  feedback-app.py setup <name> [homepage]   serve a page on 127.0.0.1 that sends
        GitHub the app's description; the person presses "Create GitHub App";
        GitHub sends them back here with a one-time code, which is swapped for
        the app's ID, name and key, saved in the nearest .env. Prints
        "open: <url>" first, then "app: <slug>" and "install: <url>" when done.
  feedback-app.py code <address or code>    the same swap, from the address
        GitHub sent them to (for when that page couldn't be reached).

Nothing is printed that's secret: the key goes straight into .env.
"""
import base64, html, json, os, re, secrets, sys, threading, time, urllib.request, urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer

PORT = int(os.environ.get("FEEDBACK_SETUP_PORT", "8766"))
API = os.environ.get("FEEDBACK_GITHUB_API", "https://api.github.com")
WEB = os.environ.get("FEEDBACK_GITHUB_WEB", "https://github.com")
SITE = os.environ.get("FEEDBACK_SETUP_SITE", "https://gamegen.synapticnoise.com")
STATE_FILE = os.path.join(os.environ.get("TMPDIR", "/tmp"), "gamegen-feedback-app-state")


def die(msg):
    print(msg, flush=True)
    sys.exit(1)


def env_file():
    """The nearest .env, from here up, as publish.sh's settings are read."""
    d = os.getcwd()
    while True:
        p = os.path.join(d, ".env")
        if os.path.isfile(p):
            return p
        if d == os.path.dirname(d):
            return None
        d = os.path.dirname(d)


def save(app):
    path = env_file()
    if not path:
        die("feedback: no .env found (make one from gamegen's template first: README.md, \"Your API keys\")")
    values = {
        "FEEDBACK_APP_ID": str(app["id"]),
        "FEEDBACK_APP_SLUG": app["slug"],
        "FEEDBACK_APP_KEY": base64.b64encode(app["pem"].encode()).decode(),
    }
    lines = open(path).read().splitlines()
    kept = [l for l in lines if not re.match(r"\s*(export\s+)?FEEDBACK_APP_(ID|SLUG|KEY)\s*=", l)]
    while kept and not kept[-1].strip():
        kept.pop()
    kept += ["", "# The reports app for \"Report a bug\" (made by gamegen; secret: keep this file private)."]
    kept += [f"{k}={v}" for k, v in values.items()]
    fd = os.open(path, os.O_WRONLY | os.O_TRUNC)
    with os.fdopen(fd, "w") as f:
        f.write("\n".join(kept) + "\n")
    return path


def convert(code):
    """Swap the one-time code for the app (id, slug, pem, …)."""
    if not re.fullmatch(r"[A-Za-z0-9_-]{8,100}", code or ""):
        die("feedback: that isn't a code from GitHub (copy the whole address of the page GitHub sent you to)")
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
    return app


def finish(app):
    path = save(app)
    install = f"{WEB}/apps/{app['slug']}/installations/new"
    print(f"app: {app['slug']}", flush=True)
    print(f"saved: {path}", flush=True)
    print(f"install: {install}", flush=True)
    return install


def manifest(name, homepage, redirect):
    return {
        "name": name,
        "url": homepage,
        "description": "Files players' bug reports from the games, as issues in their repos.",
        "public": False,
        "redirect_url": redirect,
        "hook_attributes": {"url": homepage, "active": False},
        "default_permissions": {"issues": "write", "metadata": "read"},
        "default_events": [],
    }


def setup(name, homepage):
    # Before anything is made: the app's key can only be kept in a .env.
    if not env_file():
        die("feedback: no .env found (make one from gamegen's template first: README.md, \"Your API keys\")")
    state = secrets.token_hex(16)
    with open(os.open(STATE_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
        f.write(state)
    base = f"http://127.0.0.1:{PORT}"
    m = json.dumps(manifest(name, homepage, f"{base}/done"))
    start_page = f"""<!doctype html><meta charset="utf-8"><title>Make your reports app</title>
<body style="font:16px system-ui;max-width:36em;margin:3em auto">
<h1>Make your reports app</h1>
<p>GitHub will show the app, <b>{html.escape(name)}</b>, filled in. Press <b>Create GitHub App</b> there.</p>
<form id="f" method="post" action="{WEB}/settings/apps/new?state={state}">
<input type="hidden" name="manifest" value="{html.escape(m)}">
<button>Go to GitHub</button></form>
<script>document.getElementById('f').submit();</script>"""
    done = {}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def send(self, body, status=200):
            data = body.encode()
            self.send_response(status)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            url = urllib.parse.urlparse(self.path)
            if url.path in ("/", "/start"):
                return self.send(start_page)
            if url.path == "/done":
                q = urllib.parse.parse_qs(url.query)
                if q.get("state", [""])[0] != state:
                    return self.send("<p>This doesn't match the app being made. Start again from gamegen.</p>", 400)
                try:
                    install = finish(convert(q.get("code", [""])[0]))
                except SystemExit:
                    done["failed"] = True
                    return self.send("<p>Something went wrong: gamegen says what.</p>", 500)
                done["ok"] = True
                return self.send(f"""<!doctype html><meta charset="utf-8"><title>Saved</title>
<body style="font:16px system-ui;max-width:36em;margin:3em auto"><h1>Saved</h1>
<p>Now install it: choose <b>All repositories</b> (or the games you want), then <b>Install</b>.</p>
<p><a href="{html.escape(install)}">Install the app</a></p>
<script>setTimeout(() => location.href = {json.dumps(install)}, 1500);</script>""")
            self.send("", 404)

    try:
        server = HTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        die(f"feedback: port {PORT} is busy (set FEEDBACK_SETUP_PORT to another)")
    print(f"open: {base}/", flush=True)
    # If this machine's page can't be reached from their browser: the same, from
    # gamegen's site (it only posts what's after the #, which never leaves the browser).
    frag = urllib.parse.quote(json.dumps({"manifest": json.loads(m), "state": state}, separators=(",", ":")))
    print(f"or: {SITE}/reports-app.html#{frag}", flush=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    deadline = time.time() + int(os.environ.get("FEEDBACK_SETUP_WAIT", "1200"))
    while not done and time.time() < deadline:
        time.sleep(0.5)
    server.shutdown()
    if done.get("failed"):
        sys.exit(1)
    if not done:
        die("feedback: no app was made in time (run it again; or paste the address GitHub sent you to)")


def from_pasted(text):
    if not env_file():
        die("feedback: no .env found (make one from gamegen's template first: README.md, \"Your API keys\")")
    q = urllib.parse.parse_qs(urllib.parse.urlparse(text.strip()).query)
    code = q.get("code", [text.strip()])[0]
    if "state" in q:
        try:
            if open(STATE_FILE).read().strip() != q["state"][0]:
                die("feedback: that address is from another try: use the newest one")
        except FileNotFoundError:
            pass
    finish(convert(code))


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "setup":
        name = sys.argv[2].strip()
        if not (1 <= len(name) <= 34):
            die("feedback: the app's name must be 1 to 34 characters")
        setup(name, sys.argv[3] if len(sys.argv) > 3 else "https://github.com")
    elif len(sys.argv) == 3 and sys.argv[1] == "code":
        from_pasted(sys.argv[2])
    else:
        die("usage: feedback-app.py setup <name> [homepage] | code <address or code>")
