// Drop/sandık, boss arenası, sonsuz harita ve bildirim düzeltmesi testi.  Çalıştırma: npm run dev (ayrı terminal) → node tests/e2e/yeni-ozellikler.e2e.mjs
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const ADRES = process.env.URL ?? 'http://localhost:5180/';
const OUT = process.env.OUT ?? 'test-reports/yeni';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'tr-TR' });
const hatalar = [];
page.on('pageerror', (e) => hatalar.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|GL Driver/.test(m.text())) hatalar.push(m.text()); });
const bekle = (ms) => page.waitForTimeout(ms);
const ev = (f, a) => page.evaluate(f, a);
const sonuc = [];
const k = (ad, ok, not = '') => { sonuc.push(ok); console.log(`${ok ? '✅' : '❌'} ${ad} ${not}`); };

await page.goto(ADRES); await ev(() => localStorage.clear()); await page.reload(); await bekle(1600);
await ev(() => { gf.ftue.runAyarla(8); gf.ftue.bekleyenKutlamalar().forEach((o) => gf.ftue.kutlandi(o.anahtar)); });
await ev(() => gf.loop.menuyeDon()); await bekle(1000);
await ev(() => gf.loop.seviyeBaslat?.(0));
for (let i = 0; i < 20 && !(await ev(() => gf.survivor?.oyuncu)); i++) await bekle(500);
if (!(await ev(() => gf.survivor?.oyuncu))) {
  // menüden OYNA
  await ev(() => [...document.querySelectorAll('button')].find((b) => /OYNA/.test(b.textContent))?.click()); await bekle(1500);
}
k('Run başladı', Boolean(await ev(() => gf.survivor?.oyuncu)));
await ev(() => gf.survivor.olumsuz(true));

const dunya = await ev(() => ({ x: gf.survivor.oyuncu.x, sinir: gf.survivor.physics.world.bounds.width }));
k('Sonsuz harita: dünya çok büyük, oyuncu ortada', dunya.sinir >= 500000 && dunya.x > 100000, JSON.stringify(dunya));
await ev(() => { const o = gf.survivor.oyuncu; o.setVelocity(0, 0); o.x -= 6000; o.y += 9000; });
await bekle(1200);
k('Sonsuz harita: 6000-9000 birim uzakta hâlâ oynanıyor', await ev(() => gf.survivor.dekor.harita.size > 0 && !gf.survivor.bitti));
await page.screenshot({ path: `${OUT}/1-sonsuz-harita.png` });

for (const tur of ['coin', 'can', 'miknatis', 'bomba', 'xp']) {
  await ev(() => gf.survivor.hasarAl(20));
  const once = await ev(() => ({ can: gf.survivor.st.can, coin: gf.survivor.orblar.length, xp: gf.survivor.xp, lvl: gf.survivor.lvl, drop: gf.survivor.drops.liste.length }));
  await ev((t) => gf.survivor.dropVer(t), tur);
  await bekle(250);
  await page.screenshot({ path: `${OUT}/2-drop-${tur}-gorunur.png` });
  await ev(() => { const s = gf.survivor, d = s.drops.liste[0]; if (d) { s.oyuncu.x = d.x; s.oyuncu.y = d.y; } });
  await bekle(600);
  const sonra = await ev(() => ({ can: gf.survivor.st.can, coin: gf.survivor.orblar.length, xp: gf.survivor.xp, lvl: gf.survivor.lvl, drop: gf.survivor.drops.liste.length }));
  const ok = sonra.drop === 0 && (tur === 'can' ? sonra.can > once.can : tur === 'coin' ? sonra.coin >= once.coin : tur === 'xp' ? sonra.xp !== once.xp || sonra.lvl > once.lvl : true);
  k(`Drop alındı: ${tur}`, ok, `(${JSON.stringify(once)} → ${JSON.stringify(sonra)})`);
  await ev(() => { if (gf.survivor.kartAcik) gf.survivor.children.list.find((o) => o.type === 'Container' && o.depth === 5000)?.list.find((x) => x.type === 'Zone')?.emit('pointerup'); });
}

