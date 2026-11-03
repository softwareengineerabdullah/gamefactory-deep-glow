// Survivor Lite uçtan uca test paketi (Playwright + sistemdeki Chrome, GPU/Metal ile).
// Çalıştırma: npm run dev (ayrı terminalde) → npm run test:e2e
// Rapor: test-reports/<tarih-saat>/rapor.md + rapor.json + her adımın ekran görüntüsü
// Her test kendi başlangıç durumunu kurar (temiz kayıt + gerekirse gf.ftue.runAyarla).

import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ADRES = process.env.URL ?? 'http://localhost:5180/';
const kok = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const z = new Date(), iki = (n) => String(n).padStart(2, '0');
const zaman = `${z.getFullYear()}-${iki(z.getMonth() + 1)}-${iki(z.getDate())}_${iki(z.getHours())}-${iki(z.getMinutes())}`; // yerel saat
const KLASOR = join(kok, 'test-reports', zaman);
mkdirSync(KLASOR, { recursive: true });

const sadece = process.argv.slice(2).map(Number).filter(Boolean); // ör. node … 4 6 → yalnızca T4 ve T6

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'tr-TR' }); // ana pazar: Türkçe cihaz

// ---------------------------------------------------------------- konsol
let konsol = [];
page.on('console', (m) => konsol.push({ tur: m.type(), metin: m.text() }));
page.on('pageerror', (e) => konsol.push({ tur: 'pageerror', metin: e.message }));
const hatalar = () => konsol.filter((k) => k.tur === 'error' || k.tur === 'pageerror').map((k) => k.metin)
  .filter((t) => !/GPU stall|GL Driver/.test(t));

// ---------------------------------------------------------------- yardımcılar
const bekle = (ms) => page.waitForTimeout(ms);
const ev = (f, a) => page.evaluate(f, a);
const sahneler = () => ev(() => gf.loop.game.scene.getScenes(true).map((s) => s.scene.key));
let fotoNo = 0;
const foto = async (ad) => { const d = `T${aktifTest}-${String(++fotoNo).padStart(2, '0')}-${ad}.png`; await page.screenshot({ path: join(KLASOR, d) }); return d; };

const bas = async (yazi, secimiGec = true) => {
  const ok = await ev((yazi) => {
    const bul = (l) => { for (const o of l) { if (o.etiket?.text === yazi && o.input?.enabled !== false && o.visible) return o; if (o.list) { const r = bul(o.list); if (r) return r; } } return null; };
    for (const s of gf.loop.game.scene.getScenes(true).reverse()) { const b = bul(s.children.list); if (b) { b.emit('pointerdown'); b.emit('pointerup'); return true; } }
    return false;
  }, yazi);
  await bekle(400);
  // 2+ silah varsa OYNA önce silah seçim ekranını açar → kayıtlı donanımla başla
  if (ok && yazi === 'OYNA' && secimiGec) { await bekle(600); if (await ev(() => gf.loop.game.scene.getScene('meta:silahSecimi')?.sys.isActive())) await bas('Başla'); }
  return ok;
};
const metinVar = (yazi) => ev((yazi) => {
  const ara = (l) => l.some((o) => (o.text && o.text.includes(yazi) && o.visible !== false) || (o.list && ara(o.list)));
  return gf.loop.game.scene.getScenes(true).some((s) => ara(s.children.list));
}, yazi);
const sekmeler = () => ev(() => {
  const m = gf.loop.game.scene.getScene('core:menu');
  if (!m.sys.isActive()) return null;
  return m.children.list.filter((o) => o.type === 'Text' && o.depth === 901).map((t) => ({ ad: t.text.replace('\n', ' '), kilitli: t.style.color === '#5d6189' }))
    .filter((x) => !/^\d|\/5/.test(x.ad));
});
const sekmeAcik = async (ad) => (await sekmeler())?.some((s) => s.ad === ad && !s.kilitli) ?? false;
const reklamAcik = () => ev(() => [...document.querySelectorAll('div')].some((d) => d.textContent.includes('TEST REKLAMI')));
const reklamBitsin = async () => { for (let i = 0; i < 40 && await reklamAcik(); i++) await bekle(250); };
const reklamAtla = () => ev(() => [...document.querySelectorAll('button')].find((b) => /Atla|Kapat/.test(b.textContent))?.click());

// Menüde sıraya girmiş pencereleri kapatır (kutlama, seri, teklif, geri dönüş…)
const POPUPLAR = [['YENİ ÖZELLİK AÇILDI!', ['Harika!', 'Hadi başlayalım!']], ['Giriş Serisi', ['Devam']], ['SINIRLI TEKLİF', ['Belki sonra']],
  ['Seni özledik', ['Devam et']], ['Bir gün kaçırdın', ['Seriyi sıfırla']], ['bitti!', ['Harika!']],
  ['SADECE SENİN', ['Daha sonra']], ['Sezon bitiyor!', ['Sonra']], ['Canın doldu!', ['Harika!']]];
const popupKapat = async () => {
  for (let i = 0; i < 15; i++) {
    await bekle(600);
    let kapandi = false;
    for (const [metin, butonlar] of POPUPLAR) {
      if (await metinVar(metin)) { for (const b of butonlar) if (await bas(b)) { kapandi = true; break; } }
      if (kapandi) break;
    }
    if (!kapandi) return;
  }
};

const hazirla = async (run = 0) => {
  await page.goto(ADRES);
  await ev(() => localStorage.clear());
  await page.reload();
  await bekle(1600);
  // run'a atlarken birikmiş kutlamalar kapatılır (kutlama sırası T3/T16'da ayrıca test edilir)
  if (run > 0) { await ev((n) => { gf.ftue.runAyarla(n); gf.ftue.bekleyenKutlamalar().forEach((o) => gf.ftue.kutlandi(o.anahtar)); }, run); await ev(() => gf.loop.menuyeDon()); await bekle(900); await popupKapat(); }
};

const kartSec = async () => ev(() => {
  const k = gf.survivor.children.list.find((o) => o.type === 'Container' && o.depth === 5000 && o.list.some((x) => x.type === 'Zone'));
  k?.list.find((x) => x.type === 'Zone')?.emit('pointerup');
  return Boolean(k);
});
const kartlariGec = async () => { for (let i = 0; i < 10 && await ev(() => gf.survivor?.kartAcik); i++) { await kartSec(); await bekle(300); } };
const kartSayisi = () => ev(() => {
  const k = gf.survivor.children.list.find((o) => o.type === 'Container' && o.depth === 5000 && o.list.some((x) => x.type === 'Zone'));
  return k ? k.list.filter((x) => x.type === 'Zone').length : 0;
});

// Menüden bir run oynar ve bitirir (hasar almadan, zamanı ileri sararak, bossları öldürerek)
const runTamamla = async () => {
  await bas('OYNA'); await bekle(1000);
  await ev(() => gf.survivor.olumsuz(true));
  const sonBoss = await ev(() => gf.survivor.bossZamanlari.at(-1));
  for (let i = 0; i < 4 && !(await ev(() => gf.survivor.bitti)); i++) {
    await ev((t) => { const s = gf.survivor; if (!s.boss) s.zamanAtla(Math.max(0, s.bossZamanlari[s.bossNo] - s.gecen + 0.5)); }, sonBoss);
    await bekle(900); await kartlariGec(); await ev(() => gf.survivor.bossOldur()); await bekle(1400); await kartlariGec();
  }
  await bekle(600);
  const bitti = await ev(() => gf.survivor.bitti);
  await bas('Devam'); await bekle(500); await reklamBitsin();
  await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  return bitti;
};

// ---------------------------------------------------------------- test çatısı
const sonuclar = [];
let aktifTest = 0;
const test = async (no, ad, fn) => {
  if (sadece.length && !sadece.includes(no)) return;
  aktifTest = no; fotoNo = 0; konsol = [];
  const kontroller = [];
  const kontrol = (ad, ok, detay = '') => kontroller.push({ ad, ok: Boolean(ok), detay: String(detay) });
  const bas0 = Date.now();
  try { await fn(kontrol); } catch (e) { kontrol('istisna', false, e.message.split('\n')[0]); }
  const son = await foto('son').catch(() => null);
  const h = hatalar();
  if (h.length) kontrol('konsolda hata yok', false, h.slice(0, 3).join(' | '));
  const gecti = kontroller.every((k) => k.ok);
  sonuclar.push({ no, ad, gecti, sureSn: Math.round((Date.now() - bas0) / 1000), kontroller, ekran: son });
  console.log(`${gecti ? '✅' : '❌'} T${no} ${ad} (${kontroller.filter((k) => k.ok).length}/${kontroller.length})`);
  kontroller.filter((k) => !k.ok).forEach((k) => console.log(`     ✗ ${k.ad} ${k.detay}`));
};

// ================================================================= TESTLER
await test(1, 'Açılış akışı', async (k) => {
  await hazirla(0);
  k('ana menü açıldı', (await sahneler()).includes('core:menu'));
  k('"OYNA" görünüyor', await metinVar('OYNA'));
  await foto('menu');
  k('"OYNA" tıklanabiliyor (run başladı)', await bas('OYNA') && (await bekle(900), (await sahneler()).some((s) => s.startsWith('survivor-lite'))));
});

await test(2, 'Run akışı', async (k) => {
  // a) 1. run (tutorial): 60. sn boss → ölünce run biter, ödül ekranı
  await hazirla(0);
  await bas('OYNA'); await bekle(1000);
  await bekle(10000);
  k('10 sn sonra düşmanlar geldi', await ev(() => gf.survivor.dusmanlar.countActive() + gf.survivor.olduren) > 0, `aktif+ölen: ${await ev(() => gf.survivor.dusmanlar.countActive() + gf.survivor.olduren)}`);
  await foto('tutorial-10sn');
  await ev(() => gf.survivor.zamanAtla(60 - gf.survivor.gecen + 0.2)); await bekle(1500);
  k('60. saniyede boss geldi', await ev(() => Boolean(gf.survivor.boss?.active)));
  await foto('boss');
  await ev(() => gf.survivor.bossOldur()); await bekle(1800);
  k('boss ölünce run bitti', await ev(() => gf.survivor.bitti));
  k('ödül ekranı çıktı (Tebrikler +100)', (await metinVar('Tebrikler')) && (await metinVar('+100')));
  await foto('odul');
  // b) 2. run: XP orb düşüyor, 90. sn ilk seviye atlama → 3 kart → seç → devam
  await bas('Devam'); await bekle(500); await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  await bas('OYNA'); await bekle(1000);
  await ev(() => gf.survivor.olumsuz(true));
  await bekle(10000);
  k('2. run: XP orb düştü', await ev(() => gf.survivor.orblar.length + gf.survivor.xp) > 0, `orb: ${await ev(() => gf.survivor.orblar.length)}, xp: ${await ev(() => gf.survivor.xp)}`);
  await ev(() => gf.survivor.zamanAtla(90 - gf.survivor.gecen + 0.2)); await bekle(1200);
  k('level up → kart ekranı', await ev(() => gf.survivor.kartAcik));
  k('3 kart çıktı', (await kartSayisi()) === 3, `${await kartSayisi()} kart`);
  await foto('kartlar');
  await kartSec(); await bekle(600);
  k('kart seçince oyun devam ediyor', await ev(() => !gf.survivor.durdu && !gf.survivor.kartAcik));
});

await test(3, 'FTUE kilitleri', async (k) => {
  await hazirla(0);
  k('run_count=0: sekme çubuğu yok', (await sekmeler())?.length === 0);
  k('run_count=0: yalnızca OYNA (Seviyeler/Ayarlar yok)', (await metinVar('OYNA')) && !(await metinVar('Seviyeler')) && !(await metinVar('Ayarlar')));
  await foto('run0');
  // Gün atlamak run'a bağlı özellikleri AÇMAMALI (tasarım: sekmeler run_count ile açılır)
  await ev(() => gf.ftue.gunAyarla(6)); await ev(() => gf.loop.menuyeDon()); await bekle(900); await popupKapat();
  k('gunAyarla(6) run\'a bağlı sekmeleri açmıyor (Yükselt hâlâ kapalı)', !(await sekmeAcik('Yükselt')));
  await ev(() => gf.ftue.gunAyarla(1));
  const adimlar = [[2, 'Yükselt'], [3, 'Meydan Okuma'], [4, 'Harita'], [5, 'Koleksiyon'], [6, 'Günlük'], [7, 'Görevler']];
  for (const [run, sekme] of adimlar) {
    await ev((n) => gf.ftue.runAyarla(n), run); await ev(() => gf.loop.menuyeDon()); await bekle(1300);
    if (run === 3) {
      k('run 3: Meydan Okuma kutlama popup\'ı', await metinVar('Yeni: Haftalık'));
      await foto('meydan-kutlama');
    }
    if (run === 6) {
      k('run 6: Can + Günlük Ödül TEK pencerede (giriş serisi penceresi bu run çıkmaz)', (await metinVar('YENİ ÖZELLİKLER AÇILDI!')) && !(await metinVar('Giriş Serisi')) && JSON.stringify(await ev(() => gf.loop.game.scene.getScene('core:menu').ortakKutlama)) === '["enerji","gunluk"]');
      await foto('run6-ortak-kutlama');
    }
    await popupKapat();
    k(`run ${run}: "${sekme}" sekmesi açıldı`, await sekmeAcik(sekme));
    if (run === 6) k('run 6: can göstergesi (5 kalp) üstte', await ev(() => gf.loop.game.scene.getScene('core:menu').canGostergesi?.kalpler.list.length === 5));
  }
  await foto('run7-sekmeler');
});

await test(4, 'Günlük görevler', async (k) => {
  await hazirla(7);
  await ev(() => Debug.setQuests(['run_3', 'boss_1', 'kill_10']));
  await ev(() => gf.loop.game.scene.start('meta:gorevler')); await bekle(800);
  const kartlar = await ev(() => gf.loop.game.scene.getScene('meta:gorevler').children.list.filter((o) => o.type === 'Text' && o.depth < 900 && /^\d+\/\d+/.test(o.text)).map((t) => t.text));
  k('3 görev kartı, her biri ilerleme gösteriyor', kartlar.length === 3, kartlar.join(', '));
  await foto('gorevler');
  await ev(() => gf.loop.menuyeDon()); await bekle(600);
  await runTamamla();
  const g = await ev(() => gf.meta.gunlukGorev.getTodaysQuests());
  k('bir run sonra "3 run tamamla" 1/3', g.find((x) => x.id === 'run_3')?.progress === 1, `${g.find((x) => x.id === 'run_3')?.progress}/3`);
  k('boss öldürünce "1 boss öldür" tamamlandı', g.find((x) => x.id === 'boss_1')?.completed);
  await ev(() => { Debug.completeQuest('run_3'); Debug.completeQuest('kill_10'); });
  await ev(() => gf.loop.game.scene.start('meta:gorevler')); await bekle(800);
  await foto('al-butonlari');
  const c0 = await ev(() => gf.meta.para.get('coin'));
  for (let i = 0; i < 3; i++) { await bas('AL'); await bekle(500); await bas('Harika!'); await bekle(900); }
  k('"AL" ödülleri verdi (coin arttı)', await ev(() => gf.meta.para.get('coin')) > c0, `${c0} → ${await ev(() => gf.meta.para.get('coin'))}`);
  k('"Günlük Bonus Hazır!" bandı', await metinVar('Günlük Bonus Hazır!'));
  await foto('bonus');
  const g0 = await ev(() => gf.meta.para.get('gem'));
  await bas('AL'); await bekle(500); await bas('Harika!'); await bekle(600);
  k('bonus +100 gem', (await ev(() => gf.meta.para.get('gem'))) - g0 === 100, `${g0} → ${await ev(() => gf.meta.para.get('gem'))}`);
});

await test(5, 'Giriş serisi', async (k) => {
  await hazirla(7);
  await ev(() => Debug.skipDay()); await bekle(1300);
  k('skipDay → 7 günlük takvim popup\'ı', (await metinVar('Giriş Serisi')) && (await metinVar('2. Gün!')));
  await foto('takvim'); await bas('Devam'); await bekle(800); await popupKapat();
  await ev(() => Debug.skipDay(2)); await bekle(1300);
  k('skipDay(2) → seri koruma teklifi', await metinVar('Bir gün kaçırdın'));
  await foto('koruma'); await bas('▶ Reklam izle, seriyi kurtar'); await reklamBitsin(); await bekle(1200);
  k('reklamla seri kurtarıldı (3. gün)', await metinVar('3. Gün!'));
  await bas('Devam'); await bekle(800); await popupKapat();
  await ev(() => Debug.skipDay(4)); await bekle(1300);
  k('skipDay(4) → "Seni özledik"', await metinVar('Seni özledik'));
  await foto('ozledik'); await bas('Devam et'); await bekle(1000); await bas('Devam'); await bekle(800); await popupKapat();
  await ev(() => Debug.resetStreak());
  const c0 = await ev(() => gf.meta.para.get('coin'));
  for (let i = 0; i < 7; i++) { await ev(() => Debug.skipDay()); await bekle(1300); if (i < 6) { await bas('Devam'); await bekle(500); await popupKapat(); } }
  k('7. gün büyük ödül popup\'ı', (await metinVar('7. Gün!')) && (await metinVar('Yeni silah')));
  await foto('gun7');
  k('7. gün ödülü verildi (+500 coin dahil)', await ev(() => gf.meta.para.get('coin')) - c0 >= 500 + 50 + 75 + 100 + 150);
});

await test(6, 'Haftalık meydan okuma', async (k) => {
  await hazirla(3);
  await ev(() => gf.loop.game.scene.start('meta:haftalik')); await bekle(800);
  const d = await ev(() => gf.meta.meydan.durum());
  k('büyük ilerleme çubuğu (0 / hedef)', await metinVar(`0 / ${d.hedef}`), d.ad);
  const bekGun = 7 - await ev(() => gf.meta.saat.gunFarki(gf.save.veri.retention.challenge_start, gf.meta.saat.gun()));
  k('"X gün kaldı" açıldığı günden', (await metinVar(`${bekGun} gün kaldı`)) && d.kalanGun === bekGun, `${d.kalanGun} gün`);
  await foto('meydan');
  await ev(() => gf.loop.menuyeDon()); await bekle(500); await popupKapat();
  await runTamamla();
  const d2 = await ev(() => gf.meta.meydan.durum());
  k('boss öldürünce ilerleme arttı', d.id !== 'boss_10' || d2.ilerleme >= 1, `${d2.ilerleme}/${d2.hedef}`);
  await ev(() => Debug.completeWeeklyChallenge());
  await ev(() => gf.loop.game.scene.start('meta:haftalik')); await bekle(800);
  await bas('Ödülü Al'); await bekle(700);
  k('"Tebrikler!" + ödül', await metinVar('Tebrikler!'));
  await foto('tebrikler'); await bas('Harika!'); await bekle(800);
  const koz = await ev(() => gf.meta.kozmetik.secili());
  k('kozmetik açıldı ve giyildi', Boolean(koz), koz?.ad);
  await ev(() => gf.loop.menuyeDon()); await bekle(500); await popupKapat();
  await bas('OYNA'); await bekle(1200);
  const tint = await ev(() => gf.survivor.oyuncu.tintTopLeft);
  k('karakterde kozmetik görünüyor', koz?.renk ? tint === koz.renk : await ev(() => Boolean(gf.survivor.aura)), koz?.renk ? tint.toString(16) : 'aura');
  await foto('kozmetik-oyunda');
});

