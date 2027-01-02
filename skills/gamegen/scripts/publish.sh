#!/usr/bin/env bash
# The GitHub side of `/gamegen --publish`, so it runs the same way every time.
# Each command prints plain "label: value" lines; the skill reads them and
# explains the result to the person.
#
#   publish.sh settings                    the GAMEGEN_ settings, from the
#                                          environment or the nearest .env (only
#                                          those lines are read: never the keys)
#   publish.sh credit                      the name to credit the game to:
#                                          GAMEGEN_CREDIT, else the GitHub
#                                          profile name, else git's user.name
#   publish.sh check                       signed in to GitHub? prints the account
#   publish.sh repo <owner/name>           is that repo name free? if not, what's
#                                          there, and the next free name; a name
#                                          left by a rename says where it redirects
#   publish.sh dns <host> <owner|target>   does <host> point at GitHub Pages yet?
#                                          (or, given a target with a dot, such
#                                          as frog.pages.dev, at that target)
#   publish.sh dns-provider [domain]       is GAMEGEN_DNS set up, and can its key
#                                          manage <domain> (default:
#                                          GAMEGEN_DOMAIN)? Read-only
#   publish.sh dns-add <host> <owner|target>
#                                          add the CNAME <host> -> <owner>.github.io
#                                          (or -> <target>, such as frog.pages.dev)
#                                          at the GAMEGEN_DNS provider, if <host>
#                                          has no record yet (never overwrites)
#   publish.sh pages <owner/name> [host]   turn on Pages (from the workflow), set
#                                          the custom address, the repo's homepage
#   publish.sh gallery-pages <owner/name>  turn on Pages for a new gallery,
#                                          served straight from its main branch
#   publish.sh https <owner/name>          wait for the certificate, then make
#                                          HTTPS required (PUBLISH_WAIT seconds,
#                                          default 540, under a 10-minute call)
#   publish.sh labels <owner/name>         for "Report a bug": prints the repo's
#                                          visibility, turns
#                                          issues on and adds the bug and
#                                          player-report labels if missing
#                                          (never changes an existing label)
#   publish.sh secrets [remote]            would a push from this repository put
#                                          a key online? Looks through what's
#                                          staged and every commit (given the
#                                          remote it goes to, such as origin:
#                                          those it doesn't have yet), for the
#                                          keys in .env and the environment, and
#                                          anything shaped like one; says where,
#                                          never the key. Also says if design/
#                                          is in there. Read-only. It can't see
#                                          into pictures, zips or other files
#                                          git calls binary
#   publish.sh preview <owner/name>        has the repo a custom social preview
#                                          picture? ("set" or "none")
#
# Cloudflare Pages (`--publish cloudflare`; the code and issues stay on
# GitHub, and the repo's cloudflare.yml uploads the game on each push). The
# token and account come from the environment or .env (CLOUDFLARE_API_TOKEN,
# CLOUDFLARE_ACCOUNT_ID) and are never printed. Add a custom domain to the
# project (cf-domain) before its CNAME (dns-add), or Cloudflare answers 522.
#
#   publish.sh cf-check [game dir]         do the token and account work? Read-
#                                          only. With a folder: does it fit
#                                          Cloudflare's limits (25 MiB a file,
#                                          20,000 files)?
#   publish.sh cf-project <name>           is that project name free in the
#                                          account? if not, what's there, and
#                                          the next free name. Read-only
#   publish.sh cf-create <name>            make a Direct Upload project (never
#                                          one that's there); prints its
#                                          pages.dev address
#   publish.sh cf-domain <project> <host>  add the custom domain to the project
#                                          (if it isn't there), and say its
#                                          status and the CNAME it needs
#   publish.sh cf-https <project> <host>   wait until Cloudflare has checked the
#                                          domain and its certificate is ready
#                                          (PUBLISH_WAIT seconds, default 540)
#   publish.sh cf-repo <owner/name> <url>  store the token and account as the
#                                          repo's Actions secrets (from the
#                                          environment, never the command line),
#                                          and set the repo's homepage
#
# The online server (`--online`, references/online.md): a Cloudflare Worker
# at <worker>.<subdomain>.workers.dev, deployed by the repo's online.yml. Its
# own token, CLOUDFLARE_WORKERS_TOKEN (Workers Scripts: Edit), with the same
# CLOUDFLARE_ACCOUNT_ID; never printed.
#
#   publish.sh online-check [worker]       does the token work? Read-only.
#                                          Prints the account's workers.dev
#                                          subdomain (or none) and, given a
#                                          worker name, its address
#   publish.sh online-worker <name>        is that Worker name free in the
#                                          account? if not, the next free one.
#                                          Read-only
#   publish.sh online-subdomain <name>     choose the account's workers.dev
#                                          subdomain, if it has none (never
#                                          changes one that's set)
#   publish.sh online-repo <owner/name>    store the token and account as the
#                                          repo's Actions secrets
#   publish.sh online-files [game] [server]  bring a game's netplay.js and
#                                          worker.js up to gamegen's current
#                                          ones: both together, and only when
#                                          neither was edited
set -u
#
# Reports filed by the game itself (`Feedback server`, references/feedback.md):
# one Cloudflare Worker for all the account's games, gamegen-feedback.<subdomain>
# .workers.dev, runs gh-feedback's worker.js signed in as the person's reports
# app (a GitHub App: FEEDBACK_APP_ID and FEEDBACK_APP_KEY, never printed, as its
# secrets), for the game repos in its ALLOWED_REPOS. Same Workers token and
# account as online play.
#
#   publish.sh feedback-check              do the Workers key and the reports
#                                          app work? Is the app installed? Is
#                                          the server there? Read-only
#   publish.sh feedback-app-setup "<name>" [homepage]
#                                          make the reports app: prints
#                                          "open: <url>"; GitHub then shows
#                                          the person a code to copy
#   publish.sh feedback-app-code <code>    save the app that code is for
#   publish.sh feedback-app-key <pem file> [app ID]
#                                          the same, for an app made by hand,
#                                          or a new key for the one saved
#   publish.sh feedback-server <owner/name> [--new-key]
#                                          deploy (or update) the one report
#                                          server, adding that repo to the
#                                          ones it files in, and check it
#                                          answers for that repo; prints its
#                                          url. The app's key is needed only
#                                          to make the server (it keeps it),
#                                          or with --new-key to replace it
#   publish.sh feedback-ready <owner/name> [...]
#                                          can the report server file in that
#                                          repo now? Asks it, files nothing:
#                                          "reports: ready", or "reports: no"
#                                          with why and what to do
#   publish.sh keys-everywhere             copy the Cloudflare and reports
#                                          app lines of the nearest .env to
#                                          ~/.config/gamegen/env, where every
#                                          game on this computer finds them

die() { echo "$1"; exit 1; }

# GitHub Pages serves every custom domain from these four addresses.
PAGES_IPS="185.199.108.153 185.199.109.153 185.199.110.153 185.199.111.153"

# The IPv4 addresses <host> resolves to, space-separated (empty if none):
# the system's resolver first, then Google's public DNS over HTTPS, since a
# record added minutes ago may still be cached as missing locally.
# PUBLISH_DNS, when set, stands in for both (for tests).
resolve() {
  if [ -n "${PUBLISH_DNS+x}" ]; then printf '%s' "$PUBLISH_DNS"; return; fi
  python3 - "$1" <<'PY'
import json, socket, sys, urllib.request
host, ips = sys.argv[1], set()
try:
    ips = {a[4][0] for a in socket.getaddrinfo(host, 443, socket.AF_INET)}
except OSError:
    pass
if not ips:
    try:
        with urllib.request.urlopen(f"https://dns.google/resolve?name={host}&type=A", timeout=10) as r:
            ips = {a["data"] for a in json.load(r).get("Answer", []) if a.get("type") == 1}
    except Exception:
        pass
print(" ".join(sorted(ips)))
PY
}

# Does <host> point at GitHub Pages (and only there)?
on_pages() {
  local ips ip
  ips="$(resolve "$1")"
  [ -n "$ips" ] || return 1
  for ip in $ips; do
    case " $PAGES_IPS " in *" $ip "*) ;; *) return 1 ;; esac
  done
}

# The name <host>'s CNAME points at (lowercase, no trailing dot; empty if
# none), the system's resolver first, then Google's public DNS over HTTPS.
# PUBLISH_CNAME, when set, stands in for both (for tests).
resolve_cname() {
  if [ -n "${PUBLISH_CNAME+x}" ]; then printf '%s' "$PUBLISH_CNAME"; return; fi
  python3 - "$1" <<'PY'
import json, socket, sys, urllib.request
host, target = sys.argv[1], ""
try:
    name = socket.gethostbyname_ex(host)[0]
    if name.lower().rstrip(".") != host.lower().rstrip("."):
        target = name
except OSError:
    pass
if not target:
    try:
        with urllib.request.urlopen(f"https://dns.google/resolve?name={host}&type=CNAME", timeout=10) as r:
            target = next((a["data"] for a in json.load(r).get("Answer", []) if a.get("type") == 5), "")
    except Exception:
        pass
print(target.lower().rstrip("."))
PY
}

