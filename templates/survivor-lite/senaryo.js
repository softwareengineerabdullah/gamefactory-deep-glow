// İlk 6 run'ın senaryosu (FTUE). Her run'da oyuncu yeni bir şey keşfeder.
// Anahtar: run numarası (run_count, run başında artar). 7. run'dan itibaren normal bölge ayarları kullanılır.
// Hangi menü sistemlerinin açılacağı burada DEĞİL, core/FirstTimeUserExperience.js'te.
//
// Alanlar:
//   sure        : run süresi (sn) — son boss bu anda gelir     bosslar     : boss zamanları (sn), son boss ölünce run biter
//   carpan      : düşman canı/hasarı çarpanı                   hizCarpan   : düşman hızı çarpanı
//   uretimCarpan: düşman doğma sıklığı çarpanı                 dalga       : 40 sn'lik çember dalgaları açık mı
//   bossCan     : boss canı çarpanı · bossBoyut: boyut çarpanı
//   olumsuz     : can azalmaz (tutorial)                       zorlaBitirSn: bu saniyede boss ölmediyse zorla bitir
//   xpKapali    : XP/kart yok                                  coinKapali  : yerde coin düşmez
//   ilkKartSn   : ilk seviye atlama bu saniyede (öncesinde kart çıkmaz) · ilkKartlar: o ilk seçimin kartları
//   bumerangKarti: ilk kart seçiminde "Yeni Silah: Bumerang" garanti
//   kusatmaSn   : bu saniyede oyuncunun etrafını saran büyük dalga (Run 3 — ilk ölüm anı)
//   odul        : sabit run ödülü (hesaplanan yerine) · baslik: run sonu başlığı (i18n anahtarı)

export const SENARYOLAR = {
  1: {
    ad: 'Sadece Hayatta Kal', sure: 60, bosslar: [60], carpan: 0.6, hizCarpan: 0.55, uretimCarpan: 0.6, dalga: false,
    bossCan: 0.22, bossBoyut: 0.7, olumsuz: true, zorlaBitirSn: 95, xpKapali: true, coinKapali: true,
    odul: { coin: 100 }, baslik: 'reward.congrats', tutorial: true,
  },
  2: {
    ad: 'İlk Yükseltme', sure: 150, bosslar: [150], carpan: 0.85, hizCarpan: 0.8, uretimCarpan: 0.85, dalga: false,
    bossCan: 0.4, ilkKartSn: 90, ilkKartlar: ['hasar', 'atesHizi', 'can'], odul: { coin: 150 }, baslik: 'btn.great',
  },
  3: {
    ad: 'İlk Ölüm + Diriliş', sure: 180, bosslar: [180], carpan: 1.6, hizCarpan: 1.1, uretimCarpan: 1.4, dalga: true,
    bossCan: 0.6, kusatmaSn: 105, odul: { coin: 200 }, baslik: 'run.survived',
  },
  4: {
    ad: 'İlk Silah', sure: 240, bosslar: [120, 240], carpan: 0.95, hizCarpan: 1, uretimCarpan: 0.9, dalga: true,
    bossCan: 0.5, bumerangKarti: true,
  },
  5: { ad: 'Enerji', sure: 180, bosslar: [180], carpan: 1.0, hizCarpan: 1, uretimCarpan: 0.95, dalga: true, bossCan: 0.7 },
  6: { ad: 'Görevler', sure: 180, bosslar: [180], carpan: 1.1, hizCarpan: 1, uretimCarpan: 1, dalga: true, bossCan: 0.8 },
};

export const senaryo = (runNo) => SENARYOLAR[runNo] ?? null;
export const TUTORIAL_KEY = 'survivor-lite:tutorial';

// 7. run'dan sonra da yumuşak geçiş: run 7'de %80 zorluk, her run +%4, run 12'de tam zorluk.
export const yumusakCarpan = (runNo) => (runNo >= 7 && runNo < 12 ? 0.8 + (runNo - 7) * 0.04 : 1);
