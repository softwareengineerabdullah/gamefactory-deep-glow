#!/bin/bash
# record -> render (CapCut) -> post (Postiz). Cron'dan çalışır, Claude çağrısı yok.
# Env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"

ROOT="/Users/abdullahtolak/Desktop/Oyunlar/gamefactory"
SCRIPTS="$ROOT/scripts"
LOG_DIR="$ROOT/logs"
LOG="$LOG_DIR/$(date +%Y-%m-%d-%H).log"
NODE="$(command -v node)"

mkdir -p "$LOG_DIR"
cd "$ROOT" || exit 1

notify() {
  [ -n "$TELEGRAM_BOT_TOKEN" ] && [ -n "$TELEGRAM_CHAT_ID" ] || return 0
  curl -s -m 15 "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" \
    --data-urlencode "text=$1" >/dev/null 2>&1
}

fail() {
  echo "FAIL: $1" | tee -a "$LOG"
  notify "gamefactory FAIL: $1"
  exit 1
}

run_step() {
  local name="$1" script="$2"
  echo "=== $name $(date '+%F %T') ===" >> "$LOG"
  "$NODE" "$SCRIPTS/$script" >> "$LOG" 2>&1 || fail "$name"
}

# Oyun sunucusu ayakta mı?
curl -s -m 5 -o /dev/null "http://localhost:5180" || fail "oyun sunucusu localhost:5180 kapalı"

CAPCUT="${CAPCUT_CLI:-capcut}"   # CapCut skill CLI
POSTIZ="${POSTIZ_CLI:-postiz}"   # Postiz skill CLI (POSTIZ_API_KEY env gerekir)
ENHANCED="$LOG_DIR/capcut-done.txt"
POSTED="$LOG_DIR/postiz-done.txt"
touch "$ENHANCED" "$POSTED"

# render sonrası: capcut-cli final render yapamaz; ffmpeg çıktısı için CapCut draft'ı açar (hata verirse devam)
capcut_step() {
  local f name
  command -v "$CAPCUT" >/dev/null 2>&1 || { echo "CapCut CLI yok" >> "$LOG"; return 0; }
  for f in "$ROOT"/assets/ready/*.mp4; do
    [ -e "$f" ] || continue
    grep -qxF "$f" "$ENHANCED" && continue
    name="$(basename "${f%.mp4}")"
    "$CAPCUT" quickstart "$name" --video "$f" --ratio 9:16 >> "$LOG" 2>&1
    echo "$f" >> "$ENHANCED"
  done
}

# Postiz kanal ayarları (şema: postiz integrations:settings <id>)
postiz_settings() {
  case "$1" in
    tiktok) echo '{"privacy_level":"PUBLIC_TO_EVERYONE","duet":false,"stitch":false,"comment":true,"autoAddMusic":"no","brand_content_toggle":false,"brand_organic_toggle":false,"content_posting_method":"DIRECT_POST"}' ;;
    youtube) "$NODE" -e 'console.log(JSON.stringify({title:(process.argv[1]||"Deep Glow").slice(0,100),type:"public",tags:[]}))' "$2" ;;
    instagram) echo '{"post_type":"post","collaborators":[]}' ;;
    x) echo '{"who_can_reply_post":"everyone"}' ;;
  esac
}

# Postiz ile 09:00 / 20:00 için planla (geçmişse ertesi gün)
postiz_step() {
  local f p id when caption media settings rc=0
  caption="$("$NODE" -e 'try{const c=require(process.argv[1]).default||{};console.log([c.caption,(c.hashtags||[]).join(" ")].filter(Boolean).join("\n\n"))}catch(e){}' "$ROOT/config/captions.json")"
  when="$(date +%H)"; local slot=09; [ "$when" -ge 9 ] && [ "$when" -lt 20 ] && slot=20
  for f in "$ROOT"/assets/ready/*.mp4; do
    [ -e "$f" ] || continue
    media=""
    for p in tiktok instagram youtube x threads; do
      grep -qxF "$f:$p" "$POSTED" && continue
      id="$(printenv "POSTIZ_ID_$(echo "$p" | tr a-z A-Z)")"
      [ -n "$id" ] || { echo "POSTIZ_ID_$p tanımlı değil" >> "$LOG"; rc=1; continue; }
      when="$("$NODE" -e 'const d=new Date();d.setHours(+process.argv[1],0,0,0);if(d<=Date.now())d.setDate(d.getDate()+1);console.log(d.toISOString())' "$slot")"
      if [ -z "$media" ]; then
        media="$("$POSTIZ" upload "$f" --adjust 2>>"$LOG" | grep -Eo 'https?://[^ "]+' | head -1)"
        [ -n "$media" ] || { echo "Postiz upload başarısız: $f" >> "$LOG"; rc=1; break; }
      fi
      settings="$(postiz_settings "$p" "${caption%%$'\n'*}")"
      "$POSTIZ" posts:create -c "$caption" -m "$media" -s "$when" -i "$id" ${settings:+--settings "$settings"} >> "$LOG" 2>&1 \
        && echo "$f:$p" >> "$POSTED" || rc=1
    done
  done
  return $rc
}

run_step record record-gameplay.js
run_step render render-video.js
echo "=== capcut $(date '+%F %T') ===" >> "$LOG"
capcut_step || fail "capcut"
echo "=== post (postiz) $(date '+%F %T') ===" >> "$LOG"
postiz_step || fail "post"

echo "OK" | tee -a "$LOG"