# The keys every game on this computer can share: Cloudflare's and the reports
# app's, for games whose own .env doesn't have them.
SHARED_ENV="${XDG_CONFIG_HOME:-${HOME:-/nonexistent}/.config}/gamegen/env"
SHARED_KEYS='CLOUDFLARE_[A-Z_]+|FEEDBACK_APP_(ID|SLUG|KEY)'

env_line() { # name file -> the value on that line (only that line is read)
  grep -E "^[[:space:]]*(export[[:space:]]+)?$1[[:space:]]*=" "$2" | tail -1 | tr -d '\r' \
    | sed -E "s/^[^=]*=[[:space:]]*//; s/^#.*$//; s/[[:space:]]+#.*$//; s/[[:space:]]+$//; s/^[\"']//; s/[\"']$//"
}

# A setting from the environment, or else the nearest .env, or else (for the
# shared keys) the shared file.
setting() {
  local value="${!1:-}" dir="$PWD"
  if [ -z "$value" ]; then
    while :; do
      if [ -f "$dir/.env" ]; then
        value="$(env_line "$1" "$dir/.env")"
        break
      fi
      [ "$dir" = "/" ] && break
      dir="$(dirname "$dir")"
    done
    if [ -z "$value" ] && [ -f "$SHARED_ENV" ] && printf '%s' "$1" | grep -Eqx "$SHARED_KEYS"; then
      value="$(env_line "$1" "$SHARED_ENV")"
    fi
  fi
  printf '%s' "$value"
}

# The DNS provider named by GAMEGEN_DNS (opt-in): prints the path of its
# script (dns-<provider>.sh), with its keys exported from .env, or exits with
# a plain reason. Each provider's keys are its own settings.
dns_provider() {
  provider="$(setting GAMEGEN_DNS | tr '[:upper:]' '[:lower:]')"
  [ -n "$provider" ] || die "dns provider: not set (GAMEGEN_DNS in .env; without it, publishing says which record to add)"
  case "$provider" in *[!a-z0-9-]*) die "dns provider: '$provider' isn't one gamegen knows (supported: godaddy, cloudflare)" ;; esac
  script="$(cd "$(dirname "$0")" && pwd)/dns-$provider.sh"
  [ -f "$script" ] || die "dns provider: '$provider' isn't one gamegen knows (supported: godaddy, cloudflare)"
  case "$provider" in
    godaddy) GODADDY_API_TOKEN="$(setting GODADDY_API_TOKEN)"
             GODADDY_API_KEY="$(setting GODADDY_API_KEY)"; GODADDY_API_SECRET="$(setting GODADDY_API_SECRET)"
             export GODADDY_API_TOKEN GODADDY_API_KEY GODADDY_API_SECRET ;;
    cloudflare) CLOUDFLARE_API_TOKEN="$(setting CLOUDFLARE_API_TOKEN)"; export CLOUDFLARE_API_TOKEN ;;
  esac
}

# The domain in the provider's account that <host> belongs to (the longest
# match, so a.b.example.co.uk can work too), and <host>'s name within it.
dns_zone() { # host -> sets domain and name, or exits
  local rest="$1" rc out
  while :; do
    case "$rest" in *.*) ;; *) break ;; esac
    if [ "$rest" != "$1" ]; then
      out="$(bash "$script" access "$rest")"; rc=$?
      if [ $rc = 0 ]; then domain="$rest"; name="${1%."$rest"}"; return 0; fi
      [ $rc = 2 ] || die "$out"
    fi
    rest="${rest#*.}"
  done
  die "dns: $1 isn't under a domain in your $provider account (add its record by hand)"
}

# Cloudflare: the token and account, from the environment or .env.
cf_keys() {
  CLOUDFLARE_API_TOKEN="$(setting CLOUDFLARE_API_TOKEN)"; CLOUDFLARE_ACCOUNT_ID="$(setting CLOUDFLARE_ACCOUNT_ID)"
  [ -n "$CLOUDFLARE_API_TOKEN" ] \
    || die "cloudflare: CLOUDFLARE_API_TOKEN isn't set in .env (no Cloudflare account yet? Sign up free at https://dash.cloudflare.com/sign-up. Then, in the Cloudflare dashboard: My Profile > API Tokens > Create Token > Start from scratch > an Account policy for your account with Cloudflare Pages: Edit)"
  [ -n "$CLOUDFLARE_ACCOUNT_ID" ] \
    || die "cloudflare: CLOUDFLARE_ACCOUNT_ID isn't set in .env (in the Cloudflare dashboard, press Ctrl+K and choose Copy account ID, or see Workers & Pages > Account Details)"
  case "$CLOUDFLARE_ACCOUNT_ID" in *[!0-9a-fA-F]*)
    die "cloudflare: CLOUDFLARE_ACCOUNT_ID doesn't look like an account ID (32 letters and digits, from dash.cloudflare.com)" ;; esac
}

# The token goes to curl in a private file, so it isn't in the process list.
cf_setup() {
  cf_keys
  cf_tmp="$(mktemp -d)"; trap 'rm -rf "$cf_tmp"' EXIT
  ( umask 077; printf 'Authorization: Bearer %s\nContent-Type: application/json\n' "$CLOUDFLARE_API_TOKEN" > "$cf_tmp/headers" )
  cf_base="https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects"
}

# cf_api METHOD PATH [BODY]: prints the HTTP status; the reply is in $cf_tmp/body.
cf_api() {
  if [ -n "${3:-}" ]; then
    printf '%s' "$3" | curl -s -o "$cf_tmp/body" -w '%{http_code}' --max-time 30 \
      -X "$1" -H @"$cf_tmp/headers" --data-binary @- "$cf_base$2"
  else
    curl -s -o "$cf_tmp/body" -w '%{http_code}' --max-time 30 -X "$1" -H @"$cf_tmp/headers" "$cf_base$2" < /dev/null
  fi
}

# Fields of the reply's result, one line each ("domains" joins a list with
# ", "), or "reason": Cloudflare's own words for an error.
cf_get() {
  python3 - "$cf_tmp/body" "$@" <<'PY'
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
for path in sys.argv[2:]:
    if path == "reason":
        print("; ".join(e.get("message", "") for e in d.get("errors") or []))
        continue
    v = d.get("result")
    for k in path.split("."):
        v = v.get(k) if isinstance(v, dict) else None
    print(", ".join(map(str, v)) if isinstance(v, list) else ("" if v is None else v))
PY
}

cf_refused() { # http-code -> exits with a plain reason
  case "$1" in
    401) die "cloudflare: the token was refused, or has expired (check CLOUDFLARE_API_TOKEN in .env)" ;;
    403) die "cloudflare: not allowed ($(cf_get reason)). The token needs Cloudflare Pages: Edit, for the account in CLOUDFLARE_ACCOUNT_ID; check that ID too" ;;
    400) die "cloudflare: Cloudflare said: $(cf_get reason)" ;;
    429) die "cloudflare: too many requests just now; try again in a minute" ;;
    000) die "cloudflare: couldn't reach api.cloudflare.com" ;;
    *) die "cloudflare: HTTP $1 ($(cf_get reason))" ;;
  esac
}

cf_name() { # a project name Cloudflare takes, or exits
  case "$1" in ""|[!a-z0-9]*|*[!a-z0-9-]*)
    die "cloudflare: '$1' can't be a project name (lowercase letters, digits and dashes, starting with a letter or digit)" ;; esac
}

online_setup() {
  CLOUDFLARE_WORKERS_TOKEN="$(setting CLOUDFLARE_WORKERS_TOKEN)"; CLOUDFLARE_ACCOUNT_ID="$(setting CLOUDFLARE_ACCOUNT_ID)"
  [ -n "$CLOUDFLARE_WORKERS_TOKEN" ] \
    || die "online: CLOUDFLARE_WORKERS_TOKEN isn't set in .env, or in ~/.config/gamegen/env (README.md, \"Online play\", says how to make it: a Cloudflare API token with Workers Scripts: Edit, for your account)"
  [ -n "$CLOUDFLARE_ACCOUNT_ID" ] \
    || die "online: CLOUDFLARE_ACCOUNT_ID isn't set in .env (in the Cloudflare dashboard, press Ctrl+K and choose Copy account ID, or see Workers & Pages > Account Details)"
  case "$CLOUDFLARE_ACCOUNT_ID" in *[!0-9a-fA-F]*)
    die "online: CLOUDFLARE_ACCOUNT_ID doesn't look like an account ID (32 letters and digits, from dash.cloudflare.com)" ;; esac
  cf_tmp="$(mktemp -d)"; trap 'rm -rf "$cf_tmp"' EXIT
  ( umask 077; printf 'Authorization: Bearer %s\nContent-Type: application/json\n' "$CLOUDFLARE_WORKERS_TOKEN" > "$cf_tmp/headers" )
  cf_base="https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/workers"
}

