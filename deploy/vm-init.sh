#!/bin/bash
# Anoos Replies — first boot of the Oracle VM (runs once, as root, via cloud-init).
# Installs Docker, opens 80/443, clones the app, writes .env with freshly
# generated secrets, and starts Postgres, Redis, the web app, the DM worker,
# the cron scheduler and Caddy (HTTPS). Progress: /var/log/anoos-init.log
set -euxo pipefail
exec > >(tee -a /var/log/anoos-init.log) 2>&1

export DEBIAN_FRONTEND=noninteractive

# Room for the Next.js build on top of Postgres and Redis.
if [ ! -f /swapfile ]; then
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

apt-get update
apt-get install -y docker.io docker-compose-v2 git openssl curl iptables-persistent
systemctl enable --now docker
usermod -aG docker ubuntu || true

# Oracle's Ubuntu images reject everything but SSH in iptables; let web traffic in.
for port in 443 80; do
  iptables -C INPUT -p tcp --dport "$port" -m state --state NEW -j ACCEPT 2>/dev/null \
    || iptables -I INPUT 1 -p tcp --dport "$port" -m state --state NEW -j ACCEPT
done
netfilter-persistent save

APP=/opt/anoos
if [ ! -d "$APP/.git" ]; then
  git clone https://github.com/anasnihad/anoos-replies.git "$APP"
fi
cd "$APP"

if [ ! -f .env ]; then
  IP=$(curl -fsS https://api.ipify.org || curl -fsS https://ifconfig.me)
  DOMAIN="${IP//./-}.sslip.io"
  umask 077
  cat > .env <<EOF
DOMAIN=$DOMAIN
NEXTAUTH_URL=https://$DOMAIN
NEXTAUTH_SECRET=$(openssl rand -base64 32 | tr -d '\n')
CRON_SECRET=$(openssl rand -hex 24)
ENCRYPTION_KEY=$(openssl rand -hex 32)
WEBHOOK_VERIFY_TOKEN=$(openssl rand -hex 16)
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/openreply
REDIS_URL=redis://redis:6379
EMAIL_FROM=Anoos <onboarding@resend.dev>
ALLOWED_EMAILS=anasabusneineh7@gmail.com
RESEND_API_KEY=
META_GRAPH_API_VERSION=v25.0
META_APP_ID=
META_LOGIN_CONFIG_ID=
FACEBOOK_APP_SECRET=
INSTAGRAM_APP_ID=
INSTAGRAM_APP_SECRET=
NEXT_TELEMETRY_DISABLED=1
EOF
fi

docker compose -f docker-compose.yml -f docker-compose.app.yml -f docker-compose.oracle.yml up -d --build
echo "ANOOS READY: https://$(grep '^DOMAIN=' .env | cut -d= -f2)"
