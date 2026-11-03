// Oynanış kaydı: localhost:5180'i açar, oyunu otomatik oynar, 9:16 .webm kaydeder → assets/raw/
// Saf Playwright (playwright-core + sistemdeki Chrome). Oyun `npm run dev` ile açık olmalı (window.gf yalnızca DEV'de var).
// Kullanım: node scripts/record-gameplay.js [senaryo]   (senaryo yoksa güne göre sırayla seçilir)
// Senaryolar: boss, levelup, karakter, silah, harita, gacha
// Not: Playwright'ın recordVideo'su kare hızını sabit (~25 fps) tutar; 60 FPS istenirse CDP screencast gerekir.
//      render-video.js zaten 30 fps'e çevirir.

import { chromium } from 'playwright-core';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ADRES = process.env.URL ?? 'http://localhost:5180/';
const SURE_MS = Number(process.env.SURE_SN ?? 30) * 1000;
const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const HAM = join(kok, 'assets', 'raw');
mkdirSync(HAM, { recursive: true });

const SENARYOLAR = ['boss', 'levelup', 'karakter', 'silah', 'harita', 'gacha'];
const gun = Math.floor(Date.now() / 86400000);
const senaryo = process.argv[2] ?? SENARYOLAR[gun % SENARYOLAR.length];
if (!SENARYOLAR.includes(senaryo)) { console.error(`Bilinmeyen senaryo: ${senaryo} (${SENARYOLAR.join(', ')})`); process.exit(2); }

const browser = await chromium.launch({
  channel: 'chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({
  viewport: { width: 405, height: 720 }, // 9:16
  deviceScaleFactor: 2, locale: 'tr-TR',
  recordVideo: { dir: HAM, size: { width: 1080, height: 1920 } },
});
const page = await context.newPage();

// ---------------------------------------------------------------- yardımcılar (tests/e2e ile aynı yöntem)
const bekle = (ms) => page.waitForTimeout(ms);
const ev = (f, a) => page.evaluate(f, a);
const bas = async (yazi) => {
  const ok = await ev((yazi) => {
    const bul = (l) => { for (const o of l) { if (o.etiket?.text === yazi && o.input?.enabled !== false && o.visible) return o; if (o.list) { const r = bul(o.list); if (r) return r; } } return null; };
    for (const s of gf.loop.game.scene.getScenes(true).reverse()) { const b = bul(s.children.list); if (b) { b.emit('pointerdown'); b.emit('pointerup'); return true; } }
    return false;
  }, yazi);
  await bekle(400);
  return ok;
};
// Menü sekmesi (depth 901 metinleri) — adı içerene tıklar
const sekme = (adlar) => ev((adlar) => {
  const m = gf.loop.game.scene.getScene('core:menu');
  if (!m?.sys.isActive()) return false;
  const t = m.children.list.find((o) => o.type === 'Text' && o.depth === 901 && adlar.some((a) => o.text.replace('\n', ' ').includes(a)));
  if (!t) return false;
  const hedef = m.children.list.find((o) => o.input && o !== t && Math.abs(o.x - t.x) < 40 && Math.abs(o.y - t.y) < 60) ?? t;
  hedef.emit('pointerdown'); hedef.emit('pointerup');
  return true;
}, adlar);
const ilkBas = async (liste) => { for (const y of liste) if (await bas(y)) return true; return false; };
const popupKapat = async () => {
  const butonlar = ['Harika!', 'Hadi başlayalım!', 'Devam', 'Belki sonra', 'Devam et', 'Daha sonra', 'Sonra', 'Kapat'];
  for (let i = 0; i < 8; i++) { await bekle(500); if (!(await ilkBas(butonlar))) return; }
};
const kartSec = () => ev(() => {
  const k = gf.survivor?.children.list.find((o) => o.type === 'Container' && o.depth === 5000 && o.list.some((x) => x.type === 'Zone'));
  const z = k?.list.filter((x) => x.type === 'Zone');
  z?.[Math.floor(Math.random() * z.length)]?.emit('pointerup');
  return Boolean(k);
});
// Oyuncuyu joystick gibi gezdirir (tuval üzerinde sürükleme)
const gez = async (ms) => {
  const son = Date.now() + ms;
  const cx = 202, cy = 520;
  while (Date.now() < son) {
    const a = Math.random() * Math.PI * 2;
    await page.mouse.move(cx, cy); await page.mouse.down();
    await page.mouse.move(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60, { steps: 6 });
    for (let t = 0; t < 8; t++) { await bekle(150); if (await ev(() => gf.survivor?.kartAcik)) { await page.mouse.up(); await bekle(700); await kartSec(); await page.mouse.down(); } }
    await page.mouse.up();
  }
};
const runBaslat = async () => {
  await bas('OYNA'); await bekle(900);
  if (await ev(() => gf.loop.game.scene.getScene('meta:silahSecimi')?.sys.isActive())) await bas('Başla');
  await bekle(800);
  await ev(() => gf.survivor?.olumsuz?.(true));
};