online_refused() { # http-code -> exits with a plain reason
  case "$1" in
    401) die "online: the token was refused, or has expired (check CLOUDFLARE_WORKERS_TOKEN in .env)" ;;
    403) die "online: not allowed ($(cf_get reason)). The token needs Workers Scripts: Edit, for the account in CLOUDFLARE_ACCOUNT_ID; check that ID too" ;;
    400|409) die "online: Cloudflare said: $(cf_get reason)" ;;
    429) die "online: too many requests just now; try again in a minute" ;;
    000) die "online: couldn't reach api.cloudflare.com" ;;
    *) die "online: HTTP $1 ($(cf_get reason))" ;;
  esac
}

online_name() { # a Worker name Cloudflare takes, or exits
  case "$1" in ""|[!a-z0-9]*|*[!a-z0-9-]*|*-)
    die "online: '$1' can't be a Worker name (lowercase letters, digits and dashes, starting and ending with a letter or digit)" ;; esac
  [ "${#1}" -le 63 ] || die "online: '$1' is too long for a Worker name (63 characters at most)"
}

online_subdomain() { # prints the account's workers.dev subdomain, or nothing
  local code
  code="$(cf_api GET "/subdomain")"
  case "$code" in
    200) cf_get subdomain ;;
    404) ;;
    *) online_refused "$code" ;;
  esac
}

# The reports app (a GitHub App, made by `feedback-app-setup`): its ID, name and
# key from the shared file or .env (FEEDBACK_APP_ID, FEEDBACK_APP_SLUG,
# FEEDBACK_APP_KEY, the key's PEM in base64), never printed. fb_app sets fb_id, fb_slug and the key file.
fb_app() {
  fb_id="$(setting FEEDBACK_APP_ID)"; fb_slug="$(setting FEEDBACK_APP_SLUG)"
  local key; key="$(setting FEEDBACK_APP_KEY)"
  [ -n "$fb_id" ] && [ -n "$key" ] || return 1
  case "$fb_id" in *[!0-9]*) die "feedback: FEEDBACK_APP_ID should be the app's number" ;; esac
  ( umask 077; printf '%s' "$key" | openssl base64 -d -A > "$cf_tmp/app.pem" 2>/dev/null ) \
    || die "feedback: FEEDBACK_APP_KEY isn't readable (make the app again: publish.sh feedback-app-setup)"
  openssl pkey -in "$cf_tmp/app.pem" -noout 2>/dev/null \
    || die "feedback: FEEDBACK_APP_KEY isn't a whole key (make the app again: publish.sh feedback-app-setup)"
  fb_key64="$key"
}

# A JSON Web Token for the app (9 minutes), signed with its key.
fb_jwt() {
  local now head claims sig
  now="$(date +%s)"
  b64u() { openssl base64 -A | tr '+/' '-_' | tr -d '=\n'; }   # openssl, not base64: macOS's has no -w0
  head="$(printf '{"alg":"RS256","typ":"JWT"}' | b64u)"
  claims="$(printf '{"iat":%s,"exp":%s,"iss":"%s"}' "$((now - 60))" "$((now + 540))" "$fb_id" | b64u)"
  sig="$(printf '%s.%s' "$head" "$claims" | openssl dgst -sha256 -sign "$cf_tmp/app.pem" -binary 2>/dev/null | b64u)"
  [ -n "$sig" ] || die "feedback: couldn't sign with the app's key (is FEEDBACK_APP_KEY its whole key?)"
  printf '%s.%s.%s' "$head" "$claims" "$sig"
}

# fb_gh PATH: GitHub's API as the app; prints the HTTP status, the reply in $cf_tmp/gh.json.
fb_gh() {
  ( umask 077; printf 'Authorization: Bearer %s\nAccept: application/vnd.github+json\nUser-Agent: gamegen\n' "$(fb_jwt)" > "$cf_tmp/gh-headers" )
  curl -s -o "$cf_tmp/gh.json" -w '%{http_code}' --max-time 30 -H @"$cf_tmp/gh-headers" "${FEEDBACK_GITHUB_API:-https://api.github.com}$1" < /dev/null
}

FB_REMAKE="make the app again (publish.sh feedback-app-setup) or give it a new key (feedback-app-key), then run publish.sh feedback-server <owner/name> --new-key"
FB_REFUSED="GitHub refused the reports app's key (deleted, or a new key made?): $FB_REMAKE"

# The one report server, as Cloudflare has it: sets fb_server (none, ours or
# other), fb_repos (the repos it files in) and fb_haskey (yes when it holds the
# app's ID and key), or exits.
fb_server_state() {
  local code info
  fb_server=none; fb_repos=""; fb_haskey=no
  code="$(cf_api GET "/scripts/gamegen-feedback/settings")"
  case "$code" in 200) ;; 404) return ;; *) online_refused "$code" ;; esac
  # A reply that can't be read must stop here: taken as "no repos", the next
  # deploy would drop every game from the server.
  info="$(python3 - "$cf_tmp/body" 2>/dev/null <<'PY'
import json, sys
b = {x["name"]: x for x in json.load(open(sys.argv[1]))["result"]["bindings"]}
print("ours" if "GAMEGEN_FEEDBACK" in b else "other")
print("yes" if "GITHUB_APP_ID" in b and "GITHUB_APP_KEY" in b else "no")
print(b["ALLOWED_REPOS"]["text"] if "ALLOWED_REPOS" in b else "")
PY
)" || die "feedback: couldn't read the report server's settings from Cloudflare; nothing was changed (try again)"
  { read -r fb_server; read -r fb_haskey; read -r fb_repos; } <<< "$info"
}

# fb_ask URL REPO: asks the report server whether it could file in REPO, filing
# nothing. Sets fb_ready: yes, no (with fb_why: what's wrong and what to do),
# old (a server from before it could answer) or wait (not answering properly yet).
fb_ask() {
  local code
  code="$(curl -s -o "$cf_tmp/answer" -w '%{http_code}' --max-time 20 -X POST -H 'Content-Type: application/json' \
    --data "$(python3 -c 'import json,sys; print(json.dumps({"check": True, "repo": sys.argv[1]}))' "$2")" "$1" < /dev/null)"
  fb_code="$code"; fb_why=""
  { read -r fb_ready; read -r fb_why; } <<< "$(python3 - "$cf_tmp/answer" "$code" "$2" "$FB_REMAKE" 2>/dev/null <<'PY'
import json, sys
path, code, repo, remake = sys.argv[1:]
try: a = json.load(open(path))
except Exception: a = {}
if not isinstance(a, dict): a = {}
why, owner = a.get("reason"), repo.split("/")[0]
if code == "200" and a.get("ready") is True: print("yes\n")
elif code == "400" and a.get("error") == "Title is required": print("old\n")
elif code == "403": print(f"no\nthis repo isn't on the report server's list: publish.sh feedback-server {repo} adds it")
elif code != "200" or a.get("ready") is not False or why == "github": print("wait\n")
elif why == "not_installed" and a.get("owner") and a["owner"].lower() != owner.lower():
    print(f"no\nthe reports app is on {a['owner']}'s account, so it can't be installed on {owner}'s repos: this game stays on GitHub links")
elif why == "not_installed":
    print(f"no\nthe reports app isn't installed on this repo: open {a.get('install', 'https://github.com/settings/installations')} , choose {owner}, then All repositories (so new games are covered too) or add this one, and Save")
elif why == "suspended": print("no\nthe reports app is suspended, so no game's reports arrive: at https://github.com/settings/installations, Configure it, then Unsuspend (at the bottom)")
elif why == "issues_off": print(f"no\nissues are off in this repo: turn on Issues at https://github.com/{repo}/settings (under Features)")
elif why == "archived": print(f"no\nthis repo is archived, so it takes no issues: unarchive it at the bottom of https://github.com/{repo}/settings")
elif why == "no_permission": print(f"no\nthe reports app may not write issues: in its settings (https://github.com/settings/apps), Permissions, set Issues to Read and write, then accept the change at https://github.com/settings/installations")
elif why == "key_refused": print(f"no\nGitHub refused the reports app's key: {remake}")
elif why == "not_found": print(f"no\nGitHub can't find this repo: check its name")
else: print(f"no\n{a.get('error', 'the server says no')}")
PY
)"
}

