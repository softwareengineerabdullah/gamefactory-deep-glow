// Geliştirici komutları — YALNIZCA npm run dev'de (window.Debug). Tarayıcı konsolundan:
//   Debug.skipDay()            → 1 gün ileri (Debug.skipDay(2) → 2 gün); menüdeysen popuplar hemen gelir
//   Debug.nextWeek()           → 7 gün ileri (yeni meydan okuma)
//   Debug.resetStreak()        → giriş serisini sıfırla (yarın 1. günden başlar; bugünkü ödül tekrar alınabilir)
//   Debug.completeQuest(id)    → bugünkü görevi tamamla (id yoksa ilk tamamlanmamış)
//   Debug.completeWeeklyChallenge() → bu haftanın meydan okumasını tamamla (ödül Meydan Okuma ekranında alınır)
//   Debug.setQuests(['run_3', 'boss_1', 'kill_10']) → bugünün görevlerini sabitle (test için)
//   Debug.durum()              → seri, bugünkü görevler, meydan okuma
//   Debug.setLanguage('en')    → dili değiştir (tr, en, es, pt-BR, de, fr); açık ekran yeni dille çizilir
//   Debug.rtl(true)            → RTL düzenini dil eklemeden dene (false: kapat, null: dile göre)
//   await Debug.fiyatlar()     → tüm ürünlerin o anki dilde gösterilen fiyatı (TL taban)
//   Debug.giveCharacterXp('savasci', 500) · Debug.giveStarPieces('savasci', 10)
//   Debug.unlockAllMaps() · Debug.setStars(1, 5, 3)  → bölüm 1, seviye 5: 3 yıldız (tamamlanmış sayılır)
//   Debug.giveWeaponPieces('bumerang', 20) · Debug.levelUpWeapon('bumerang', 4) · Debug.evolveWeapon('bumerang') · Debug.unlockAllWeapons() · Debug.unlockAllFusions()
//   Debug.skipTime(30)         → zamanı N dakika ileri sar (can dolumu: 30 dk = 1 can)
//   Debug.giveGems(1000)       → gem ver
//   await Debug.simulateIAP('gems_300') → satın almayı (mock, 2 sn) çalıştırır; teslim yöneticiden geçer
//   Debug.resetStarterPack()   → başlangıç paketini sıfırla (72 saat yeniden başlar, popup tekrar çıkar)
//   Debug.skipBattlePassLevels(10) → Battle Pass'te 10 seviye atla
// Zaman kaydırma meta saatini kullanır: enerji, günlük, FTUE günü hep birlikte ilerler.

import { EventBus } from '../EventBus.js';
import { i18n } from '../i18n/I18nManager.js';
import { TABAN_FIYAT_TRY } from '../IAPManager.js';

