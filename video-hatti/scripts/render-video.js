// Render: ham .webm → 1080x1920 H.264 30 fps .mp4 (intro + oynanış + hook yazısı + outro + müzik) → assets/ready/
// Saf ffmpeg. Kullanım: node scripts/render-video.js [girdi.webm] [hook_text]
// Girdi verilmezse assets/raw/latest.json'daki son kayıt; hook_text verilmezse captions.json'dan senaryoya göre.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const SABLON = join(kok, 'templates', 'video-template');
const HAZIR = join(kok, 'assets', 'ready');
const TMP = join(kok, 'assets', 'ready', '.tmp');
mkdirSync(TMP, { recursive: true });

const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const dolu = (f) => existsSync(f) && statSync(f).size > 0;
const ff = (args) => execFileSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });

const son = existsSync(join(kok, 'assets', 'raw', 'latest.json')) ? JSON.parse(readFileSync(join(kok, 'assets', 'raw', 'latest.json'), 'utf8')) : {};
const girdi = process.argv[2] ?? son.dosya;
if (!girdi || !existsSync(girdi)) { console.error(`Girdi bulunamadı: ${girdi}`); process.exit(2); }
const senaryo = son.dosya === girdi ? son.senaryo : (basename(girdi).match(/_([a-z]+)\.webm$/)?.[1] ?? 'default');

const cap = JSON.parse(readFileSync(join(kok, 'config', 'captions.json'), 'utf8'));
const hook = process.argv[3] ?? cap.senaryolar?.[senaryo]?.hook_text ?? cap.default?.hook_text ?? '';

const intro = join(SABLON, 'intro.mp4'), outro = join(SABLON, 'outro.mp4');
const muzik = join(SABLON, 'bg-music.mp3'), font = join(SABLON, 'font.ttf');

// Ortak çıkış biçimi: her parça aynı olmalı ki concat yeniden kodlamadan birleşsin
const V = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30', '-video_track_timescale', '30000'];
const A = ['-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2'];
const OLCEK = 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0x0F1020,setsar=1,fps=30';

// drawtext için metin dosyası (kaçış derdi olmasın), satırlara bölünmüş
const metinDosyasi = join(TMP, 'hook.txt');
const satirla = (t, n = 22) => t.split(' ').reduce((s, k) => { const l = s.at(-1); (l && (l + ' ' + k).length <= n) ? s[s.length - 1] = l + ' ' + k : s.push(k); return s; }, []).join('\n');
writeFileSync(metinDosyasi, satirla(hook));
const yaziFiltre = hook
  ? `,drawtext=${dolu(font) ? `fontfile='${font}':` : ''}textfile='${metinDosyasi}':fontsize=78:fontcolor=white:line_spacing=14:borderw=6:bordercolor=black@0.85:x=(w-text_w)/2:y=h*0.13:enable='between(t,0,6)'`
  : '';

const parcalar = [];
// 1) Oynanış (sessiz kaynak → boş ses izi eklenir)
const ana = join(TMP, 'ana.mp4');
ff(['-i', girdi, '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-filter_complex', `[0:v]${OLCEK}${yaziFiltre}[v]`,
  '-map', '[v]', '-map', '1:a', '-shortest', ...V, ...A, ana]);
// 2) Intro / outro (boş dosya ise atlanır)
const normalize = (giris, cikis) => {
  ff(['-i', giris, '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-filter_complex', `[0:v]${OLCEK}[v]`,
    '-map', '[v]', '-map', '0:a?', '-map', '1:a', '-shortest', ...V, ...A, cikis]);
  return cikis;
};
if (dolu(intro)) parcalar.push(normalize(intro, join(TMP, 'intro.mp4')));
parcalar.push(ana);
if (dolu(outro)) parcalar.push(normalize(outro, join(TMP, 'outro.mp4')));

// 3) Birleştir
const liste = join(TMP, 'liste.txt');
writeFileSync(liste, parcalar.map((p) => `file '${p}'`).join('\n'));
const birlesik = join(TMP, 'birlesik.mp4');
ff(['-f', 'concat', '-safe', '0', '-i', liste, '-c', 'copy', birlesik]);

// 4) Müzik (döngülü, sona doğru fade)
const sure = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', birlesik]).toString().trim());
const cikis = join(HAZIR, basename(girdi).replace(/\.webm$/, '.mp4'));
if (dolu(muzik)) {
  ff(['-i', birlesik, '-stream_loop', '-1', '-i', muzik, '-filter_complex',
    `[1:a]volume=0.6,afade=t=out:st=${Math.max(0, sure - 1.5)}:d=1.5[m];[0:a][m]amix=inputs=2:duration=first:dropout_transition=0[a]`,
    '-map', '0:v', '-map', '[a]', '-c:v', 'copy', ...A, '-t', String(sure), '-movflags', '+faststart', cikis]);
} else {
  ff(['-i', birlesik, '-c', 'copy', '-movflags', '+faststart', cikis]);
}

writeFileSync(join(HAZIR, 'latest.json'), JSON.stringify({ dosya: cikis, senaryo, hook, tarih: new Date().toISOString() }, null, 2));
console.log(cikis);
