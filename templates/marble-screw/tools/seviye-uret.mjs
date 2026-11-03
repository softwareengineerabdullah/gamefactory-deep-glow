// Marble Screw seviye üretici + doğrulayıcı.
//   node templates/marble-screw/tools/seviye-uret.mjs            → levels/level_01..10.json üretir ve doğrular
//   node templates/marble-screw/tools/seviye-uret.mjs --dogrula  → mevcut dosyaları sadece doğrular
//
// Kurallar (oyun sahnesiyle aynı):
//   - Bilyeler zemindeki hücrelerde durur. Tahtalar kat kat (kat 1, 2, ...) hücreleri örter.
//   - Aynı kattaki tahtalar üst üste binmez. Kat k>1 tahtası tamamen kat k-1 tahtalarının üstünde durur.
//   - Bir vida, üstünde daha yüksek katta bir tahta varsa sökülemez (görünmez).
//   - Üstünde (kat+1'de) tahta taşıyan bir tahtanın vidası sökülürse yapı çöker.
//   - Bir tahtanın son vidası sökülünce tahta düşer.
import { writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KLASOR = join(dirname(fileURLToPath(import.meta.url)), '..', 'levels');
const RENKLER = ['kirmizi', 'mavi', 'sari', 'yesil', 'mor', 'turuncu'];

// ------------------------------------------------------------ yardımcılar
function rastgele(tohum) {
  return () => {
    tohum |= 0; tohum = (tohum + 0x6d2b79f5) | 0;
    let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const karistir = (r, d) => { const a = [...d]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const icinde = (t, x, y) => x >= t.x && x < t.x + t.gen && y >= t.y && y < t.y + t.derin;
const hucreler = (t) => { const h = []; for (let y = t.y; y < t.y + t.derin; y++) for (let x = t.x; x < t.x + t.gen; x++) h.push([x, y]); return h; };
const ortusur = (a, b) => a.x < b.x + b.gen && b.x < a.x + a.gen && a.y < b.y + b.derin && b.y < a.y + a.derin;

// ------------------------------------------------------------ doğrulama
export function dogrula(s) {
  const hatalar = [];
  const { gen, derin } = s.platform;
  const sayim = {};
  for (const b of s.bilyeler) {
    if (b.x < 0 || b.y < 0 || b.x >= gen || b.y >= derin) hatalar.push(`bilye platform dışında: ${b.x},${b.y}`);
    sayim[b.renk] = (sayim[b.renk] ?? 0) + 1;
  }
  const kap = {};
  for (const k of s.kaplar) kap[k.renk] = (kap[k.renk] ?? 0) + k.kapasite;
  for (const r of new Set([...Object.keys(sayim), ...Object.keys(kap)])) {
    if ((sayim[r] ?? 0) !== (kap[r] ?? 0)) hatalar.push(`renk ${r}: ${sayim[r] ?? 0} bilye, ${kap[r] ?? 0} kap kapasitesi`);
  }
  const konum = new Set(s.bilyeler.map((b) => `${b.x},${b.y}`));
  if (konum.size !== s.bilyeler.length) hatalar.push('aynı hücrede iki bilye');
  for (const t of s.tahtalar) {
    if (t.x < 0 || t.y < 0 || t.x + t.gen > gen || t.y + t.derin > derin) hatalar.push(`${t.id} platform dışında`);
    if (!t.vidalar.length) hatalar.push(`${t.id} vidasız`);
    for (const [x, y] of t.vidalar) if (!icinde(t, x, y)) hatalar.push(`${t.id} vidası tahta dışında: ${x},${y}`);
    for (const o of s.tahtalar) if (o !== t && o.kat === t.kat && ortusur(o, t) && o.id < t.id) hatalar.push(`${o.id} ve ${t.id} aynı katta üst üste`);
  }

  // Ekranda vida çakışması: izometrik görünümde yüksek kattaki bir vida, alçak kattaki başka bir vidanın
  // üstüne denk gelebilir. Birimler hücre yarım yüksekliği (yY); kat kalınlığı 0.75 yY (izometrik.js ile aynı).
  const vidaNoktalari = s.tahtalar.flatMap((t) => t.vidalar.map(([x, y]) => ({ id: t.id, X: 2 * (x - y), Y: x + y - 0.75 * t.kat })));
  for (let i = 0; i < vidaNoktalari.length; i++) {
    for (let j = i + 1; j < vidaNoktalari.length; j++) {
      const p = vidaNoktalari[i], q = vidaNoktalari[j];
      if (Math.hypot(p.X - q.X, p.Y - q.Y) < 1.4) hatalar.push(`vida çakışması: ${p.id} / ${q.id}`);
    }
  }

  // Çözülebilirlik: çökme olmadan bütün tahtalar sökülebiliyor mu?
  const kalan = new Set(s.tahtalar);
  const ortulu = (x, y, kat) => [...kalan].some((o) => o.kat > kat && icinde(o, x, y));
  const tasiyor = (t) => [...kalan].some((o) => o.kat === t.kat + 1 && ortusur(o, t));
  let tuzak = 0;
  for (const t of s.tahtalar) if (tasiyor(t)) tuzak += t.vidalar.filter(([x, y]) => !ortulu(x, y, t.kat)).length;
  while (kalan.size) {
    const t = [...kalan].find((o) => !tasiyor(o) && o.vidalar.every(([x, y]) => !ortulu(x, y, o.kat)));
    if (!t) { hatalar.push(`çözülemez: ${[...kalan].map((o) => o.id).join(',')} kaldı`); break; }
    kalan.delete(t);
  }
  const acik = s.bilyeler.filter((b) => !s.tahtalar.some((t) => icinde(t, b.x, b.y))).length;
  return { hatalar, tuzak, acik };
}

// ------------------------------------------------------------ elle tasarlanan öğretici seviyeler
const SEVIYE_1 = {
  ad: 'Seviye 1',
  ipucu: 'Vidaya dokun ve sök. Tahta düşünce bilyeyi aynı renk kaba sürükle.',
  platform: { gen: 3, derin: 3 },
  gorunurKap: 2,
  kaplar: [{ renk: 'kirmizi', kapasite: 3 }, { renk: 'mavi', kapasite: 3 }],
  bilyeler: [
    { x: 0, y: 0, renk: 'kirmizi' }, { x: 2, y: 0, renk: 'mavi' }, { x: 1, y: 1, renk: 'kirmizi' },
    { x: 0, y: 2, renk: 'mavi' }, { x: 1, y: 2, renk: 'kirmizi' }, { x: 2, y: 2, renk: 'mavi' },
  ],
  tahtalar: [
    { id: 't1', x: 0, y: 0, gen: 3, derin: 1, kat: 1, vidalar: [[0, 0], [2, 0]] },
    { id: 't2', x: 0, y: 2, gen: 3, derin: 1, kat: 1, vidalar: [[1, 2]] },
  ],
};

const SEVIYE_2 = {
  ad: 'Seviye 2',
  ipucu: 'Dikkat! Üstünde başka tahta taşıyan tahtanın vidasını sökersen yapı çöker. Yukarıdan başla.',
  platform: { gen: 4, derin: 3 },
  gorunurKap: 2,
  kaplar: [{ renk: 'mavi', kapasite: 4 }, { renk: 'kirmizi', kapasite: 4 }],
  bilyeler: [
    { x: 0, y: 0, renk: 'kirmizi' }, { x: 1, y: 0, renk: 'mavi' }, { x: 2, y: 0, renk: 'kirmizi' }, { x: 3, y: 0, renk: 'mavi' },
    { x: 0, y: 2, renk: 'mavi' }, { x: 1, y: 2, renk: 'kirmizi' }, { x: 2, y: 2, renk: 'mavi' }, { x: 3, y: 2, renk: 'kirmizi' },
  ],
  tahtalar: [
    { id: 't1', x: 0, y: 0, gen: 2, derin: 1, kat: 1, vidalar: [[0, 0]] },
    { id: 't2', x: 2, y: 0, gen: 2, derin: 1, kat: 1, vidalar: [[3, 0]] },
    { id: 't3', x: 1, y: 0, gen: 2, derin: 1, kat: 2, vidalar: [[1, 0], [2, 0]] },
    { id: 't4', x: 0, y: 2, gen: 4, derin: 1, kat: 1, vidalar: [[0, 2], [3, 2]] },
  ],
};

// ------------------------------------------------------------ prosedürel seviyeler (3–10)
const ZORLUK = [
  { n: 3, gen: 4, derin: 4, renk: 3, kap: 3, kat: 2, gorunur: 3 },
  { n: 4, gen: 4, derin: 4, renk: 3, kap: 4, kat: 3, gorunur: 3 },
  { n: 5, gen: 5, derin: 4, renk: 3, kap: 4, kat: 3, gorunur: 3 },
  { n: 6, gen: 5, derin: 5, renk: 4, kap: 3, kat: 3, gorunur: 3 },
  { n: 7, gen: 5, derin: 5, renk: 4, kap: 4, kat: 3, gorunur: 3 },
  { n: 8, gen: 6, derin: 5, renk: 5, kap: 3, kat: 4, gorunur: 3 },
  { n: 9, gen: 6, derin: 6, renk: 5, kap: 4, kat: 4, gorunur: 4 },
  { n: 10, gen: 6, derin: 6, renk: 6, kap: 4, kat: 4, gorunur: 4 },
];
const BOYUTLAR = [[2, 1], [1, 2], [2, 2], [3, 1], [1, 3], [2, 1], [1, 2]];

function uret(z, tohum) {
  const r = rastgele(tohum);
  const tumHucre = [];
  for (let y = 0; y < z.derin; y++) for (let x = 0; x < z.gen; x++) tumHucre.push([x, y]);

  const renkler = RENKLER.slice(0, z.renk);
  const renkListesi = karistir(r, renkler.flatMap((c) => Array(z.kap).fill(c)));
  const bilyeHucre = karistir(r, tumHucre).slice(0, renkListesi.length);
  const bilyeler = bilyeHucre.map(([x, y], i) => ({ x, y, renk: renkListesi[i] }));

  const tahtalar = [];
  let sayac = 0;
  const yerlestir = (kat, aday, izinli) => {
    for (const [gw, gd] of karistir(r, BOYUTLAR)) {
      const t = { x: aday[0], y: aday[1], gen: gw, derin: gd, kat };
      if (t.x + gw > z.gen || t.y + gd > z.derin) continue;
      if (tahtalar.some((o) => o.kat === kat && ortusur(o, t))) continue;
      if (!hucreler(t).every(([x, y]) => izinli(x, y))) continue;
      t.id = `t${++sayac}`;
      tahtalar.push(t);
      return t;
    }
    return null;
  };

  // Kat 1: önce bilyeleri örter (birkaçını açıkta bırakır), sonra boşlukları doldurur.
  const acikBirak = new Set(karistir(r, bilyeler).slice(0, Math.max(1, 3 - Math.floor(z.n / 4))).map((b) => `${b.x},${b.y}`));
  for (const b of karistir(r, bilyeler)) {
    if (acikBirak.has(`${b.x},${b.y}`)) continue;
    if (tahtalar.some((t) => icinde(t, b.x, b.y))) continue;
    yerlestir(1, [b.x, b.y], (x, y) => !acikBirak.has(`${x},${y}`))
      ?? yerlestir(1, [b.x, b.y], () => true);
  }
  // Kat 2+: tamamen alt katın üstünde; tercihen iki alt tahtayı birbirine bağlar.
  for (let kat = 2; kat <= z.kat; kat++) {
    const alt = tahtalar.filter((t) => t.kat === kat - 1);
    const destek = (x, y) => alt.some((t) => icinde(t, x, y));
    const hedef = Math.max(1, Math.round(alt.length * 0.6));
    let konan = 0;
    for (const [x, y] of karistir(r, tumHucre)) {
      if (konan >= hedef) break;
      if (!destek(x, y)) continue;
      const t = yerlestir(kat, [x, y], destek);
      if (!t) continue;
      if (alt.filter((a) => ortusur(a, t)).length < 2 && r() < 0.6) { tahtalar.pop(); sayac--; continue; }
      konan++;
    }
  }
  // Vidalar: 3+ hücreli tahtaya 2, diğerlerine 1. Taşıyıcı tahtalarda en az bir vida açıkta kalsın (tuzak).
  // Vida ekranda başka bir vidaya çakışmayacak hücrelerden seçilir (bkz. dogrula → vida çakışması).
  const konanVidalar = [];
  const cakisir = (t, [x, y]) => konanVidalar.some((p) => Math.hypot(p.X - 2 * (x - y), p.Y - (x + y - 0.75 * t.kat)) < 1.4);
  for (const t of tahtalar) {
    const h = karistir(r, hucreler(t)).filter((c) => !cakisir(t, c));
    if (!h.length) return null;
    const ustte = tahtalar.filter((o) => o.kat === t.kat + 1 && ortusur(o, t));
    const acikH = h.filter(([x, y]) => !ustte.some((o) => icinde(o, x, y)));
    const adet = hucreler(t).length >= 3 ? 2 : 1;
    const secim = [];
    const ekle = (c) => { if (secim.length < adet && !secim.includes(c) && !cakisir(t, c)) { secim.push(c); konanVidalar.push({ X: 2 * (c[0] - c[1]), Y: c[0] + c[1] - 0.75 * t.kat }); } };
    if (ustte.length && acikH.length && z.n >= 4) ekle(acikH[0]);
    for (const c of h) ekle(c);
    t.vidalar = secim;
  }

  const kaplar = karistir(r, renkler).map((renk) => ({ renk, kapasite: z.kap }));
  return {
    ad: `Seviye ${z.n}`,
    ...(z.n === 3 ? { ipucu: 'Kaplar sırayla gelir: bir kap dolunca yerine sıradaki renk gelir.' } : {}),
    platform: { gen: z.gen, derin: z.derin },
    gorunurKap: z.gorunur,
    kaplar,
    bilyeler,
    tahtalar: tahtalar.map(({ id, x, y, gen, derin, kat, vidalar }) => ({ id, x, y, gen, derin, kat, vidalar })),
  };
}

// ------------------------------------------------------------ çalıştır
const sadeceDogrula = process.argv.includes('--dogrula');
const seviyeler = [];
if (sadeceDogrula) {
  for (const d of readdirSync(KLASOR).filter((f) => f.endsWith('.json')).sort()) seviyeler.push([d, JSON.parse(readFileSync(join(KLASOR, d), 'utf8'))]);
} else {
  seviyeler.push(['level_01.json', SEVIYE_1], ['level_02.json', SEVIYE_2]);
  for (const z of ZORLUK) {
    // Hedefe uyan (yeterli kat + tuzak sayısı) ilk tohumu seç; aynı komut her seferinde aynı seviyeyi üretir.
    let secilen = null;
    for (let tohum = z.n * 1000; tohum < z.n * 1000 + 3000; tohum++) {
      const s = uret(z, tohum);
      if (!s) continue;
      const { hatalar, tuzak } = dogrula(s);
      const katlar = new Set(s.tahtalar.map((t) => t.kat)).size;
      if (!hatalar.length && katlar === z.kat && tuzak >= Math.min(z.n - 2, 6)) { secilen = s; break; }
    }
    if (!secilen) throw new Error(`Seviye ${z.n} için uygun tohum bulunamadı`);
    seviyeler.push([`level_${String(z.n).padStart(2, '0')}.json`, secilen]);
  }
}

let hataVar = false;
for (const [dosya, s] of seviyeler) {
  const { hatalar, tuzak, acik } = dogrula(s);
  const katlar = Math.max(...s.tahtalar.map((t) => t.kat));
  console.log(`${dosya}  ${s.platform.gen}x${s.platform.derin}  bilye:${s.bilyeler.length}  renk:${s.kaplar.length}  tahta:${s.tahtalar.length}  kat:${katlar}  tuzak vida:${tuzak}  açık bilye:${acik}  ${hatalar.length ? '❌ ' + hatalar.join(' | ') : '✓'}`);
  if (hatalar.length) hataVar = true;
  if (!sadeceDogrula) writeFileSync(join(KLASOR, dosya), JSON.stringify(s, null, 2) + '\n');
}
if (hataVar) process.exit(1);
