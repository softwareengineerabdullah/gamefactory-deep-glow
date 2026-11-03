// Mağaza ekran görüntüleri — ham çekim: node tools/magaza/ekran.mjs [tr|en]
// Cihaz boyutları (CSS × DPR = piksel): iPhone 6.7" 430×932@3 · iPhone 6.5" 414×896@3 · Android 360×640@3 · iPad 12.9" 1024×1366@2
// Çıktı: magaza/ham/<dil>/<cihaz>/<1-4>.png — başlık bindirme: python3 tools/magaza/bindir.py
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const DIL = process.argv[2] ?? 'tr';
const ADRES = process.env.URL ?? 'http://localhost:5180/';
const CIHAZLAR = { 'iphone-61': [393, 852, 3], 'ipad-13': [1032, 1376, 2] };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

for (const [cihaz, [w, h, dpr]] of Object.entries(CIHAZLAR)) {
  const klasor = `magaza/ham/${DIL}/${cihaz}`; mkdirSync(klasor, { recursive: true });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, locale: DIL === 'tr' ? 'tr-TR' : 'en-US' });
  const ev = (f, a) => p.evaluate(f, a); const bekle = (ms) => p.waitForTimeout(ms);
  const kapat = async () => { for (let i = 0; i < 8; i++) { const ok = await ev(() => { const ad = ['Harika!', 'Devam', 'Belki sonra', 'Daha sonra', 'Hadi başlayalım!', 'Awesome!', 'Continue', 'Maybe later', 'Later', "Let's go!"]; const bul = (l) => { for (const o of l) { if (ad.includes(o.etiket?.text) && o.visible) return o; if (o.list) { const r = bul(o.list); if (r) return r; } } }; for (const s of gf.loop.game.scene.getScenes(true)) { const x = bul(s.children.list); if (x) { x.emit('pointerdown'); x.emit('pointerup'); return true; } } return false; }); if (!ok) return; await bekle(500); } };
  const temizSahne = (key, veri) => ev(([k, v]) => { const sm = gf.loop.game.scene; sm.getScenes(true).forEach((x) => x.scene.key !== 'core:boot' && sm.stop(x.scene.key)); sm.start(k, v); }, [key, veri]);
  const seviye = (no, index) => ev(([no, index]) => { gf.meta.enerji.ekle(1); const hm = gf.meta.harita; gf.loop.seviyeVerisiyleBaslat(hm.seviyeVerisi(no, index), { index: no - 1, harita: { no, index } }); }, [no, index]);
  const kartGec = async () => { for (let i = 0; i < 6 && await ev(() => gf.survivor?.kartAcik); i++) { await ev(() => { const k = gf.survivor.children.list.find((o) => o.type === 'Container' && o.depth === 5000 && o.list.some((x) => x.type === 'Zone')); k?.list.find((x) => x.type === 'Zone')?.emit('pointerup'); }); await bekle(250); } };

  await p.goto(ADRES); await ev(() => localStorage.clear()); await p.reload(); await bekle(1500);
  await ev((dil) => { Debug.setLanguage?.(dil); gf.ftue.runAyarla(15); gf.ftue.gunAyarla(5); gf.ftue.bekleyenKutlamalar().forEach((o) => gf.ftue.kutlandi(o.anahtar));
    Debug.unlockAllWeapons(); Debug.unlockAllCharacters(); Debug.unlockAllMaps(); Debug.giveGems(2400); Debug.giveCoins(18500);
    for (const id of ['zaman_bukumu', 'cift_bumerang', 'lav_firlatici', 'deniz_ejderi_nefesi', 'mercan_mizragi', 'alev_topu']) for (let g = 0; g < 40 && gf.meta.silah.getWeapon(id).evolution < 3; g++) { const x = gf.meta.silah.getWeapon(id); if (x.canEvolve) Debug.evolveWeapon(id); else Debug.levelUpWeapon(id, 1); }
    Debug.giveCharacterXp('savasci', 9000); }, DIL);
  await ev(() => gf.loop.menuyeDon()); await bekle(1200); await kapat();

  // 1) Hayatta kal: kalabalık run (Bölüm 4, iki evrimli silah)
  await ev(() => gf.meta.silah.donanimAyarla('cift_bumerang', 'lav_firlatici'));
  await seviye(4, 6); await bekle(1500);
  await ev(() => { const s = gf.survivor; s.olumsuz(true); s.zamanAtla(95); });   // doğal dalgalar: balçık + yarasa + dev karışık
  for (let i = 0; i < 16; i++) { await bekle(500); await kartGec(); }
  await ev(() => gf.survivor.suruEkle(28, 230)); await bekle(1300); await kartGec();
  await p.screenshot({ path: `${klasor}/1.png` });

  // 2) Geliş: Koleksiyon > Silahlar
  await ev(() => gf.loop.menuyeDon()); await bekle(900); await kapat();
  await temizSahne('meta:koleksiyon', { sekme: 'silah' }); await bekle(1200);
  await p.screenshot({ path: `${klasor}/2.png` });

  // 3) Efsane ol: Atlantis Kralı, son faz (yakın dövüş silahı: boss'a uzaktan isabet olmasın, beyaz parlama çıkmasın)
  await ev(() => gf.meta.silah.donanimAyarla('cift_bumerang', null));
  await seviye(8, 20); await bekle(1500);
  await ev(() => gf.survivor.olumsuz(true));
  for (let g = 0; g < 3 && (await ev(() => gf.survivor.bossDurumu()?.id)) !== 'atlantis_krali'; g++) {
    await ev(() => { const s = gf.survivor; if (s.boss?.active) s.bossOldur(); else s.zamanAtla(Math.max(0, s.bossZamanlari[s.bossNo] - s.gecen + 0.3)); });
    await bekle(900); await kartGec();
  }
  await ev(() => { const s = gf.survivor; s.bossCanAyarla(0.62); }); await bekle(900);
  await ev(() => { const s = gf.survivor; s.bossCanAyarla(0.3); }); await bekle(2800); await kartGec(); // faz yazıları sönsün
  // boss'u kahramanın karşısına sabitle, son fazın altın mermi halkasını ateşlet
  await ev(() => { const s = gf.survivor, b = s.boss, bm = b.bm; b.setPosition(s.oyuncu.x + 20, s.oyuncu.y - 340); b.setVelocity(0, 0); b.atiliyor = 0; bm.kilitSon = s.time.now + 9000; bm.sayac = 9000; bm.kullan('halka'); s.suruEkle(10, 260); });
  await bekle(550);
  await p.screenshot({ path: `${klasor}/3.png` });

  // 4) Topla: Ekipman ekranı (Kozmik seti)
  await ev(() => gf.loop.menuyeDon()); await bekle(900); await kapat();
  await ev(() => { ['helmet', 'armor', 'gloves', 'boots', 'necklace', 'ring'].forEach((s) => { const e = Debug.giveEquipment(`${s}_l2`); gf.meta.ekipman.kusan(e.uid); }); ['helmet_e1', 'ring_r2', 'boots_c1', 'gloves_e3'].forEach((id) => Debug.giveEquipment(id)); });
  await temizSahne('meta:ekipman', {}); await bekle(1200);
  await p.screenshot({ path: `${klasor}/4.png` });
  console.log('ok', cihaz);
  await p.close();
}
await b.close();