cmd="${1:-}"; shift || true
case "$cmd" in
  settings)
    for name in GAMEGEN_DOMAIN GAMEGEN_PUBLISH GAMEGEN_GALLERY GAMEGEN_PLANS GAMEGEN_REPO GAMEGEN_MAKING_OF GAMEGEN_CREDIT GAMEGEN_DNS; do
      value="$(setting "$name")"
      echo "$name: ${value:-not set}"
    done
    ;;

  credit)
    # A suggestion only: the skill never invents a name, and confirms this
    # one before it goes public.
    if name="$(setting GAMEGEN_CREDIT)" && [ -n "$name" ]; then from=GAMEGEN_CREDIT
    elif command -v gh >/dev/null 2>&1 && name="$(gh api user --jq '.name // .login' 2>/dev/null)" && [ -n "$name" ]; then from=github
    elif name="$(git config user.name 2>/dev/null)" && [ -n "$name" ]; then from=git
    else echo "credit: not known"; exit 0; fi
    echo "credit: $name"
    echo "from: $from"
    ;;

  check)
    command -v gh >/dev/null 2>&1 \
      || die "github: gh isn't installed (it comes with the dev container, or see cli.github.com)"
    login="$(gh api user --jq .login 2>/dev/null)" \
      || die "github: not signed in (run 'gh auth login', or 'auth' in the dev container)"
    echo "github: $login"
    ;;

  repo)
    full="${1:?repo needs owner/name}"
    # Only "Could not resolve" means free: any other failure (network, rate
    # limit) must not pass for a free name. A name that answers with another
    # repo's name is only a redirect left by a rename, and is free too.
    lower() { printf '%s' "$1" | tr '[:upper:]' '[:lower:]'; }
    lookup() { # owner/name -> prints the details; returns 1 if free, 2 if unsure
      local out
      if out="$(gh repo view "$1" --json nameWithOwner,visibility,description,pushedAt \
        --jq '"\(.nameWithOwner)\t\(.visibility|ascii_downcase) | \(.description // "") | \(.pushedAt[:10])"' 2>&1)"; then
        local actual="${out%%$'\t'*}"
        # (tr, not ${x,,}: macOS's own bash is 3.2, which doesn't have it.)
        if [ "$(lower "$actual")" != "$(lower "$1")" ]; then printf '%s' "$actual"; return 1; fi
        printf '%s' "${out#*$'\t'}"; return 0
      fi
      case "$out" in *"Could not resolve to a Repository"*) return 1 ;; *) return 2 ;; esac
    }
    info="$(lookup "$full")"; rc=$?
    [ $rc = 2 ] && die "repo: couldn't check whether $full exists; try again"
    if [ $rc = 1 ]; then
      if [ -n "$info" ]; then echo "free: $full (it redirects to $info, which using it ends)"
      else echo "free: $full"; fi
      exit 0
    fi
    echo "taken: $full ($info)"
    n=2
    while :; do
      lookup "$full-$n" >/dev/null; rc=$?
      [ $rc = 1 ] && break
      [ $rc = 2 ] && die "repo: couldn't check whether $full-$n exists; try again"
      n=$((n + 1))
    done
    echo "free: $full-$n"
    ;;

  dns)
    host="${1:?dns needs a host}"; owner="${2:?dns needs the GitHub account, or the CNAME target}"
    # A target with a dot (frog.pages.dev, for Cloudflare Pages) is checked
    # as a CNAME; a GitHub account, by GitHub Pages' addresses.
    case "$owner" in *.*)
      target="$(printf '%s' "$owner" | tr '[:upper:]' '[:lower:]')"
      have="$(resolve_cname "$host")"
      if [ "$have" = "$target" ]; then echo "dns: ok"; exit 0; fi
      if [ -n "$have" ]; then echo "dns: points elsewhere ($have; it needs a CNAME record: $host -> $target)"; exit 1; fi
      if [ -n "$(resolve "$host")" ]; then
        echo "dns: points elsewhere (it has an address but no CNAME; it needs a CNAME record: $host -> $target, or, if the domain's DNS is on Cloudflare with its proxy on, cf-https says whether it's right)"; exit 1
      fi
      echo "dns: missing (add a CNAME record: $host -> $target)"; exit 1 ;;
    esac
    ips="$(resolve "$host")"
    # A subdomain needs a CNAME; a bare domain needs A records.
    case "$host" in
      *.*.*) record="a CNAME record: $host -> $owner.github.io" ;;
      *) record="A records for $host: $PAGES_IPS" ;;
    esac
    if [ -z "$ips" ]; then
      echo "dns: missing (add $record)"; exit 1
    fi
    for ip in $ips; do
      case " $PAGES_IPS " in *" $ip "*) ;; *)
        echo "dns: points elsewhere ($ips; it needs $record, or, behind a proxy such as Cloudflare's, the proxy turned off for it)"; exit 1 ;;
      esac
    done
    echo "dns: ok"
    ;;

  dns-provider)
    dns_provider
    domain="${1:-$(setting GAMEGEN_DOMAIN)}"
    case "$domain" in ""|github.io) die "dns provider: $provider (give a domain to check, such as: dns-provider example.com)" ;; esac
    # A full host (pp3.example.com) works too: it's checked against its domain.
    dns_zone "x.$domain"
    echo "dns provider: $provider (can manage $domain)"
    ;;

  dns-add)
    host="${1:?dns-add needs a host}"; owner="${2:?dns-add needs the GitHub account, or the CNAME target}"
    dns_provider
    # A target with a dot is used as it is (frog.pages.dev, for Cloudflare
    # Pages, added to the project first); a GitHub account means GitHub Pages.
    case "$owner" in *.*) target="$owner" ;; *) target="$owner.github.io" ;; esac
    case "$host" in *.*.*) ;; *)
      case "$owner" in
        *.*) die "dns: $host is a bare domain, which Cloudflare Pages serves only when the domain itself is on Cloudflare; add it in the Pages project's Custom domains by hand" ;;
        *) die "dns: $host is a bare domain, which needs A records; add them by hand ($PAGES_IPS)" ;;
      esac ;;
    esac
    dns_zone "$host"
    records="$(bash "$script" lookup "$domain" "$name")" || { echo "$records"; exit 1; }
    want="$(printf 'CNAME %s' "$target" | tr '[:upper:]' '[:lower:]')"
    have="$(printf '%s\n' "$records" | sed 's/\.$//' | tr '[:upper:]' '[:lower:]' | sed '/^$/d')"
    if [ "$have" = "$want" ]; then echo "dns: already there (CNAME $host -> $target)"; exit 0; fi
    if [ -n "$have" ]; then
      die "dns: $host already has a record ($(printf '%s' "$records" | tr '\n' ';' | sed 's/;$//; s/;/; /g')), so it was left alone"
    fi
    out="$(bash "$script" add-cname "$domain" "$name" "$target")" || die "$out"
    echo "dns: added (CNAME $host -> $target at $provider); it can take a few minutes to reach everyone"
    ;;

  pages)
    full="${1:?pages needs owner/name}"; host="${2:-}"
    # Create the Pages site, or switch an existing one to the workflow. If
    # neither works, pass on GitHub's reason (such as a plan that can't publish
    # Pages from a private repo), never a guess.
    if ! err="$(gh api -X POST "repos/$full/pages" -f build_type=workflow 2>&1 >/dev/null)" \
      && ! gh api -X PUT "repos/$full/pages" -f build_type=workflow >/dev/null 2>&1; then
      reason="$(printf '%s' "$err" | head -1 | sed 's/^gh: //')"
      die "pages: couldn't turn on GitHub Pages for $full${reason:+ (GitHub said: $reason)}"
    fi
    if [ -n "$host" ]; then
      # GitHub checks the address's DNS when it's set; if the record hasn't
      # spread yet, it never asks for an HTTPS certificate. So wait (a few
      # minutes at most) until it points at GitHub.
      until_dns=$(( $(date +%s) + ${PUBLISH_DNS_WAIT:-300} ))
      until on_pages "$host"; do
        if [ "$(date +%s)" -ge "$until_dns" ]; then
          echo "dns: $host doesn't point at GitHub Pages yet; setting it anyway (HTTPS may need a nudge)"
          break
        fi
        sleep "${PUBLISH_POLL:-15}"
      done
      gh api -X PUT "repos/$full/pages" -f cname="$host" >/dev/null 2>&1 \
        || die "pages: couldn't set the address $host (is it used by another repo?)"
    fi
    # GitHub reports a custom domain as http:// until HTTPS is required, so
    # build that address here.
    if [ -n "$host" ]; then url="https://$host/"
    else url="$(gh api "repos/$full/pages" --jq .html_url 2>/dev/null)"; fi
    [ -n "$url" ] || die "pages: turned on, but GitHub didn't report the address"
    gh repo edit "$full" --homepage "${url%/}" >/dev/null 2>&1 || true
    echo "url: $url"
    ;;

  gallery-pages)
    full="${1:?gallery-pages needs owner/name}"
    gh api -X POST "repos/$full/pages" -f 'source[branch]=main' -f 'source[path]=/' >/dev/null 2>&1 \
      || die "pages: couldn't turn on GitHub Pages for $full"
    url="$(gh api "repos/$full/pages" --jq .html_url 2>/dev/null)"
    [ -n "$url" ] || die "pages: turned on, but GitHub didn't report the address"
    gh repo edit "$full" --homepage "${url%/}" >/dev/null 2>&1 || true
    echo "url: $url"
    ;;

  https)
    full="${1:?https needs owner/name}"
    deadline=$(( $(date +%s) + ${PUBLISH_WAIT:-540} ))
    since=$(date +%s); nudges=0
    while :; do
      state="$(gh api "repos/$full/pages" --jq '.https_certificate.state // "none"' 2>/dev/null)"
      if [ "$state" = approved ] || [ "$state" = issued ]; then
        if gh api -X PUT "repos/$full/pages" -F https_enforced=true >/dev/null 2>&1; then
          echo "https: on"; exit 0
        fi
      fi
      case "$state" in errored|bad_authz|authorization_revoked)
        echo "https: stuck (certificate $state; remove the custom domain in the repo's Pages settings and add it back)"; exit 1 ;;
      esac
      # No certificate started at all, though the address points at GitHub:
      # GitHub missed its chance (usually because DNS was still spreading
      # when the address was set). Re-save the address, as saving it again in
      # Settings > Pages does, at most twice. A site that already has a
      # certificate (any state but "none") is never touched.
      if [ "$state" = none ] && [ "$nudges" -lt 2 ] && [ $(( $(date +%s) - since )) -ge "${PUBLISH_NUDGE_AFTER:-120}" ]; then
        host="$(gh api "repos/$full/pages" --jq '.cname // ""' 2>/dev/null)"
        if [ -n "$host" ] && on_pages "$host" \
          && printf '{"cname":null}' | gh api -X PUT "repos/$full/pages" --input - >/dev/null 2>&1; then
          gh api -X PUT "repos/$full/pages" -f cname="$host" >/dev/null 2>&1 \
            || { sleep 5; gh api -X PUT "repos/$full/pages" -f cname="$host" >/dev/null 2>&1; } \
            || die "https: took $host off to nudge GitHub, but couldn't set it back: set it again in the repo's Settings > Pages"
          nudges=$((nudges + 1)); since=$(date +%s)
          echo "https: nudged GitHub to request the certificate"
          continue  # look again before giving up
        fi
      fi
      if [ "$(date +%s)" -ge "$deadline" ]; then
        if [ "$state" = none ]; then
          echo "https: still waiting (GitHub hasn't started the certificate; saving the custom domain again in the repo's Settings > Pages usually starts it, or run --publish again in a few minutes)"; exit 2
        fi
        echo "https: still waiting (certificate $state; run --publish again in a few minutes)"; exit 2
      fi
      sleep "${PUBLISH_POLL:-15}"
    done
    ;;

  labels)
    full="${1:?labels needs owner/name}"
    info="$(gh repo view "$full" --json visibility,hasIssuesEnabled \
      --jq '"\(.visibility|ascii_downcase) \(.hasIssuesEnabled)"' 2>/dev/null)" \
      || die "labels: couldn't read $full"
    echo "visibility: ${info% *}"
    if [ "${info#* }" = true ]; then echo "issues: on"
    else
      gh repo edit "$full" --enable-issues >/dev/null 2>&1 || die "issues: off, and couldn't turn them on"
      echo "issues: turned on"
    fi
    have="$(gh label list -R "$full" --limit 500 --json name --jq '.[].name' 2>/dev/null)" \
      || die "labels: couldn't list them"
    add_label() { # name color description
      if printf '%s\n' "$have" | grep -qixF -- "$1"; then echo "label: $1 (already there)"; return; fi
      gh label create "$1" -R "$full" --color "$2" --description "$3" >/dev/null 2>&1 \
        || die "label: couldn't add $1"
      echo "label: $1 (added)"
    }
    add_label bug d73a4a "Something isn't working"
    add_label player-report c5def5 "Reported from the game"
    ;;

  secrets)
    git rev-parse --git-dir >/dev/null 2>&1 || die "secrets: not a git repository yet (run it after git init and git add)"
    [ -z "${1:-}" ] || git remote get-url "$1" >/dev/null 2>&1 || die "secrets: there's no remote called $1 here"
    dir="$PWD"; while [ ! -f "$dir/.env" ] && [ "$dir" != / ]; do dir="$(dirname "$dir")"; done
    python3 - "${1:-}" "$dir/.env" "$SHARED_ENV" <<'PY'
