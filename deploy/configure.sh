#!/bin/bash
# Anoos Replies — add the keys only you can supply, then restart the app.
#   sudo bash /opt/anoos/deploy/configure.sh
# Secrets are typed here, on your own server; nothing is echoed to the screen.
set -euo pipefail
cd /opt/anoos

set_var() { # name value
  python3 - "$1" "$2" <<'PY'
import sys, re
name, value = sys.argv[1], sys.argv[2]
lines = open('.env').read().splitlines()
out, done = [], False
for l in lines:
    if l.startswith(name + '='):
        out.append(f'{name}={value}'); done = True
    else:
        out.append(l)
if not done: out.append(f'{name}={value}')
open('.env', 'w').write('\n'.join(out) + '\n')
PY
}

ask() { # name prompt secret?
  local v
  if [ "${3:-}" = secret ]; then read -r -s -p "$2: " v; echo; else read -r -p "$2: " v; fi
  if [ -n "$v" ]; then set_var "$1" "$v"; else echo "  (unchanged)"; fi
}

echo "Leave any answer empty to keep the current value."
ask RESEND_API_KEY       "Resend API key (re_...)" secret
ask META_APP_ID          "Meta App ID (App settings > Basic)"
ask FACEBOOK_APP_SECRET  "Meta App Secret (App settings > Basic)" secret
ask META_LOGIN_CONFIG_ID "Unified login configuration ID"

docker compose -f docker-compose.yml -f docker-compose.app.yml -f docker-compose.oracle.yml up -d

DOMAIN=$(grep '^DOMAIN=' .env | cut -d= -f2)
TOKEN=$(grep '^WEBHOOK_VERIFY_TOKEN=' .env | cut -d= -f2)
cat <<EOF

Saved and restarted.
App:                  https://$DOMAIN
Meta redirect URL:    https://$DOMAIN/api/instagram/callback
Meta webhook URL:     https://$DOMAIN/api/webhook
Webhook verify token: $TOKEN
EOF
