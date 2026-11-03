// Paylaşım: assets/ready/latest.json'daki videoyu Taisly CLI ile 5 platforma yükler.
// Saf Node + CLI. Kullanım: node scripts/post-social.js [video.mp4]
// Komut biçimi TAISLY_CMD ile değiştirilebilir; yer tutucular: {platform} {video} {caption}
//   varsayılan: taisly post --platform {platform} --video {video} --caption {caption}
// Yalnızca bazı platformlar: PLATFORMS=tiktok,x node scripts/post-social.js
// Deneme (yüklemeden komutları yazdır): DRY_RUN=1

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const son = existsSync(join(kok, 'assets', 'ready', 'latest.json')) ? JSON.parse(readFileSync(join(kok, 'assets', 'ready', 'latest.json'), 'utf8')) : {};
const video = process.argv[2] ?? son.dosya;
if (!video || !existsSync(video)) { console.error(`Video bulunamadı: ${video}`); process.exit(2); }
const senaryo = son.dosya === video ? son.senaryo : 'default';

const cap = JSON.parse(readFileSync(join(kok, 'config', 'captions.json'), 'utf8'));

// Platform adı (Taisly'ye giden) + karakter sınırı
const PLATFORMLAR = {
  tiktok:    { ad: 'tiktok',    sinir: 2200 },
  instagram: { ad: 'instagram', sinir: 2200 },
  youtube:   { ad: 'youtube',   sinir: 5000 },
  x:         { ad: 'twitter',   sinir: 280 },
  threads:   { ad: 'threads',   sinir: 500 },
};
const secili = (process.env.PLATFORMS ?? Object.keys(PLATFORMLAR).join(',')).split(',').map((s) => s.trim()).filter((p) => PLATFORMLAR[p]);

// Metni sınıra sığdırır: önce sığmayan hashtag'ler düşer, sonra metin kelime sınırından kısalır.
// (X linkleri 23 karakter sayar; basitlik için gerçek uzunluk kullanılır — daha güvenli tarafta kalır)
const sigdir = (metin, etiketler, sinir) => {
  const uzunluk = (s) => [...s].length;
  let govde = metin.trim();
  const sigan = [];
  for (const h of etiketler) {
    const aday = [govde, [...sigan, h].join(' ')].filter(Boolean).join('\n\n');
    if (uzunluk(aday) <= sinir) sigan.push(h);
  }
  let sonuc = [govde, sigan.join(' ')].filter(Boolean).join('\n\n');
  if (uzunluk(sonuc) > sinir) {
    const k = [...govde].slice(0, sinir - 1).join('');
    govde = (k.includes(' ') ? k.slice(0, k.lastIndexOf(' ')) : k) + '…';
    sonuc = govde;
  }
  return sonuc;
};

const sablon = process.env.TAISLY_CMD ?? 'taisly post --platform {platform} --video {video} --caption {caption}';
const parcalar = sablon.split(' ');

const hatalar = [];
for (const p of secili) {
  const pc = cap.platform?.[p] ?? {};
  const metin = [pc.caption || cap.senaryolar?.[senaryo]?.caption || cap.default?.caption || '', cap.link || ''].filter(Boolean).join('\n');
  const etiketler = [...new Set([...(cap.hashtags ?? []), ...(pc.hashtags ?? [])])].map((h) => (h.startsWith('#') ? h : `#${h}`));
  const caption = sigdir(metin, etiketler, PLATFORMLAR[p].sinir);
  const deger = { platform: PLATFORMLAR[p].ad, video, caption };
  const [komut, ...args] = parcalar.map((t) => t.replace(/\{(platform|video|caption)\}/g, (_, k) => deger[k]));
  if (process.env.DRY_RUN) { console.log(`[dry] ${p}:`, komut, JSON.stringify(args)); continue; }
  try {
    execFileSync(komut, args, { stdio: 'inherit', timeout: 10 * 60 * 1000 });
    console.log(`OK ${p}`);
  } catch (e) {
    console.error(`FAIL ${p}: ${e.message.split('\n')[0]}`);
    hatalar.push(p);
  }
}
if (hatalar.length) { console.error(`Yüklenemeyen platformlar: ${hatalar.join(', ')}`); process.exit(1); }