import os, re, subprocess, sys

remote = sys.argv[1]
NAME = r"\w*(?:KEY|TOKEN|SECRET|PASSWORD)\w*"
known = {v.strip(): n for n, v in os.environ.items() if re.fullmatch(NAME, n) and len(v.strip()) >= 16 and "\n" not in v.strip()}  # a key's value -> its name
for path in sys.argv[2:]:
    if not os.path.isfile(path):
        continue
    for line in open(path, encoding="utf-8", errors="replace"):
        m = re.match(r"\s*(?:export\s+)?(" + NAME + r")\s*=\s*(.*)", line)
        value = re.sub(r"\s+#.*$", "", m[2]).strip().strip("\"'") if m else ""
        if len(value) >= 16:
            known[value] = m[1]
SHAPES = [("an OpenAI or Anthropic key", r"sk-[\w-]{32,}"), ("an ElevenLabs key", r"sk_[0-9a-f]{40,}"), ("a Google key", r"AIza[\w-]{35}"),
          ("a GitHub token", r"gh[pousr]_[A-Za-z0-9]{36,}|github_pat_\w{40,}"), ("a Meshy key", r"msy_\w{20,}"),
          ("an AWS key", r"AKIA[0-9A-Z]{16}"), ("a private key", r"-----BEGIN [A-Z ]*PRIVATE KEY-----")]
SHAPES = [(name, re.compile(r"(?<![\w-])(?:" + shape + ")")) for name, shape in SHAPES]
def git(*a):
    r = subprocess.run(["git", *a], capture_output=True)
    if r.returncode:
        print(f"secrets: couldn't look ({r.stderr.decode(errors='replace').strip().splitlines()[-1:] or ['git ' + a[0] + ' failed']})")
        sys.exit(1)
    return r.stdout.decode(errors="replace")


found, design, file, commit = {}, set(), "", ""
def look(diff, where=None):
    global file, commit
    commit = where
    header = False
    for line in diff.split("\n"):
        if line.startswith("\x01"):
            commit = line[1:8]
        elif line.startswith("diff --git "):
            header = True
        elif header and line.startswith("+++ "):
            file, header = re.sub(r"^b/", "", line[4:].strip('"')).rstrip("\t"), False
            if file.startswith("design/"):
                design.add(commit)
        elif line.startswith("+") and not header:
            names = [name for value, name in known.items() if value in line]
            names += [] if names else [f"what looks like {n}" for n, shape in SHAPES for m in shape.finditer(line)
                                       if m and (not m[0].startswith("sk-") or re.search(r"\d", m[0]) and re.search("[A-Z]", m[0]))]
            for name in names:
                found.setdefault((name, file), commit)

born = subprocess.run(["git", "rev-parse", "-q", "--verify", "HEAD"], capture_output=True).returncode == 0
which = ("HEAD", "--not", f"--remotes={remote}") if remote else ("HEAD",)
commits = git("rev-list", *which).split() if born else []
show = ("--no-color", "--no-ext-diff", "--no-renames", "--src-prefix=a/", "--dst-prefix=b/", "-U0")
if commits:
    look(git("log", "-p", "-m", "--format=%x01%H", *show, *which))
look(git("diff", "--cached", *show), "staged")
for (name, where), at in found.items():
    print(f"secret: {name} in {where} ({'staged' if at == 'staged' else 'commit ' + at})")
if not found:
    print(f"secrets: none in what's staged or in {len(commits)} commit{'' if len(commits) == 1 else 's'}{f' {remote} does not have yet' if remote else ''}")
if git("ls-files", "--", ":/design"):
    print("design: in the repo now")
if design - {"staged"}:
    print(f"design: in {len(design - {'staged'})} of those commits")
