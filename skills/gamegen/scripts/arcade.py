#!/usr/bin/env python3
"""Look at games for an arcade page, and check a finished one (references/arcade.md).

  arcade.py look <game address> [...]         what each game's own page says, as games.json entries
  arcade.py check <arcade folder> [<address>] games.json and the page: every game opens in a frame,
                                              every picture and trailer loads; <address> is where the
                                              arcade is (or will be), for addresses that start with /

Read-only: it only loads pages. Python 3 standard library.
"""
import datetime
import html
import json
import os
import re
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin, urlparse

MAX_SCRIPTS = 200
# Files that listen for keys or controllers without being the game's controls.
NOT_THE_GAME = re.compile(r'(gh-feedback|report|pwa|other-devices|load-retry|sw)\.m?js$')


def fetch(url, head=False, limit=8_000_000):
    """(status, headers, body, final address); status 0 with the reason as the body when it can't be reached."""
    req = urllib.request.Request(url, method='HEAD' if head else 'GET', headers={'User-Agent': 'gamegen-arcade'})
    for attempt in range(3):  # a host now and then refuses a file
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.status, r.headers, b'' if head else r.read(limit), r.url
        except urllib.error.HTTPError as e:
            result = e.code, e.headers, b'', url
            if e.code < 500 and e.code not in (403, 408, 429):
                return result
        except (OSError, ValueError) as e:
            result = 0, {}, str(getattr(e, 'reason', e)).encode(), url
    return result


def refuses_frames(headers, here=None, url=''):
    """Why this page can't be shown inside the arcade, or None."""
    x = (headers.get('X-Frame-Options') or '').strip().lower()
    csp = re.search(r'frame-ancestors([^;]*)', headers.get('Content-Security-Policy') or '')
    if csp:  # it wins over X-Frame-Options
        allowed = csp[1].split()
        site = urlparse(here or '').netloc
        same = site and site == urlparse(url).netloc
        if '*' in allowed or 'https:' in allowed or (same and "'self'" in allowed) or (site and any(site in a for a in allowed)):
            return None
        return 'its host only lets it be framed by: ' + (' '.join(allowed) or "'none'")
    if x == 'deny' or (x == 'sameorigin' and urlparse(here or '').netloc != urlparse(url).netloc):
        return 'its host refuses to show it in a frame (X-Frame-Options: ' + x + ')'
    return None


def meta(page, *names):
    for name in names:
        for tag in re.findall(r'<meta\b[^>]*>', page, re.I):
            if re.search(r'(?:property|name)\s*=\s*["\']' + re.escape(name) + r'["\']', tag, re.I):
                m = re.search(r'content\s*=\s*("([^"]*)"|\'([^\']*)\')', tag, re.I)
                if m:
                    return re.sub(r'\s+', ' ', html.unescape(m[2] if m[2] is not None else m[3])).strip()
    return ''


def code_of(page, url):
    """The page's own scripts, following imports within its site."""
    code = [re.sub(r'<script\b[^>]*\bsrc\s*=[^>]*>', '', page, flags=re.I)]
    # any script the page names, as some games start their code from a few lines of their own
    wanted = [urljoin(url, s) for s in re.findall(r'["\']([^"\'\s<>]+\.m?js)(?:\?[^"\']*)?["\']', page)]
    seen = set()
    with ThreadPoolExecutor(8) as pool:
        while wanted and len(seen) < MAX_SCRIPTS:
            batch = [u for u in dict.fromkeys(u.split('#')[0].split('?')[0] for u in wanted)
                     if u not in seen and urlparse(u).netloc == urlparse(url).netloc and not NOT_THE_GAME.search(u)]
            batch = batch[:MAX_SCRIPTS - len(seen)]
            seen.update(batch)
            wanted = []
            for u, (status, _, body, _) in zip(batch, pool.map(fetch, batch)):
                if status != 200:
                    continue
                text = body.decode('utf8', 'replace')
                code.append(text)
                wanted += [urljoin(u, s) for s in re.findall(r'(?:from|import)\s*\(?\s*["\'](\.{0,2}/[^"\']+\.m?js)', text)]
    return '\n'.join(code)