// boss arenası
await ev(() => { const s = gf.survivor; s.zamanAtla(Math.max(0, s.bossZamanlari[s.bossNo] - s.gecen + 0.5)); });
await bekle(1500);
let ar = await ev(() => gf.survivor.arenaDurumu());
k('Boss arenası kapandı', Boolean(ar), JSON.stringify(ar));
await page.screenshot({ path: `${OUT}/3-arena.png` });
await ev(() => { const s = gf.survivor; s.oyuncu.x += 2000; });
await bekle(700);
ar = await ev(() => gf.survivor.arenaDurumu());
k('Oyuncu arenadan çıkamıyor', ar?.ic === true, JSON.stringify(ar));
const r1 = ar.r;
await ev(() => gf.survivor.bossCanAyarla(0.3));
await bekle(2500);
const r2 = (await ev(() => gf.survivor.arenaDurumu())).r;
k('Boss canı azalınca arena daralıyor', r2 < r1, `(${r1} → ${r2})`);
await ev(() => gf.survivor.bossOldur()); await bekle(1500);
k('Boss ölünce arena kalkıyor', (await ev(() => gf.survivor.arenaDurumu())) === null);
k('Boss ölünce altın sandık düştü', await ev(() => gf.survivor.drops.liste.some((d) => d.altin)));
await page.screenshot({ path: `${OUT}/4-altin-sandik.png` });

// bölüm olayları (boss bittikten sonra oyun bitebilir; yeni run başlatılır)
await ev(() => gf.loop.menuyeDon()); await bekle(800);
await ev(() => gf.loop.seviyeBaslat(0));
await bekle(1500);
for (let i = 0; i < 20 && !(await ev(() => gf.survivor?.oyuncu && !gf.survivor.bitti)); i++) await bekle(300);
await bekle(800);
await ev(() => { clearInterval(window.__kart); window.__kart = setInterval(() => { const s = gf.survivor; if (s?.kartAcik) s.children.list.find((o) => o.type === 'Container' && o.depth === 5000 && o.list.some((x) => x.type === 'Zone'))?.list.find((x) => x.type === 'Zone')?.emit('pointerup'); }, 100); });
await ev(() => gf.survivor.olumsuz(false));
const hp0 = await ev(() => gf.survivor.st.can);
await ev(() => gf.survivor.olayVer('meteor'));
await bekle(300);
k('Meteor: işaretli alanlar çıktı', (await ev(() => gf.survivor.olaylar.isaretler.length)) === 4);
await page.screenshot({ path: `${OUT}/5-meteor.png` });
await bekle(1900);
const hp1 = await ev(() => gf.survivor.st.can);
k('Meteor: ilk alan oyuncunun üstüne düştü, hasar verdi', hp1 < hp0, `(${hp0} → ${hp1})`);
k('Meteor: alanlar temizlendi', (await ev(() => gf.survivor.olaylar.isaretler.length)) === 0);
await ev(() => gf.survivor.olumsuz(true));
const x0 = await ev(() => gf.survivor.oyuncu.x + gf.survivor.oyuncu.y);
await ev(() => gf.survivor.olayVer('akinti')); await bekle(1500);
const ak = await ev(() => ({ kalan: gf.survivor.olaylar.akinti?.kalan, d: Math.abs(gf.survivor.oyuncu.x + gf.survivor.oyuncu.y - 0) }));
k('Akıntı: aktif', ak.kalan !== undefined && ak.kalan < 5, JSON.stringify(ak));
await ev(() => gf.survivor.olayVer('karanlik')); await bekle(900);
await page.screenshot({ path: `${OUT}/6-karanlik.png` });
k('Karanlık: görüntü katmanı var', await ev(() => Boolean(gf.survivor.olaylar.karanlik?.spr?.active)));
await ev(() => { gf.survivor.olaylar.karanlik.kalan = 0.01; }); await bekle(1500);
k('Karanlık: süre bitince kalktı', await ev(() => gf.survivor.olaylar.karanlik === null));

