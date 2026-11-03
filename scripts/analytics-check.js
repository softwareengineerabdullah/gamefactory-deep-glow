// Taisly API'den video performansını çeker, logs/analytics-YYYY-MM-DD.json'a yazar, en iyi 3'ü raporlar.
// Env: TAISLY_API_KEY (zorunlu), TAISLY_API_URL (varsayılan https://api.taisly.com/v1). Claude çağrısı yok.
// Not: endpoint yolu ve alan adları (views/likes/shares) varsayımdır; Taisly dokümanına göre fetchStats() düzeltilmeli.
const fs = require('fs');
const path = require('path');

const ROOT = '/Users/abdullahtolak/Desktop/Oyunlar/gamefactory';
const LOG_DIR = path.join(ROOT, 'logs');
const STATE_DB = path.join(LOG_DIR, 'video-state.json');
const API = (process.env.TAISLY_API_URL || 'https://api.taisly.com/v1').replace(/\/$/, '');
const KEY = process.env.TAISLY_API_KEY;

const loadJson = (p, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (_) {
    return fallback;
  }
};
const num = (...v) => v.find((x) => typeof x === 'number') || 0;

async function fetchStats() {
  const res = await fetch(`${API}/posts?limit=200`, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Taisly API ${res.status}`);
  const body = await res.json();
  return Array.isArray(body) ? body : body.posts || body.data || [];
}

async function main() {
  if (!KEY) throw new Error('TAISLY_API_KEY tanımlı değil');
  const state = loadJson(STATE_DB, {});
  const byReady = Object.entries(state).filter(([, s]) => s.ready).map(([id, s]) => ({ id, ready: s.ready }));

  const posts = await fetchStats();
  const rows = new Map();
  for (const p of posts) {
    const hay = JSON.stringify(p);
    const own = byReady.find((v) => hay.includes(v.ready) || hay.includes(v.ready.replace(/\.mp4$/, '')));
    const id = own ? own.id : String(p.id || p.post_id || 'bilinmeyen');
    const m = p.metrics || p.stats || p;
    const platform = p.platform || 'unknown';
    const r = rows.get(id) || { id, views: 0, likes: 0, shares: 0, platforms: {} };
    const v = { views: num(m.views, m.view_count, m.plays), likes: num(m.likes, m.like_count), shares: num(m.shares, m.share_count, m.reposts) };
    r.views += v.views; r.likes += v.likes; r.shares += v.shares;
    r.platforms[platform] = v;
    rows.set(id, r);
  }

  const videos = [...rows.values()];
  const score = (r) => r.views + r.likes * 5 + r.shares * 10;
  const top3 = [...videos].sort((a, b) => score(b) - score(a)).slice(0, 3);

  const date = new Date().toISOString().slice(0, 10);
  fs.mkdirSync(LOG_DIR, { recursive: true });
  const out = path.join(LOG_DIR, `analytics-${date}.json`);
  fs.writeFileSync(out, JSON.stringify({ date, generated_at: new Date().toISOString(), score_formula: 'views + likes*5 + shares*10', videos, top3 }, null, 2));

  console.log(`Analytics yazıldı: ${out} (${videos.length} video)`);
  console.log('En iyi 3:');
  top3.forEach((r, i) => console.log(`${i + 1}. ${r.id} — ${r.views} görüntülenme, ${r.likes} beğeni, ${r.shares} paylaşım`));
}

main().catch((e) => {
  console.error('analytics-check hata:', e.message);
  process.exit(1);
});
