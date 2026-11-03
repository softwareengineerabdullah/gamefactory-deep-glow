#!/usr/bin/env bash
# Günlük hat: record → render → post. Log: logs/YYYY-MM-DD-HH.log
# Hata olursa Telegram bildirimi: TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID ortam değişkenleri.
# Oyun sunucusu açık değilse kendisi başlatır (npm run dev, port 5180) ve sonunda kapatır.
# Kullanım: scripts/daily-run.sh [senaryo]

set -uo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

HAT="$(cd "$(dirname "$0")/.." && pwd)"
OYUN="$(cd "$HAT/.." && pwd)"
mkdir -p "$HAT/logs"
LOG="$HAT/logs/$(date +%Y-%m-%d-%H).log"
exec >>"$LOG" 2>&1
echo "=== $(date '+%F %T') başladı ==="

DEV_PID=""
temizle() { [ -n "$DEV_PID" ] && kill "$DEV_PID" 2>/dev/null; }
trap temizle EXIT

bildir() {
  [ -z "${TELEGRAM_BOT_TOKEN:-}" ] || [ -z "${TELEGRAM_CHAT_ID:-}" ] && return 0
  curl -s -m 15 -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" --data-urlencode "text=$1" >/dev/null || true
}

basarisiz() {
  echo "FAIL: $1"
  bildir "Deep Glow video hattı FAIL: $1 ($(basename "$LOG"))"
  exit 1
}

# Oyun sunucusu
if ! curl -s -o /dev/null -m 3 http://localhost:5180/; then
  echo "dev sunucusu başlatılıyor"
  (cd "$OYUN" && VITE_TEMPLATE="${VITE_TEMPLATE:-survivor-lite}" npm run dev >>"$LOG" 2>&1) &
  DEV_PID=$!
  for _ in $(seq 1 30); do curl -s -o /dev/null -m 2 http://localhost:5180/ && break; sleep 1; done
  curl -s -o /dev/null -m 3 http://localhost:5180/ || basarisiz "dev sunucusu açılmadı"
fi

cd "$HAT"
echo "--- record"; node scripts/record-gameplay.js ${1:-} || basarisiz "record-gameplay"
echo "--- render"; node scripts/render-video.js        || basarisiz "render-video"
echo "--- post";   node scripts/post-social.js         || basarisiz "post-social"

echo "OK"