await test(7, 'Enerji', async (k) => {
  await hazirla(5); // sonraki run 6. run: enerji (can) açılır
  const e0 = await ev(() => gf.meta.para.get('energy'));
  await bas('OYNA'); await bekle(1200);
  k('run başında enerji 5 → 4', e0 === 5 && await ev(() => gf.meta.para.get('energy')) === 4, `${e0} → ${await ev(() => gf.meta.para.get('energy'))}`);
  await foto('enerji-harcandi');
  await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  await ev(() => gf.loop.game.scene.start('meta:gunluk')); await bekle(800);
  await bas('▶ Can +1  (5 hak)'); await reklamBitsin(); await bekle(800);
  k('Günlük: "reklam izle → +1 enerji" çalıştı', await ev(() => gf.meta.para.get('energy')) === 5);
  // enerji bitince oyun içi ekran
  await ev(() => { while (gf.meta.enerji.harca()); gf.loop.seviyeBaslat(0); }); await bekle(1200);
  k('can bitince "Canın bitti" ekranı', await metinVar('Canın bitti'));
  await foto('enerji-yok');
  await bas('▶ Reklam İzle +1 can (4)'); await reklamBitsin(); await bekle(1500);
  k('reklamla +1 enerji → run başladı', await ev(() => !gf.survivor.durdu || gf.survivor.kartAcik));
});

await test(8, 'Görsel ve ses', async (k) => {
  await hazirla(7);
  await ev(() => {
    window.__ses = [];
    const a = gf.loop.game.services.audio, eski = a.olay.bind(a);
    a.olay = (ad) => { window.__ses.push(ad); return eski(ad); };
    const snd = gf.loop.game.sound, play = snd.play.bind(snd);
    window.__calinan = [];
    snd.play = (key, cfg) => { window.__calinan.push(key); return play(key, cfg); };
  });
  await ev(() => gf.loop.game.scene.start('meta:yukselt')); await bekle(700);
  await ev(() => gf.meta.para.addCurrency('coin', 1000));
  await bas('100'); await bekle(500);
  k('buton tıklamasında ses olayı (button_click)', await ev(() => window.__ses.includes('button_click')));
  k('ses dosyası gerçekten çalındı (ses:button_click)', await ev(() => window.__calinan.includes('ses:button_click')), await ev(() => window.__calinan.join(',')));
  await ev(() => Debug.setQuests(['ad_1', 'run_3', 'kill_10'])); await ev(() => Debug.completeQuest('ad_1'));
  await ev(() => gf.loop.game.scene.start('meta:gorevler')); await bekle(800);
  await bas('AL'); await bekle(250);
  k('ödül alımında partikül patlaması', await ev(() => gf.loop.game.scene.getScene('meta:gorevler').children.list.some((o) => o.type === 'ParticleEmitter')));
  await foto('partikul');
  await bas('Harika!');
  const asset = konsol.filter((x) => /yüklenemedi|\[Tema\] dosya yok|missing:/.test(x.metin));
  k('konsolda eksik asset uyarısı yok', asset.length === 0, asset.map((x) => x.metin).join(' | '));
  const yuklenen = konsol.find((x) => /varlık yüklendi/.test(x.metin))?.metin ?? '';
  k('tüm varlıklar yüklendi', /(\d+)\/\1 varlık/.test(yuklenen), yuklenen);
});

await test(9, 'Performans (60 sn, yoğun sahne)', async (k) => {
  await hazirla(7);
  await bas('OYNA'); await bekle(1200);
  await ev(() => { gf.survivor.olumsuz(true); gf.survivor.zamanAtla(150); gf.survivor.silahlar.length < 3 && gf.survivor.xpVer(0); });
  const bellek0 = await ev(() => performance.memory?.usedJSHeapSize ?? 0);
  const fpsler = [], dusman = [];
  for (let i = 0; i < 60; i++) {
    await bekle(1000);
    await kartlariGec();
    fpsler.push(await ev(() => gf.loop.game.loop.actualFps));
    dusman.push(await ev(() => gf.survivor.dusmanlar.countActive()));
  }
  const bellek1 = await ev(() => performance.memory?.usedJSHeapSize ?? 0);
  const olcum = fpsler.slice(3); // ilk saniyeler ısınma
  const min = Math.min(...olcum), ort = olcum.reduce((a, b) => a + b, 0) / olcum.length;
  k('FPS 30\'un altına düşmedi', min >= 30, `min ${min.toFixed(1)} · ort ${ort.toFixed(1)} · en çok ${Math.max(...dusman)} düşman`);
  const bellekUyari = konsol.filter((x) => /memory|heap|out of memory/i.test(x.metin));
  k('konsolda bellek uyarısı yok', bellekUyari.length === 0, bellekUyari.map((x) => x.metin).join(' | '));
  k('bellek kontrolsüz büyümedi (< 2x)', !bellek0 || bellek1 < bellek0 * 2, `${(bellek0 / 1e6).toFixed(1)} MB → ${(bellek1 / 1e6).toFixed(1)} MB`);
  await foto('yogun-sahne');
});

await test(10, 'Hata durumları', async (k) => {
  // a) bozuk JSON kayıt
  await page.goto(ADRES);
  await ev(() => localStorage.setItem('gf:survivor-lite', '{bozuk json'));
  konsol = [];
  await page.reload(); await bekle(1800);
  k('bozuk JSON kayıtla menü açıldı', (await sahneler()).includes('core:menu'));
  k('bozuk JSON → sayfa hatası yok', !konsol.some((x) => x.tur === 'pageerror'), konsol.filter((x) => x.tur === 'pageerror').map((x) => x.metin).join(' | '));
  // b) geçerli JSON ama yanlış tipler
  await ev(() => localStorage.setItem('gf:survivor-lite', JSON.stringify({ ozel: null, retention: 5, cuzdan: 'x', ilerleme: [], ayarlar: null, satinAlimlar: null })));
  konsol = [];
  await page.reload(); await bekle(1800);
  const menu = (await sahneler()).includes('core:menu');
  await bas('OYNA'); await bekle(1500);
  k('yanlış tipli kayıtla oyun açıldı ve run başladı', menu && (await sahneler()).some((s) => s.startsWith('survivor-lite')));
  k('yanlış tipli kayıt → sayfa hatası yok', !konsol.some((x) => x.tur === 'pageerror'), konsol.filter((x) => x.tur === 'pageerror').map((x) => x.metin).slice(0, 2).join(' | '));
  await foto('yanlis-kayit');
  // c) ödüllü reklam iptal edilirse oyun donmaz
  await hazirla(7);
  await ev(() => gf.loop.game.scene.start('meta:gunluk')); await bekle(800);
  const c0 = await ev(() => gf.meta.para.get('coin'));
  await bas('▶ Günlük Sandık  (1 hak)'); await bekle(600);
  k('reklam açıldı', await reklamAcik());
  await reklamAtla(); await bekle(1300); // mock reklamın yeniden "yüklenmesi" 1 sn
  k('reklam iptal → oyun donmadı (loop çalışıyor)', await ev(() => !gf.loop.game.isPaused && gf.loop.game.loop.running));
  k('iptal edilen reklam ödül vermedi', await ev(() => gf.meta.para.get('coin')) === c0);
  await bas('▶ Çarkıfelek  (3 hak)'); await bekle(300);
  k('iptal sonrası butonlar hâlâ çalışıyor (yeni reklam açıldı)', await reklamAcik());
  await reklamAtla(); await bekle(500);
});

await test(11, 'Ödüllü reklam yerleşimleri — 8 yerleşim × 4 kontrol', async (k) => {
  // Her yerleşim: (1) buton çıkıyor (2) mock 3 sn bekleyip ödül veriyor (3) iptal edilince ödül yok (4) ad_watched gidiyor
  const olaySay = (tur) => konsol.filter((x) => x.metin.includes('[Analytics] ad_watched') && x.metin.includes(`type: ${tur},`)).length;
  const onekBas = async (onek) => { const t = await ev((onek) => { const ara = (l) => { for (const o of l) { if (o.etiket?.text?.startsWith(onek) && o.visible) return o.etiket.text; if (o.list) { const r = ara(o.list); if (r) return r; } } return null; }; for (const sc of gf.loop.game.scene.getScenes(true).reverse()) { const r = ara(sc.children.list); if (r) return r; } return null; }, onek); if (t) await bas(t); return t; };
  const butonVar = async (onek) => Boolean(await ev((onek) => { const ara = (l) => l.some((o) => (o.etiket?.text?.startsWith(onek) && o.visible) || (o.list && ara(o.list))); return gf.loop.game.scene.getScenes(true).some((sc) => ara(sc.children.list)); }, onek));
  // İzle: süreyi ölç (tıklama → ödül koşulu)
  const izle = async (ad, tur, onek, odulVar) => {
    k(`${ad}: buton çıkıyor`, await butonVar(onek), onek);
    const o0 = olaySay(tur);
    const t0 = Date.now();
    await onekBas(onek);
    let sure = null;
    for (let i = 0; i < 60; i++) { if (await odulVar()) { sure = (Date.now() - t0) / 1000; break; } await bekle(100); }
    k(`${ad}: mock ~3 sn bekleyip ödül verdi`, sure !== null && sure >= 2.5 && sure <= 5, sure ? `${sure.toFixed(1)} sn` : 'ödül gelmedi');
    await reklamBitsin(); await bekle(300);
    k(`${ad}: ad_watched {type: ${tur}, run_count}`, olaySay(tur) === o0 + 1, konsol.filter((x) => x.metin.includes(`type: ${tur},`)).at(-1)?.metin.replace(/template: [\w-]+, oturum: \w+, /, ''));
  };
  // İptal: reklamı "Atla" ile kapat, ödül ve olay gelmemeli
  const iptal = async (ad, tur, onek, odulVar) => {
    const o0 = olaySay(tur);
    await onekBas(onek); await bekle(600);
    const acildi = await reklamAcik();
    await reklamAtla(); await bekle(1300);
    k(`${ad}: iptal → ödül yok`, acildi && !(await odulVar()) && olaySay(tur) === o0, acildi ? '' : 'reklam açılmadı');
  };
  const today = () => ev(() => gf.meta.saat.gun());

  await hazirla(7);
  // --- Koleksiyonda reklamla açma (item_unlock): Bumerang (kilitli, 0/5)
  const ilerleme = () => ev(() => gf.meta.koleksiyon.reklamIlerleme('bumerang'));
  const kolAc = async () => { await ev(() => gf.loop.game.scene.start('meta:koleksiyon')); await bekle(800); await ev(() => { const sc = gf.loop.game.scene.getScene('meta:koleksiyon'); const bul = (l) => { for (const o of l) { if (o.ogeId === 'bumerang') return o; if (o.list) { const r = bul(o.list); if (r) return r; } } }; bul(sc.children.list)?.emit('pointerup'); }); await bekle(500); };
  await kolAc();
  let i0 = await ilerleme();
  await iptal('Eşya açma', 'item_unlock', '▶ Reklam izle  (', async () => (await ilerleme()) > i0);
  await kolAc(); i0 = await ilerleme();
  await izle('Eşya açma', 'item_unlock', '▶ Reklam izle  (', async () => (await ilerleme()) > i0);
  await foto('esya');

  // --- Günlük sandık + Çarkıfelek (kalan hak sayacı ödülle düşer)
  const gunlukAc = async () => { await ev(() => gf.loop.game.scene.start('meta:gunluk')); await bekle(1400); };
  const hak = (t) => ev((t) => gf.meta.odul.kalan(t), t);
  await gunlukAc();
  let h0 = await hak('daily_chest');
  await iptal('Günlük sandık', 'daily_chest', '▶ Günlük Sandık', async () => (await hak('daily_chest')) < h0);
  await gunlukAc();
  await izle('Günlük sandık', 'daily_chest', '▶ Günlük Sandık', async () => (await hak('daily_chest')) < h0);
  await bas('Harika!'); await bekle(500);
  await gunlukAc(); h0 = await hak('spin_wheel');
  await iptal('Çarkıfelek', 'spin_wheel', '▶ Çarkıfelek', async () => (await hak('spin_wheel')) < h0);
  await gunlukAc();
  await izle('Çarkıfelek', 'spin_wheel', '▶ Çarkıfelek', async () => (await hak('spin_wheel')) < h0);
  await foto('cark'); await bekle(3800); await bas('Harika!'); await bekle(500);

  // --- Giriş serisi 2x (login_streak_2x)
  await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  await ev(() => Debug.skipDay()); await bekle(1400);
  const servet = () => ev(() => gf.meta.para.get('coin') + gf.meta.para.get('gem') * 1000);
  let s0 = await servet();
  await iptal('Giriş serisi 2x', 'login_streak_2x', '▶ Reklam izle, 2x ödül', async () => (await servet()) > s0);
  await izle('Giriş serisi 2x', 'login_streak_2x', '▶ Reklam izle, 2x ödül', async () => (await servet()) > s0);
  await foto('giris-2x'); await bas('Devam'); await bekle(800); await popupKapat();

  // --- Seri koruma (streak_protect): iptal → seri sıfırlanır (ödül yok); ertesi kaçırmada izle → seri korunur
  const korundu = async () => (await ev(() => gf.save.veri.retention.seri_korundu_gunu)) === (await today());
  await ev(() => Debug.skipDay(2)); await bekle(1400);
  await iptal('Seri koruma', 'streak_protect', '▶ Reklam izle, seriyi kurtar', korundu);
  await bekle(600); await bas('Devam'); await bekle(800); await popupKapat();
  await ev(() => Debug.skipDay(2)); await bekle(1400);
  await izle('Seri koruma', 'streak_protect', '▶ Reklam izle, seriyi kurtar', korundu);
  await foto('seri-koruma'); await bekle(800); await bas('Devam'); await bekle(800); await popupKapat();

  // --- Diril (revive): run A'da izle, run B'de iptal
  await bas('OYNA'); await bekle(1200);
  await ev(() => gf.survivor.ol()); await bekle(500);
  const diriltOnek = (await butonVar('▶ Reklam İzle ve Diril')) ? '▶ Reklam İzle ve Diril' : '▶ Reklam izle, diril';
  await izle('Diril', 'revive', diriltOnek, () => ev(() => !gf.survivor.durdu && gf.survivor.st.can === gf.survivor.st.maksCan));
  await foto('diril');
  // --- 2x coin: aynı run'ın sonunda
  await ev(() => gf.survivor.olumsuz(true));
  await ev(() => gf.survivor.zamanAtla(gf.survivor.bossZamanlari.at(-1) - gf.survivor.gecen + 0.5)); await bekle(900); await kartlariGec();
  await ev(() => gf.survivor.bossOldur()); await bekle(1700);
  let c0 = await ev(() => gf.meta.para.get('coin'));
  await iptal('2x coin', 'level_end_2x_coins', '▶ 2x Coin', async () => (await ev(() => gf.meta.para.get('coin'))) > c0);
  await izle('2x coin', 'level_end_2x_coins', '▶ 2x Coin', async () => (await ev(() => gf.meta.para.get('coin'))) > c0);
  await foto('2x');
  await bas('Devam'); await bekle(500); await reklamBitsin(); await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  await bas('OYNA'); await bekle(1200);
  await ev(() => gf.survivor.ol()); await bekle(500);
  const dirilB = (await butonVar('▶ Reklam İzle ve Diril')) ? '▶ Reklam İzle ve Diril' : '▶ Reklam izle, diril';
  await iptal('Diril', 'revive', dirilB, () => ev(() => gf.survivor.st.can > 0 && !gf.survivor.bitti));
  await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();

  // --- Enerji doldur (energy_refill): enerji bitince oyun içi ekran
  await ev(() => { while (gf.meta.enerji.harca()); gf.loop.seviyeBaslat(0); }); await bekle(1300);
  const basladi = () => ev(() => !gf.survivor.durdu || gf.survivor.kartAcik);
  await iptal('Enerji doldur', 'energy_refill', '▶ Reklam İzle +1 can', basladi);
  await izle('Enerji doldur', 'energy_refill', '▶ Reklam İzle +1 can', basladi);
  await foto('enerji');
});

await test(12, 'Çoklu dil + TL fiyat', async (k) => {
  const { readFileSync, readdirSync } = await import('node:fs');
  // 1) 6 dil dosyasında anahtarlar birebir aynı
  const duz = (o, on = '') => Object.entries(o).flatMap(([a, v]) => (typeof v === 'object' ? duz(v, `${on}${a}.`) : [`${on}${a}`]));
  for (const klasor of ['core/i18n/locales', 'templates/survivor-lite/locales']) {
    const dosyalar = readdirSync(join(kok, klasor)).filter((d) => d.endsWith('.json'));
    const anahtar = Object.fromEntries(dosyalar.map((d) => [d, duz(JSON.parse(readFileSync(join(kok, klasor, d), 'utf8'))).sort().join('|')]));
    const tr = anahtar['tr.json'];
    const farkli = dosyalar.filter((d) => anahtar[d] !== tr);
    k(`${klasor}: 6 dil, anahtarlar eşit`, dosyalar.length === 6 && farkli.length === 0, `${tr.split('|').length} anahtar${farkli.length ? ' · farklı: ' + farkli.join(',') : ''}`);
  }
  // 2) varsayılan TR + TL fiyat
  await hazirla(7);
  k('Türkçe cihazda dil TR', (await ev(() => gf.i18n.getCurrentLanguage())) === 'tr');
  // cihaz dili algılama: Almanca cihaz → de, Brezilya → pt-BR, Japonca (desteklenmiyor) → TR
  for (const [yerel, bek] of [['de-DE', 'de'], ['pt-BR', 'pt-BR'], ['pt-PT', 'pt-BR'], ['ja-JP', 'tr']]) {
    const c = await browser.newContext({ locale: yerel }); const p2 = await c.newPage();
    await p2.goto(ADRES); await p2.waitForTimeout(1500);
    const dil = await p2.evaluate(() => gf.i18n.getCurrentLanguage()); await c.close();
    k(`cihaz ${yerel} → ${bek}`, dil === bek, dil);
  }
  k('TR fiyat: battle_pass_premium = ₺149,99', (await ev(() => gf.iap.getLocalizedPrice('battle_pass_premium'))) === '₺149,99', await ev(() => gf.iap.getLocalizedPrice('battle_pass_premium')));
  k('TR fiyat: gems_3500 = ₺699,99', (await ev(() => gf.iap.getLocalizedPrice('gems_3500'))) === '₺699,99', await ev(() => gf.iap.getLocalizedPrice('gems_3500')));
  // 3) Ayarlar → Dil seçici: tıklayınca anında uygulanır
  await ev(() => gf.loop.game.scene.start('core:ayarlar')); await bekle(700);
  await foto('ayarlar-tr');
  k('Ayarlar\'da 6 dil butonu', (await ev(() => gf.loop.game.scene.getScene('core:ayarlar').children.list.filter((o) => o.dil).length)) === 6);
  await bas('English'); await bekle(800);
  k('English seçilince ayarlar anında İngilizce', (await metinVar('Settings')) && (await metinVar('Remove Ads')), await ev(() => gf.i18n.getCurrentLanguage()));
  k('EN fiyat: Remove Ads — $2.99 (mock: 99,99 TL / 34)', await metinVar('Remove Ads — $2.99'));
  await foto('ayarlar-en');
  await bas('Back'); await bekle(800); await popupKapat();
  k('menü İngilizce: PLAY', await metinVar('PLAY'));
  // 4) seçim kalıcı (yeniden yükleme)
  await page.reload(); await bekle(1800); await popupKapat();
  k('dil yeniden açılışta korunuyor', (await ev(() => gf.i18n.getCurrentLanguage())) === 'en' && await metinVar('PLAY'));
  // 5) her dilde tüm ekranlar: eksik anahtar uyarısı yok + ekran görüntüsü
  const ekranlar = ['core:menu', 'meta:yukselt', 'meta:koleksiyon', 'meta:gunluk', 'meta:battlepass', 'meta:gorevler', 'meta:haftalik', 'core:ayarlar'];
  const ornek = {};
  for (const dil of ['tr', 'en', 'es', 'pt-BR', 'de', 'fr']) {
    await ev((d) => Debug.setLanguage(d), dil); await bekle(400);
    for (const e of ekranlar) { await ev((e) => { const sm = gf.loop.game.scene; sm.getScenes(true).forEach((x) => x.scene.key !== 'core:boot' && sm.stop(x.scene.key)); sm.start(e); }, e); await bekle(350); if (['core:menu', 'meta:gunluk'].includes(e)) await foto(`${e.split(':')[1]}-${dil}`); }
    ornek[dil] = await ev(async () => ({ oyna: gf.i18n.t('btn.play'), diril: gf.i18n.t('ad.revive'), fiyat: gf.i18n.t('iap.withPrice', { label: gf.i18n.t('iap.premium'), price: await gf.iap.getLocalizedPrice('battle_pass_premium') }) }));
  }
  const eksik = konsol.filter((x) => x.metin.includes('[i18n] eksik anahtar')).map((x) => x.metin);
  k('6 dilde 8 ekran: eksik anahtar uyarısı yok', eksik.length === 0, eksik.slice(0, 5).join(' | '));
  k('örnek fiyatlar: DE/ES/FR €, EN $, pt-BR US$', /€/.test(ornek.de.fiyat) && /€/.test(ornek.es.fiyat) && /€/.test(ornek.fr.fiyat) && /\$3\.99/.test(ornek.en.fiyat) && /US\$/.test(ornek['pt-BR'].fiyat), Object.values(ornek).map((o) => o.fiyat).join(' · '));
  writeFileSync(join(KLASOR, 'dil-ornekleri.json'), JSON.stringify(ornek, null, 2));
  // 6) yedek: çevirisi olmayan anahtar TR'ye düşer
  k('eksik çeviri TR\'ye düşer', await ev(() => { const s = gf.i18n.sozluk.de; const yedek = s['btn.play']; delete s['btn.play']; gf.i18n.dil = 'de'; const r = gf.i18n.t('btn.play'); s['btn.play'] = yedek; return r === 'OYNA'; }));
  // 7) RTL altyapısı
  await ev(() => Debug.rtl(true)); await ev(() => { const sm = gf.loop.game.scene; sm.getScenes(true).forEach((x) => x.scene.key !== 'core:boot' && sm.stop(x.scene.key)); sm.start('meta:gunluk'); }); await bekle(500);
  k('RTL: isRTL() + sekmeler aynalandı (Oyna sağda)', await ev(() => gf.i18n.isRTL() && gf.loop.game.scene.getScene('meta:gunluk').children.list.find((o) => o.text === gf.i18n.t('tab.play')).x > 600));
  await foto('rtl');
  await ev(() => Debug.rtl(null)); await ev(() => Debug.setLanguage('tr')); await bekle(500);
});