def look(address):
    if '://' not in address:
        address = 'https://' + address
    status, headers, body, url = fetch(address)
    if status != 200:
        return {'url': address, 'problem': f'did not load ({status or body.decode("utf8", "replace")})'}
    if not urlparse(url).path:
        url += '/'
    page = body.decode('utf8', 'replace')
    title = meta(page, 'og:title', 'twitter:title')
    if not title:
        t = re.search(r'<title[^>]*>(.*?)</title>', page, re.S | re.I)
        title = html.unescape(t[1]).strip() if t else ''
    image = meta(page, 'og:image', 'twitter:image')
    code = code_of(page, url)
    entry = {'title': title, 'url': url, 'image': urljoin(url, image) if image else '', 'text': meta(page, 'og:description', 'description')}
    pad, keys = 'getGamepads' in code, bool(re.search(r'keydown|keyup|onkey', code))
    if not pad and not keys:
        entry['unsure'] = 'found neither a controller nor a keyboard in its code: try it, then take this line out'
    else:
        if not pad:
            entry['controller'] = False
        if not keys:
            entry['keyboard'] = False
    problem = refuses_frames(headers, None, url)
    if problem:
        entry['problem'] = problem
    return entry


def check(folder, here=None):
    problems, notes = [], []
    try:
        with open(os.path.join(folder, 'games.json'), encoding='utf8') as f:
            data = json.load(f)
        games = data['games']
        assert isinstance(games, list) and games
    except (OSError, ValueError, KeyError, TypeError, AssertionError) as e:
        return [f'games.json: no list of games in it ({e.__class__.__name__})'], notes, 0
    try:
        with open(os.path.join(folder, 'index.html'), encoding='utf8') as f:
            left = sorted(set(re.findall(r'ARCADE_[A-Z]+', f.read())))
        if left:
            problems.append('index.html: still to fill in: ' + ', '.join(left))
    except OSError:
        problems.append('index.html is missing')
    if data.get('include') not in ('all', 'controller', 'keyboard', 'named'):
        problems.append('games.json: "include" should be "all", "controller", "keyboard" or "named"')
    for key in ('title', 'url'):
        values = [g.get(key) for g in games]
        for v in sorted({v for v in values if v and values.count(v) > 1}):
            problems.append(f'{v}: listed twice')

    def one(g):
        bad, name = [], g.get('title') or g.get('url') or '(a game with no title)'
        for key in ('title', 'url', 'image'):
            if not g.get(key):
                bad.append(f'{name}: no {key}')
        for key in ('controller', 'keyboard'):
            if key in g and not isinstance(g[key], bool):
                bad.append(f'{name}: "{key}" should be true or false')
        for key in ('unsure', 'problem'):
            if key in g:
                bad.append(f'{name}: "{key}" is still there: {g[key]}')
        if g.get('released'):
            try:
                datetime.date.fromisoformat(g['released'])
            except (TypeError, ValueError):
                bad.append(f'{name}: "released" should look like 2026-12-25')
        for key, kind in (('url', 'text/html'), ('image', 'image/'), ('trailer', 'video/')):
            link = g.get(key)
            if not link:
                continue
            if '://' not in link:
                if not here:
                    notes.append(f'{name}: {key} not checked ({link}): give the arcade\'s address')
                    continue
                link = urljoin(here, link)
            status, headers, body, final = fetch(link, head=key != 'url')
            if status != 200:
                bad.append(f'{name}: its {key} did not load ({status or body.decode("utf8", "replace")}): {link}')
                continue
            if not (headers.get('Content-Type') or '').startswith(kind):
                bad.append(f'{name}: its {key} is {headers.get("Content-Type")}, not {kind}: {link}')
            if key == 'url':
                why = refuses_frames(headers, here, final)
                if why:
                    bad.append(f'{name}: {why}')
                if (here or 'https:').startswith('https:') and final.startswith('http:'):
                    bad.append(f'{name}: not on https, so a browser won\'t show it in the arcade: {final}')
        return bad

    with ThreadPoolExecutor(8) as pool:
        for bad in pool.map(one, games):
            problems += bad
    return problems, notes, len(games)


def main(argv):
    if len(argv) >= 2 and argv[0] == 'look':
        with ThreadPoolExecutor(4) as pool:
            entries = list(pool.map(look, argv[1:]))
        print(json.dumps(entries, indent=1, ensure_ascii=False))
        return 1 if any('problem' in e for e in entries) else 0
    if 2 <= len(argv) <= 3 and argv[0] == 'check':
        problems, notes, n = check(argv[1], argv[2] if len(argv) == 3 else None)
        for line in notes:
            print('note: ' + line)
        for line in problems:
            print('problem: ' + line)
        print(f'{n} games, ' + (f'{len(problems)} problem{"s" if len(problems) != 1 else ""}' if problems else 'all fine'))
        return 1 if problems else 0
    print(__doc__.strip(), file=sys.stderr)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
