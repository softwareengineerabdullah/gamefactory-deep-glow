// ffmpeg ile .webm -> intro + oyun(hook overlay) + outro, 1080x1920 H.264 30fps. Claude çağrısı yok.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = '/Users/abdullahtolak/Desktop/Oyunlar/gamefactory';
const RAW_DIR = path.join(ROOT, 'assets/raw');
const READY_DIR = path.join(ROOT, 'assets/ready');
const TPL_DIR = path.join(ROOT, 'templates/video-template');
const CAPTIONS = path.join(ROOT, 'config/captions.json');
const FFMPEG = process.env.FFMPEG_PATH || '/opt/homebrew/bin/ffmpeg';

const INTRO = path.join(TPL_DIR, 'intro.mp4');
const OUTRO = path.join(TPL_DIR, 'outro.mp4');
const MUSIC = path.join(TPL_DIR, 'bg-music.mp3');
const FONT = path.join(TPL_DIR, 'font.ttf');

const hasContent = (p) => fs.existsSync(p) && fs.statSync(p).size > 0;
const ffmpeg = (args) => execFileSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: 'inherit' });

function loadCaptions() {
  try {
    return JSON.parse(fs.readFileSync(CAPTIONS, 'utf8'));
  } catch (_) {
    return {};
  }
}

// --only <raw.webm yolu|adı> ve --hook "<metin>" (schedule-videos.js kullanır)
const argOf = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : undefined; };
const ONLY = argOf('--only');
const HOOK_OVERRIDE = argOf('--hook');

function hookFor(file, captions) {
  if (HOOK_OVERRIDE) return HOOK_OVERRIDE;
  const scenario = path.basename(file, '.webm').split('-').pop();
  const s = (captions.scenarios || {})[scenario] || {};
  return s.hook_text || (captions.default || {}).hook_text || '';
}

const NORM = 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,format=yuv420p';

function render(rawFile, captions) {
  const base = path.basename(rawFile, '.webm');
  const outFile = path.join(READY_DIR, `${base}.mp4`);
  if (fs.existsSync(outFile)) return;

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gf-render-'));
  try {
    // 1) Oyun: dikey normalize + hook_text overlay
    let vf = NORM;
    const hook = hookFor(rawFile, captions);
    if (hook) {
      const hookFile = path.join(tmp, 'hook.txt');
      fs.writeFileSync(hookFile, hook);
      const font = hasContent(FONT) ? `fontfile=${FONT}:` : '';
      vf += `,drawtext=${font}textfile=${hookFile}:fontcolor=white:fontsize=72:borderw=6:bordercolor=black` +
        `:x=(w-text_w)/2:y=220:enable='between(t,0,5)'`;
    }
    const gameMp4 = path.join(tmp, 'game.mp4');
    ffmpeg(['-i', rawFile, '-vf', vf, '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-r', '30', gameMp4]);

    // 2) intro + oyun + outro (dolu olanlar), ses yok
    const parts = [];
    if (hasContent(INTRO)) parts.push(INTRO);
    parts.push(gameMp4);
    if (hasContent(OUTRO)) parts.push(OUTRO);

    const inputs = parts.flatMap((p) => ['-i', p]);
    const filter = parts.map((_, i) => `[${i}:v]${NORM}[v${i}]`).join(';') +
      ';' + parts.map((_, i) => `[v${i}]`).join('') + `concat=n=${parts.length}:v=1:a=0[v]`;
    const joined = path.join(tmp, 'joined.mp4');
    ffmpeg([...inputs, '-filter_complex', filter, '-map', '[v]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-r', '30', joined]);

    // 3) Arka plan müziği
    if (hasContent(MUSIC)) {
      ffmpeg(['-i', joined, '-stream_loop', '-1', '-i', MUSIC, '-map', '0:v', '-map', '1:a',
        '-af', 'afade=t=in:d=1', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', outFile]);
    } else {
      ffmpeg(['-i', joined, '-c:v', 'copy', '-movflags', '+faststart', outFile]);
    }
    console.log('Hazır:', outFile);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

(async () => {
  fs.mkdirSync(READY_DIR, { recursive: true });
  const captions = loadCaptions();
  const files = fs.readdirSync(RAW_DIR).filter((f) => f.endsWith('.webm')).sort()
    .filter((f) => !ONLY || f === path.basename(ONLY)).map((f) => path.join(RAW_DIR, f));
  if (!files.length) {
    console.error('assets/raw içinde .webm yok');
    process.exit(1);
  }
  let failed = 0;
  for (const f of files) {
    try {
      render(f, captions);
    } catch (e) {
      console.error('Render hatası:', f, e.message);
      failed++;
    }
  }
  process.exit(failed === files.length ? 1 : 0);
})();