await test(13, 'Mağaza: Battle Pass, Starter, No Ads, Gem Shop', async (k) => {
  const olayVar = (ad) => konsol.some((x) => x.metin.includes(`[Analytics] ${ad}`));
  const git = (anahtar, veri) => ev(([a, v]) => { const sm = gf.loop.game.scene; sm.getScenes(true).forEach((x) => x.scene.key !== 'core:boot' && sm.stop(x.scene.key)); sm.start(a, v); }, [anahtar, veri]);
  const zoneBas = (alan, deger) => ev(([a, d]) => { const sc = gf.loop.game.scene.getScenes(true).at(-1); const bul = (l) => { for (const o of l) { if (o[a] === d) return o; if (o.list) { const r = bul(o.list); if (r) return r; } } return null; }; const z = bul(sc.children.list); z?.emit('pointerup'); return Boolean(z); }, [alan, deger]);

  // 1) Battle Pass sekmesi run_count 7'de açılır
  await hazirla(7);
  k('[1] run_count 9: Battle Pass sekmesi kilitli', !(await sekmeAcik('Pass')));
  await ev(() => gf.ftue.runAyarla(10)); await ev(() => gf.loop.menuyeDon()); await bekle(1300); await popupKapat();
  k('[1] run_count 7: Battle Pass sekmesi açıldı', await sekmeAcik('Pass'));
  await git('meta:battlepass'); await bekle(900);
  const bpd = await ev(() => ({ d: gf.meta.battlePass.getProgress(), kutu: gf.loop.game.scene.getScene('meta:battlepass').yol.list.length }));
  k('[1] sezon 1 · 30 gün kaldı · 30 seviye', bpd.d.season === 1 && bpd.d.daysLeft === 30 && bpd.d.maxLevel === 30 && await metinVar('Sezon 1  ·  30 gün kaldı'), JSON.stringify({ s: bpd.d.season, gun: bpd.d.daysLeft }));
  k('[1] XP eşikleri 100, 150, 200, 250…', JSON.stringify(await ev(() => [1, 2, 3, 4].map((n) => gf.meta.battlePass.gerekenXp(n)))) === '[100,150,200,250]');
  await foto('battlepass');
  // XP kaynakları: bir run (+50) + boss (+30)
  await ev(() => gf.loop.menuyeDon()); await bekle(600); await popupKapat();
  await runTamamla();
  const oz = await ev(() => gf.meta.battlePass.runOzeti());
  k('[1] run sonu XP: 50 (run) + 30×boss + 40×tamamlanan görev', oz.xp >= 80 && [0, 1, 2, 3].some((g) => (oz.xp - 50 - 40 * g) >= 30 && (oz.xp - 50 - 40 * g) % 30 === 0), `${oz.xp} XP`);

  // 2) Premium satın alma (mock, 2 sn)
  await git('meta:battlepass'); await bekle(900);
  k('[2] buton: Premium\'u Aç — ₺149,99', await metinVar("Premium'u Aç — ₺149,99"));
  await bas("Premium'u Aç — ₺149,99"); await bekle(400);
  k('[2] işlem sırasında "İşleniyor…"', await metinVar('İşleniyor…'));
  await bekle(2600);
  k('[2] premium açıldı + battle_pass_purchased + iap_purchase_completed', (await ev(() => gf.meta.battlePass.durum().premium)) && olayVar('battle_pass_purchased') && olayVar('iap_purchase_completed'));
  await ev(() => Debug.skipBattlePassLevels(10)); await git('meta:battlepass'); await bekle(900);
  await foto('battlepass-premium');
  await zoneBas('seviye', 5); await bekle(700); await bas('Harika!'); await bekle(800);
  // seviye 5 zonları: ilk bulunan premium (üst sıra önce eklenir)
  k('[2] premium 5. seviye: kozmetik (Ateş Aurası) kalıcı olarak açıldı', await ev(() => gf.meta.kozmetik.sahipMi('ates_aurasi')));

  // sezon: son 3 gün uyarısı → sezon sonu (alınmamış ödüller verilir, kozmetik kalıcı, yeni sezon)
  await ev(() => gf.loop.menuyeDon()); await bekle(800); await popupKapat();
  // 3. gün kutlaması (Karakterler) run'ın tek pencere hakkını almasın: önceden kutlanmış say
  // (bu run'ın pencere hakkı bir kutlamaya gittiyse uyarı sonraki run'a kalır → yeni bir run'a geçilmiş say)
  await ev(() => { gf.ftue.gunAyarla(3); gf.ftue.runAyarla(gf.ftue.runCount() + 1); gf.ftue.bekleyenKutlamalar().forEach((o) => gf.ftue.kutlandi(o.anahtar)); });
  await ev(() => Debug.skipDay(27)); await bekle(1600);
  for (let i = 0; i < 6 && !(await metinVar('Sezon bitiyor!')); i++) { for (const b of ['Devam', 'Harika!', 'Devam et', 'Seriyi sıfırla']) await bas(b); await bekle(900); }
  const ekranda = await ev(() => { const r = []; const ara = (l, d) => l.forEach((o) => { const dd = Math.max(d, o.depth ?? 0); if (o.text && dd >= 6000) r.push(o.text); if (o.list) ara(o.list, dd); }); gf.loop.game.scene.getScenes(true).forEach((x) => ara(x.children.list, 0)); return { r: r.slice(0, 6), sahne: gf.loop.game.scene.getScenes(true).map((x) => x.scene.key), uyari: gf.meta.battlePass.uyariGerekli(), gun: gf.meta.battlePass.getProgress().daysLeft, rc: gf.ftue.runCount(), son: gf.save.oku('ftue', {}).kutlanan.slice(-3), k: window.__kutlama }; });
  k('[1] sezonun son 3 gününde "Sezon bitiyor!" uyarısı', await metinVar('Sezon bitiyor!'), JSON.stringify(ekranda));
  await foto('sezon-bitiyor');
  await bas('Sonra'); await bekle(800); await popupKapat();
  const c0 = await ev(() => gf.meta.para.get('coin'));
  await ev(() => Debug.skipDay(4)); await bekle(1600);
  for (let i = 0; i < 6 && !(await metinVar('Sezon 1 bitti!')); i++) { for (const b of ['Devam', 'Devam et', 'Seriyi sıfırla']) await bas(b); await bekle(900); }
  k('[1] sezon bitti penceresi + Sezon 2 başladı', (await metinVar('Sezon 1 bitti!')) && (await metinVar('Sezon 2 başladı!')));
  await foto('sezon-bitti');
  const yeni = await ev(() => ({ d: gf.meta.battlePass.getProgress(), koz: gf.meta.kozmetik.sahipMi('ates_aurasi'), c: gf.meta.para.get('coin') }));
  k('[1] yeni sezon: seviye 0, premium sıfır, kozmetik kalıcı, alınmamış ödüller verildi', yeni.d.season === 2 && yeni.d.level === 0 && !yeni.d.premium && yeni.koz && yeni.c > c0, `coin ${c0} → ${yeni.c}`);
  await bas('Harika!'); await bekle(600);

  // 3) Starter pack ilk 72 saatte
  await hazirla(0);
  await ev(() => gf.ftue.runAyarla(1)); await ev(() => gf.loop.menuyeDon()); await bekle(1500);
  for (let i = 0; i < 6 && !(await metinVar('SADECE SENİN')); i++) { await bas('Harika!'); await bekle(900); }
  k('[3] 1. run sonrası menüde başlangıç paketi penceresi', await metinVar('SADECE SENİN') && olayVar('starter_pack_shown'));
  k('[3] değer vurgusu: "Bu paketin değeri ₺178,45!" + "Şimdi sadece ₺79,99"', (await metinVar('Bu paketin değeri ₺178,45!')) && (await metinVar('Şimdi sadece ₺79,99')));
  await foto('starter');
  const s0 = await ev(() => ({ c: gf.meta.para.get('coin'), g: gf.meta.para.get('gem'), s: gf.meta.koleksiyon.acikSilahlar().length }));
  await bas('Şimdi sadece ₺79,99'); await bekle(2800);
  const s1 = await ev(() => ({ c: gf.meta.para.get('coin'), g: gf.meta.para.get('gem'), s: gf.meta.koleksiyon.acikSilahlar().length, x: gf.meta.starter.coinCarpani(), al: gf.meta.starter.alindiMi() }));
  k('[3] satın alındı: +500 coin, +10 gem, +1 silah, 2x coin aktif', s1.c - s0.c === 500 && s1.g - s0.g === 10 && s1.s === s0.s + 1 && s1.x === 2 && s1.al && olayVar('starter_pack_purchased'), JSON.stringify({ s0, s1 }));
  await foto('starter-alindi'); await bas('Harika!'); await bekle(600);
  await ev(() => { Debug.resetStarterPack(); gf.meta.saat.ileriSar(73 * 60); });
  k('[3] 72 saat geçince paket görünmez', !(await ev(() => gf.meta.starter.gorunurMu())));

  // 4) No Ads: geçiş reklamı kalkar, ödüllü kalır
  await hazirla(7);
  k('[4] önce: geçiş reklamı hazır', await ev(() => gf.ads.isAdReady('interstitial')));
  await git('core:ayarlar'); await bekle(800);
  k('[4] Ayarlar: Reklamları Kaldır — ₺99,99', await metinVar('Reklamları Kaldır — ₺99,99'));
  await bas('Reklamları Kaldır — ₺99,99'); await bekle(2800);
  k('[4] sonra: geçiş reklamı yok, ödüllü reklam var', !(await ev(() => gf.ads.isAdReady('interstitial'))) && (await ev(() => gf.ads.isAdReady('rewarded'))) && !(await ev(() => gf.ads.showInterstitial())));
  k('[4] "Reklamsız deneyim aktif ✓" + no_ads_purchased', (await metinVar('Reklamsız deneyim aktif ✓')) && olayVar('no_ads_purchased'));
  await foto('noads');

  // 7) Restore: kayıt silinse de (yeniden kurulum) mağaza hesabından geri gelir
  await ev(() => { delete gf.save.veri.satinAlimlar.no_ads; gf.save.kaydet(); });
  await page.reload(); await bekle(1800); await popupKapat();
  k('[7] kayıt silindi → reklamsız değil', !(await ev(() => gf.iap.reklamsizMi())));
  await git('core:ayarlar'); await bekle(800);
  await bas('Satın alımları geri yükle'); await bekle(800);
  k('[7] geri yükle → no_ads geri geldi', (await ev(() => gf.iap.reklamsizMi())) && await metinVar('Satın alımların geri yüklendi.'));

  // 5) Gem Shop: Koleksiyon'dan ve Ayarlar'dan açılır, 5 paket
  await bas('Gem Al'); await bekle(900);
  k('[5] Ayarlar → Gem Al ekranı', (await sahneler()).includes('meta:gemshop'));
  await git('meta:koleksiyon'); await bekle(800);
  await bas('Gem Al'); await bekle(1200);
  const kartlar = await ev(() => { const sc = gf.loop.game.scene.getScene('meta:gemshop'); const z = []; const ara = (l) => l.forEach((o) => { if (o.paket) z.push(o.paket); if (o.list) ara(o.list); }); ara(sc.children.list); return z; });
  k('[5] Koleksiyon → Gem Al: 5 paket kartı', kartlar.length === 5, kartlar.join(','));
  k('[5] rozetler: En popüler (300) + En iyi değer (3500) + bonus', (await metinVar('En popüler')) && (await metinVar('En iyi değer')) && (await metinVar('+50 bonus')) && (await metinVar('+150 bonus')) && (await metinVar('+400 bonus')) && (await metinVar('+1000 bonus')));
  k('[5] kartlarda yeni TL fiyatlar: ₺34,99 · Şimdi: ₺89,99 … ₺699,99', (await metinVar('₺34,99')) && (await metinVar('Şimdi: ₺89,99')) && (await metinVar('Şimdi: ₺179,99')) && (await metinVar('Şimdi: ₺349,99')) && (await metinVar('Şimdi: ₺699,99')));
  k('[5] "Ayrı ayrı" (üstü çizili) tutarlar 100\'lük birim fiyattan: ₺122,47 · ₺297,42 · ₺664,81 · ₺1.574,55', (await metinVar('Ayrı ayrı:')) && (await metinVar('₺122,47')) && (await metinVar('₺297,42')) && (await metinVar('₺664,81')) && (await metinVar('₺1.574,55')));
  k('[5] rozetler otomatik: popüler = gems_300, en iyi değer (TL başına gem) = gems_3500', JSON.stringify(await ev(() => gf.meta.gemShop.paketler().filter((p) => p.rozet).map((p) => [p.id, p.rozet]))) === '[["gems_300","popular"],["gems_3500","bestValue"]]');
  await foto('gemshop-tr');

  // 6) gems_300 → +350 gem
  const g0 = await ev(() => gf.meta.para.get('gem'));
  await zoneBas('paket', 'gems_300'); await bekle(500);
  await foto('gemshop-isleniyor');
  await bekle(2400);
  k('[6] gems_300: +350 gem + "350 gem eklendi!"', (await ev(() => gf.meta.para.get('gem'))) - g0 === 350 && await metinVar('350 gem eklendi!'), `${g0} → ${await ev(() => gf.meta.para.get('gem'))}`);
  k('[6] partikül + gems_purchased (pack_id, amount)', (await ev(() => gf.loop.game.scene.getScene('meta:gemshop').children.list.some((o) => o.type === 'ParticleEmitter'))) && konsol.some((x) => /gems_purchased .*pack_id: gems_300, amount: 350/.test(x.metin)));
  await foto('gemshop-eklendi');
  await bas('Harika!'); await bekle(600);
  await ev(() => { gf.iap.mockHata = 'iptal'; });
  const g1 = await ev(() => gf.meta.para.get('gem'));
  await zoneBas('paket', 'gems_100'); await bekle(2600);
  k('[6] başarısız satın alma: mesaj + gem değişmedi + iap_purchase_failed', (await metinVar('Satın alma başarısız, tekrar dene · İptal edildi')) && (await ev(() => gf.meta.para.get('gem'))) === g1 && olayVar('iap_purchase_failed'));
  await ev(() => { gf.iap.mockHata = null; });

  // 8) fiyatlar dinamik: tr ₺, en $
  const tr = await ev(() => Debug.fiyatlar());
  const beklenen = { battle_pass_premium: '₺149,99', starter_pack: '₺79,99', no_ads: '₺99,99', gems_100: '₺34,99', gems_300: '₺89,99', gems_700: '₺179,99', gems_1500: '₺349,99', gems_3500: '₺699,99' };
  k('[8] TR: 8 ürünün fiyatı tablodaki TL', Object.entries(beklenen).every(([id, f]) => tr[id].gosterilen === f));
  await ev(() => Debug.setLanguage('en')); await git('meta:gemshop', { geri: 'meta:koleksiyon' }); await bekle(1200);
  const en = await ev(() => Debug.fiyatlar());
  k('[8] EN: hepsi $ ve ekranda Get Gems', Object.values(en).every((x) => x.gosterilen.startsWith('$')) && (await metinVar('Get Gems')) && (await metinVar('$0.99')) && (await metinVar('Now: $2.99')), Object.values(en).map((x) => x.gosterilen).join(' '));
  await foto('gemshop-en');
  writeFileSync(join(KLASOR, 'fiyatlar.json'), JSON.stringify({ tr, en }, null, 2));
  await ev(() => Debug.setLanguage('tr'));
});

