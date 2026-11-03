// Geri dönüş bildirimleri — STUB. Şimdilik yalnızca konsola yazar; yapı gerçek eklentiye hazır.
// Gerçek entegrasyon: npm i @capacitor/local-notifications → #platformaPlanla / #platformdanIptal içinde
//   LocalNotifications.schedule({ notifications: [{ id, title, body, schedule: { at: new Date(zaman) } }] })
// iOS'ta ilk planlamadan önce LocalNotifications.requestPermissions() çağrılır.
//
// Planlanan bildirimler (oyun arka plana alınınca ve menüye girince yeniden hesaplanır):
//   enerji_doldu      — can (enerji) tam dolduğu an
//   gunluk_hazir      — yarın 10:00 (günlük ödül + yeni görevler)
//   haftalik_son_gun  — meydan okuma bitmeden 24 saat önce (tamamlanmadıysa)

import { t, tAd } from '../i18n/I18nManager.js';

const NO = { enerji_doldu: 1, gunluk_hazir: 2, haftalik_son_gun: 3 };

export class NotificationManager {
  constructor(saat) {
    this.saat = saat;
    this.planli = {};
  }

  planla(ad, zaman, baslik, metin) {
    if (!(zaman > this.saat.simdi())) return this.iptal(ad);
    if (this.planli[ad] && Math.abs(this.planli[ad].zaman - zaman) < 60_000) return; // aynı bildirim zaten planlı
    this.planli[ad] = { zaman, baslik, metin };
    console.log(`[Bildirim] planlandı: ${ad} → ${new Date(zaman).toLocaleString('tr-TR')} · "${baslik}"`);
    this.#platformaPlanla(NO[ad], zaman, baslik, metin);
  }

  iptal(ad) {
    if (!this.planli[ad]) return;
    delete this.planli[ad];
    this.#platformdanIptal(NO[ad]);
  }

  // Meta durumuna göre tüm bildirimleri yeniden hesaplar
  guncelle(meta, acikMi) {
    const simdi = this.saat.simdi();
    if (acikMi('enerji')) {
      const e = meta.enerji, eksik = e.maks - e.miktar();
      if (eksik > 0) this.planla('enerji_doldu', simdi + e.sonrakiMs() + (eksik - 1) * e.dolumMs, t('energy.filled'), t('notif.livesBody'));
      else this.iptal('enerji_doldu');
    }
    if (acikMi('gunluk')) {
      const yarin = new Date(simdi); yarin.setDate(yarin.getDate() + 1); yarin.setHours(10, 0, 0, 0);
      const s = meta.gunluk.getStreakInfo();
      this.planla('gunluk_hazir', yarin.getTime(), t('notif.dailyTitle'), t('notif.dailyBody', { n: s.currentDay + 1 > 7 ? 1 : s.currentDay + 1 }));
    }
    if (acikMi('haftalik')) {
      const d = meta.meydan.durum();
      if (!d.alindi && !d.tamam) this.planla('haftalik_son_gun', simdi + d.kalanMs - 24 * 3600 * 1000, t('notif.weeklyTitle'), t('notif.weeklyBody', { name: tAd('weekly', d.id, d.ad) }));
      else this.iptal('haftalik_son_gun');
    }
  }

  #platformaPlanla() { /* @capacitor/local-notifications bağlanınca */ }
  #platformdanIptal() { /* @capacitor/local-notifications bağlanınca */ }
}
