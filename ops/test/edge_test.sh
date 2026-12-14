#!/bin/sh
# TC-212, TC-213 (NFR-004, D-017): the production stack behind Caddy.
set -eu
. "$(dirname "$0")/lib.sh"
start_stack
base=https://localhost

# --- only the edge is exposed, over HTTPS ---
published=$(docker ps --filter "label=com.docker.compose.project=$project" --format '{{.Ports}}' \
    | tr ',' '\n' | grep -- '->' | sed 's/.*:\([0-9]*\)->.*/\1/' | sort -un | tr '\n' ' ')
[ "$published" = "80 443 " ] || fail "published ports: $published"
ok "only ports 80 and 443 are published"

redirect=$(web -o /dev/null -w '%{http_code} %{redirect_url}' http://localhost/en)
[ "$redirect" = "308 https://localhost/en" ] || fail "HTTP answered: $redirect"
ok "HTTP redirects to HTTPS"

headers=$(web -D - -o /dev/null "$base/en" | tr -d '\r')
echo "$headers" | grep -qi '^strict-transport-security: max-age=86400$' || fail "no HSTS"
echo "$headers" | grep -qi '^content-security-policy:' || fail "no CSP"
echo "$headers" | grep -qi '^server:' && fail "Server header is sent"
ok "HSTS and the page headers are set"

for path in /actuator /actuator/health /actuator/info /api/v1/docs /api/v1/docs/ui; do
    code=$(web -o "$work/body" -w '%{http_code}' "$base$path")
    case "$code" in 401 | 404) ;; *) fail "$path answered $code" ;; esac
    grep -q '"status":"UP"\|openapi\|swagger' "$work/body" && fail "$path shows its content"
done
ok "actuator and the API description are not reachable"

[ "$(web -o /dev/null -w '%{http_code}' "$base/api/v1/cuisines")" = 200 ] || fail "API not routed"
[ "$(web -o /dev/null -w '%{http_code}' "$base/en/restaurants")" = 200 ] || fail "web not routed"
ok "pages and API are served through the edge"

# --- the client address cannot be chosen by the client ---
login() { # $1: invented X-Forwarded-For
    web -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -H "X-Forwarded-For: $1" \
        -d '{"email":"nobody@prodtest.invalid","password":"wrong password"}' "$base/api/v1/auth/login"
}
codes=""
for n in 1 2 3 4 5 6 7; do codes="$codes$(login "203.0.113.$n") "; done
[ "$codes" = "401 401 401 401 401 429 429 " ] || fail "with invented addresses: $codes"
ok "invented X-Forwarded-For values share one limit: $codes"

# A client at another address still gets its own attempts.
other=$(docker run --rm --network "${project}_edge" "$CURL_IMAGE" -sk --max-time 20 -o /dev/null -w '%{http_code}' \
    --connect-to localhost:443:caddy:443 -H 'Content-Type: application/json' \
    -d '{"email":"nobody@prodtest.invalid","password":"wrong password"}' "$base/api/v1/auth/login")
[ "$other" = 401 ] || fail "a second client got $other"
ok "a client at another address has its own limit"

# --- a crashed service comes back (part of TC-211) ---
for service in api web caddy db; do
    id=$(stack ps -q "$service")
    before=$(docker inspect -f '{{.RestartCount}}' "$id")
    # PostgreSQL waits for its clients on TERM; INT is the signal its image stops with.
    signal=TERM
    [ "$service" != db ] || signal=INT
    stack exec -T "$service" sh -c "kill -$signal 1"
    n=0
    until [ "$(docker inspect -f '{{.RestartCount}} {{.State.Running}}' "$id")" = "$((before + 1)) true" ]; do
        n=$((n + 1))
        [ "$n" -lt 60 ] || fail "$service did not restart"
        sleep 1
    done
    stack up -d --wait
    ok "$service restarted after its process ended"
done

echo "edge_test: all passed"