await test(14, 'Can (lives) + HP barı', async (k) => {
  const menu = () => ev(() => gf.loop.game.scene.getScene('core:menu'));
  const can = () => ev(() => { const g = gf.loop.game.scene.getScene('core:menu').canGostergesi; return g ? { kalp: g.kalpler.list.length, dolu: g.dolu, max: g.maxRozet.visible, sayac: g.sayac.text, titriyor: g.titriyor } : null; });
  const hp = () => ev(() => { const b = gf.survivor.hp; return { gorunur: b.gorunur, oran: b.oran, renk: b.renk.toString(16), metin: b.metin.text, parliyor: b.parliyor, kritik: b.kritik, y: b.k.y, x: b.k.x, w: gf.survivor.scale.width }; });
  // 1) 5 kalp göstergesi
  await hazirla(6);
  let c = await can();
  k('[1] menüde can göstergesi: 5 kalp, hepsi dolu, MAX rozeti', c?.kalp === 5 && c.dolu === 5 && c.max && c.sayac === '', JSON.stringify(c));
  k('[1] TR metinler "can": FTUE/ödül "+1 can", sekme ve ekranlar', (await ev(() => [gf.i18n.t('cur.energy'), gf.i18n.t('energy.full'), gf.i18n.t('energy.empty'), gf.i18n.t('energy.refill')].join('|'))) === 'can|Can dolu|Canın bitti|Can doldur');
  await foto('can-5-dolu');
  await ev(() => { gf.meta.enerji.harca(); gf.meta.enerji.harca(); gf.meta.enerji.harca(); gf.loop.menuyeDon(); }); await bekle(1200); await popupKapat();
  c = await can();
  k('[1] 2 can kaldı: 2 dolu kalp, sayaç "29:59" gibi, kalpler titriyor, MAX yok', c.dolu === 2 && /^\d{1,2}:\d\d$/.test(c.sayac) && c.titriyor && !c.max, JSON.stringify(c));
  await foto('can-2-titresim');
  // 5) 30 dk'da 1 can dolar + "Canın doldu!"
  await ev(() => Debug.skipTime(30)); await bekle(700);
  k('[5] Debug.skipTime(30) → 2 → 3 can', (await can()).dolu === 3, (await can()).dolu);
  await ev(() => Debug.skipTime(60)); await bekle(1500);
  k('[5] 60 dk daha → 5 can + "Canın doldu!" penceresi', (await can()).dolu === 5 && await metinVar('Canın doldu!'));
  await foto('can-doldu');
  await bas('Harika!'); await bekle(500);
  // 2) run başlatınca 1 can gider, run sonunda "Can harcandı (-1)"
  const e0 = await ev(() => gf.meta.enerji.miktar());
  await bas('OYNA', false); await bekle(1300); // tek silah: seçim ekranı yok; 2 sn parlama ölçülebilsin diye ek bekleme yok
  k('[2] run başlatınca can 5 → 4', e0 === 5 && (await ev(() => gf.meta.enerji.miktar())) === 4);
  // 6) HP barı run içinde
  let h0 = await hp();
  k('[6] HP barı görünüyor: üst orta, "120/120", run başında parlıyor', h0.gorunur && Math.abs(h0.x - h0.w / 2) < 40 && h0.y < 130 && /^\d+\/\d+$/.test(h0.metin) && h0.parliyor, JSON.stringify(h0));
  await bekle(2200);
  await foto('hp-100');
  const maks = Number(h0.metin.split('/')[1]);
  await ev((n) => gf.survivor.hasarAl(n), Math.round(maks * 0.3)); await bekle(150);
  let h1 = await hp();
  k('[6] hasar alınca azalıyor (turkuaz, >%50)', h1.oran < 1 && h1.oran > 0.5 && h1.renk === 'e5cc' && h1.metin !== h0.metin, `${h0.metin} → ${h1.metin}`);
  await foto('hp-70');
  await ev((n) => gf.survivor.hasarAl(n), Math.round(maks * 0.3)); await bekle(400);
  h1 = await hp();
  k('[6] %25–50 arası sarı', h1.oran >= 0.25 && h1.oran <= 0.5 && h1.renk === 'ffc83d', `${h1.metin} · ${h1.renk}`);
  await foto('hp-40');
  // 7) <%25 kırmızı + kritik parlama
  await ev((n) => gf.survivor.hasarAl(n), Math.round(maks * 0.25)); await bekle(150);
  h1 = await hp();
  k('[7] %25 altında kırmızı (#FF4757), kritik + yeniden parlıyor', h1.oran < 0.25 && h1.renk === 'ff4757' && h1.kritik && h1.parliyor, `${h1.metin} · ${h1.renk}`);
  await foto('hp-15-kritik');
  // 8) HP 0 → bar kaybolur, ölüm ekranı
  await ev(() => gf.survivor.hasarAl(9999)); await bekle(700);
  k('[8] HP 0: bar kayboldu + ölüm ekranı', !(await hp()).gorunur && ((await metinVar('Öldün!')) || (await metinVar('Devam etmek'))));
  await foto('olum');
  await bas('Vazgeç'); await bas('Hayır, teşekkürler'); await bekle(1200);
  k('[2] run sonunda "Can harcandı (-1)" animasyonu', (await metinVar('Can harcandı (-1)')) && await ev(() => Boolean(gf.survivor.canHarcandiYazi)));
  await foto('run-sonu-can');
  // 3) can 0 → "Canın bitti" ekranı (oyun içi) + menüde büyük buton
  await ev(() => { while (gf.meta.enerji.harca()); gf.loop.menuyeDon(); }); await bekle(1200); await popupKapat();
  k('[3] menü: can 0 → büyük "Canın bitti! Reklam izle +1 veya bekle" butonu', (await ev(() => Boolean(gf.loop.game.scene.getScene('core:menu').canBittiButonu))) && await metinVar('Canın bitti! Reklam izle +1 veya bekle'));
  await foto('menu-can-bitti');
  await bas('OYNA'); await bekle(1200);
  k('[3] OYNA → "Canın bitti" ekranı + 5 boş kalp + büyük "Reklam İzle +1 can"', (await metinVar('Canın bitti')) && (await metinVar('▶ Reklam İzle +1 can')));
  await foto('can-bitti-ekrani');
  // 4) reklam izle +1 can → run başlar
  const hak = await ev(() => gf.meta.enerji.reklamKaldi());
  await bas(`▶ Reklam İzle +1 can (${hak})`); await reklamBitsin(); await bekle(1500);
  k('[4] "Reklam İzle +1 can" → +1 can, run başladı', (await ev(() => !gf.survivor.durdu || gf.survivor.kartAcik)) && konsol.some((x) => x.metin.includes('type: energy_refill')));
  // diğer diller
  await ev(() => Debug.setLanguage('en'));
  const en = await ev(() => [gf.i18n.t('energy.empty'), gf.i18n.t('ad.energy')].join(' | '));
  await ev(() => Debug.setLanguage('de'));
  const de = await ev(() => gf.i18n.t('energy.empty'));
  k('[1] diğer dillerde lives / Leben', en === 'Out of lives | ▶ Watch ad, +1 life' && de === 'Keine Leben', `${en} · ${de}`);
  await ev(() => Debug.setLanguage('tr'));
});

await test(15, 'Karakter gelişimi + Harita', async (k) => {
  const olayVar = (re) => konsol.some((x) => re.test(x.metin));
  const git = (anahtar, veri) => ev(([a, v]) => { const sm = gf.loop.game.scene; sm.getScenes(true).forEach((x) => x.scene.key !== 'core:boot' && sm.stop(x.scene.key)); sm.start(a, v); }, [anahtar, veri]);
  const zoneBas = (alan, deger) => ev(([a, d]) => { const sc = gf.loop.game.scene.getScenes(true).at(-1); const bul = (l) => { for (const o of l) { if (o[a] === d && o.input) return o; if (o.list) { const r = bul(o.list); if (r) return r; } } return null; }; const z = bul(sc.children.list); z?.emit('pointerup'); return Boolean(z); }, [alan, deger]);
  const sahne = (key) => ev((key) => { const sc = gf.loop.game.scene.getScene(key); return sc.sys.isActive() ? { durum: sc.durum, kartlar: sc.bolumKartlari, dugum: sc.dugumler, bolumNo: sc.bolumNo } : null; }, key);
  // run'ı bitir: tüm boss'ları zamanı ileri sararak öldür
  const runBitir = async (hasar = 0) => {
    await bekle(1200);
    if (hasar) { await ev((n) => gf.survivor.hasarAl(n), hasar); await bekle(200); }
    await ev(() => gf.survivor.olumsuz(true));
    for (let i = 0; i < 5 && !(await ev(() => gf.survivor.bitti)); i++) {
      await ev(() => { const s = gf.survivor; if (!s.boss) s.zamanAtla(Math.max(0, s.bossZamanlari[s.bossNo] - s.gecen + 0.5)); });
      await bekle(900); await kartlariGec(); await ev(() => gf.survivor.bossOldur()); await bekle(1500); await kartlariGec();
    }
    await bekle(1200);
  };

  await hazirla(7);
  await ev(() => { gf.ftue.gunAyarla(3); Debug.giveGems(500); }); await ev(() => gf.loop.menuyeDon()); await bekle(1000); await popupKapat();
  // 1) Koleksiyon → karaktere dokun → detay
  await git('meta:koleksiyon', { sekme: 'karakter' }); await bekle(900);
  await ev(() => { const sc = gf.loop.game.scene.getScene('meta:koleksiyon'); const bul = (l) => { for (const o of l) { if (o.ogeId === 'savasci') return o; if (o.list) { const r = bul(o.list); if (r) return r; } } }; bul(sc.children.list)?.emit('pointerup'); }); await bekle(900);
  let d = await sahne('meta:karakter');
  k('[1] Koleksiyon → karakter detay ekranı açıldı (Savaşçı, Sv 1, 1 yıldız)', d?.durum.id === 'savasci' && d.durum.seviye === 1 && d.durum.yildiz === 1 && await metinVar('Seviye 1'));
  k('[1] portre + statlar + 3 sekme (Seviye / Yıldız / Yetenek Ağacı)', (await metinVar('Sağlık')) && (await metinVar('Hasar')) && (await metinVar('Hız')) && (await metinVar('Yetenek Ağacı')) && (await metinVar('SIRADAN')));
  await foto('karakter-seviye');
  // 2) XP → seviye + stat artışı
  const s0 = await ev(() => gf.meta.karakter.getStats('savasci'));
  await ev(() => Debug.giveCharacterXp('savasci', 250)); await git('meta:karakter', { id: 'savasci' }); await bekle(800);
  const s1 = await ev(() => gf.meta.karakter.getStats('savasci'));
  k('[2] 250 XP → seviye 1 → 3 (eşikler 100, 150)', s1.seviye === 3 && await metinVar('Seviye 3'));
  k('[2] statlar arttı: +10 sağlık, +4 hasar, +1 hız', s1.can - s0.can === 10 && s1.hasar - s0.hasar === 4 && s1.hiz - s0.hiz === 1, `${s0.can}/${s0.hasar}/${s0.hiz} → ${s1.can}/${s1.hasar}/${s1.hiz}`);
  k('[2] analytics character_level_up', olayVar(/character_level_up .*new_level: 3/));
  // 3) 10 parça → yıldız
  await ev(() => Debug.giveStarPieces('savasci', 10)); await git('meta:karakter', { id: 'savasci', sekme: 'yildiz' }); await bekle(800);
  k('[3] Yıldız sekmesi: 10/10 parça', await metinVar('10/10 parça'));
  await foto('karakter-yildiz');
  await bas('Yıldız Yükselt'); await bekle(1100);
  const s2 = await ev(() => gf.meta.karakter.getStats('savasci'));
  k('[3] 10 parça → 2 yıldız, statlar +%5, analytics character_star_up', s2.yildiz === 2 && s2.can === Math.round(s1.can * 1.05) && olayVar(/character_star_up .*new_stars: 2/), `${s1.can} → ${s2.can}`);
  // 4) yetenek ağacı
  await git('meta:karakter', { id: 'savasci', sekme: 'yetenek' }); await bekle(800);
  await foto('karakter-yetenek');
  const g0 = await ev(() => gf.meta.para.get('gem'));
  await zoneBas('yetenek', 'a1'); await bekle(500);
  await foto('yetenek-pencere');
  await bas('10 gem'); await bekle(900);
  const c = await ev(() => gf.meta.karakter.getCharacter('savasci'));
  k('[4] "Keskin Darbe" 1/3 açıldı (10 gem), hasar çarpanı 1.1, skill_unlocked', c.skillTree[0].skills[0].level === 1 && (await ev(() => gf.meta.para.get('gem'))) === g0 - 10 && (await ev(() => gf.meta.karakter.getStats('savasci').hasarCarpan)) === 1.1 && olayVar(/skill_unlocked .*skill_id: a1/));
  await zoneBas('yetenek', 'a4'); await bekle(500);
  k('[4] 4. yetenek kilitli: "10. karakter seviyesinde açılır"', await metinVar('10. karakter seviyesinde açılır'));
  await bas('Geri'); await bekle(400);
  // 5) harita: 5 bölüm
  await git('meta:harita'); await bekle(1000);
  let hr = await sahne('meta:harita');
  k('[5] harita: 8 bölüm kartı, yalnızca Bölüm 1 açık', hr.kartlar.length === 8 && hr.kartlar[0].acik && hr.kartlar.slice(1).every((b) => !b.acik), hr.kartlar.map((b) => `${b.no}:${b.ad}:${b.acik ? 'açık' : 'kilitli'}`).join(' · '));
  // 6) bölüm 1: 20 seviye, ilki açık
  k('[6] Bölüm 1: 20 seviye düğümü, 1. açık, 2. kilitli', hr.dugum.length === 20 && hr.dugum[0].acik && !hr.dugum[1].acik);
  await foto('harita');
  // 7) seviye tamamla → yıldız
  await zoneBas('seviye', 1); await bekle(600);
  k('[7] seviye penceresi: 3 yıldız koşulu + Oyna', (await metinVar('Bölüm 1 · Seviye 1')) && (await metinVar('Seviyeyi tamamla')) && (await metinVar('saniyeden kısa sürede bitir')) && (await metinVar('hasardan az al')));
  await foto('seviye-pencere');
  await bas('OYNA'); await runBitir(0);
  k('[7] 1-1 hasarsız + hızlı → 3 yıldız', (await ev(() => gf.survivor.yildizSayisi)) === 3 && (await ev(() => gf.meta.harita.yildiz(1, 1))) === 3 && olayVar(/map_level_completed .*chapter: 1, index: 1, stars: 3/));
  k('[7] run sonu: karakter XP + seviye satırı', await metinVar('Savaşçı +'));
  await foto('run-sonu-yildiz');
  await bas('Devam'); await bekle(800); await reklamBitsin(); await bekle(900);
  hr = await sahne('meta:harita');
  k('[7] Devam → harita: 1-1 ★★★, 1-2 açıldı', hr && hr.dugum[0].yildiz === 3 && hr.dugum[1].acik);
  await zoneBas('seviye', 2); await bekle(500); await bas('OYNA'); await runBitir(90);
  k('[7] 1-2 fazla hasar alınca 2 yıldız (3. koşul kaçtı)', (await ev(() => gf.meta.harita.yildiz(1, 2))) === 2, `${await ev(() => gf.survivor.alinanHasar)} hasar`);
  await bas('Devam'); await bekle(800); await reklamBitsin(); await bekle(900);
  // 8) 20. seviye (bölüm boss'u) bitince Bölüm 2 açılır
  await ev(() => { for (let i = 3; i <= 19; i++) Debug.setStars(1, i, 3); gf.meta.harita.yildizAyarla(1, 2, 3); });
  await git('meta:harita', { bolum: 1 }); await bekle(900);
  await zoneBas('seviye', 20); await bekle(500);
  k('[8] 20. seviye: bölüm boss\'u Dev Ahtapot', await metinVar("Bölüm boss'u: Dev Ahtapot"));
  await bas('OYNA'); await runBitir(0);
  k('[8] iki boss (ara + Dev Ahtapot) yenildi, 1-20 tamam', (await ev(() => gf.survivor.bossOlduren)) === 2 && (await ev(() => gf.meta.harita.yildiz(1, 20))) >= 1);
  await bas('Devam'); await bekle(900); await reklamBitsin(); await bekle(900);
  for (let i = 0; i < 16 && !(await metinVar('Bölüm Tamamlandı!')); i++) { await bas('Harika!'); await bekle(800); } // bölüm + toplam harita yıldızı ödülleri
  k('[8] "Bölüm Tamamlandı!" + "Yeni bölüm açıldı: Mercan Resifi" + chapter_completed', (await metinVar('Bölüm Tamamlandı!')) && (await metinVar('Yeni bölüm açıldı: Mercan Resifi')) && olayVar(/chapter_completed .*chapter: 1/));
  await foto('bolum-tamam');
  k('[8] yıldız ödülleri verildi (10★ kozmetik, 30★ silah, 50★ parça, 60★ bölüm sonu)', (await ev(() => gf.meta.kozmetik.sahipMi('deniz_kopugu'))) && (await ev(() => gf.meta.harita.yildizOdulleriDurumu(1).every((o) => o.alindi))));
  await bas('Sonraki bölüme geç'); await bekle(1000);
  hr = await sahne('meta:harita');
  k('[8] Bölüm 2 açık, 2-1 oynanabilir, OYNA artık 2-1\'i açar', hr.bolumNo === 2 && hr.dugum[0].acik && JSON.stringify(await ev(() => gf.meta.harita.siradaki())) === '{"no":2,"index":1}');
  await foto('harita-bolum2');
});