sys.exit(1 if found else 0)
PY
    ;;

  preview)
    full="${1:?preview needs owner/name}"
    custom="$(gh api graphql -f query="{repository(owner:\"${full%%/*}\",name:\"${full#*/}\"){usesCustomOpenGraphImage}}" \
      --jq .data.repository.usesCustomOpenGraphImage 2>/dev/null)"
    case "$custom" in
      true) echo "preview: set" ;;
      false) echo "preview: none" ;;
      *) die "preview: couldn't check $full" ;;
    esac
    ;;

  cf-check)
    cf_setup
    code="$(cf_api GET "")"
    [ "$code" = 200 ] || cf_refused "$code"
    echo "cloudflare: ok (it can manage Pages in this account)"
    if [ -n "${1:-}" ]; then
      [ -d "$1" ] || die "files: $1 isn't a folder"
      # Cloudflare Pages' own limits (on the free plan): 25 MiB a file,
      # 20,000 files a site.
      python3 - "$1" <<'PY' || exit 1
import os, sys
top, files, big = sys.argv[1], 0, []
for root, dirs, names in os.walk(top):
    dirs[:] = [d for d in dirs if d not in (".git", "node_modules")]
    for n in names:
        p = os.path.join(root, n)
        files += 1
        size = os.path.getsize(p)
        if size > 25 * 1024 * 1024:
            big.append((size, os.path.relpath(p, top)))
if big:
    size, name = max(big)
    more = f", and {len(big) - 1} more" if len(big) > 1 else ""
    print(f"files: too big for Cloudflare Pages ({name} is {size / 1048576:.0f} MiB{more}; it takes files up to 25 MiB)")
    sys.exit(1)
if files > 20000:
    print(f"files: too many for Cloudflare Pages ({files}; it takes up to 20,000)")
    sys.exit(1)
