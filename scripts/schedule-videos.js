// Takvimdeki videoyu üretip planlar: record -> render (+CapCut draft) -> post (Postiz) (adım başına 3 deneme). Claude çağrısı yok.
// Kullanım: node schedule-videos.js sabah|aksam   (bugünün videosu, start_date'e göre)
//           node schedule-videos.js --id gun-03-aksam
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = '/Users/abdullahtolak/Desktop/Oyunlar/gamefactory';
const SCHEDULE = path.join(ROOT, 'config/video-schedule.json');
const STATE_DB = path.join(ROOT, 'logs/video-state.json');
const RAW_DIR = path.join(ROOT, 'assets/raw');
const SCRIPTS = __dirname;
const READY_DIR = path.join(ROOT, 'assets/ready');
const CAPCUT = process.env.CAPCUT_CLI || 'capcut'; // CapCut skill CLI
const POSTIZ = process.env.POSTIZ_CLI || 'postiz'; // Postiz skill CLI (POSTIZ_API_KEY env gerekir)
const MAX_TRIES = 3;
const RETRY_WAIT_MS = 30000;

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const loadJson = (p, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (_) {
    return fallback;
  }
};
const log = (...a) => console.log(`[${new Date().toISOString()}]`, ...a);

function notify(text) {
  const { TELEGRAM_BOT_TOKEN: t, TELEGRAM_CHAT_ID: c } = process.env;
  if (!t || !c) return;
  try {
    execFileSync('curl', ['-s', '-m', '15', `https://api.telegram.org/bot${t}/sendMessage`,
      '--data-urlencode', `chat_id=${c}`, '--data-urlencode', `text=${text}`], { stdio: 'ignore' });
  } catch (_) {}
}

function withRetry(name, fn) {
  for (let i = 1; i <= MAX_TRIES; i++) {
    try {
      return fn();
    } catch (e) {
      log(`${name} deneme ${i}/${MAX_TRIES} başarısız: ${e.message}`);
      if (i === MAX_TRIES) throw e;
      sleep(RETRY_WAIT_MS);
    }
  }
}

const node = (script, args, env = {}) =>
  execFileSync(process.execPath, [path.join(SCRIPTS, script), ...args], {
    stdio: 'inherit', env: { ...process.env, ...env },
  });

// capcut-cli final render yapamaz (yalnızca draft üretir); ffmpeg çıktısı paylaşılır, CapCut'ta cilalamak için draft açılır.
function capcutDraft(file, video) {
  try {
    execFileSync(CAPCUT, ['quickstart', video.id, '--video', path.join(READY_DIR, file), '--ratio', '9:16'], { stdio: 'inherit' });
  } catch (e) {
    log(`CapCut draft atlandı: ${e.message}`);
  }
}