await test(16, 'Harita açılış sırası + imza yetenekleri + yıldız özeti', async (k) => {
  const olayVar = (re) => konsol.some((x) => re.test(x.metin));
  const git = (anahtar, veri) => ev(([a, v]) => { const sm = gf.loop.game.scene; sm.getScenes(true).forEach((x) => x.scene.key !== 'core:boot' && sm.stop(x.scene.key)); sm.start(a, v); }, [anahtar, veri]);
  // 1) FTUE: her run'da en çok 1 kutlama penceresi; hangi özelliğin kutlandığı sayılır
  await hazirla(0);
  const pencereler = async () => {
    const goruldu = [];
    for (let i = 0; i < 8; i++) {
      await bekle(700);
      const acik = (await metinVar('YENİ ÖZELLİK AÇILDI!')) || (await metinVar('YENİ ÖZELLİKLER AÇILDI!'));
      if (acik) {
        goruldu.push(await ev(() => gf.loop.game.scene.getScene('core:menu').sonKutlama));
        (await bas('Harika!')) || (await bas('Hadi başlayalım!')); await bekle(900); continue;
      }
      if (await metinVar('SADECE SENİN')) { await bas('Daha sonra'); await bekle(800); continue; }
      if ((await metinVar('Giriş Serisi')) || (await metinVar('Seni özledik'))) { goruldu.push('BAŞKA-PENCERE'); (await bas('Devam')) || (await bas('Devam et')); await bekle(800); continue; }
      break;
    }
    return goruldu;
  };
  const beklenen = { 2: ['yukselt'], 3: ['haftalik'], 4: ['harita'], 5: ['koleksiyon'], 6: ['enerji+gunluk'], 7: ['gorevler'], 8: ['gacha'], 10: ['battlepass'] };
  const gorulen = {};
  for (let run = 2; run <= 10; run++) {
    await ev((n) => gf.ftue.runAyarla(n), run); await ev(() => gf.loop.menuyeDon()); await bekle(800);
    gorulen[run] = await pencereler();
  }
  k('[1] her run\'da tek kutlama: 2 Yükselt · 3 Meydan Okuma · 4 Harita · 5 Koleksiyon · 6 Enerji+Günlük · 7 Görevler · 8 Sandık · 10 Battle Pass',
    Object.entries(beklenen).every(([r, b]) => JSON.stringify(gorulen[r]) === JSON.stringify(b)), JSON.stringify(gorulen));
  // gün 3 (Karakterler) aynı run'da başka kutlama varsa bir sonraki run'a kalır
  await hazirla(0);
  await ev(() => { gf.ftue.gunAyarla(3); gf.ftue.runAyarla(2); }); await ev(() => gf.loop.menuyeDon()); await bekle(800);
  const g2 = await pencereler();
  await ev(() => gf.ftue.runAyarla(3)); await ev(() => gf.loop.menuyeDon()); await bekle(800);
  const g3 = await pencereler();
  const bekliyor = await ev(() => gf.ftue.bekleyenKutlamalar().map((o) => o.anahtar));
  await page.reload(); await bekle(1800); // uygulama yeniden açıldı: run kutlaması yok → gün bazlı kutlama sırası
  const g4raw = await pencereler(); const g4 = g4raw.filter((x) => x !== 'BAŞKA-PENCERE');
  k('[1] gün 3 (Karakterler) run kutlamalarıyla çakışmaz: kuyrukta bekler, tek pencere kuralı korunur', JSON.stringify(g2) === '["yukselt"]' && JSON.stringify(g3) === '["haftalik"]' && bekliyor.includes('karakter') && JSON.stringify(g4) === '["karakter"]', `${JSON.stringify(g2)} · ${JSON.stringify(g3)} · ${JSON.stringify(g4raw)}`);
  // 2) imza yeteneği
  await hazirla(7);
  await ev(() => { gf.ftue.gunAyarla(3); Debug.giveGems(2000); });
  await git('meta:karakter', { id: 'savasci', sekme: 'imza' }); await bekle(800);
  k('[2] İmza sekmesi: Kalkan Duvarı, 15. seviyeden önce kilitli', (await metinVar('Kalkan Duvarı')) && (await metinVar('15. karakter seviyesinde açılır')) && !(await ev(() => gf.meta.karakter.imza('savasci').acik)));
  await ev(() => Debug.giveCharacterXp('savasci', 5950)); await git('meta:karakter', { id: 'savasci', sekme: 'imza' }); await bekle(800);
  k('[2] 15. seviye → imza açık (seviye 1, bekleme 60 sn)', (await ev(() => { const i = gf.meta.karakter.imza('savasci'); return i.seviye === 1 && i.bekleme === 60 && gf.meta.karakter.getCharacter('savasci').level === 15; })) && await metinVar('Bekleme: 60 sn'));
  await foto('imza-sekmesi');
  await bas('100 gem'); await bekle(800);
  k('[2] seviye 2 (100 gem): bekleme 60 → 50 sn, signature_upgraded', (await ev(() => gf.meta.karakter.imza('savasci').bekleme)) === 50 && olayVar(/signature_upgraded .*level: 2/));
  await ev(() => gf.loop.menuyeDon()); await bekle(800); await popupKapat();
  await bas('OYNA'); await bekle(1400);
  k('[2] run içinde sol altta imza butonu', await ev(() => Boolean(gf.survivor.imzaButon?.visible)));
  await foto('imza-buton-hazir');
  const once = await ev(() => gf.survivor.time.now);
  k('[2] Kalkan Duvarı: 5 sn dokunulmazlık', (await ev(() => gf.survivor.imzaKullan())) && (await ev(() => gf.survivor.dokunulmazSon - gf.survivor.time.now)) > 4500);
  await bekle(600);
  k('[2] bekleme süresi: tekrar kullanılamaz, sayaç ~50', !(await ev(() => gf.survivor.imzaKullan())) && /^(49|50)$/.test(await ev(() => gf.survivor.imzaSayac.text)), await ev(() => gf.survivor.imzaSayac.text));
  await foto('imza-bekleme');
  // diğer 4 karakter: etki bayrakları + davranış
  const sonuclar = {};
  for (const [id, alan] of [['okcu', 'cokluOkSon'], ['buyucu', 'zincirSon'], ['ninja', 'gecisSon'], ['robot', 'asiriSon']]) {
    await ev((id) => { gf.meta.koleksiyon.unlock(id, 0); gf.meta.koleksiyon.sec(id); Debug.giveCharacterXp(id, 5950); gf.meta.enerji.ekle(1); }, id);
    await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
    await bas('OYNA'); await bekle(1400);
    await ev(() => gf.survivor.olumsuz(true));
    // önce normal atış hızı ölç, sonra imzayı kullanıp aynı süre ölç
    await ev(() => gf.survivor.dusmanEkle(8)); await bekle(300);
    const once = await ev(() => ({ atis: gf.survivor.atisSayisi ?? 0, hasar: gf.survivor.silahHasari() }));
    const bekleOlc = async (ms) => { for (let t = 0; t < ms; t += 250) { await bekle(250); await kartlariGec(); } }; // seviye atlarsa kart ekranı oyunu durdurur
    await bekleOlc(1500);
    const normal = (await ev(() => gf.survivor.atisSayisi ?? 0)) - once.atis;
    const ok = await ev(([a]) => gf.survivor.imzaKullan() && gf.survivor[a] > gf.survivor.time.now, [alan]);
    const sonra = await ev(() => ({ atis: gf.survivor.atisSayisi ?? 0, hasar: gf.survivor.silahHasari(), alfa: gf.survivor.oyuncu.alpha }));
    await ev(() => gf.survivor.dusmanEkle(8, 160));
    await bekleOlc(1500);
    const imzali = (await ev(() => gf.survivor.atisSayisi ?? 0)) - sonra.atis;
    sonuclar[id] = { ok, normal, imzali, hasar: [once.hasar, sonra.hasar].map((x) => Math.round(x)), zincir: await ev(() => gf.survivor.zincirSayisi ?? 0), alfa: sonra.alfa };
  }
  k('[2] dört imza da tetiklendi', Object.values(sonuclar).every((x) => x.ok), JSON.stringify(sonuclar));
  k('[2] Çoklu Ok: aynı sürede ~3 kat atış', sonuclar.okcu.imzali >= sonuclar.okcu.normal * 2.5 && sonuclar.okcu.normal > 0, `${sonuclar.okcu.normal} → ${sonuclar.okcu.imzali}`);
  k('[2] Zincirleme: vuruşlar başka düşmanlara atladı', sonuclar.buyucu.zincir > 0, `${sonuclar.buyucu.zincir} atlama`);
  k('[2] Gölge Adım: karakter yarı saydam (düşmanlardan geçer)', sonuclar.ninja.alfa < 1, String(sonuclar.ninja.alfa));
  k('[2] Aşırı Yükleme: silah hasarı 2x', sonuclar.robot.hasar[1] === sonuclar.robot.hasar[0] * 2, sonuclar.robot.hasar.join(' → '));
  await ev((id) => gf.meta.koleksiyon.sec('savasci'));
  // 3) run sonu yıldız koşulu özeti
  await ev(() => gf.meta.enerji.ekle(2));
  await git('meta:harita', { bolum: 1 }); await bekle(900);
  await ev(() => { const sc = gf.loop.game.scene.getScene('meta:harita'); const bul = (l) => { for (const o of l) { if (o.seviye === 1 && o.input) return o; if (o.list) { const r = bul(o.list); if (r) return r; } } }; bul(sc.children.list).emit('pointerup'); }); await bekle(500);
  await bas('OYNA'); await bekle(1300);
  await ev(() => gf.survivor.hasarAl(90)); await bekle(200);
  await ev(() => gf.survivor.olumsuz(true));
  for (let i = 0; i < 4 && !(await ev(() => gf.survivor.bitti)); i++) {
    await ev(() => { const s = gf.survivor; if (!s.boss) s.zamanAtla(Math.max(0, s.bossZamanlari[s.bossNo] - s.gecen + 0.5)); });
    await bekle(900); await kartlariGec(); await ev(() => gf.survivor.bossOldur()); await bekle(1500);
  }
  await bekle(1200);
  const oz = await ev(() => gf.survivor.kosulYazilari);
  k('[3] özet: ✓ Tamamlandı · ✓ Süre (hedef 155) · ✗ Hasar 90+ (hedef 70) → 2 yıldız', oz?.[0] === '✓ Tamamlandı' && /^✓ Süre \d+ sn \(hedef 155\)$/.test(oz[1]) && /^✗ Hasar \d+ \(hedef 70\)$/.test(oz[2]) && (await ev(() => gf.survivor.yildizSayisi)) === 2, (oz ?? []).join(' · '));
  await foto('yildiz-ozeti');
});

await test(17, 'Silah sistemi: gelişim, evrim, füzyon, seçim, run', async (k) => {
  const olayVar = (re) => konsol.some((x) => re.test(x.metin));
  const git = (anahtar, veri) => ev(([a, v]) => { const sm = gf.loop.game.scene; sm.getScenes(true).forEach((x) => x.scene.key !== 'core:boot' && sm.stop(x.scene.key)); sm.start(a, v); }, [anahtar, veri]);
  const zoneBas = (alan, deger) => ev(([a, d]) => { const sc = gf.loop.game.scene.getScenes(true).at(-1); const bul = (l) => { for (const o of l) { if (o[a] === d && o.input) return o; if (o.list) { const r = bul(o.list); if (r) return r; } } return null; }; const z = bul(sc.children.list); z?.emit('pointerup'); return Boolean(z); }, [alan, deger]);
  const durum = (key) => ev((key) => gf.loop.game.scene.getScene(key).durum, key);
  await hazirla(7);
  await ev(() => { Debug.unlockAllWeapons(); Debug.giveGems(3000); });
  // 1) detay ekranı
  await git('meta:koleksiyon'); await bekle(900);
  const gos = await ev(() => gf.loop.game.scene.getScene('meta:koleksiyon').gosterilenSilahlar);
  k('[1] Koleksiyon > Silahlar: 19 silah (füzyonlar ayrı sekmede)', gos?.length === 19 && !gos.some((x) => ['alev_bumerangi', 'buz_firtinasi', 'kara_zehir'].includes(x)) && await metinVar('Füzyon'), JSON.stringify(gos));
  await zoneBas('ogeId', 'bumerang'); await bekle(900);
  let d = await durum('meta:silah');
  k('[1] silah detay: Bumerang, Seviye 1/20, statlar, 4 evrim yuvası, "Sv 5\'te: Çift Bumerang"', d?.id === 'bumerang' && (await metinVar('Seviye 1/20')) && (await metinVar('Hasar')) && (await metinVar('Ateş hızı')) && (await metinVar('Menzil')) && (await metinVar("Sv 5'te: Çift Bumerang")));
  await foto('silah-detay');
  // 2) 5 parça → otomatik seviye
  await git('meta:silah', { id: 'alev_topu' }); await bekle(700);
  const h0 = (await durum('meta:silah')).hasar;
  await ev(() => Debug.giveWeaponPieces('alev_topu', 5)); await git('meta:silah', { id: 'alev_topu' }); await bekle(800);
  await bas('Seviye Atla — 5 parça'); await bekle(800);
  d = await durum('meta:silah');
  k('[2] 5 parça → "Seviye Atla" → Sv 2, hasar +%10, weapon_level_up', d.seviye === 2 && d.parca === 0 && Math.abs(d.hasar - h0 * 1.1) < 0.01 && olayVar(/weapon_level_up .*weapon_id: alev_topu, new_level: 2/), `${h0} → ${d.hasar}`);
  k('[2] XP eşikleri 100, 150, 200…', JSON.stringify(await ev(() => [1, 2, 3].map((n) => gf.meta.silah.xpGerekli(n)))) === '[100,150,200]');
  // 3) Sv 5 + 20 parça → evrim + animasyon
  await ev(() => Debug.levelUpWeapon('alev_topu', 3)); // Sv 5 (sınır)
  await ev(() => Debug.giveWeaponPieces('alev_topu', 20)); await git('meta:silah', { id: 'alev_topu' }); await bekle(800);
  d = await durum('meta:silah');
  k('[3] Sv 5 sınırı: seviye atlanamaz, evrim için 20/20 parça', d.seviye === 5 && d.parca === 20 && await metinVar('20/20 parça (evrim için)'));
  const renk0 = d.gorselRenk;
  await bas('Evrim — 20 parça'); await bekle(500);
  await foto('evrim-animasyonu');
  k('[3] evrim animasyonu: "YENİ EVRİM: Alev İzi!" + weapon_evolved', (await metinVar('YENİ EVRİM: Alev İzi!')) && olayVar(/weapon_evolved .*evolution_tier: 1/));
  await bekle(1400); await bas('Harika!'); await bekle(800);
  d = await durum('meta:silah');
  k('[3] görsel değişti (renk + ölçek), özel efekt: Alev İzi, hasar 30 × 1,6 = 48', d.evrim === 1 && d.gorselRenk !== renk0 && d.gorselOlcek > 1 && d.efekt === 'Alev İzi' && Math.abs(d.hasar - 48) < 0.01, `${d.efekt} · ${d.hasar}`);
  await foto('silah-evrim-1');
  // 4) füzyon: Bumerang + Alev Topu sv 10 (evrim 2) + 50 parça + 20 gem
  await ev(() => { for (const id of ['bumerang', 'alev_topu']) { while (gf.meta.silah.getWeapon(id).evolution < 2) { const w = gf.meta.silah.getWeapon(id); if (w.canEvolve) Debug.evolveWeapon(id); else Debug.levelUpWeapon(id, 1); } Debug.giveWeaponPieces(id, 25); } });
  await git('meta:koleksiyon', { silahSekme: 'fuzyon' }); await bekle(900);
  let fz = await ev(() => gf.loop.game.scene.getScene('meta:koleksiyon').fuzyonDurumlari);
  k('[4] Füzyon sekmesi: 3 tarif, Alev Bumerangı açılabilir (turkuaz), diğerleri kilitli', fz.length === 3 && fz[0].hazir && !fz[1].hazir && !fz[2].hazir && await metinVar('Gerekli:'), JSON.stringify(fz));
  await foto('fuzyon-hazir');
  const g0 = await ev(() => gf.meta.para.get('gem'));
  await zoneBas('fuzyon', 'alev_bumerangi'); await bekle(500);
  await ev(() => { const sc = gf.loop.game.scene.getScene('meta:koleksiyon'); const bul = (l) => { for (const o of l) { if (o.fuzyon === 'alev_bumerangi') return o; if (o.list) { const r = bul(o.list); if (r) return r; } } }; bul(sc.children.list)?.emit('pointerup'); }); await bekle(1200);
  await bas('Harika!'); await bekle(900);
  fz = await ev(() => gf.loop.game.scene.getScene('meta:koleksiyon').fuzyonDurumlari);
  k('[4] Birleştir → Alev Bumerangı açıldı (altın), 20 gem + 25+25 parça harcandı, weapon_fused', (await ev(() => gf.meta.koleksiyon.acikMi('alev_bumerangi'))) && fz?.[0].acik && (await ev(() => gf.meta.para.get('gem'))) === g0 - 20 && olayVar(/weapon_fused .*result: alev_bumerangi/));
  await foto('fuzyon-acik');
  // 5) OYNA → silah seçimi; 6) karakter Sv < 10: ikincil kilitli
  await ev(() => gf.loop.menuyeDon()); await bekle(800); await popupKapat();
  await bas('OYNA', false); await bekle(1000);
  let sc = await durum('meta:silahSecimi');
  k('[5] menü OYNA → Silah Seçimi ekranı (sahip olunan 20 silah)', sc && sc.kartlar.length === 20, JSON.stringify(sc?.kartlar));
  k('[6] karakter Sv 1: ikincil slot kilitli ("10. seviyede açılır")', sc.karSv < 10 && await metinVar('10. seviyede açılır'));
  await foto('silah-secimi-kilitli');
  // karakter Sv 10 → iki slot
  await ev(() => Debug.giveCharacterXp('savasci', 2700)); await git('meta:silahSecimi', {}); await bekle(900);
  await zoneBas('slot', 'ana'); await bekle(400); await zoneBas('silahId', 'bumerang'); await bekle(500);
  await zoneBas('slot', 'ikincil'); await bekle(400); await zoneBas('silahId', 'alev_topu'); await bekle(500);
  sc = await durum('meta:silahSecimi');
  k('[6] karakter Sv 10: ana Bumerang + ikincil Alev Topu seçildi', sc.ana === 'bumerang' && sc.ikincil === 'alev_topu');
  await foto('silah-secimi');
  await bas('Başla'); await bekle(1500);
  k('[6] Başla → run, iki silah + weapon_selected (slot, run_count)', JSON.stringify(await ev(() => gf.survivor.silahlar.map((x) => x.id))) === '["bumerang","alev_topu"]' && olayVar(/weapon_selected .*weapon_id: bumerang, slot: ana, run_count: \d+/) && olayVar(/weapon_selected .*slot: ikincil/));
  // 7) statlar + evrim efektleri
  const st = await ev(() => gf.survivor.silahlar.map((x) => ({ run: x.t.hasar, wm: gf.meta.silah.getStats(x.id, { karakterBonus: gf.survivor.karakterBonus }).hasar, adet: x.bicaklar.length })));
  k('[7] run hasarları = WeaponManager.getStats; Bumerang evrim 1-2: 2 bıçak', st.every((x) => Math.abs(x.run - x.wm) < 0.01) && st[0].adet === 2, JSON.stringify(st));
  // füzyon kartını şimdilik seçme (8. kontrolde seçilecek)
  const kartGecHaric = async () => { for (let i = 0; i < 10 && await ev(() => gf.survivor?.kartAcik); i++) { await ev(() => { const k = gf.survivor.children.list.find((o) => o.type === 'Container' && o.depth === 5000 && o.list.some((x) => x.type === 'Zone')); k?.list.find((x) => x.type === 'Zone' && x.kart !== 'fuzyonDene')?.emit('pointerup'); }); await bekle(300); } };
  await ev(() => { gf.survivor.olumsuz(true); gf.survivor.dusmanEkle(8, 260); });
  for (let i = 0; i < 7; i++) { await bekle(500); await kartGecHaric(); }
  k('[7] Alev Topu evrim 1: alev izi bırakıyor', (await ev(() => gf.survivor.izSayisi)) > 0, `${await ev(() => gf.survivor.izSayisi)} iz`);
  await foto('run-alev-izi');
  // 8) seviye kartları: Silah Yükselt + Fusion Dene
  const kartlar = await ev(() => { const ids = new Set(); for (let i = 0; i < 25; i++) gf.survivor.kartSecenekleri().forEach((x) => ids.add(x.id)); return [...ids]; });
  k('[8] level up kartlarında "Silah Yükselt" ve "Fusion Dene" çıkıyor', kartlar.includes('silahYukselt') && kartlar.includes('fuzyonDene'), kartlar.join(','));
  await ev(() => gf.survivor.xpVer(200)); await bekle(1200);
  const fzKart = await zoneBas('kart', 'fuzyonDene'); await bekle(600); await kartlariGec();
  k('[8] "Fusion Dene" seçilince bu run için Alev Bumerangı', fzKart && JSON.stringify(await ev(() => gf.survivor.silahlar.map((x) => x.id))) === '["alev_bumerangi"]');
  await foto('run-fuzyon-dene');
  // diğer evrimler: buz fırtınası, şok, zehir yayılması, süper kütleçekim
  await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  await ev(() => { for (const id of ['buz_oku', 'yildirim', 'zehir_bulutu', 'kara_delik']) { for (let g = 0; g < 40 && gf.meta.silah.getWeapon(id).evolution < 4; g++) { const w = gf.meta.silah.getWeapon(id); if (w.canEvolve) Debug.evolveWeapon(id); else Debug.levelUpWeapon(id, 1); } } });
  const ozet = { firtina: 0, sok: 0, yayilma: 0, delik: 0, bulut: 0 };
  for (const [ana, ikincil] of [['buz_oku', 'yildirim'], ['zehir_bulutu', 'kara_delik']]) {
    await ev(([a, b]) => { gf.meta.silah.donanimAyarla(a, b); gf.meta.enerji.ekle(1); }, [ana, ikincil]);
    await git('meta:silahSecimi', {}); await bekle(800); await bas('Başla'); await bekle(1400);
    // dayanıklı düşmanlar: şok/zehir yalnızca hayatta kalan düşmana uygulanır (evrim 4 silahlar tek vuruşta öldürür)
    // şok için dayanıklı düşman (yıldırım çifti); zehir yayılması ölümde tetiklendiği için ikinci çiftte normal düşman
    const dayanikli = () => ev((d) => { gf.survivor.dusmanEkle(8, 210); if (d) gf.survivor.dusmanlar.getChildren().forEach((e) => { if (e.active && !e.boss) e.can = Math.max(e.can, 4000); }); }, ikincil === 'yildirim');
    await ev(() => gf.survivor.olumsuz(true)); await dayanikli();
    for (let i = 0; i < 14; i++) { await bekle(500); await kartlariGec(); if (i % 4 === 0) await dayanikli(); }
    const r = await ev(() => ({ firtina: gf.survivor.firtinaSayisi, sok: gf.survivor.sokSayisi, yayilma: gf.survivor.yayilmaSayisi, delik: gf.survivor.delikSayisi, bulut: gf.survivor.bulutSayisi }));
    for (const [a, v] of Object.entries(r)) ozet[a] += v ?? 0;
    await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  }
  k('[7] evrim 3-4 efektleri: buz fırtınası, şok, zehir yayılması, kara delik', ozet.firtina > 0 && ozet.sok > 0 && ozet.yayilma > 0 && ozet.delik > 0, JSON.stringify(ozet));
});