print(f"files: ok ({files})")
PY
    fi
    ;;

  cf-project)
    project="${1:-}"; cf_name "$project"
    cf_setup
    lookup() { # name -> 0 if there (details printed), 1 if free
      local code info
      code="$(cf_api GET "/$1")"
      case "$code" in
        200) info="$(cf_get domains source.type | paste -sd'|' -)"
             if [ -n "${info#*|}" ]; then printf '%s; connected to %s' "${info%%|*}" "${info#*|}"
             else printf '%s; Direct Upload' "${info%%|*}"; fi
             return 0 ;;
        404) return 1 ;;
        *) cf_refused "$code" ;;
      esac
    }
    info="$(lookup "$project")"; rc=$?
    # (lookup runs in a subshell: a refusal there prints its reason and exits 1.)
    case "$info" in cloudflare:*) echo "$info"; exit 1 ;; esac
    [ $rc = 1 ] && { echo "free: $project"; exit 0; }
    echo "taken: $project ($info)"
    n=2
    while info="$(lookup "$project-$n")"; do
      case "$info" in cloudflare:*) echo "$info"; exit 1 ;; esac
      n=$((n + 1))
    done
    case "$info" in cloudflare:*) echo "$info"; exit 1 ;; esac
    echo "free: $project-$n"
    ;;

  cf-create)
    project="${1:-}"; cf_name "$project"
    cf_setup
    code="$(cf_api GET "/$project")"
    case "$code" in
      200) die "project: $project is already in this Cloudflare account, so it was left alone" ;;
      404) ;;
      *) cf_refused "$code" ;;
    esac
    # Direct Upload: no Git connection (a project can't switch later), and
    # main is production, which the workflow deploys.
    body="$(python3 -c 'import json,sys; print(json.dumps({"name": sys.argv[1], "production_branch": "main"}))' "$project")"
    code="$(cf_api POST "" "$body")"
    [ "$code" = 200 ] || cf_refused "$code"
    # The pages.dev name can differ from the project's when it's taken
    # elsewhere: always use the one Cloudflare gives.
    sub="$(cf_get subdomain)"
    [ -n "$sub" ] || die "project: created, but Cloudflare didn't say its pages.dev address"
    echo "project: $project (created)"
    echo "pages.dev: $sub"
    echo "url: https://$sub/"
    ;;

  cf-domain)
    project="${1:-}"; cf_name "$project"; host="${2:?cf-domain needs a host}"
    cf_setup
    code="$(cf_api GET "/$project")"
    [ "$code" = 404 ] && die "project: there's no $project in this Cloudflare account"
    [ "$code" = 200 ] || cf_refused "$code"
    sub="$(cf_get subdomain)"
    code="$(cf_api GET "/$project/domains/$host")"
    case "$code" in
      200) echo "domain: $host (already there)" ;;
      404)
        body="$(python3 -c 'import json,sys; print(json.dumps({"name": sys.argv[1]}))' "$host")"
        code="$(cf_api POST "/$project/domains" "$body")"
        [ "$code" = 200 ] || cf_refused "$code"
        echo "domain: $host (added)" ;;
      *) cf_refused "$code" ;;
    esac
    info="$(cf_get status validation_data.status | paste -sd'|' -)"
    status="${info%%|*}"; cert="${info#*|}"
    echo "status: ${status:-pending}"
    echo "certificate: ${cert:-pending}"
    echo "cname: $host -> $sub"
    ;;

  cf-https)
    project="${1:-}"; cf_name "$project"; host="${2:?cf-https needs a host}"
    cf_setup
    deadline=$(( $(date +%s) + ${PUBLISH_WAIT:-540} ))
    while :; do
      code="$(cf_api GET "/$project/domains/$host")"
      [ "$code" = 404 ] && die "https: $host isn't on the project $project (run cf-domain first)"
      [ "$code" = 200 ] || cf_refused "$code"
      info="$(cf_get status validation_data.status verification_data.error_message validation_data.error_message | paste -sd'|' -)"
      IFS='|' read -r status cert why why2 <<< "$info"
      why="${why:-$why2}"
      if [ "$status" = active ]; then echo "https: on"; exit 0; fi
      case "$status" in error|blocked|deactivated)
        echo "https: stuck (Cloudflare says the domain is $status${why:+: $why}; check its CNAME, then remove the domain in the Pages project's Custom domains and add it back)"; exit 1 ;;
      esac
      if [ "$(date +%s)" -ge "$deadline" ]; then
        echo "https: still waiting (domain ${status:-pending}, certificate ${cert:-pending}${why:+: $why}; it goes on once the CNAME reaches Cloudflare: run --publish again in a few minutes)"; exit 2
      fi
      sleep "${PUBLISH_POLL:-15}"
    done
    ;;

  cf-repo)
    full="${1:?cf-repo needs owner/name}"; url="${2:?cf-repo needs the game address}"
    cf_keys
    # From stdin, so neither value is ever on a command line.
    printf '%s' "$CLOUDFLARE_API_TOKEN" | gh secret set CLOUDFLARE_API_TOKEN -R "$full" >/dev/null 2>&1 \
      || die "secrets: couldn't store them in $full (can you change its settings?)"
    printf '%s' "$CLOUDFLARE_ACCOUNT_ID" | gh secret set CLOUDFLARE_ACCOUNT_ID -R "$full" >/dev/null 2>&1 \
      || die "secrets: couldn't store CLOUDFLARE_ACCOUNT_ID in $full"
    echo "secrets: set (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID)"
    gh repo edit "$full" --homepage "${url%/}" >/dev/null 2>&1 || true
    echo "url: $url"
    ;;

  online-check)
    [ -z "${1:-}" ] || online_name "$1"
    online_setup
    code="$(cf_api GET "/scripts")"
    [ "$code" = 200 ] || online_refused "$code"
    echo "online: ok (it can manage Workers in this account)"
    sub="$(online_subdomain)"; case "$sub" in online:*) echo "$sub"; exit 1 ;; esac
    echo "subdomain: ${sub:-none}"
    [ -n "${1:-}" ] && [ -n "$sub" ] && echo "url: https://$1.$sub.workers.dev"
    exit 0
    ;;

  online-worker)
    name="${1:-}"; online_name "$name"
    online_setup
    lookup() { # name -> 0 if there, 1 if free
      local code
      code="$(cf_api GET "/scripts/$1/settings")"
      case "$code" in 200) return 0 ;; 404) return 1 ;; *) online_refused "$code" ;; esac
    }
    info="$(lookup "$name")"; rc=$?
    case "$info" in online:*) echo "$info"; exit 1 ;; esac
    [ $rc = 1 ] && { echo "free: $name"; exit 0; }
    echo "taken: $name"
    n=2
    while info="$(lookup "$name-$n")"; do
      case "$info" in online:*) echo "$info"; exit 1 ;; esac
      n=$((n + 1))
    done
    case "$info" in online:*) echo "$info"; exit 1 ;; esac
    echo "free: $name-$n"
    ;;

  online-subdomain)
    name="${1:-}"; online_name "$name"
    online_setup
    sub="$(online_subdomain)"; case "$sub" in online:*) echo "$sub"; exit 1 ;; esac
    [ -z "$sub" ] || die "subdomain: this account's is already $sub, so it was left alone"
    body="$(python3 -c 'import json,sys; print(json.dumps({"subdomain": sys.argv[1]}))' "$name")"
    code="$(cf_api PUT "/subdomain" "$body")"
    [ "$code" = 200 ] || online_refused "$code"
    echo "subdomain: $(cf_get subdomain) (set)"
    ;;

  online-repo)
    full="${1:?online-repo needs owner/name}"
    CLOUDFLARE_WORKERS_TOKEN="$(setting CLOUDFLARE_WORKERS_TOKEN)"; CLOUDFLARE_ACCOUNT_ID="$(setting CLOUDFLARE_ACCOUNT_ID)"
    [ -n "$CLOUDFLARE_WORKERS_TOKEN" ] || die "online: CLOUDFLARE_WORKERS_TOKEN isn't set in .env"
    [ -n "$CLOUDFLARE_ACCOUNT_ID" ] || die "online: CLOUDFLARE_ACCOUNT_ID isn't set in .env"
    # From stdin, so neither value is ever on a command line.
    printf '%s' "$CLOUDFLARE_WORKERS_TOKEN" | gh secret set CLOUDFLARE_WORKERS_TOKEN -R "$full" >/dev/null 2>&1 \
      || die "secrets: couldn't store them in $full (can you change its settings?)"
    printf '%s' "$CLOUDFLARE_ACCOUNT_ID" | gh secret set CLOUDFLARE_ACCOUNT_ID -R "$full" >/dev/null 2>&1 \
      || die "secrets: couldn't store CLOUDFLARE_ACCOUNT_ID in $full"
    echo "secrets: set (CLOUDFLARE_WORKERS_TOKEN, CLOUDFLARE_ACCOUNT_ID)"
    ;;

  online-files)
    game="${1:-game}"; srv="${2:-server}"
    here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/templates/online"
    [ -f "$game/netplay.js" ] && [ -f "$srv/worker.js" ] || die "online files: no $game/netplay.js and $srv/worker.js here"
    # Line endings don't count: a Windows checkout changes them.
    sum() { tr -d '\r' < "$1" | python3 -c 'import hashlib,sys; print(hashlib.sha256(sys.stdin.buffer.read()).hexdigest())'; }
    if [ "$(sum "$game/netplay.js")" = "$(sum "$here/netplay.js")" ] && [ "$(sum "$srv/worker.js")" = "$(sum "$here/worker.js")" ]; then
      echo "online files: current"; exit 0
    fi
    for f in "$game/netplay.js" "$srv/worker.js"; do
      grep -q "^$(sum "$f")  $(basename "$f")\$" "$here/released.txt" || die "online files: behind, but $f was edited, so both were left alone"
    done
    grep -Eq '^[^/]*"main": *"(\./)?worker\.js"' "$srv/wrangler.jsonc" 2>/dev/null \
      || die "online files: behind, but this game's server adds code of its own around worker.js, so both were left alone"
    cp "$here/netplay.js" "$game/netplay.js" && cp "$here/worker.js" "$srv/worker.js" || die "online files: couldn't replace them"
    echo "online files: updated $game/netplay.js and $srv/worker.js"
    ;;

  feedback-check)
    online_setup
    code="$(cf_api GET "/scripts")"
    [ "$code" = 200 ] || online_refused "$code"
    echo "online: ok (it can manage Workers in this account)"
    fb_server_state
    inserver=no; [ "$fb_server" = ours ] && [ "$fb_haskey" = yes ] && inserver=yes
    if ! fb_app; then
      if [ $inserver = yes ]; then echo "app: in the server (its key isn't on this computer, and isn't needed)"; else echo "app: none"; fi
    else
      code="$(fb_gh /app)"
      case "$code" in
        200)
          IFS=$'\t' read -r slug name owner perm <<< "$(python3 -c 'import json,sys; a=json.load(open(sys.argv[1])); print("\t".join([a.get("slug",""), a.get("name","").replace("\t"," "), (a.get("owner") or {}).get("login",""), (a.get("permissions") or {}).get("issues","")]))' "$cf_tmp/gh.json")"
          echo "app: $slug ($name, on $owner's account)"
          [ "$perm" = write ] || echo "permission: the app can't write issues (in its settings, give it Issues: Read and write)"
          code="$(fb_gh /app/installations)"
          n="$(python3 -c 'import json,sys; print(len(json.load(open(sys.argv[1]))))' "$cf_tmp/gh.json" 2>/dev/null || echo 0)"
          if [ "$code" = 200 ] && [ "${n:-0}" -gt 0 ]; then echo "installed: yes"; else echo "installed: no (https://github.com/apps/$slug/installations/new)"; fi ;;
        401|404)   # a replaced key, or an app that's been deleted
          [ $inserver = yes ] || die "feedback: $FB_REFUSED"
          echo "app: in the server (GitHub refuses the older key on this computer; that's fine if the app got a new one elsewhere. If players' reports fail too: $FB_REMAKE)" ;;
        000) die "feedback: couldn't reach api.github.com" ;;
        *) die "feedback: GitHub answered HTTP $code for the reports app" ;;
      esac
    fi
    sub="$(online_subdomain)"; case "$sub" in online:*) echo "$sub"; exit 1 ;; esac
    echo "subdomain: ${sub:-none}"
    case "$fb_server" in
      ours) echo "server: set up"; echo "repos: $fb_repos" ;;
      other) echo "server: taken (a Worker called gamegen-feedback that isn't gamegen's)" ;;
      none) echo "server: not yet" ;;
    esac
    ;;

  feedback-app-setup)
    [ -n "${1:-}" ] || die "usage: publish.sh feedback-app-setup \"<name>\" [homepage]"
    exec python3 "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/feedback-app.py" setup "$@"
    ;;

  feedback-app-code)
    [ -n "${1:-}" ] || die "usage: publish.sh feedback-app-code <the code GitHub's page showed>"
    exec python3 "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/feedback-app.py" code "$1"
    ;;

  feedback-app-key)
    [ -f "${1:-}" ] || die "usage: publish.sh feedback-app-key <the .pem file GitHub gave you> [app ID]"
    fb_id="${2:-$(setting FEEDBACK_APP_ID)}"
    case "$fb_id" in ""|*[!0-9]*) die "feedback: which app is it for? Add its App ID, the number at the top of the app's settings page on GitHub" ;; esac
    cf_tmp="$(mktemp -d)"; trap 'rm -rf "$cf_tmp"' EXIT
    ( umask 077; cat "$1" > "$cf_tmp/app.pem" )
    openssl pkey -in "$cf_tmp/app.pem" -noout 2>/dev/null || die "feedback: $1 isn't a private key (GitHub's downloads end in .private-key.pem)"
    code="$(fb_gh /app)"
    case "$code" in
      200) ;;
      401|404) die "feedback: GitHub says that key isn't app $fb_id's" ;;
      000) die "feedback: couldn't reach api.github.com" ;;
      *) die "feedback: GitHub answered HTTP $code for the reports app" ;;
    esac
    slug="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["slug"])' "$cf_tmp/gh.json")" || die "feedback: GitHub's answer was missing the app's name"
    python3 "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/feedback-app.py" save "$fb_id" "$slug" < "$cf_tmp/app.pem"
    ;;

  feedback-ready)
    [ $# -gt 0 ] || die "usage: publish.sh feedback-ready <owner/name> [...]"
    for full in "$@"; do case "$full" in */*) ;; *) die "usage: publish.sh feedback-ready <owner/name> [...]" ;; esac; done
    online_setup
    fb_server_state
    [ "$fb_server" = ours ] || die "reports: no: there's no report server yet (publish.sh feedback-server <owner/name> makes it)"
    sub="$(online_subdomain)"; case "$sub" in online:*) echo "$sub"; exit 1 ;; esac
    bad=0
    for full in "$@"; do
      n=0
      while :; do
        fb_ask "${FEEDBACK_URL:-https://gamegen-feedback.$sub.workers.dev/feedback}" "$full"
        [ "$fb_ready" = wait ] || break
        # 429 is the server's own limit (5 a minute): wait it out.
        n=$((n + 1)); [ "$n" -lt "${FEEDBACK_TRIES:-6}" ] || break
        sleep "${FEEDBACK_PAUSE:-12}"
      done
      case "$fb_ready" in
        yes) echo "reports: ready ($full)" ;;
        no) bad=1; echo "reports: no ($full): $fb_why" ;;
        old) bad=1; echo "reports: can't tell ($full): the report server is an older one; publish.sh feedback-server $full updates it, and checks" ;;
        *) bad=1; echo "reports: can't tell ($full): the report server or GitHub didn't answer properly (HTTP $fb_code); try again in a few minutes" ;;
      esac
    done
    exit $bad
    ;;

  keys-everywhere)
    dir="$PWD"; while [ ! -f "$dir/.env" ] && [ "$dir" != / ]; do dir="$(dirname "$dir")"; done
    [ -f "$dir/.env" ] || die "keys: no .env here or above"
    names=""
    for k in $(grep -Eo "^[[:space:]]*(export[[:space:]]+)?($SHARED_KEYS)[[:space:]]*=" "$dir/.env" | grep -Eo "$SHARED_KEYS" | sort -u); do
      [ -z "$(env_line "$k" "$dir/.env")" ] || names="$names$k
"
    done
    names="${names%?}"   # its last line break
    [ -n "$names" ] || die "keys: $dir/.env has none of Cloudflare's or the reports app's"
    umask 077; mkdir -p "$(dirname "$SHARED_ENV")" && tmp="$(mktemp "$SHARED_ENV.XXXXXX")" || die "keys: couldn't write in $(dirname "$SHARED_ENV")"
    if [ -f "$SHARED_ENV" ]; then
      grep -Ev "^[[:space:]]*(export[[:space:]]+)?($(printf '%s' "$names" | paste -sd'|' -))[[:space:]]*=" "$SHARED_ENV" > "$tmp"
    else
      printf '%s\n' "# gamegen's keys for every game on this computer (secret: keep this file private)." "# A game's own .env wins over these." > "$tmp"
    fi
    for k in $names; do printf '%s=%s\n' "$k" "$(env_line "$k" "$dir/.env")" >> "$tmp"; done
    mv "$tmp" "$SHARED_ENV" || die "keys: couldn't write $SHARED_ENV"
    echo "keys: copied $(echo $names) from $dir/.env to $SHARED_ENV"
    ;;

  feedback-server)
    full="${1:-}"; case "$full" in */*) ;; *) die "usage: publish.sh feedback-server <owner/name> [--new-key]" ;; esac
    online_setup
    fb_server_state
    [ "$fb_server" != other ] \
      || die "feedback: a Worker called gamegen-feedback is already in this Cloudflare account and isn't gamegen's, so it was left alone (rename or delete it in the dashboard, Workers & Pages)"
    # The server keeps the app's key through every deploy: it's stored only the
    # first time, or when it's a new one.
    store=no; [ "$fb_haskey" = yes ] && [ "${2:-}" != --new-key ] || store=yes
    if fb_app; then haveapp=yes; else
      haveapp=no
      [ $store = no ] || [ "$fb_haskey" = no ] || die "feedback: there's no app or key on this computer to give the server (publish.sh feedback-app-setup or feedback-app-key first)"
      [ $store = no ] || die "feedback: no reports app yet (publish.sh feedback-app-setup \"<name>\" makes it)"
    fi
    # The app must be installed where the game's repo is (public or private).
    # Only its key can ask, so without the key here it's the person's to check.
    if [ $haveapp = yes ]; then
    code="$(fb_gh "/repos/$full/installation")"
    case "$code" in
      200) ;;
      404)
        # An app made on a personal account installs only on that account's repos.
        code="$(fb_gh /app)"
        if [ "$code" != 200 ]; then   # an app that's been deleted: as with a refused key
          [ $store = no ] || die "feedback: $FB_REFUSED"
          haveapp=no
        else
        appowner="$(python3 -c 'import json,sys; print((json.load(open(sys.argv[1])).get("owner") or {}).get("login",""))' "$cf_tmp/gh.json" 2>/dev/null)"
        if [ -n "$appowner" ] && [ "$(printf '%s' "$appowner" | tr 'A-Z' 'a-z')" != "$(printf '%s' "${full%%/*}" | tr 'A-Z' 'a-z')" ]; then
          die "feedback: the reports app is on $appowner's account, so it can't be installed on ${full%%/*}'s repos: this game stays on GitHub links"
        fi
        die "feedback: the reports app isn't installed on $full: install it at https://github.com/apps/${fb_slug:-your-app}/installations/new (All repositories, or add this one)"
        fi ;;
      401) [ $store = no ] || die "feedback: $FB_REFUSED"
           haveapp=no ;;   # an older key here: the server has its own
      000) die "feedback: couldn't reach api.github.com" ;;
      *) die "feedback: GitHub answered HTTP $code for $full" ;;
    esac
    fi
    sub="$(online_subdomain)"; case "$sub" in online:*) echo "$sub"; exit 1 ;; esac
    [ -n "$sub" ] || die "feedback: this account has no workers.dev name yet (publish.sh online-subdomain <name>)"
    # One server for all the account's games: it keeps the repos it files in.
    name=gamegen-feedback
    repos="$(printf '%s,%s' "$fb_repos" "$full" | tr ',' '\n' | sed 's/^ *//; s/ *$//' | grep -v '^$' | awk '!seen[tolower($0)]++' | paste -sd, -)"
    here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
    dir="$cf_tmp/server"; mkdir -p "$dir"
    cp "$here/templates/feedback/worker.js" "$dir/worker.js"
    python3 - "$here/templates/feedback/wrangler.jsonc" "$dir/wrangler.jsonc" "$name" "$repos" <<'PY'
import json, sys
src, out, name, repos = sys.argv[1:]
t = open(src).read()
# json.dumps(...)[1:-1]: each value safe inside its JSON string.
for k, v in (("WORKER_NAME", name), ("GAME_REPOS", repos)):
    t = t.replace(k, json.dumps(v)[1:-1])
open(out, "w").write(t)
PY
    wr() { (cd "$dir" && CLOUDFLARE_API_TOKEN="$CLOUDFLARE_WORKERS_TOKEN" CLOUDFLARE_ACCOUNT_ID="$CLOUDFLARE_ACCOUNT_ID" \
      ${FEEDBACK_WRANGLER:-npx --yes wrangler@4.176.0} "$@"); }
    wr deploy > "$cf_tmp/deploy.log" 2>&1 \
      || { tail -5 "$cf_tmp/deploy.log"; die "feedback: the deploy failed (above: Cloudflare's words)"; }
    if [ $store = yes ]; then
      printf '%s' "$fb_id" | wr secret put GITHUB_APP_ID > "$cf_tmp/secret.log" 2>&1 \
        && printf '%s' "$fb_key64" | wr secret put GITHUB_APP_KEY >> "$cf_tmp/secret.log" 2>&1 \
        || { tail -5 "$cf_tmp/secret.log"; die "feedback: couldn't store the app's key in the server"; }
    fi
    url="${FEEDBACK_URL:-https://$name.$sub.workers.dev/feedback}"
    # Ask it whether it could file in this repo (nothing is filed). Until the new
    # version, the new repo or the key reaches every Cloudflare location, it may
    # answer as before: wait, and longer for a 429 (its own limit).
    n=0
    while :; do
      fb_ask "$url" "$full"
      [ "$fb_ready" = yes ] && break
      case "$fb_ready:$fb_code:$fb_why" in no:200:*"refused the reports app's key"*) ;; no:200:*) break ;; esac
      n=$((n + 1)); [ "$n" -ge "${FEEDBACK_TRIES:-12}" ] && break
      [ "$fb_code" = 429 ] && sleep "${FEEDBACK_PAUSE:-12}"
      sleep "${FEEDBACK_PAUSE:-5}"
    done
    if [ $haveapp = yes ]; then echo "app: ${fb_slug:-$fb_id}"; else echo "app: in the server"; fi
    echo "repos: $repos"
    echo "url: $url"
    case "$fb_ready" in
      yes) echo "reports: ready ($full)" ;;
      no) die "reports: no ($full): $fb_why. Then check: publish.sh feedback-ready $full" ;;
      *) die "feedback: the server isn't answering as it should yet (HTTP $fb_code: $(head -c 200 "$cf_tmp/answer")). Check again in a few minutes: publish.sh feedback-ready $full" ;;
    esac
    ;;

  *) die "usage: publish.sh settings | credit | check | repo <owner/name> | dns <host> <owner|target> | dns-provider [domain] | dns-add <host> <owner|target> | pages <owner/name> [host] | gallery-pages <owner/name> | https <owner/name> | labels <owner/name> | preview <owner/name> | secrets [remote] | cf-check [game dir] | cf-project <name> | cf-create <name> | cf-domain <project> <host> | cf-https <project> <host> | cf-repo <owner/name> <url> | online-check [worker] | online-worker <name> | online-subdomain <name> | online-repo <owner/name> | online-files [game dir] [server dir] | feedback-check | feedback-app-setup \"<name>\" [homepage] | feedback-app-code <code> | feedback-app-key <pem file> [app ID] | feedback-ready <owner/name> [...] | feedback-server <owner/name> [--new-key] | keys-everywhere" ;;
esac