// riskli anlaşma kartı
const bahisSayisi = await ev(() => { let n = 0; for (let i = 0; i < 400; i++) if (gf.survivor.kartSecenekleri().some((c) => c.id === 'bahis')) n++; return n; });
k('Bahis kartı: run 8 havuzunda ara sıra çıkıyor', bahisSayisi > 10 && bahisSayisi < 200, `(400 denemede ${bahisSayisi})`);
await ev(() => { clearInterval(window.__kart); const s = gf.survivor; s.zorunluKartlar = ['bahis']; s.kartKuyrugu = 1; s.xp = s.xpGerek; s.xpVer?.(1); s.lvl += 1; s.kartKuyrugu = 1; s.durdu = false; });
await ev(() => gf.survivor.xpVer(9999)); await bekle(1200);
await page.screenshot({ path: `${OUT}/7-bahis-karti.png` });
const kartta = await ev(() => gf.survivor.kartAcik);
if (kartta) await ev(() => gf.survivor.children.list.find((o) => o.type === 'Container' && o.depth === 5000 && o.list.some((x) => x.type === 'Zone'))?.list.find((x) => x.type === 'Zone')?.emit('pointerup'));
await bekle(500);
k('Bahis kartı seçilince 60 sn etki başlıyor', await ev(() => gf.survivor.bahisSon > gf.survivor.time.now + 50000), `(kart açıldı: ${kartta})`);

// Derin Dalış
await ev(() => { clearInterval(window.__kart); gf.loop.menuyeDon(); }); await bekle(1200);
const menuButonu = await ev(() => { const ara = (l) => l.some((o) => (o.text && o.text.includes('Derin Dalış')) || (o.list && ara(o.list))); return gf.loop.game.scene.getScenes(true).some((sc) => ara(sc.children.list)); });
k('Derin Dalış: ana menüde buton var (run 8)', menuButonu);
await page.screenshot({ path: `${OUT}/8-menu-derin.png` });
await ev(() => gf.loop.seviyeVerisiyleBaslat(gf.meta.harita.seviyeVerisi(1, 19), { index: 0, derin: true }));
await bekle(2000);
await ev(() => { window.__kart = setInterval(() => { const s = gf.survivor; if (s?.kartAcik) s.children.list.find((o) => o.type === 'Container' && o.depth === 5000 && o.list.some((x) => x.type === 'Zone'))?.list.find((x) => x.type === 'Zone')?.emit('pointerup'); }, 100); gf.survivor.olumsuz(true); });
const dd = await ev(() => ({ derin: gf.survivor.derin, n: gf.survivor.bossZamanlari.length, ilk: gf.survivor.bossZamanlari[0], harita: gf.survivor.harita }));
k('Derin Dalış: 40 boss dizisi, harita ilerlemesine dokunmaz', dd.derin && dd.n === 40 && dd.ilk === 120 && dd.harita === null, JSON.stringify(dd));
await ev(() => { const s = gf.survivor; s.zamanAtla(Math.max(0, s.bossZamanlari[0] - s.gecen + 0.5)); });
await bekle(1500); await ev(() => gf.survivor.bossOldur()); await bekle(1800);
const sonra = await ev(() => ({ bitti: gf.survivor.bitti, bossNo: gf.survivor.bossNo, boss: Boolean(gf.survivor.boss) }));
k('Derin Dalış: boss ölünce run bitmiyor, sıradaki boss bekliyor', !sonra.bitti && sonra.bossNo === 1 && !sonra.boss, JSON.stringify(sonra));
await ev(() => { const s = gf.survivor; s.olumsuz(false); s.dirildi = true; s.st.can = 0; s.ol(); }); await bekle(2000);
await page.screenshot({ path: `${OUT}/9-derin-sonuc.png` });
const kayit = await ev(() => JSON.parse(localStorage.getItem('dg-derin') ?? 'null'));
k('Derin Dalış: ölünce skor kaydedildi', kayit && kayit.tum > 0 && kayit.en > 0, JSON.stringify(kayit));
const harita0 = await ev(() => gf.meta.harita.yildiz(1, 19));
k('Derin Dalış: haritadaki yıldızlar değişmedi', harita0 === 0 || harita0 === undefined, String(harita0));

k('Konsol hatası yok', hatalar.length === 0, hatalar.slice(0, 3).join(' | '));
console.log(`\n${sonuc.filter(Boolean).length}/${sonuc.length} geçti`);
await browser.close();
process.exit(sonuc.every(Boolean) ? 0 : 1);
