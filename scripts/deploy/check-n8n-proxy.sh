#!/usr/bin/env bash
# Checks the rules of scripts/deploy/nginx-n8n.conf against a running proxy: what must be closed is closed, and what developers
# need still works. Usage: scripts/deploy/check-n8n-proxy.sh https://n8n-gateway.zynd.ai
# (Safe to run against the live host: it only sends GETs and POSTs that the rules refuse before n8n sees them, plus a
# sign-in page and a health check.)
set -uo pipefail
BASE="${1:?usage: $0 <base url of the proxy>}"
BASE="${BASE%/}"
fail=0

check() { # method path expected-status-pattern [curl args…]
  local method="$1" path="$2" want="$3"; shift 3
  local got
  got=$(curl -s -o /dev/null -w '%{http_code}' -X "$method" --max-time 15 "$@" "$BASE$path")
  if [[ "$got" =~ ^($want)$ ]]; then printf '  ok    %-6s %-34s %s\n' "$method" "$path" "$got"
  else printf '  FAIL  %-6s %-34s got %s, want %s\n' "$method" "$path" "$got" "$want"; fail=1; fi
}

echo "Closed (403):"
for p in /rest/users /rest/users/abc /rest/invitations /rest/invitations/accept /rest/owner/setup /rest/forgot-password /rest/change-password /rest/mfa/enable /api/v1/users /api/v1/users/a@b.c /mcp-server/http; do
  check GET "$p" 403
done
check POST /rest/invitations/accept 403 -H 'content-type: application/json' -d '{}'
check POST /rest/forgot-password 403 -H 'content-type: application/json' -d '{}'
check PATCH /rest/me/password 403 -H 'content-type: application/json' -d '{}'
check PATCH /rest/me 403 -H 'content-type: application/json' -d '{}'
echo "Sent to the portal (302):"
for p in /signup /setup /forgot-password /change-password; do check GET "$p" 302; done
echo "Still open (what developers need):"
check GET /healthz 200
check GET /signin 200
check GET / '200|302'
check GET /assets/does-not-exist.js '200|404'
# Sign-in itself must reach n8n (a wrong password is 401, not 403 from the proxy).
check POST /rest/login 401 -H 'content-type: application/json' -H 'browser-id: proxy-check' -d '{"emailOrLdapLoginId":"nobody@proxy-check.invalid","password":"Wrong-password-1"}'
# The member's own profile can still be read (the editor needs it); 401 without a session, not 403 from the proxy.
check GET /rest/login '200|401'

[ "$fail" = 0 ] && echo "All rules hold." || { echo "Some rules do not hold." >&2; exit 1; }
