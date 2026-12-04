#!/usr/bin/env bash
# Anoos Replies — create the Always Free server from Oracle Cloud Shell.
#
#   curl -fsSL https://raw.githubusercontent.com/anasnihad/anoos-replies/main/deploy/oracle-launch.sh | bash
#
# Creates (once) a network with internet access and ports 22/80/443 open, an
# SSH key in Cloud Shell, and an Ampere A1 VM (Always Free shape) running
# Ubuntu. The VM installs Docker and starts the whole app by itself through
# deploy/vm-init.sh. Safe to run again: it reuses what already exists.
set -euo pipefail

NAME="anoos"
OCPUS="${OCPUS:-2}"
MEM_GB="${MEM_GB:-12}"
SHAPE="VM.Standard.A1.Flex"
REPO_RAW="https://raw.githubusercontent.com/anasnihad/anoos-replies/main"
C="${OCI_TENANCY:?Run this inside Oracle Cloud Shell}"

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
q() { oci "$@" --raw-output 2>/dev/null; }

say "SSH key"
mkdir -p ~/.ssh
[ -f ~/.ssh/anoos ] || ssh-keygen -t ed25519 -N "" -f ~/.ssh/anoos -q
echo "~/.ssh/anoos ready"

say "Network"
VCN=$(q network vcn list -c "$C" --display-name "$NAME-vcn" --query 'data[0].id')
if [ -z "$VCN" ] || [ "$VCN" = "null" ]; then
  VCN=$(q network vcn create -c "$C" --display-name "$NAME-vcn" --cidr-blocks '["10.0.0.0/16"]' --dns-label anoos --wait-for-state AVAILABLE --query 'data.id')
fi
IGW=$(q network internet-gateway list -c "$C" --vcn-id "$VCN" --query 'data[0].id')
if [ -z "$IGW" ] || [ "$IGW" = "null" ]; then
  IGW=$(q network internet-gateway create -c "$C" --vcn-id "$VCN" --is-enabled true --display-name "$NAME-igw" --wait-for-state AVAILABLE --query 'data.id')
fi
RT=$(q network vcn get --vcn-id "$VCN" --query 'data."default-route-table-id"')
oci network route-table update --rt-id "$RT" --force \
  --route-rules "[{\"destination\":\"0.0.0.0/0\",\"destinationType\":\"CIDR_BLOCK\",\"networkEntityId\":\"$IGW\"}]" >/dev/null
SL=$(q network vcn get --vcn-id "$VCN" --query 'data."default-security-list-id"')
oci network security-list update --security-list-id "$SL" --force \
  --egress-security-rules '[{"destination":"0.0.0.0/0","protocol":"all","isStateless":false}]' \
  --ingress-security-rules '[
    {"source":"0.0.0.0/0","protocol":"6","isStateless":false,"tcpOptions":{"destinationPortRange":{"min":22,"max":22}}},
    {"source":"0.0.0.0/0","protocol":"6","isStateless":false,"tcpOptions":{"destinationPortRange":{"min":80,"max":80}}},
    {"source":"0.0.0.0/0","protocol":"6","isStateless":false,"tcpOptions":{"destinationPortRange":{"min":443,"max":443}}},
    {"source":"0.0.0.0/0","protocol":"1","isStateless":false,"icmpOptions":{"type":3,"code":4}}
  ]' >/dev/null
SUBNET=$(q network subnet list -c "$C" --vcn-id "$VCN" --query 'data[0].id')
if [ -z "$SUBNET" ] || [ "$SUBNET" = "null" ]; then
  SUBNET=$(q network subnet create -c "$C" --vcn-id "$VCN" --cidr-block 10.0.0.0/24 --display-name "$NAME-subnet" --dns-label web --wait-for-state AVAILABLE --query 'data.id')
fi
echo "network ready"

say "Server"
INST=$(q compute instance list -c "$C" --display-name "$NAME" --lifecycle-state RUNNING --query 'data[0].id')
if [ -z "$INST" ] || [ "$INST" = "null" ]; then
  IMG=$(q compute image list -c "$C" --operating-system "Canonical Ubuntu" --operating-system-version "24.04" \
    --shape "$SHAPE" --sort-by TIMECREATED --sort-order DESC --limit 1 --query 'data[0].id')
  curl -fsSL "$REPO_RAW/deploy/vm-init.sh" -o /tmp/anoos-init.sh
  for AD in $(q iam availability-domain list -c "$C" --query 'data[].name | join(`" "`, @)'); do
    echo "trying $AD ..."
    if INST=$(oci compute instance launch --raw-output -c "$C" --availability-domain "$AD" --display-name "$NAME" \
        --shape "$SHAPE" --shape-config "{\"ocpus\":$OCPUS,\"memoryInGBs\":$MEM_GB}" \
        --image-id "$IMG" --subnet-id "$SUBNET" --assign-public-ip true \
        --boot-volume-size-in-gbs 100 \
        --ssh-authorized-keys-file ~/.ssh/anoos.pub \
        --user-data-file /tmp/anoos-init.sh \
        --wait-for-state RUNNING --query 'data.id'); then
      break
    fi
    INST=""
  done
  if [ -z "$INST" ]; then
    echo "Oracle has no free Ampere capacity right now in this region. Run this again in a few minutes." >&2
    exit 1
  fi
fi

IP=$(q compute instance list-vnics --instance-id "$INST" --query 'data[0]."public-ip"')
DOMAIN="${IP//./-}.sslip.io"
cat > ~/anoos-server.txt <<EOF
IP=$IP
DOMAIN=$DOMAIN
SSH: ssh -i ~/.ssh/anoos ubuntu@$IP
EOF

say "Done"
echo "Server IP:   $IP"
echo "App address: https://$DOMAIN   (ready in ~10 minutes, while it builds)"
echo "Next:        ssh -i ~/.ssh/anoos ubuntu@$IP   then   sudo bash /opt/anoos/deploy/configure.sh"