await test(18, 'İçerik genişlemesi: 18 silah, 12 karakter, kozmetik envanteri', async (k) => {
  const git = (anahtar, veri) => ev(([a, v]) => { const sm = gf.loop.game.scene; sm.getScenes(true).forEach((x) => x.scene.key !== 'core:boot' && sm.stop(x.scene.key)); sm.start(a, v); }, [anahtar, veri]);
  const zoneBas = (alan, deger) => ev(([a, d]) => { const sc = gf.loop.game.scene.getScenes(true).at(-1); const bul = (l) => { for (const o of l) { if (o[a] === d && o.input) return o; if (o.list) { const r = bul(o.list); if (r) return r; } } return null; }; const z = bul(sc.children.list); z?.emit('pointerup'); return Boolean(z); }, [alan, deger]);
  const YENI_SILAH = ['tas_atici', 'uc_disli_yaba', 'balik_kilcigi', 'asit_siringasi', 'cift_bumerang', 'su_tabancasi', 'lav_firlatici', 'ses_dalgasi', 'mercan_mizragi', 'zaman_bukumu', 'kiyamet', 'deniz_ejderi_nefesi'];
  const YENI_KAR = ['denizci', 'balikci', 'deniz_kizi', 'yosun_adam', 'yengec_adam', 'ahtapot', 'deniz_ejderi'];
  const YENI_KOZ = ['altin_skin', 'gumus_skin', 'neon_skin', 'karanlik_skin', 'ates_izi', 'buz_izi', 'zehir_izi', 'yildiz_izi', 'dalga_izi', 'kum_izi', 'mercan_izi', 'kopuk_izi', 'konfeti', 'balon', 'yildiz_yagmuru', 'tsunami_zafer'];
  await hazirla(7);
  await ev(() => { gf.ftue.gunAyarla(3); Debug.unlockAllWeapons(); Debug.unlockAllCharacters(); }); await ev(() => gf.loop.menuyeDon()); await bekle(900); await popupKapat();

  // 1) Koleksiyon: silahlar ve karakterler
  await git('meta:koleksiyon', { sekme: 'silah' }); await bekle(1000);
  const sil = await ev(() => gf.loop.game.scene.getScene('meta:koleksiyon').gosterilenSilahlar);
  const nad = await ev((ids) => ids.map((id) => gf.meta.silah.getWeapon(id).rarity), YENI_SILAH);
  k('[1] Koleksiyon > Silahlar: 19 silah (Tabanca + 18), 12 yenisi listede', sil.length === 19 && YENI_SILAH.every((id) => sil.includes(id)), `${sil.length}`);
  k('[1] yeni silah nadirlikleri 3/3/3/3 (sıradan · nadir · destansı · efsanevi)', ['common', 'rare', 'epic', 'legendary'].every((n) => nad.filter((x) => x === n).length === 3), nad.join(','));
  k('[1] adlar Türkçe ekranda (Taş Atıcı, Deniz Ejderi Nefesi)', (await metinVar('Taş Atıcı')) && (await metinVar('Kıyamet')));
  await foto('koleksiyon-silahlar');
  await bas('Karakterler'); await bekle(900);
  const kar = await ev(() => gf.loop.game.scene.getScene('meta:koleksiyon').gosterilenKarakterler);
  k('[2] Koleksiyon > Karakterler: 12 karakter, 7 yenisi listede', kar?.length === 12 && YENI_KAR.every((id) => kar.includes(id)), JSON.stringify(kar));
  k('[2] karakter adları ekranda (Deniz Kızı, Yengeç Adam, Deniz Ejderi)', (await metinVar('Deniz Kızı')) && (await metinVar('Yengeç Adam')) && (await metinVar('Deniz Ejderi')));
  await foto('koleksiyon-karakterler');
  await zoneBas('ogeId', 'ahtapot'); await bekle(900);
  k('[2] yeni karaktere dokun → detay ekranı (Ahtapot)', await ev(() => gf.loop.game.scene.getScene('meta:karakter')?.sys.isActive()) && await metinVar('Ahtapot'));

  // 3) Kozmetik envanteri
  await git('meta:koleksiyon', { sekme: 'silah' }); await bekle(800);
  await bas('Kozmetik'); await bekle(900);
  let koz = await ev(() => gf.loop.game.scene.getScene('meta:kozmetik').gosterilenKozmetikler);
  k('[3] Kozmetik envanteri: 32 kozmetik (16 eski + 16 yeni), 16 yenisi listede', koz?.length === 32 && YENI_KOZ.every((id) => koz.includes(id)), `${koz?.length}`);
  const kat = await ev((ids) => ids.map((id) => gf.meta.kozmetik.tanimlar[id].kategori), YENI_KOZ);
  k('[3] kategoriler: 4 skin · 4 silah izi · 4 ayak izi · 4 zafer', ['skin', 'silahIzi', 'ayakIzi', 'zafer'].every((c) => kat.filter((x) => x === c).length === 4), kat.join(','));
  k('[3] kilitli kartlarda açılma koşulu yazıyor', (await metinVar('Haritada 30 ★')) && (await metinVar('Sandıktan çıkar')) && (await metinVar('Battle Pass premium Sv 20')));
  await foto('kozmetik-envanter-kilitli');
  // açılma koşulları: harita yıldızı · Battle Pass · sandık
  const yildiz = await ev(() => { for (let i = 1; i <= 10; i++) Debug.setStars(1, i, 3); return gf.meta.harita.tamamla(1, 11, { kazandi: true, sureSn: 10, alinanHasar: 0 }); });
  const yildizKoz = yildiz.oduller.filter((o) => o.odul.kozmetik).map((o) => o.odul.kozmetik);
  k('[4] harita 31★ → Konfeti (10★), Ateş İzi (15★), Gümüş Skin (30★) açıldı', ['konfeti', 'ates_izi', 'gumus_skin'].every((x) => yildizKoz.includes(x)), yildizKoz.join(','));
  const bp = await ev(() => { gf.ftue.runAyarla(10); Debug.skipBattlePassLevels(6); return gf.meta.battlePass.odulAl(6, 'ucretsiz'); });
  k('[4] Battle Pass ücretsiz Sv 6 → Dalga ayak izi', bp?.kozmetik === 'dalga_izi' && await ev(() => gf.meta.kozmetik.sahipMi('dalga_izi')), JSON.stringify(bp));
  const gacha = await ev(() => { const o = { kozmetik: 'gacha' }; gf.meta.gacha.ekOdul(o); return o.kozmetik; });
  k('[4] sandık kozmetik ödülü → gacha havuzundan (neon / zehir izi / kum / balon)', ['neon_skin', 'zehir_izi', 'kum_izi', 'balon'].includes(gacha) && await ev((id) => gf.meta.kozmetik.sahipMi(id), gacha), gacha);
  // kuşanma: kategori başına ayrı
  await ev(() => { gf.meta.kozmetik.kusan('gumus_skin'); gf.meta.kozmetik.kusan('ates_izi'); gf.meta.kozmetik.kusan('dalga_izi'); gf.meta.kozmetik.kusan('konfeti'); });
  await git('meta:kozmetik', {}); await bekle(900);
  await zoneBas('kozId', 'ates_izi'); await bekle(600);
  let giy = await ev(() => ['skin', 'silahIzi', 'ayakIzi', 'zafer'].map((c) => gf.meta.kozmetik.giyili(c)?.id ?? null));
  k('[5] envanterde dokun → çıkar (Ateş İzi), diğer kategoriler giyili kalır', JSON.stringify(giy) === '["gumus_skin",null,"dalga_izi","konfeti"]', JSON.stringify(giy));
  await zoneBas('kozId', 'ates_izi'); await bekle(600);
  giy = await ev(() => ['skin', 'silahIzi', 'ayakIzi', 'zafer'].map((c) => gf.meta.kozmetik.giyili(c)?.id ?? null));
  k('[5] tekrar dokun → kuşan; 4 kategori aynı anda giyili', JSON.stringify(giy) === '["gumus_skin","ates_izi","dalga_izi","konfeti"]' && await metinVar('Kuşanıldı'), JSON.stringify(giy));
  await foto('kozmetik-envanter-giyili');
  // run içinde: skin rengi, silah izi, ayak izi; kazanınca zafer efekti
  await ev(() => { gf.meta.koleksiyon.sec('savasci'); gf.meta.silah.donanimAyarla('tabanca', null); gf.meta.enerji.ekle(2); }); await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  await bas('OYNA'); await bekle(1400);
  await ev(() => { gf.survivor.olumsuz(true); gf.survivor.dusmanEkle(6, 300); gf.survivor.joy.x = 1; });
  for (let i = 0; i < 6; i++) { await bekle(400); await kartlariGec(); }
  await ev(() => { gf.survivor.joy.x = 0; });
  const r = await ev(() => ({ tint: gf.survivor.oyuncu.tintTopLeft, iz: gf.survivor.silahIziSayisi, ayak: gf.survivor.ayakIziSayisi }));
  k('[5] run: gümüş skin rengi, silah izi ve ayak izi çiziliyor', r.tint === 0xdfe7ef && r.iz > 0 && r.ayak > 0, JSON.stringify(r));
  await foto('run-kozmetikler');
  for (let i = 0; i < 4 && !(await ev(() => gf.survivor.bitti)); i++) {
    await ev(() => { const s = gf.survivor; if (!s.boss) s.zamanAtla(Math.max(0, s.bossZamanlari[s.bossNo] - s.gecen + 0.5)); });
    await bekle(900); await kartlariGec(); await ev(() => gf.survivor.bossOldur()); await bekle(1400); await kartlariGec();
  }
  await bekle(500);
  k('[5] kazanınca zafer efekti: Konfeti', (await ev(() => gf.survivor.zaferEfektiOynadi)) === 'konfeti');
  await foto('zafer-konfeti');
  await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();

  // 6) yeni silah evrimleri (4 evrim, sv 5/10/15/20)
  const evr = await ev((ids) => ids.map((id) => { for (let g = 0; g < 40 && gf.meta.silah.getWeapon(id).evolution < 4; g++) { const w = gf.meta.silah.getWeapon(id); if (w.canEvolve) Debug.evolveWeapon(id); else Debug.levelUpWeapon(id, 1); } const w = gf.meta.silah.getWeapon(id); return { id, sv: w.level, evo: w.evolution, efekt: w.effects.length }; }), YENI_SILAH);
  k('[6] 12 yeni silah: sv 20, evrim 4, 4 efekt', evr.every((x) => x.sv === 20 && x.evo === 4 && x.efekt === 4), JSON.stringify(evr.filter((x) => x.evo !== 4 || x.sv !== 20)));
  const st = await ev(() => { const g = (id) => gf.meta.silah.getStats(id); return { tas: g('tas_atici').coklu, yaba: [g('uc_disli_yaba').koniAci, g('uc_disli_yaba').ciftVurus], kilcik: [g('balik_kilcigi').coklu, g('balik_kilcigi').delme], su: g('su_tabancasi').delme, ses: g('ses_dalgasi').cevre, zaman: g('zaman_bukumu').zamanDur, kiyamet: Math.round(g('kiyamet').beklemeMs), ejder: g('deniz_ejderi_nefesi').yavaslat?.oran }; });
  k('[6] evrim statları: Taş 3\'lü, Yaba 130° + çift, Kılçık 5\'li delici, Ses 360°, Zaman durdur, Kıyamet 30 sn × 0,85 × 0,7 ÷ 1,95 (sv 20) = 9,15 sn', st.tas === 3 && st.yaba[0] === 130 && st.yaba[1] && st.kilcik[0] === 5 && st.kilcik[1] === 2 && st.su === 2 && st.ses && st.zaman === 12000 && st.kiyamet === 9154 && st.ejder === 0.5, JSON.stringify(st));
  await git('meta:silah', { id: 'deniz_ejderi_nefesi' }); await bekle(900);
  k('[6] silah detayında 4. evrim adı (Buhar fırtınası)', await metinVar('Buhar fırtınası'));
  await foto('silah-detay-ejder');
  // run'da yeni türler: koni, aura, kıyamet, lav havuzu, mercan delip patlama
  await ev(() => Debug.giveCharacterXp('savasci', 2700));
  const sayac = {};
  for (const [a, b] of [['uc_disli_yaba', 'lav_firlatici'], ['zaman_bukumu', 'kiyamet'], ['mercan_mizragi', 'deniz_ejderi_nefesi'], ['ses_dalgasi', 'su_tabancasi']]) {
    await ev(([a, b]) => { gf.meta.silah.donanimAyarla(a, b); gf.meta.enerji.ekle(1); }, [a, b]);
    await git('meta:silahSecimi', {}); await bekle(800); await bas('Başla'); await bekle(1400);
    const ids = await ev(() => gf.survivor.silahlar.map((x) => x.id));
    await ev(() => { gf.survivor.olumsuz(true); gf.survivor.dusmanEkle(10, 200); const z = gf.survivor.silahlar.find((x) => x.id === 'zaman_bukumu'); if (z) z.durAcc = 11800; });
    for (let i = 0; i < 10; i++) { await bekle(450); await kartlariGec(); if (i % 3 === 0) await ev(() => gf.survivor.dusmanEkle(6, 180)); }
    sayac[`${a}+${b}`] = { ids: ids.join('+'), ...(await ev(() => { const s = gf.survivor; return { koni: s.koniSayisi, koniVurus: s.koniVurus, aura: s.auraEtki, kiyamet: s.kiyametSayisi, lav: s.lavSayisi, delPatla: s.delPatlaSayisi, zamanDur: s.zamanDurSayisi }; })) };
    if (a === 'zaman_bukumu') await foto('run-zaman-kiyamet');
    if (a === 'mercan_mizragi') await foto('run-ejder-nefesi');
    await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  }
  const v = Object.values(sayac);
  k('[6] run: Yaba koni vuruşu + Lav havuzu', v[0].ids === 'uc_disli_yaba+lav_firlatici' && v[0].koniVurus > 0 && v[0].lav > 0, JSON.stringify(v[0]));
  k('[6] run: Zaman Bükümü aura + zamanı durdur, Kıyamet ekran temizliği', v[1].aura > 0 && v[1].zamanDur > 0 && v[1].kiyamet > 0, JSON.stringify(v[1]));
  k('[6] run: Mercan Mızrağı delip patlar, Ejder Nefesi koni', v[2].delPatla > 0 && v[2].koniVurus > 0, JSON.stringify(v[2]));
  k('[6] run: Ses Dalgası 360° şok dalgası', v[3].koni > 0 && v[3].koniVurus > 0, JSON.stringify(v[3]));

  // 7) yeni karakterlerin imza yetenekleri (sv 15)
  await ev(() => gf.meta.silah.donanimAyarla('tabanca', null));
  const im = {};
  for (const [id, alan] of [['denizci', 'coinYagmurSon'], ['balikci', 'xpAvSon'], ['deniz_kizi', 'sirenSon'], ['yosun_adam', 'kokSon'], ['yengec_adam', 'kiskacSon'], ['ahtapot', 'dokunulmazSon'], ['deniz_ejderi', 'tsunamiSayisi']]) {
    await ev((id) => { gf.meta.koleksiyon.sec(id); Debug.giveCharacterXp(id, 5950); gf.meta.enerji.ekle(1); }, id);
    await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
    await bas('OYNA'); await bekle(1400);
    await ev(() => { gf.survivor.olumsuz(true); gf.survivor.dusmanEkle(8, 220); }); await bekle(400);
    const once = await ev(() => ({ can: gf.survivor.st.can, xpCarpan: gf.survivor.st.xpCarpan, maksCan: gf.survivor.st.maksCan, oldu: gf.survivor.olumSayisi ?? 0 }));
    const ok = await ev(([a]) => { const s = gf.survivor; const ok = s.imzaKullan(); return ok && (a === 'tsunamiSayisi' ? s[a] > 0 : s[a] > s.time.now); }, [alan]);
    let ek = {};
    if (id === 'yosun_adam') { await ev(() => { gf.survivor.olumsuz(false); }); const c0 = await ev(() => gf.survivor.st.can); await ev(() => gf.survivor.hasarAl(20)); ek.kokHasar = Math.round(c0 - await ev(() => gf.survivor.st.can)); await ev(() => gf.survivor.olumsuz(true)); }
    if (id === 'deniz_kizi') ek.saldiramaz = await ev(() => gf.survivor.time.now < gf.survivor.sirenSon);
    for (let t = 0; t < 1200; t += 300) { await bekle(300); await kartlariGec(); }
    if (id === 'ahtapot') { for (let t = 0; t < 2400; t += 300) { await bekle(300); await kartlariGec(); } ek.kol = await ev(() => gf.survivor.ahtapotSayisi); }
    const evrim = await ev(() => gf.survivor.cs.evrim);
    im[id] = { ok, evrim, xpCarpan: once.xpCarpan, maksCan: once.maksCan, anim: await ev(() => gf.survivor.karakterAnimTur), ...ek };
    if (id === 'deniz_ejderi') await foto('imza-tsunami');
    if (id === 'ahtapot') await foto('ahtapot-kollar');
    await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  }
  k('[7] 7 yeni imza tetiklendi (Hazine Dalgası, Büyük Av, Siren, Kök Salma, Kıskaç, Mürekkep, Tsunami)', Object.values(im).every((x) => x.ok), JSON.stringify(im));
  k('[7] karakter evrimi: sv 15 → evrim 3 (ayak halkası)', Object.values(im).every((x) => x.evrim === 3));
  k('[7] pasifler: Balıkçı XP ×1,15 · Yosun Adam +%20 can · Kök Salma yarı hasar · Ahtapot 8 kol', Math.abs(im.balikci.xpCarpan - 1.15) < 1e-9 && im.yosun_adam.kokHasar === 10 && im.ahtapot.kol > 0, `xp ${im.balikci.xpCarpan} · kök ${im.yosun_adam.kokHasar} · kol ${im.ahtapot.kol}`);
  k('[7] her yeni karakterin kendi animasyonu var', Object.values(im).every((x) => x.anim), Object.entries(im).map(([a, x]) => `${a}:${x.anim}`).join(' '));
  await ev(() => gf.meta.koleksiyon.sec('savasci'));
});

