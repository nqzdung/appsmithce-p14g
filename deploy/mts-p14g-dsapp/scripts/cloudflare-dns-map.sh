#!/usr/bin/env bash
# ==============================================================================
# Map DNS record p14g-dsapp.lavn.qzz.io on Cloudflare via REST API v4
#
# Usage:
#   CLOUDFLARE_API_TOKEN=xxx TARGET_IP=1.2.3.4 ./cloudflare-dns-map.sh
#   CLOUDFLARE_API_TOKEN=xxx TARGET_CNAME=your-tunnel.cfargotunnel.com ./cloudflare-dns-map.sh
# ==============================================================================
set -euo pipefail

ZONE_NAME="${ZONE_NAME:-lavn.qzz.io}"
RECORD_NAME="${RECORD_NAME:-p14g-dsapp.lavn.qzz.io}"
PROXIED="${PROXIED:-true}"
TTL="${TTL:-1}" # 1 = Automatic (required when proxied=true)
TARGET_IP="${TARGET_IP:-}"
TARGET_CNAME="${TARGET_CNAME:-}"

if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  echo "ERROR: CLOUDFLARE_API_TOKEN is required." >&2
  exit 1
fi

if [[ -n "$TARGET_IP" && -n "$TARGET_CNAME" ]]; then
  echo "ERROR: Set either TARGET_IP (for A record) OR TARGET_CNAME (for CNAME), not both." >&2
  exit 1
fi

if [[ -z "$TARGET_IP" && -z "$TARGET_CNAME" ]]; then
  echo "ERROR: Set TARGET_IP (for A record) or TARGET_CNAME (for CNAME)." >&2
  exit 1
fi

if [[ -n "$TARGET_IP" ]]; then
  RECORD_TYPE="A"
  RECORD_CONTENT="$TARGET_IP"
else
  RECORD_TYPE="CNAME"
  RECORD_CONTENT="$TARGET_CNAME"
fi

CF_API="https://api.cloudflare.com/client/v4"
AUTH_HEADER="Authorization: Bearer ${CLOUDFLARE_API_TOKEN}"

echo "1) Looking up Cloudflare Zone ID for ${ZONE_NAME}..."
ZONE_RESP="$(curl -sfS -H "$AUTH_HEADER" -H "Content-Type: application/json" \
  "${CF_API}/zones?name=${ZONE_NAME}")"

ZONE_ID="$(echo "$ZONE_RESP" | jq -r '.result[0].id // empty')"
if [[ -z "$ZONE_ID" ]]; then
  echo "ERROR: Could not find zone '${ZONE_NAME}'. Response:" >&2
  echo "$ZONE_RESP" | jq . >&2
  exit 1
fi
echo "   Zone ID: ${ZONE_ID}"

echo "2) Checking existing DNS record for ${RECORD_NAME}..."
EXISTING_RESP="$(curl -sfS -H "$AUTH_HEADER" -H "Content-Type: application/json" \
  "${CF_API}/zones/${ZONE_ID}/dns_records?name=${RECORD_NAME}")"

RECORD_ID="$(echo "$EXISTING_RESP" | jq -r '.result[0].id // empty')"

PAYLOAD="$(jq -n \
  --arg type "$RECORD_TYPE" \
  --arg name "$RECORD_NAME" \
  --arg content "$RECORD_CONTENT" \
  --argjson ttl "$TTL" \
  --argjson proxied "$PROXIED" \
  '{type: $type, name: $name, content: $content, ttl: $ttl, proxied: $proxied}')"

if [[ -n "$RECORD_ID" ]]; then
  echo "3) Updating existing record (${RECORD_ID}) -> ${RECORD_TYPE} ${RECORD_CONTENT} (proxied=${PROXIED})..."
  RESULT="$(curl -sfS -X PUT -H "$AUTH_HEADER" -H "Content-Type: application/json" \
    --data "$PAYLOAD" \
    "${CF_API}/zones/${ZONE_ID}/dns_records/${RECORD_ID}")"
else
  echo "3) Creating new record ${RECORD_NAME} -> ${RECORD_TYPE} ${RECORD_CONTENT} (proxied=${PROXIED})..."
  RESULT="$(curl -sfS -X POST -H "$AUTH_HEADER" -H "Content-Type: application/json" \
    --data "$PAYLOAD" \
    "${CF_API}/zones/${ZONE_ID}/dns_records")"
fi

SUCCESS="$(echo "$RESULT" | jq -r '.success')"
if [[ "$SUCCESS" != "true" ]]; then
  echo "ERROR: Cloudflare API call failed:" >&2
  echo "$RESULT" | jq . >&2
  exit 1
fi

echo "SUCCESS! DNS record mapped:"
echo "$RESULT" | jq '{id: .result.id, type: .result.type, name: .result.name, content: .result.content, proxied: .result.proxied, ttl: .result.ttl}'
echo ""
echo "Reminder: Ensure WebSockets are ENABLED in Cloudflare Dashboard -> Network -> WebSockets (required for RTS)."