// Postiz'e yükler (--adjust: platform limitlerine uyarlar); dönen path/url'yi verir.
function postizUpload(file) {
  const out = execFileSync(POSTIZ, ['upload', path.join(READY_DIR, file), '--adjust'], { encoding: 'utf8' });
  const m = out.match(/https?:\/\/[^\s"']+/) || out.match(/"path"\s*:\s*"([^"]+)"/);
  if (!m) throw new Error(`Postiz upload çıktısı anlaşılamadı: ${out.trim()}`);
  return m[1] || m[0];
}

// Postiz kanal ayarları (TikTok/YouTube/Instagram/X zorunlu alanlar istiyor; şemayı `postiz integrations:settings <id>` gösterir).
function postizSettings(platform, video) {
  switch (platform) {
    case 'tiktok':
      return { privacy_level: 'PUBLIC_TO_EVERYONE', duet: false, stitch: false, comment: true, autoAddMusic: 'no',
        brand_content_toggle: false, brand_organic_toggle: false, content_posting_method: 'DIRECT_POST' };
    case 'youtube': return { title: video.hook_text_en || video.hook_text, type: 'public', tags: [] };
    case 'instagram': return { post_type: 'post', collaborators: [] };
    case 'x': return { who_can_reply_post: 'everyone' };
    default: return null;
  }
}

// video.scheduled_time (09:00|20:00) için bugünün yerel saati; geçmişse yarın.
function scheduleDate(time) {
  const [h, m] = (time || '09:00').split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
  return d.toISOString();
}

// Postiz skill CLI ile her platform için planlı gönderi oluşturur (başarılı platformlar tekrar atılmaz).
// Entegrasyon id'leri: POSTIZ_ID_TIKTOK, POSTIZ_ID_INSTAGRAM, POSTIZ_ID_YOUTUBE, POSTIZ_ID_X, POSTIZ_ID_THREADS
function postizSchedule(file, video, st) {
  const limits = { tiktok: 2200, instagram: 2200, youtube: 100, x: 280, threads: 500 };
  const langOf = { tiktok: 'en', instagram: 'en', youtube: 'en', x: 'en', threads: 'en' };
  const when = (st.postiz_at = st.postiz_at || scheduleDate(video.scheduled_time));
  st.postiz = st.postiz || {};
  const failed = [];
  if (!st.postiz_media) st.postiz_media = postizUpload(file);
  for (const platform of video.platforms) {
    if (st.postiz[platform] === 'ok') continue;
    const id = process.env[`POSTIZ_ID_${platform.toUpperCase()}`];
    if (!id) {
      failed.push(`${platform}: POSTIZ_ID_${platform.toUpperCase()} tanımlı değil`);
      continue;
    }
    const caption = video[`caption_${langOf[platform]}`] || video.caption_tr || '';
    let text = [caption, video.hashtags.join(' ')].filter(Boolean).join('\n\n');
    if (text.length > limits[platform]) text = text.slice(0, limits[platform] - 1).trimEnd() + '…';
    try {
      const settings = postizSettings(platform, video);
      execFileSync(POSTIZ, ['posts:create', '-c', text, '-m', st.postiz_media, '-s', when, '-i', id,
        ...(settings ? ['--settings', JSON.stringify(settings)] : [])], { stdio: 'inherit' });
      st.postiz[platform] = 'ok';
    } catch (e) {
      failed.push(`${platform}: ${e.message}`);
    }
  }
  if (failed.length) throw new Error(`Postiz planlama başarısız: ${failed.join('; ')}`);
}

// Bugünün video id'sini bulur (sabah|aksam veya --id).
function pickVideo(schedule, argv) {
  const i = argv.indexOf('--id');
  if (i > -1) return schedule.videos.find((v) => v.id === argv[i + 1]);
  const slot = argv[0];
  if (slot !== 'sabah' && slot !== 'aksam') throw new Error('Kullanım: schedule-videos.js sabah|aksam | --id <id>');
  const [y, m, d] = schedule.start_date.split('-').map(Number);
  const startUtc = Date.UTC(y, m - 1, d);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const day = Math.round((todayUtc - startUtc) / 86400000) + 1;
  return schedule.videos.find((v) => v.day === day && v.id.endsWith(`-${slot}`));
}

function main() {
  const schedule = loadJson(SCHEDULE, null);
  if (!schedule) throw new Error('config/video-schedule.json okunamadı');
  const video = pickVideo(schedule, process.argv.slice(2));
  if (!video) {
    log('Bu slot için takvimde video yok.');
    return 0;
  }

  const state = loadJson(STATE_DB, {});
  const st = (state[video.id] = state[video.id] || {});
  const save = () => fs.writeFileSync(STATE_DB, JSON.stringify(state, null, 2));
  if (st.posted) {
    log(`${video.id} zaten paylaşılmış (${st.posted}).`);
    return 0;
  }
  fs.mkdirSync(path.dirname(STATE_DB), { recursive: true });
  fs.mkdirSync(RAW_DIR, { recursive: true });
  log(`Başlıyor: ${video.id} (${video.game_scene}, ${video.duration}sn)`);

  try {
    // 1) Kayıt (önceki denemeden raw kaldıysa tekrar kaydetme)
    if (!st.raw || !fs.existsSync(path.join(RAW_DIR, st.raw))) {
      const scenario = schedule.scene_to_scenario[video.game_scene] || video.game_scene;
      withRetry('record', () => {
        const before = new Set(fs.readdirSync(RAW_DIR));
        node('record-gameplay.js', [scenario], { GF_DURATION_MS: String(video.duration * 1000) });
        const fresh = fs.readdirSync(RAW_DIR).filter((f) => f.endsWith('.webm') && !before.has(f));
        if (!fresh.length) throw new Error('yeni .webm oluşmadı');
        st.raw = fresh.sort().pop();
        save();
      });
    }

    // 2) Render (hook_text overlay)
    st.ready = st.raw.replace(/\.webm$/, '.mp4');
    if (!fs.existsSync(path.join(ROOT, 'assets/ready', st.ready))) {
      withRetry('render', () => node('render-video.js', ['--only', st.raw, '--hook', video.hook_text]));
    }
    if (!st.capcut) {
      capcutDraft(st.ready, video);
      st.capcut = true;
    }
    save();

    // 3) Planlama (Postiz: 09:00/20:00, başarılı platformlar tekrar atılmaz)
    withRetry('post', () => {
      try {
        postizSchedule(st.ready, video, st);
      } finally {
        save();
      }
    });
    st.posted = new Date().toISOString();
    save();
    log(`Tamam: ${video.id}`);
    return 0;
  } catch (e) {
    st.error = e.message;
    save();
    log(`HATA ${video.id}: ${e.message}`);
    notify(`gamefactory ${video.id} başarısız: ${e.message}`);
    return 1;
  }
}

process.exit(main());