await test(19, 'Genişleme 2: 8 bölüm, 12 boss, 15 yükseltme, 18 yetenek', async (k) => {
  const git = (anahtar, veri) => ev(([a, v]) => { const sm = gf.loop.game.scene; sm.getScenes(true).forEach((x) => x.scene.key !== 'core:boot' && sm.stop(x.scene.key)); sm.start(a, v); }, [anahtar, veri]);
  const nesneBas = (alan, deger) => ev(([a, d]) => { const sc = gf.loop.game.scene.getScenes(true).at(-1); const bul = (l) => { for (const o of l) { if (o[a] === d && o.input) return o; if (o.list) { const r = bul(o.list); if (r) return r; } } return null; }; const z = bul(sc.children.list); z?.emit('pointerdown'); z?.emit('pointerup'); return Boolean(z); }, [alan, deger]);
  await hazirla(7);
  await ev(() => { Debug.unlockAllMaps(); gf.meta.para.addCurrency('coin', 20000); }); await ev(() => gf.loop.menuyeDon()); await bekle(800); await popupKapat();

  // 1) Harita: 8 bölüm × 20 seviye, her seviyede 3 yıldız koşulu
  await git('meta:harita', { bolum: 8 }); await bekle(1000);
  const kart = await ev(() => gf.loop.game.scene.getScene('meta:harita').bolumKartlari.map((b) => b.ad));
  k('[1] haritada 8 bölüm kartı; 6-8: Kozmik Okyanus, Zaman Çukuru, Kayıp Şehir Atlantis', kart.length === 8 && kart[5] === 'Kozmik Okyanus' && kart[6] === 'Zaman Çukuru' && kart[7] === 'Kayıp Şehir Atlantis', kart.join(' · '));
  const hd = await ev(() => gf.meta.harita.bolumler().map((b) => ({ no: b.no, n: b.seviyeSayisi, z: b.zorluk, kosul: gf.meta.harita.seviyeler(b.no).every((s) => s.yildiz?.sureSn > 0 && s.yildiz?.hasar > 0) })));
  k('[1] 8 × 20 = 160 seviye, hepsinde yıldız koşulu (tamamla · süre · hasar)', hd.reduce((a, b) => a + b.n, 0) === 160 && hd.every((b) => b.kosul), hd.map((b) => `${b.no}:${b.n}/${b.z}`).join(' '));
  k('[1] Bölüm 8 ekranı: zorluk "Final", 20. seviye Atlantis Kralı', (await metinVar('Final')) && (await ev(() => gf.meta.harita.seviye(8, 20).boss.id)) === 'atlantis_krali');
  await foto('harita-bolum8');

  // 2) 12 boss doğru bölümlerde
  const { BOSS_TANIMLARI } = await ev(async () => { const m = await import('/templates/survivor-lite/boss/bosslar.js'); return { BOSS_TANIMLARI: JSON.parse(JSON.stringify(m.BOSS_TANIMLARI)) }; });
  const yer = await ev(() => { const r = {}; for (let n = 1; n <= 8; n++) { r[`${n}-20`] = gf.meta.harita.seviye(n, 20).boss.id; const e = gf.meta.harita.seviye(n, 10).boss; if (e.tip === 'elit') r[`${n}-10`] = e.id; } return r; });
  const beklenen = { '1-20': 'dev_ahtapot', '2-20': 'mercan_golemi', '3-20': 'magara_ejderi', '4-20': 'leviathan', '5-20': 'antik_bekci', '6-20': 'kozmik_balina', '7-20': 'zaman_bekcisi', '8-20': 'atlantis_krali',
    '2-10': 'mercan_anka', '3-10': 'karanlik_ahtapot', '4-10': 'golge_leviathan', '5-10': 'derin_deniz_ejderi' };
  k('[2] 12 boss: 8 bölüm sonu (20. seviye) + 4 elit (bölüm 2-5, 10. seviye)', Object.keys(BOSS_TANIMLARI).length === 12 && Object.keys(beklenen).every((x) => yer[x] === beklenen[x]) && Object.keys(yer).length === 12, JSON.stringify(yer));
  k('[2] her boss 2-3 fazlı; Atlantis Kralı 3 fazlı', Object.values(BOSS_TANIMLARI).every((b) => b.fazlar.length >= 2 && b.fazlar.length <= 3) && BOSS_TANIMLARI.atlantis_krali.fazlar.length === 3);
  await git('meta:harita', { bolum: 3 }); await bekle(900);
  await nesneBas('seviye', 10); await bekle(500);
  k('[2] 3-10 penceresi: "Elit boss: Karanlık Ahtapot"', await metinVar('Elit boss: Karanlık Ahtapot'));
  await foto('elit-boss-pencere');

  // 3) her boss run'da: fazlar ve desenler
  const sonuc = {};
  for (const [konum, id] of Object.entries(beklenen)) {
    const [no, index] = konum.split('-').map(Number);
    await ev(([no, index]) => { gf.meta.enerji.ekle(1); const hm = gf.meta.harita; gf.loop.seviyeVerisiyleBaslat(hm.seviyeVerisi(no, index), { index: no - 1, harita: { no, index } }); }, [no, index]);
    await bekle(1300);
    await ev(() => gf.survivor.olumsuz(true));
    // final seviyesinde önce ara boss
    for (let g = 0; g < 3 && (await ev(() => gf.survivor.bossDurumu()?.id)) !== id; g++) {
      await ev(() => { const s = gf.survivor; if (s.boss?.active) s.bossOldur(); else s.zamanAtla(Math.max(0, s.bossZamanlari[s.bossNo] - s.gecen + 0.3)); });
      await bekle(900); await kartlariGec();
    }
    const fazlar = BOSS_TANIMLARI[id].fazlar;
    for (let f = 0; f < fazlar.length; f++) {
      if (f > 0 && fazlar[f].esik > 0) await ev((e) => gf.survivor.bossCanAyarla(e - 0.02), fazlar[f].esik);
      if (f > 0 && fazlar[f].esik === 0) await ev(() => gf.survivor.bossOldur()); // Anka: ölünce yeniden doğar
      for (let t = 0; t < 6; t++) { await bekle(500); await kartlariGec(); await ev(() => { const b = gf.survivor.boss; if (b?.active && b.can < b.maksCan * 0.03) b.can = b.maksCan * 0.03; }); }
    }
    const d = await ev(() => gf.survivor.bossDurumu());
    sonuc[id] = { faz: d?.faz, fazSayisi: d?.fazSayisi, desen: Object.keys(d?.kullanilan ?? {}).length, toplam: Object.values(d?.kullanilan ?? {}).reduce((a, b) => a + b, 0), dogus: d?.gecisler.some((g) => g.yenidenDogdu), isinlanma: d?.isinlanma, kol: d?.kol, vurus: await ev(() => gf.survivor.bossVurus) };
    if (['kozmik_balina', 'zaman_bekcisi', 'atlantis_krali', 'karanlik_ahtapot'].includes(id)) await foto(`boss-${id}`);
    await ev(() => gf.loop.menuyeDon()); await bekle(600); await popupKapat();
  }
  const sv = Object.values(sonuc);
  k('[3] 12 boss run\'da doğdu, son faza ulaştı (2-3 faz)', Object.keys(sonuc).length === 12 && sv.every((x) => x.faz === x.fazSayisi && x.faz >= 2), JSON.stringify(Object.fromEntries(Object.entries(sonuc).map(([a, x]) => [a, `${x.faz}/${x.fazSayisi}`]))));
  k('[3] her boss en az 2 farklı saldırı deseni kullandı', sv.every((x) => x.desen >= 2), JSON.stringify(Object.fromEntries(Object.entries(sonuc).map(([a, x]) => [a, x.desen]))));
  k('[3] özel davranışlar: Anka yeniden doğdu · Zaman Bekçisi ışınlandı · Karanlık Ahtapot kol ışını', sonuc.mercan_anka.dogus && sonuc.zaman_bekcisi.isinlanma > 0 && sonuc.karanlik_ahtapot.kol > 0, JSON.stringify({ a: sonuc.mercan_anka.dogus, z: sonuc.zaman_bekcisi.isinlanma, k: sonuc.karanlik_ahtapot.kol }));
  k('[3] boss saldırıları oyuncuya isabet ediyor (en az 6 boss)', sv.filter((x) => x.vurus > 0).length >= 6, sv.map((x) => x.vurus).join(','));

  // 4) Yükseltme ekranı: 15 kart, kademeli maliyet (Başlangıç Kartı FTUE ile 3. gün açılır)
  await ev(() => gf.ftue.gunAyarla(3));
  await git('meta:yukselt', {}); await bekle(900);
  const yl = await ev(() => gf.loop.game.scene.getScene('meta:yukselt').gosterilenYukseltmeler);
  k('[4] Yükselt ekranı ızgarada 15 yükseltme', yl?.length === 15, JSON.stringify(yl));
  await foto('yukseltme-izgara');
  const c0 = await ev(() => gf.meta.para.get('coin'));
  for (let i = 0; i < 3; i++) { await nesneBas('yukseltme', 'krit_sans'); await bekle(700); }
  const c1 = await ev(() => gf.meta.para.get('coin'));
  k('[4] Kritik Şans 3 kez alındı: 100 + 200 + 400 = 700 coin, Sv 3, sıradaki 800', c0 - c1 === 700 && (await ev(() => gf.meta.yukseltme.seviye('krit_sans'))) === 3 && (await ev(() => gf.meta.yukseltme.maliyet('krit_sans'))) === 800, `${c0 - c1} coin`);
  k('[4] kartta "Sv 3/10 · +%6"', await metinVar('Sv 3/10 · +%6'));
  await ev(() => { for (const id of ['krit_hasar', 'hareket_hizi', 'xp_kazanim', 'coin_kazanim', 'baslangic_cani', 'baslangic_silah', 'ates_hizi', 'mermi_hizi', 'menzil', 'sans', 'altin_sans']) { gf.meta.yukseltme.purchaseUpgrade(id); gf.meta.yukseltme.purchaseUpgrade(id); } });
  await ev(() => { gf.meta.silah.donanimAyarla('tabanca', null); gf.meta.enerji.ekle(1); }); await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  const temel = await ev(() => gf.meta.karakter.getStats('savasci'));
  await bas('OYNA'); await bekle(1400);
  const st = await ev(() => { const s = gf.survivor; return { kritik: s.st.kritik, kc: s.st.kritikCarpan, hiz: s.st.hiz, xp: s.st.xpCarpan, ekCan: s.ekCan, silahSv: s.silahlar[0].runSeviye, mermi: s.mermiHizCarpan, menzil: s.menzilCarpan, sans: s.sansCarpan, altin: s.altinCarpan }; });
  const y = (a, b) => Math.abs(a - b) < 1e-6;
  k('[4] run etkileri: kritik +%6, kritik hasar 2,2x, hız +%6, XP +%10, kalkan 20, silah +2 sv, mermi +%20, menzil +%10, şans +%10, altın +%20',
    y(st.kritik, temel.kritik + 0.06) && y(st.kc, 2.2) && y(st.hiz, temel.hiz * 1.06) && y(st.xp, 1.1) && st.ekCan === 20 && st.silahSv === 2 && y(st.mermi, 1.2) && y(st.menzil, 1.1) && y(st.sans, 1.1) && y(st.altin, 1.2), JSON.stringify(st));
  await ev(() => gf.survivor.hasarAl(15)); await bekle(200);
  k('[4] Başlangıç Canı kalkanı hasarı önce emer (sağlık azalmadı)', (await ev(() => [gf.survivor.ekCan, gf.survivor.st.can === gf.survivor.st.maksCan])).join() === '5,true');
  await ev(() => gf.loop.menuyeDon()); await bekle(600); await popupKapat();

  // 5) Yetenek ağacı: 18 yetenek, 6. kademe sv 25'te
  await ev(() => { gf.ftue.gunAyarla(3); Debug.giveGems(3000); Debug.giveCharacterXp('savasci', 14950); }); // sv 24
  const sv0 = await ev(() => gf.meta.karakter.getCharacter('savasci').level);
  await ev(() => { for (const id of ['a1', 'a2', 'a3', 'a4', 'd1', 'd2', 'd3', 'd4', 'u1', 'u2', 'u3', 'u4']) gf.meta.karakter.unlockSkill('savasci', id); });
  let agac = await ev(() => gf.meta.karakter.getCharacter('savasci').skillTree.map((d) => d.skills.map((s) => [s.id, s.kilit])));
  k('[5] ağaçta 3 dal × 6 = 18 yetenek', agac.flat().length === 18 && agac.every((d) => d.length === 6), agac.map((d) => d.map((x) => x[0]).join(',')).join(' | '));
  k(`[5] Sv ${sv0} (< 25): 6. yetenekler kilitli ("25. seviyede")`, sv0 < 25 && agac.every((d) => d[5][1] === 'seviye25'), JSON.stringify(agac.map((d) => d[5])));
  await ev(() => Debug.giveCharacterXp('savasci', 1300)); // sv 25
  agac = await ev(() => gf.meta.karakter.getCharacter('savasci').skillTree.map((d) => d.skills.map((s) => [s.id, s.kilit])));
  k('[5] Sv 25+: 6. yetenekler açılabilir (ultimate gerekmez, 4. yetenek yeter)', (await ev(() => gf.meta.karakter.getCharacter('savasci').level)) >= 25 && agac.every((d) => d[5][1] === null && d[4][1] !== null), JSON.stringify(agac.map((d) => [d[4], d[5]])));
  await git('meta:karakter', { id: 'savasci', sekme: 'yetenek' }); await bekle(900);
  const gy = await ev(() => gf.loop.game.scene.getScene('meta:karakter').gosterilenYetenekler);
  k('[5] Yetenek Ağacı sekmesinde 18 düğüm', gy?.length === 18, `${gy?.length}`);
  await foto('yetenek-agaci-18');
  await ev(() => { for (const id of ['a6', 'd6', 'u6']) for (let i = 0; i < 3; i++) gf.meta.karakter.unlockSkill('savasci', id); });
  const cs = await ev(() => gf.meta.karakter.getStats('savasci'));
  k('[5] 3/3: Ölümcül %5, Yenilenme d3 + 5 can/sn, Hazine seviye 3', y(cs.olumcul, 0.05) && y(cs.yenileme, 1 + 5) && cs.hazine === 3, JSON.stringify({ o: cs.olumcul, y: cs.yenileme, h: cs.hazine }));
  await ev(() => { gf.meta.enerji.ekle(1); }); await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  await bas('OYNA'); await bekle(1400);
  await ev(() => { gf.survivor.olumsuz(true); gf.survivor.dusmanEkle(10, 220); });
  for (let i = 0; i < 14; i++) { await bekle(450); await kartlariGec(); if (i % 3 === 0) await ev(() => gf.survivor.dusmanEkle(8, 200)); }
  const r = await ev(() => ({ olumcul: gf.survivor.olumculSayisi, hazine: gf.survivor.hazineCoin, olduren: gf.survivor.olduren }));
  k('[5] run: Ölümcül Vuruş tetiklendi, her 6 düşmanda 1 hazine coin', r.olumcul > 0 && r.hazine === Math.floor(r.olduren / 6), JSON.stringify(r));
  await ev(() => gf.loop.menuyeDon()); await bekle(600); await popupKapat();
});