export function debugKur(services, m) {
  if (!import.meta.env.DEV || typeof window === 'undefined') return;
  const menudeyse = () => {
    const aktif = services.loop.game.scene.getScenes(true).map((s) => s.scene.key);
    if (aktif.some((k) => k === 'core:menu' || k.startsWith('meta:'))) services.loop.menuyeDon();
  };
  window.Debug = {
    skipDay(gun = 1) {
      m.saat.ileriSar(gun * 24 * 60);
      m.gunKontrol();
      menudeyse();
      return this.durum();
    },
    nextWeek() { return this.skipDay(7); },
    resetStreak() { m.gunluk.debugSifirla(); console.log('[Debug] seri sıfırlandı'); return this.durum(); },
    completeQuest(id) { const t = m.gunlukGorev.debugTamamla(id); console.log(t ? `[Debug] görev tamamlandı: ${t}` : '[Debug] tamamlanacak görev yok'); return this.durum(); },
    completeWeeklyChallenge() {
      const d = m.meydan.durum();
      if (d.baslamadi) { console.log('[Debug] meydan okuma henüz açılmadı (FTUE run 3)'); return d; }
      const olay = m.meydan.havuz.find((x) => x.id === d.id).olay;
      m.meydan.updateProgress(olay, d.hedef);
      console.log(`[Debug] meydan okuma tamamlandı: ${d.ad}`);
      return m.meydan.durum();
    },
    setQuests(idler) {
      const r = services.save.veri.retention;
      const gecerli = idler.filter((id) => m.gunlukGorev.havuz.some((g) => g.id === id));
      r.daily_quests = { gorevler: gecerli.map((id) => ({ id, ilerleme: 0, tamam: false, alindi: false })), bonusAlindi: false };
      r.last_quest_date = m.saat.gun();
      services.save.kaydet();
      console.log('[Debug] bugünün görevleri:', gecerli.join(', '));
      return m.gunlukGorev.getTodaysQuests();
    },
    async setLanguage(kod) {
      const ok = await i18n.setLanguage(kod);
      console.log(ok ? `[Debug] dil: ${i18n.getCurrentLanguage()}` : `[Debug] desteklenmeyen dil: ${kod}`);
      return i18n.getCurrentLanguage();
    },
    rtl(acik = true) { i18n.rtlZorla = acik; i18n.yenidenCiz(); console.log('[Debug] RTL:', i18n.isRTL()); return i18n.isRTL(); },
    async fiyatlar() {
      const tablo = {};
      for (const id of Object.keys(TABAN_FIYAT_TRY)) tablo[id] = { taban_TRY: TABAN_FIYAT_TRY[id], gosterilen: await services.iap.getLocalizedPrice(id) };
      console.table(tablo);
      return tablo;
    },
    giveCharacterXp(id = m.karakter.seciliId(), n = 500) { const r = m.karakter.addXp(id, n); console.log(`[Debug] ${id} seviye ${r.once} → ${r.simdi}`); menudeyse(); return r; },
    giveStarPieces(id = m.karakter.seciliId(), n = 10) { const p = m.karakter.addStarPiece(id, n); console.log(`[Debug] ${id} yıldız parçası: ${p}`); return p; },
    unlockAllMaps() { m.harita.tumunuAc(); console.log('[Debug] tüm harita seviyeleri açık'); menudeyse(); },
    setStars(bolum, index, yildiz = 3) { const ok = m.harita.yildizAyarla(bolum, index, yildiz); console.log(`[Debug] ${bolum}-${index}: ${yildiz} yıldız`); return ok; },
    giveWeaponPieces(id, n = 20) { const p = m.silah.addPieces(id, n); console.log(`[Debug] ${id} parça: ${p}`); return p; },
    // Parça harcamadan seviye atlatır (evrim sınırına kadar)
    levelUpWeapon(id, n = 1) { let r = null; for (let i = 0; i < n; i++) { m.silah.addPieces(id, 5); r = m.silah.levelUp(id) ?? r; } console.log(`[Debug] ${id} seviye: ${m.silah.getWeapon(id).level}`); return m.silah.getWeapon(id).level; },
    evolveWeapon(id) { const w = m.silah.getWeapon(id); if (w.canEvolve) m.silah.addPieces(id, 20); const e = m.silah.evolve(id); console.log(e ? `[Debug] ${id} evrim ${e}` : `[Debug] ${id} evrim için önce sv ${w.levelCap} gerekli`); return e; },
    unlockAllFusions() { m.koleksiyon.silahlar.filter((x) => x.fuzyon).forEach((x) => m.koleksiyon.unlock(x.id, 0)); console.log('[Debug] tüm füzyon silahları açık'); menudeyse(); },
    giveCoins(n = 10000) { m.para.addCurrency('coin', n); console.log(`[Debug] +${n} coin → ${m.para.get('coin')}`); return m.para.get('coin'); },
    resetPity() { m.gacha.pitySifirla(); console.log('[Debug] pity sayaçları sıfırlandı'); },
    openChestDebug(type = 'common', adet = 1) { const r = m.gacha.openChest(type, adet, { ucretsiz: true }); console.log(`[Debug] ${type} sandık ×${adet}: ${r.ozet}`); return r; },
    emitEvent(ad, veri = {}) { EventBus.emit(ad, veri); console.log(`[Debug] olay: ${ad}`); }, // ör. Debug.emitEvent('boss_killed')
    giveEquipment(id) { const e = m.ekipman.ver(id); console.log(e ? `[Debug] ekipman: ${id} (${e.uid})` : `[Debug] böyle ekipman yok: ${id}`); return e; },
    giveRandomEquipment(rarity = 'common') { const e = m.ekipman.rastgeleVer(rarity); console.log(`[Debug] rastgele ${rarity}: ${e?.id}`); return e; },
    // her slota sahip olunan en iyi eşyayı kuşanır (boş slota önce rastgele sıradan eşya verilir)
    equipAll() {
      const sira = { common: 0, rare: 1, epic: 2, legendary: 3 };
      for (const slot of ['helmet', 'armor', 'gloves', 'boots', 'necklace', 'ring']) {
        let aday = m.ekipman.envanter().filter((e) => e.slot === slot);
        if (!aday.length) { const t = Object.values(m.ekipman.tanimlar).find((x) => x.slot === slot && x.rarity === 'common'); m.ekipman.ver(t.id); aday = m.ekipman.envanter().filter((e) => e.slot === slot); }
        aday.sort((a, b) => sira[b.rarity] - sira[a.rarity] || b.level - a.level);
        m.ekipman.kusan(aday[0].uid);
      }
      console.log('[Debug] 6 slot kuşanıldı'); return m.ekipman.getTotalStats();
    },
    upgradeEquipment(idVeyaUid) { const e = m.ekipman.envanter().find((x) => x.uid === idVeyaUid || x.id === idVeyaUid); const r = e ? m.ekipman.seviyeVer(e.uid) : null; console.log(r ? `[Debug] ${r.id} seviye ${r.level} ★${r.stars}` : '[Debug] ekipman bulunamadı'); return r; },
    unlockAllCharacters() { m.koleksiyon.karakterler.forEach((x) => m.koleksiyon.unlock(x.id, 0)); console.log('[Debug] tüm karakterler açık'); menudeyse(); },
    giveCosmetic(id) { const ok = m.kozmetik.ver(id); console.log(ok ? `[Debug] kozmetik: ${id}` : `[Debug] kozmetik verilemedi: ${id}`); return ok; },
    unlockAllCosmetics() { Object.keys(m.kozmetik.tanimlar).forEach((id) => m.kozmetik.ver(id)); console.log('[Debug] tüm kozmetikler açık'); },
    unlockAllWeapons() { m.koleksiyon.silahlar.filter((x) => !x.fuzyon).forEach((x) => m.koleksiyon.unlock(x.id, 0)); console.log('[Debug] tüm silahlar açık'); menudeyse(); },
    skipTime(dakika = 30) {
      m.saat.ileriSar(dakika);
      console.log(`[Debug] +${dakika} dk → can ${m.enerji.miktar()}/${m.enerji.maks}`);
      return m.enerji.miktar();
    },
    giveGems(n = 1000) { m.para.addCurrency('gem', n); console.log(`[Debug] +${n} gem → ${m.para.get('gem')}`); return m.para.get('gem'); },
    async simulateIAP(urunId) {
      const s = await services.iap.satinAl(urunId);
      console.log(`[Debug] IAP ${urunId}:`, s);
      menudeyse();
      return s;
    },
    resetStarterPack() { m.starter.debugSifirla(); console.log('[Debug] başlangıç paketi sıfırlandı (72 sa)'); menudeyse(); return m.starter.kalanMs(); },
    skipBattlePassLevels(n = 10) {
      m.battlePass.sezonKontrol();
      const r = m.battlePass.seviyeAtla(n);
      console.log(`[Debug] Battle Pass seviye ${r.once} → ${r.simdi}`);
      return r;
    },
    durum() {
      const d = {
        tarih: new Date(m.saat.simdi()).toLocaleString('tr-TR'),
        seri: m.gunluk.getStreakInfo(),
        gorevler: m.gunlukGorev.getTodaysQuests().map((g) => `${g.name} ${g.progress}/${g.target}${g.completed ? ' ✓' : ''}${g.claimed ? ' (alındı)' : ''}`),
        meydan: (({ ad, ilerleme, hedef, kalanGun, alindi }) => ({ ad, ilerleme: `${ilerleme}/${hedef}`, kalanGun, alindi }))(m.meydan.durum()),
      };
      console.log('[Debug]', d);
      return d;
    },
  };
  console.log('[Debug] komutlar hazır: Debug.skipDay() · Debug.nextWeek() · Debug.resetStreak() · Debug.completeQuest(id) · Debug.setLanguage(kod) · Debug.durum()');
}
