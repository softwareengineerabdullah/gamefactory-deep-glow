// Taisly CLI ile hazır videoları TikTok, Instagram Reels, YouTube Shorts, X, Threads'e yükler. Claude çağrısı yok.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = '/Users/abdullahtolak/Desktop/Oyunlar/gamefactory';
const READY_DIR = path.join(ROOT, 'assets/ready');
const CAPTIONS = path.join(ROOT, 'config/captions.json');
const POSTED_DB = path.join(ROOT, 'logs/posted.json');
const TAISLY = process.env.TAISLY_PATH || 'taisly';

// Karakter limitleri (hashtag dahil)
const PLATFORMS = {
  tiktok: 2200,
  instagram: 2200,
  youtube: 100, // Shorts başlığı; açıklama aşağıda ayrıca
  x: 280,
  threads: 500,
};

function fit(text, limit) {
  return text.length <= limit ? text : text.slice(0, limit - 1).trimEnd() + '…';
}

// Hashtag'ler sığmıyorsa metinden önce hashtag'lerden kırpılır.
function buildText(caption, hashtags, limit) {
  const tags = hashtags.join(' ');
  const full = [caption, tags].filter(Boolean).join('\n\n');
  if (full.length <= limit) return full;
  const room = limit - caption.length - 2;
  if (room > 0 && caption) {
    const kept = [];
    let len = 0;
    for (const t of hashtags) {
      if (len + t.length + 1 > room) break;
      kept.push(t);
      len += t.length + 1;
    }
    return [caption, kept.join(' ')].filter(Boolean).join('\n\n');
  }
  return fit(full, limit);
}

function loadJson(p, fallback) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (_) {
    return fallback;
  }
}

// --only <ready.mp4 adı> --id <video id> (schedule-videos.js kullanır): video bazlı TR/EN caption ve platform limitleri.
const argOf = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : undefined; };
const PARTIAL_DB = path.join(ROOT, 'logs/posted-partial.json'); // yarım kalan paylaşımda başarılı platformları tekrar atmamak için

function main() {
  const captions = loadJson(CAPTIONS, {});
  const posted = loadJson(POSTED_DB, {});
  const partial = loadJson(PARTIAL_DB, {});
  const only = argOf('--only');
  const vid = (captions.videos || {})[argOf('--id')];
  const platforms = { ...PLATFORMS, ...(captions.platform_limits || {}) };
  const files = fs.readdirSync(READY_DIR).filter((f) => f.endsWith('.mp4') && (!only || f === only)).sort();
  const pending = files.filter((f) => !posted[f]);
  if (!pending.length) {
    console.log('Paylaşılacak yeni video yok');
    return 0;
  }

  let failures = 0;
  for (const f of pending) {
    const scenario = path.basename(f, '.mp4').split('-').pop();
    const s = (captions.scenarios || {})[scenario] || {};
    const d = captions.default || {};
    const baseCaption = s.caption || d.caption || '';
    const baseTags = [...new Set([...(d.hashtags || []), ...(s.hashtags || [])])];
    const link = captions.download_link || '';
    const video = path.join(READY_DIR, f);
    const results = {};

    for (const [platform, limit] of Object.entries(platforms)) {
      if (vid && Array.isArray(vid.platforms) && !vid.platforms.includes(platform)) continue;
      if ((partial[f] || {})[platform] === 'ok') { results[platform] = 'ok'; continue; }
      const lang = (captions.platform_lang || {})[platform] || 'tr';
      const caption = (vid && vid['caption_' + lang]) || baseCaption;
      const hashtags = (vid && vid.hashtags) || baseTags;
      const text = buildText(caption, hashtags, limit);
      const args = ['post', '--platform', platform, '--video', video, '--text', text];
      if (platform === 'youtube') {
        args.push('--description', buildText([caption, link].filter(Boolean).join('\n'), hashtags, 5000));
      } else if (link && platform !== 'tiktok' && platform !== 'instagram') {
        // X ve Threads'te link metne eklenir (limit içinde)
        args[args.length - 1] = buildText([caption, link].filter(Boolean).join('\n'), hashtags, limit);
      }
      try {
        execFileSync(TAISLY, args, { stdio: 'inherit' });
        results[platform] = 'ok';
        partial[f] = { ...(partial[f] || {}), [platform]: 'ok' };
        fs.writeFileSync(PARTIAL_DB, JSON.stringify(partial, null, 2));
        console.log(`[${platform}] ${f} OK`);
      } catch (e) {
        results[platform] = 'fail';
        failures++;
        console.error(`[${platform}] ${f} FAIL: ${e.message}`);
      }
    }
    // Sadece tüm platformlar başarılıysa "paylaşıldı" işaretle; aksi halde tekrar denenir.
    if (Object.values(results).every((r) => r === 'ok')) {
      posted[f] = new Date().toISOString();
      fs.writeFileSync(POSTED_DB, JSON.stringify(posted, null, 2));
    }
  }
  return failures ? 1 : 0;
}

process.exit(main());
