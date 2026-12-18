#!/usr/bin/env bash
# Cloudflare DNS, for publish.sh's DNS commands (GAMEGEN_DNS=cloudflare), for
# a domain whose DNS is on Cloudflare. It answers the same three commands as
# every DNS provider script (see dns-godaddy.sh):
#
#   dns-cloudflare.sh access <domain>               is <domain> a zone this
#                                                   token can see?
#   dns-cloudflare.sh lookup <domain> <name>        the records at <name>, one
#                                                   "TYPE value" line each
#   dns-cloudflare.sh add-cname <domain> <name> <target>
#                                                   add one CNAME record, and
#                                                   change nothing else
#
# Exit 0 on success; otherwise exit 1 with one plain line saying why (exit 2
# from access: the domain isn't in this account). The token comes from the
# environment (publish.sh reads CLOUDFLARE_API_TOKEN from .env), never from
# the command line, and is never printed. For DNS it needs a Zone policy for
# the domain (beside the Account policy Pages needs), with Zone: Read and
# DNS: Edit.
set -u

die() { echo "$1"; exit "${2:-1}"; }

base="${CLOUDFLARE_API_BASE:-https://api.cloudflare.com/client/v4}"
[ -n "${CLOUDFLARE_API_TOKEN:-}" ] \
  || die "cloudflare: CLOUDFLARE_API_TOKEN isn't set in .env (an API token from the Cloudflare dashboard: My Profile > API Tokens)"

tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
# The token goes to curl in a private file, so it isn't in the process list.
umask 077
printf 'Authorization: Bearer %s\nContent-Type: application/json\n' "$CLOUDFLARE_API_TOKEN" > "$tmp/headers"

# api METHOD PATH [BODY]: prints the HTTP status; the response is in $tmp/body.
api() {
  if [ -n "${3:-}" ]; then
    printf '%s' "$3" | curl -s -o "$tmp/body" -w '%{http_code}' --max-time 30 \
      -X "$1" -H @"$tmp/headers" --data-binary @- "$base$2"
  else
    curl -s -o "$tmp/body" -w '%{http_code}' --max-time 30 -X "$1" -H @"$tmp/headers" "$base$2" < /dev/null
  fi
}

# Cloudflare's own words for an error, from its JSON reply.
reason() {
  python3 -c 'import json,sys
try: d = json.load(open(sys.argv[1])); print("; ".join(e.get("message", "") for e in d.get("errors") or []))
except Exception: print("")' "$tmp/body"
}

refused() { # http-code -> exits with a plain reason
  case "$1" in
    401) die "cloudflare: the token was refused, or has expired (check CLOUDFLARE_API_TOKEN in .env)" ;;
    403) die "cloudflare: not allowed ($(reason)). For DNS the token needs a Zone policy for this domain, with Zone: Read and DNS: Edit" ;;
    400) die "cloudflare: Cloudflare said: $(reason)" ;;
    429) die "cloudflare: too many requests just now; try again in a minute" ;;
    000) die "cloudflare: couldn't reach api.cloudflare.com" ;;
    *) die "cloudflare: HTTP $1 ($(reason))" ;;
  esac
}

zone() { # domain -> prints the zone's id, or nothing if it isn't one this token sees
  local code
  code="$(api GET "/zones?name=$1")"
  [ "$code" = 200 ] || refused "$code"
  python3 -c 'import json,sys
r = json.load(open(sys.argv[1])).get("result") or []
print(r[0]["id"] if r else "")' "$tmp/body"
}

cmd="${1:-}"; shift || true
case "$cmd" in
  access)
    domain="${1:?access needs a domain}"
    id="$(zone "$domain")" || { echo "$id"; exit 1; }
    [ -n "$id" ] || die "access: $domain isn't a zone this Cloudflare token can see" 2
    echo "access: ok ($domain)"
    ;;

  lookup)
    domain="${1:?lookup needs a domain}"; name="${2:?lookup needs a name}"
    id="$(zone "$domain")" || { echo "$id"; exit 1; }
    [ -n "$id" ] || die "lookup: $domain isn't a zone this Cloudflare token can see"
    code="$(api GET "/zones/$id/dns_records?name=$name.$domain&per_page=100")"
    [ "$code" = 200 ] || refused "$code"
    python3 -c 'import json,sys
for r in json.load(open(sys.argv[1])).get("result") or []:
    if r.get("type") in ("CNAME", "A", "AAAA"): print(r["type"], r.get("content", ""))' "$tmp/body"
    ;;

  add-cname)
    domain="${1:?add-cname needs a domain}"; name="${2:?add-cname needs a name}"; target="${3:?add-cname needs a target}"
    id="$(zone "$domain")" || { echo "$id"; exit 1; }
    [ -n "$id" ] || die "add-cname: $domain isn't a zone this Cloudflare token can see"
    # DNS only (not proxied), as at any other provider: GitHub Pages needs to
    # see the record to issue its certificate, and Pages works either way.
    body="$(python3 -c 'import json,sys; print(json.dumps({"type": "CNAME", "name": sys.argv[1], "content": sys.argv[2], "ttl": 1, "proxied": False}))' "$name.$domain" "$target")"
    # POST adds one record and leaves the rest alone.
    code="$(api POST "/zones/$id/dns_records" "$body")"
    [ "$code" = 200 ] || refused "$code"
    echo "added: CNAME $name.$domain -> $target"
    ;;

  *) die "usage: dns-cloudflare.sh access <domain> | lookup <domain> <name> | add-cname <domain> <name> <target>" ;;
esac
