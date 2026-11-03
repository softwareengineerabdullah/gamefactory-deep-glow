import { DailyRewardManager } from './DailyRewardManager.js';

// 7 günlük giriş serisi — DailyRewardManager'ı genişletir (aynı API: durum(), al()), ödül mantığını tekrar yazmaz.
// Fark: ödül girişte OTOMATİK alınır ve menüde popup olarak gösterilir.
//   Dün girdiyse        → serinin sonraki günü
//   1 gün kaçırdıysa    → "seri koruma" teklifi (reklam izle, seriyi kurtar — günde 1 kez); izlemezse seri sıfırlanır
//   2+ gün kaçırdıysa   → seri sıfırlanır (acımasız ama etkili)
// 7. gün: 500 coin + 5 gem + kilitli rastgele bir "rare" silah. Sonra seri 1. güne döner.
// Kayıt: save.veri.retention.login_streak (son alınan gün 1-7) + son_odul_gunu.

export class LoginStreakManager extends DailyRewardManager {
  constructor(save, para, koleksiyon, saat, oduller, analytics) {
    super(save, para, koleksiyon, saat, oduller);
    this.analytics = analytics;
  }

  #r() { return this.save.veri.retention; }

  // Bugün için ne yapılmalı? null (zaten alındı) | { tur: 'seri' } | { tur: 'koruma' }
  girisKontrol() {
    const r = this.#r();
    const bugun = this.saat.gun();
    if (r.son_odul_gunu === bugun) return null;
    const fark = r.son_odul_gunu ? this.saat.gunFarki(r.son_odul_gunu, bugun) : null;
    if (fark === 2 && r.login_streak > 0 && r.koruma_teklif_gunu !== bugun) {
      r.koruma_teklif_gunu = bugun;
      this.save.kaydet();
      return { tur: 'koruma', kacan: 1, seri: r.login_streak };
    }
    if (fark !== null && fark > 1) { r.seri_bozuldu = true; r.login_streak = 0; }
    return { tur: 'seri' };
  }

  // Seri korumayı uygula (reklam izlendi): kaçan gün sayılmaz, seri devam eder
  korumaUygula() { this.#r().seri_korundu_gunu = this.saat.gun(); this.save.kaydet(); }
  // Koruma reddedildi: seri sıfırlanır
  korumaReddet() { const r = this.#r(); r.login_streak = 0; r.seri_bozuldu = true; this.save.kaydet(); }

  // Bugünün ödülünü verir: { gun (1-7), odul }
  al() {
    const r = this.#r();
    const bugun = this.saat.gun();
    if (r.son_odul_gunu === bugun) return null;
    const gun = (r.login_streak % this.oduller.length) + 1;
    const odul = { ...this.oduller[gun - 1] };
    this.para.odulVer(odul);
    if (odul.parca) this.koleksiyon.parcaEkle(this.koleksiyon.parcaHedefi(), odul.parca);
    if (odul.silah) {
      // "rare" silah: kilitli nadir silahlardan biri; hepsi açıksa gem'e çevrilir
      const secilen = this.koleksiyon.rareSilahAday();
      if (secilen) { this.koleksiyon.unlock(secilen.id, 0); odul.silah = secilen.ad; odul.silahId = secilen.id; }
      else { delete odul.silah; odul.gem = (odul.gem ?? 0) + 25; }
    }
    r.login_streak = gun;
    r.son_odul_gunu = bugun;
    r.seri_bozuldu = false;
    this.save.kaydet();
    this.analytics.loginStreakDay(gun);
    return { gun, odul };
  }

  getStreakInfo() {
    const r = this.#r();
    const sonraki = r.login_streak % this.oduller.length;
    return {
      currentDay: r.login_streak,
      nextReward: this.oduller[sonraki],
      streakProtected: r.seri_korundu_gunu === this.saat.gun(),
    };
  }

  // GunlukScene uyumluluğu (DailyRewardManager.durum ile aynı şekil)
  durum() {
    const r = this.#r();
    const alindi = r.son_odul_gunu === this.saat.gun();
    return {
      alinabilir: !alindi,
      gun: alindi ? r.login_streak - 1 : r.login_streak % this.oduller.length,
      seriBozuldu: Boolean(r.seri_bozuldu),
      liste: this.oduller,
    };
  }

  debugSifirla() { const r = this.#r(); r.login_streak = 0; r.son_odul_gunu = null; r.seri_bozuldu = false; r.koruma_teklif_gunu = null; this.save.kaydet(); }
}