// ---------------------------------------------------------------- hazırlık
await page.goto(ADRES);
await ev(() => localStorage.clear());
await page.reload();
await bekle(1800);
// Tüm özellikler açık (FTUE ilerlemiş gibi), birikmiş kutlamalar sessizce kapatılır
await ev(() => { try { gf.ftue.runAyarla(8); gf.ftue.bekleyenKutlamalar().forEach((o) => gf.ftue.kutlandi(o.anahtar)); } catch {} gf.loop.menuyeDon(); });
await bekle(900);
await popupKapat();

const baslangic = Date.now();
const kalan = () => SURE_MS - (Date.now() - baslangic);

// ---------------------------------------------------------------- senaryolar
const SAHNE = {
  async boss() {
    await runBaslat();
    await gez(6000);
    await ev(() => { const s = gf.survivor; s.zamanAtla?.(Math.max(0, s.bossZamanlari[s.bossNo] - s.gecen - 1)); });
    await gez(Math.max(0, kalan() - 4000));
    await ev(() => gf.survivor?.bossOldur?.());
    await bekle(3000);
  },
  async levelup() {
    await runBaslat();
    while (kalan() > 4000) {
      await gez(3500);
      await ev(() => { const s = gf.survivor; s?.xpVer?.(9999) ?? s?.seviyeAtla?.(); });
      await bekle(900); await kartSec(); await bekle(600);
    }
  },
  async karakter() {
    await sekme(['Karakter']); await bekle(1500);
    await ilkBas(['Yükselt', 'Seviye Atla', 'Geliştir']); await bekle(1200);
    await ilkBas(['Yükselt', 'Seviye Atla', 'Geliştir']); await bekle(1500);
    await ev(() => gf.loop.menuyeDon()); await bekle(800); await popupKapat();
    await runBaslat(); await gez(Math.max(0, kalan() - 500));
  },
  async silah() {
    await runBaslat();
    // Kart seçimleriyle silahları yükseltip evrime zorlar
    while (kalan() > 3000) {
      await gez(2500);
      await ev(() => { const s = gf.survivor; s?.xpVer?.(9999) ?? s?.seviyeAtla?.(); });
      await bekle(800);
      await ev(() => {
        const k = gf.survivor?.children.list.find((o) => o.type === 'Container' && o.depth === 5000 && o.list.some((x) => x.type === 'Zone'));
        const z = k?.list.filter((x) => x.type === 'Zone') ?? [];
        (z.find((x) => /evrim|Evrim|EVRİM|Lv/.test(JSON.stringify(x.parentContainer?.list.map((o) => o.text ?? '')))) ?? z[0])?.emit('pointerup');
      });
      await bekle(600);
    }
  },
  async harita() {
    await sekme(['Harita']); await bekle(2500);
    for (let i = 0; i < 3; i++) { await page.mouse.move(202, 500); await page.mouse.down(); await page.mouse.move(202, 250, { steps: 25 }); await page.mouse.up(); await bekle(1200); }
    for (let i = 0; i < 3; i++) { await page.mouse.move(202, 250); await page.mouse.down(); await page.mouse.move(202, 550, { steps: 25 }); await page.mouse.up(); await bekle(1000); }
    await ilkBas(['OYNA', 'Başla']); await bekle(1200);
    if (await ev(() => gf.loop.game.scene.getScene('meta:silahSecimi')?.sys.isActive())) await bas('Başla');
    await ev(() => gf.survivor?.olumsuz?.(true));
    await gez(Math.max(0, kalan() - 500));
  },
  async gacha() {
    await ev(() => { try { gf.iap?.gemEkle?.(5000); gf.iap?.altinEkle?.(50000); } catch {} });
    await sekme(['Sandık', 'Mağaza']); await bekle(1500);
    while (kalan() > 4000) {
      if (!(await ilkBas(['Aç', 'AÇ', 'Sandık Aç', '1x Aç', 'x1']))) break;
      await bekle(2500);
      await ilkBas(['Harika!', 'Tamam', 'Devam', 'Topla']); await bekle(800);
    }
    await bekle(Math.max(0, kalan()));
  },
};

let hata = null;
try { await SAHNE[senaryo](); } catch (e) { hata = e; }
if (kalan() > 0) await bekle(kalan());

const video = page.video();
await context.close();
await browser.close();

const z = new Date(), iki = (n) => String(n).padStart(2, '0');
const ad = `${z.getFullYear()}-${iki(z.getMonth() + 1)}-${iki(z.getDate())}_${iki(z.getHours())}-${iki(z.getMinutes())}_${senaryo}.webm`;
const hedef = join(HAM, ad);
renameSync(await video.path(), hedef);
writeFileSync(join(HAM, 'latest.json'), JSON.stringify({ dosya: hedef, senaryo, tarih: z.toISOString() }, null, 2));
console.log(hedef);
if (hata) { console.error(`Senaryo hatası (${senaryo}): ${hata.message.split('\n')[0]}`); process.exit(1); }