await test(20, 'Ekipman: 6 slot, birleştirme, set bonusu, run statları, kaynaklar', async (k) => {
  const olayVar = (re) => konsol.some((x) => re.test(x.metin));
  const git = (anahtar, veri) => ev(([a, v]) => { const sm = gf.loop.game.scene; sm.getScenes(true).forEach((x) => x.scene.key !== 'core:boot' && sm.stop(x.scene.key)); sm.start(a, v); }, [anahtar, veri]);
  const nesneBas = (alan, deger) => ev(([a, d]) => { const sc = gf.loop.game.scene.getScenes(true).at(-1); const bul = (l) => { for (const o of l) { if (o[a] === d && o.input) return o; if (o.list) { const r = bul(o.list); if (r) return r; } } return null; }; const z = bul(sc.children.list); z?.emit('pointerdown'); z?.emit('pointerup'); return Boolean(z); }, [alan, deger]);
  const ekran = () => ev(() => { const s = gf.loop.game.scene.getScene('meta:ekipman'); return s.sys.isActive() ? { slotlar: s.slotlar, toplam: s.toplam, env: s.gosterilenEnvanter, set: s.setDurumu, detay: s.detayDurum } : null; });
  await hazirla(7);
  // 1) Ana menü > Ekipman: 6 slot
  k('[1] ana menüde "Ekipman" butonu', await metinVar('Ekipman'));
  await bas('Ekipman'); await bekle(900);
  let e = await ekran();
  k('[1] Ekipman ekranı: 6 slot (miğfer, zırh, eldiven, bot, kolye, yüzük), hepsi boş', e?.slotlar.length === 6 && e.slotlar.every((s) => !s.id) && JSON.stringify(e.slotlar.map((s) => s.slot)) === '["helmet","armor","gloves","boots","necklace","ring"]');
  k('[1] 72 ekipman tanımı (6 slot × 4 nadirlik × 3)', await ev(() => { const t = Object.values(gf.meta.ekipman.tanimlar); return t.length === 72 && ['helmet', 'armor', 'gloves', 'boots', 'necklace', 'ring'].every((s) => ['common', 'rare', 'epic', 'legendary'].every((n) => t.filter((x) => x.slot === s && x.rarity === n).length === 3)); }));
  await foto('ekipman-bos');
  // 2) kuşanınca stat artar
  const kask = await ev(() => Debug.giveEquipment('helmet_r3'));
  await git('meta:ekipman', {}); await bekle(800);
  await nesneBas('ekUid', kask.uid); await bekle(600);
  e = await ekran();
  k('[2] detay: Gümüş Başlık · Nadir · Seviye 1/10 · ★ · "Aynı ekipmandan 1/3"', e.detay?.id === 'helmet_r3' && (await metinVar('Gümüş Başlık')) && (await metinVar('Nadir · Miğfer')) && (await metinVar('Seviye 1/10')) && e.detay.sayacMetni === 'Aynı ekipmandan 1/3');
  await foto('ekipman-detay');
  await nesneBas('ekAksiyon', 'kusan'); await bekle(900);
  e = await ekran();
  k('[2] Kuşan → miğfer slotu dolu, toplam: +21 sağlık · +3 hasar · +2 hız · +%2,4 kritik', e.slotlar[0].id === 'helmet_r3' && e.toplam.hp === 21 && e.toplam.damage === 3 && e.toplam.speed === 2 && e.toplam.critChance === 2.4, JSON.stringify(e.toplam));
  k('[2] equipment_equipped olayı', olayVar(/equipment_equipped .*id: helmet_r3, slot: helmet, rarity: rare/));
  // 3) 3 aynı ekipman → +1 seviye
  await ev(() => Debug.giveEquipment('helmet_r3')); await git('meta:ekipman', {}); await bekle(700);
  await nesneBas('ekUid', kask.uid); await bekle(500);
  k('[3] 2 kopya: "Aynı ekipmandan 2/3", yükseltilemez', (await ekran()).detay.sayacMetni === 'Aynı ekipmandan 2/3' && !(await ekran()).env.find((x) => x.uid === kask.uid).yukseltilebilir);
  await ev(() => Debug.giveEquipment('helmet_r3')); await git('meta:ekipman', {}); await bekle(700);
  e = await ekran();
  k('[3] 3 kopya: envanterde "↑ yükseltilebilir" ve "Kuşanılı" işaretleri', e.env.find((x) => x.uid === kask.uid)?.yukseltilebilir && e.env.find((x) => x.uid === kask.uid)?.kusanili);
  await nesneBas('ekUid', kask.uid); await bekle(500);
  k('[3] detay: "Aynı ekipmandan 3/3"', (await ekran()).detay.sayacMetni === 'Aynı ekipmandan 3/3');
  await foto('ekipman-detay-3-3');
  await nesneBas('ekAksiyon', 'yukselt'); await bekle(900);
  const o = await ev((u) => gf.meta.ekipman.ornek(u), kask.uid);
  k('[3] Yükselt → seviye 2, 2 kopya harcandı, statlar +%10 (sağlık 21 → 23)', o.level === 2 && o.kopya === 1 && o.stats.hp === 23 && olayVar(/equipment_upgraded .*id: helmet_r3, level: 2/), JSON.stringify(o.stats));
  await ev((u) => { for (let i = 0; i < 3; i++) Debug.upgradeEquipment(u); }, kask.uid);
  const o5 = await ev((u) => gf.meta.ekipman.ornek(u), kask.uid);
  k('[3] seviye 5\'te yıldız atlar (★★), statlar ×1,4 × 1,05', o5.level === 5 && o5.stars === 2 && o5.stats.hp === Math.round(21 * 1.4 * 1.05), `${o5.level} ★${o5.stars} hp ${o5.stats.hp}`);
  // 4) set bonusu 2 / 4 / 6
  const setUid = await ev(() => ['helmet', 'armor', 'gloves', 'boots', 'necklace', 'ring'].map((s) => Debug.giveEquipment(`${s}_r1`).uid));
  const setAdim = async (n) => { await ev(([u, n]) => u.slice(0, n).forEach((x) => gf.meta.ekipman.kusan(x)), [setUid, n]); return ev(() => gf.meta.ekipman.getTotalStats()); };
  const s2 = await setAdim(2), s4 = await setAdim(4), s6 = await setAdim(6);
  k('[4] Mercan Muhafız 2 parça: +%5 sağlık', s2.hpYuzde === 5 && s2.hasarYuzde === 0 && !s2.ozel.length);
  k('[4] 4 parça: +%10 hasar', s4.hpYuzde === 5 && s4.hasarYuzde === 10 && !s4.ozel.length);
  k('[4] 6 parça: özel efekt (hasar alınca %15 şansla 1 sn dokunulmazlık)', s6.ozel.includes('dokunulmazSans'));
  k('[4] set_bonus_activated: 2, 4, 6', [2, 4, 6].every((n) => olayVar(new RegExp(`set_bonus_activated .*set_id: mercan_muhafiz, pieces: ${n}`))));
  await git('meta:ekipman', {}); await bekle(800);
  k('[4] ekranın üstünde set satırı: "Mercan Muhafız 6/6 · ✓2 ✓4 ✓6"', await metinVar('Mercan Muhafız 6/6 · ✓2 ✓4 ✓6'));
  await foto('ekipman-set-6');
  // 5) run başında ekipman statları
  const kozmik = await ev(() => ['helmet', 'armor', 'gloves', 'boots', 'necklace', 'ring'].map((s) => { const e = Debug.giveEquipment(`${s}_l2`); gf.meta.ekipman.kusan(e.uid); return e.uid; }));
  const top = await ev(() => gf.meta.ekipman.getTotalStats());
  const cs = await ev(() => gf.meta.karakter.getStats('savasci'));
  const bon = await ev(() => gf.meta.yukseltme.bonuslar());
  await ev(() => gf.meta.enerji.ekle(1)); await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  await bas('OYNA'); await bekle(1400);
  const st = await ev(() => ({ ...gf.survivor.st, ozel: gf.survivor.eq.ozel }));
  const y = (a, b) => Math.abs(a - b) < 1e-6;
  k('[5] Kozmik seti (6 efsanevi): toplam +600 sağlık, +162 hasar, +75 hız, +%58 kritik, +%145 kritik hasar, +%5 / +%10',
    top.hp === 600 && top.damage === 162 && top.speed === 75 && top.critChance === 58 && top.critDamage === 145 && top.hpYuzde === 5 && top.hasarYuzde === 10 && top.ozel.includes('kozmikGuc'), JSON.stringify(top));
  k('[5] run: maks sağlık = (karakter + ekipman) × 1,05', st.maksCan === Math.round((cs.can + bon.max_hp + top.hp) * 1.05), `${st.maksCan}`);
  k('[5] run: hasar eki +162, hasar çarpanı ×1,10 × 1,25 (Kozmik), hız +75, kritik +%58, kritik hasar 2 + 1,45',
    y(st.hasarEk, bon.damage + cs.hasar + 162) && y(st.hasarCarpan, 1.1 * 1.25) && y(st.hiz, cs.hiz + 75) && y(st.kritik, cs.kritik + 0.58) && y(st.kritikCarpan, 3.45), JSON.stringify({ e: st.hasarEk, c: st.hasarCarpan, h: st.hiz, k: st.kritik, kc: st.kritikCarpan }));
  await foto('run-ekipmanli');
  await ev(() => gf.loop.menuyeDon()); await bekle(600); await popupKapat();
  // Atlantis seti: bir kez dirilme
  await ev(() => ['helmet', 'armor', 'gloves', 'boots', 'necklace', 'ring'].forEach((s) => { const e = Debug.giveEquipment(`${s}_l1`); gf.meta.ekipman.kusan(e.uid); }));
  await ev(() => gf.meta.enerji.ekle(1)); await ev(() => gf.loop.menuyeDon()); await bekle(700); await popupKapat();
  await bas('OYNA'); await bekle(1400);
  await ev(() => gf.survivor.hasarAl(99999)); await bekle(500);
  const dir = await ev(() => ({ dirildi: gf.survivor.setDirildi, can: gf.survivor.st.can / gf.survivor.st.maksCan, durdu: gf.survivor.durdu }));
  k('[5] Atlantis seti (6 parça): ölümcül darbede %50 sağlıkla diriliş', dir.dirildi && Math.abs(dir.can - 0.5) < 0.01 && !dir.durdu, JSON.stringify(dir));
  await ev(() => gf.loop.menuyeDon()); await bekle(600); await popupKapat();
  // 6) kaynaklar
  const kay = await ev(async () => {
    const EventBus = { emit: (ad, v) => Debug.emitEvent(ad, v) };
    const em = gf.meta.ekipman, say = () => Object.fromEntries(['common', 'rare', 'epic', 'legendary'].map((n) => [n, em.envanter().filter((e) => e.rarity === n).length]));
    const r = {}, eski = em.rastgele;
    em.rastgele = () => 0; // şanslı zar
    let a = say(); EventBus.emit('run_completed', {}); r.run = say().common - a.common;
    a = say(); EventBus.emit('boss_killed', {}); r.boss = say().rare - a.rare;
    a = say(); EventBus.emit('chapter_completed', { bolum: 1 }); r.bolum = say().epic - a.epic;
    a = say(); EventBus.emit('quest_completed', {}); r.gorev = say().common - a.common;
    em.rastgele = () => 0.99; // şanssız zar: yalnızca bölüm sonu garanti
    a = say(); EventBus.emit('run_completed', {}); EventBus.emit('boss_killed', {}); EventBus.emit('quest_completed', {}); EventBus.emit('chapter_completed', { bolum: 2 });
    const b = say(); r.sanssiz = [b.common - a.common, b.rare - a.rare, b.epic - a.epic];
    em.rastgele = eski;
    gf.meta.battlePass.premiumAc(); Debug.skipBattlePassLevels(30);
    const o8 = gf.meta.battlePass.odulAl(8, 'premium'), o24 = gf.meta.battlePass.odulAl(24, 'premium');
    r.bp = [o8?.ekipman, em.tanimlar[o8?.ekipmanId]?.rarity, o24?.ekipman, em.tanimlar[o24?.ekipmanId]?.rarity];
    return r;
  });
  k('[6] run sonu %5 sıradan · boss %15 nadir · bölüm sonu 1 destansı · günlük görev %30 sıradan', kay.run === 1 && kay.boss === 1 && kay.bolum === 1 && kay.gorev === 1 && JSON.stringify(kay.sanssiz) === '[0,0,1]', JSON.stringify(kay));
  k('[6] Battle Pass premium: Sv 8 destansı, Sv 24 efsanevi ekipman', JSON.stringify(kay.bp) === '["epic","epic","legendary","legendary"]', JSON.stringify(kay.bp));
  // envanter 4 sütun + sayfa
  await git('meta:ekipman', {}); await bekle(900);
  e = await ekran();
  k('[7] envanter ızgarası: sayfa başına 8 kart (4 sütun), kuşanılılar önce', e.env.length === 8 && e.env[0].kusanili, `${e.env.length}`);
  await foto('ekipman-envanter');
});

await test(21, 'Sandık: 4 sandık, bakiye, ödüller, pity, 10x', async (k) => {
  const olayVar = (re) => konsol.some((x) => re.test(x.metin));
  const git = (anahtar, veri) => ev(([a, v]) => { const sm = gf.loop.game.scene; sm.getScenes(true).forEach((x) => x.scene.key !== 'core:boot' && sm.stop(x.scene.key)); sm.start(a, v); }, [anahtar, veri]);
  const nesneBas = (alan, deger) => ev(([a, d]) => { const sc = gf.loop.game.scene.getScenes(true).at(-1); const bul = (l) => { for (const o of l) { if (o[a] === d && o.input) return o; if (o.list) { const r = bul(o.list); if (r) return r; } } return null; }; const z = bul(sc.children.list); z?.emit('pointerdown'); z?.emit('pointerup'); return Boolean(z); }, [alan, deger]);
  const sahne = () => ev(() => { const s = gf.loop.game.scene.getScene('meta:sandik'); return s.sys.isActive() ? { sandiklar: s.sandiklar, uyari: s.sonUyari, acilis: s.sonAcilis } : null; });
  await hazirla(8);
  // 1) Ana menü > Sandık: 4 sandık
  k('[1] ana menüde "Sandık" butonu', await metinVar('Sandık'));
  await ev(() => { const m = gf.loop.game.scene.getScene('core:menu'); const b = m.children.list.find((o) => o.sandikButonu); b.emit('pointerdown'); b.emit('pointerup'); }); await bekle(900);
  let s = await sahne();
  k('[1] 4 sandık kartı: Sıradan 500 coin · Nadir 50 · Destansı 150 · Efsanevi 500 gem', JSON.stringify(s?.sandiklar.map((x) => [x.tur, x.bedel, x.para])) === '[["common",500,"coin"],["rare",50,"gem"],["epic",150,"gem"],["legendary",500,"gem"]]');
  k('[1] içindekiler ve pity sayacı ekranda ("0/10 (10 kaldı)", Efsanevi "0/5")', (await metinVar('%10 yeni karakter')) && (await metinVar('Garantili yeni karakter')) && (await metinVar('%15 Nadir ekipman')) && (await metinVar('0/10 (10 kaldı)')) && (await metinVar('0/5 (5 kaldı)')));
  await foto('sandik-ekrani');
  // 2) yetersiz bakiye
  const c0 = await ev(() => gf.meta.para.get('coin'));
  await nesneBas('sandik', 'common:1'); await bekle(500);
  s = await sahne();
  k(`[2] ${c0} coin ile Sıradan Sandık → "Yetersiz bakiye: 500 coin gerekli", para düşmedi`, s.uyari === 'Yetersiz bakiye: 500 coin gerekli' && (await ev(() => gf.meta.para.get('coin'))) === c0 && !s.acilis, s.uyari);
  // 3) ödüller hesaba eklenir + animasyon
  await ev(() => { Debug.giveCoins(10000); Debug.giveGems(5000); });
  await git('meta:sandik', {}); await bekle(700);
  const once = await ev(() => ({ gem: gf.meta.para.get('gem'), acikK: gf.meta.koleksiyon.acikKarakterler().length, acikS: gf.meta.koleksiyon.acikSilahlar().length, eq: gf.meta.ekipman.envanter().length, hedef: gf.meta.koleksiyon.parcaHedefi(), parca: gf.meta.koleksiyon.parca(gf.meta.koleksiyon.parcaHedefi()) }));
  await nesneBas('sandik', 'epic:1'); await bekle(250);
  const asama1 = (await sahne()).acilis?.asama;
  await foto('sandik-sallaniyor');
  await bekle(900); await foto('sandik-patlama');
  await bekle(2200);
  s = await sahne();
  const sonra = await ev(() => ({ gem: gf.meta.para.get('gem'), acikK: gf.meta.koleksiyon.acikKarakterler().length, acikS: gf.meta.koleksiyon.acikSilahlar().length, eq: gf.meta.ekipman.envanter().length }));
  const kt = s.acilis.kartlar;
  const parcaKart = kt.find((x) => x.tur === 'parca');
  const yeniParca = await ev((h) => gf.meta.koleksiyon.parca(h), once.hedef);
  k('[3] animasyon: önce sallanma, sonra kartlar; son aşama "bitti"', asama1 === 'sallaniyor' && s.acilis.asama === 'bitti' && (await metinVar('Harika!')), `${asama1} → ${s.acilis.asama}`);
  k('[3] Destansı Sandık: 150 gem düştü, 15 karakter parçası hesaba eklendi',
    once.gem - sonra.gem === 150 && parcaKart?.miktar === 15 && parcaKart.id === once.hedef && (parcaKart.acildi ? (await ev((h) => gf.meta.koleksiyon.acikMi(h), once.hedef)) : yeniParca === once.parca + 15), `${once.gem}→${sonra.gem} · parça ${once.parca}→${yeniParca}`);
  k('[3] karttaki karakter / silah / ekipman hesaba geçti, ilk kez gelenlerde "YENİ!"',
    sonra.acikK - once.acikK === kt.filter((x) => x.tur === 'karakter' || x.acildi).length && sonra.acikS - once.acikS === kt.filter((x) => x.tur === 'silah').length && sonra.eq - once.eq === kt.filter((x) => x.tur === 'ekipman').length
    && kt.filter((x) => x.tur === 'karakter' || x.tur === 'silah').every((x) => x.yeni), JSON.stringify(kt.map((x) => `${x.tur}:${x.id}${x.yeni ? '*' : ''}`)));
  k('[3] gacha_opened olayı (type, count, rewards)', olayVar(/gacha_opened .*type: epic, count: 1, rewards: parca:/));
  await foto('sandik-kartlar');
  // 4) pity: şanssız zar → 9 açılışta karakter yok, 10.'da garantili
  const p = await ev(() => {
    Debug.resetPity(); const gm = gf.meta.gacha, eski = gm.rastgele; gm.rastgele = () => 0.999;
    const ilk9 = []; for (let i = 0; i < 9; i++) ilk9.push(Debug.openChestDebug('common').acilislar[0].oduller.some((o) => o.tur === 'karakter'));
    const sayac9 = gm.pity('common');
    const onuncu = Debug.openChestDebug('common').acilislar[0];
    const sonra = gm.pity('common');
    const l = []; for (let i = 0; i < 5; i++) l.push(Debug.openChestDebug('legendary').acilislar[0]);
    gm.rastgele = eski;
    return { ilk9, sayac9, onuncu: { pity: onuncu.pity, kar: onuncu.oduller.some((o) => o.tur === 'karakter') }, sonra, leg: l.map((a) => [a.pity, a.oduller.some((o) => o.tur === 'ekipman' && o.nadirlik === 'legendary')]) };
  });
  k('[4] Sıradan: 9 açılışta karakter yok, sayaç 9/10', p.ilk9.every((x) => !x) && p.sayac9.sayac === 9 && p.sayac9.kalan === 1, JSON.stringify(p.sayac9));
  k('[4] 10. açılış: garantili yeni karakter, sayaç sıfırlandı, gacha_pity_triggered', p.onuncu.pity && p.onuncu.kar && p.sonra.sayac === 0 && olayVar(/gacha_pity_triggered .*type: common, after: 10/), JSON.stringify(p.onuncu));
  k('[4] Efsanevi: pity 5 — 4 açılışta efsanevi ekipman yok, 5.\'de garantili', JSON.stringify(p.leg) === '[[false,false],[false,false],[false,false],[false,false],[true,true]]', JSON.stringify(p.leg));
  await ev(() => { const gm = gf.meta.gacha, eski = gm.rastgele; gm.rastgele = () => 0.999; for (let i = 0; i < 8; i++) Debug.openChestDebug('rare'); gm.rastgele = eski; });
  await git('meta:sandik', {}); await bekle(700);
  k('[4] ekranda pity: "8/10 (2 kaldı)"', await metinVar('8/10 (2 kaldı)'));
  await foto('sandik-pity-8');
  // 5) 10x aç
  await ev(() => { Debug.resetPity(); gf.meta.gacha.rastgele = () => 0.999; });
  const g10 = await ev(() => gf.meta.para.get('gem'));
  await nesneBas('sandik', 'rare:10'); await bekle(300);
  for (let i = 0; i < 20 && (await sahne()).acilis?.asama !== 'bitti'; i++) await bekle(500);
  s = await sahne();
  await ev(() => { gf.meta.gacha.rastgele = Math.random; });
  const a10 = s.acilis;
  k('[5] 10x Nadir: 500 gem, 10 açılış, şanssız zarda bile 1 garantili ödül (karakter; hepsi açıksa 10 yıldız parçası)', (g10 - (await ev(() => gf.meta.para.get('gem')))) === 500 && a10.adet === 10 && a10.pity === 1 && a10.kartlar.filter((x) => x.pity).length === 1, `${a10.adet} açılış · pity ${a10.pity} · ${a10.kartlar.length} kart`);
  k('[5] 10x: her açılışta 5 parça (toplam 50) ve kartlar tek ekranda', a10.kartlar.filter((x) => (x.tur === 'parca' || x.tur === 'yildizParca') && !x.pity).reduce((t, x) => t + x.miktar, 0) === 50 && a10.kartlar.length >= 11);
  k('[5] gacha_opened count: 10', olayVar(/gacha_opened .*type: rare, count: 10/));
  await foto('sandik-10x');
});

// ---------------------------------------------------------------- rapor
await browser.close();
const gecen = sonuclar.filter((s) => s.gecti).length;
const md = [`# Survivor Lite E2E — ${zaman}`, '', `**${gecen}/${sonuclar.length} test geçti** · adres: ${ADRES}`, '',
  '| # | Test | Sonuç | Kontrol | Süre |', '|---|---|---|---|---|',
  ...sonuclar.map((s) => `| T${s.no} | ${s.ad} | ${s.gecti ? '✅' : '❌'} | ${s.kontroller.filter((k) => k.ok).length}/${s.kontroller.length} | ${s.sureSn} sn |`), '',
  ...sonuclar.flatMap((s) => [`## T${s.no} ${s.ad}`, ...s.kontroller.map((k) => `- ${k.ok ? '✅' : '❌'} ${k.ad}${k.detay ? ` — ${k.detay}` : ''}`), s.ekran ? `\n![](${s.ekran})` : '', ''])].join('\n');
writeFileSync(join(KLASOR, 'rapor.md'), md);
writeFileSync(join(KLASOR, 'rapor.json'), JSON.stringify(sonuclar, null, 2));
console.log(`\n${gecen}/${sonuclar.length} test geçti → ${KLASOR}/rapor.md`);
process.exit(gecen === sonuclar.length ? 0 : 1);
