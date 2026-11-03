// Ortak (kalıcı) yükseltmeler — UpgradeManager. deger = seviye × artis. yuzde: true → etki yüzde olarak yazılır.
// Maliyet: taban × carpan^seviye → yeni 12 yükseltme 100, 200, 400, 800 … coin (10 seviye)
const kademe = (artis, yuzde = true) => ({ artis, taban: 100, carpan: 2, maks: 10, yuzde });

export const YUKSELTMELER = {
  damage: { ad: 'Hasar', aciklama: 'Seviye başına +5 hasar', artis: 5, taban: 100, carpan: 1.5, maks: 10 },
  max_hp: { ad: 'Sağlık', aciklama: 'Seviye başına +10 maksimum sağlık', artis: 10, taban: 80, carpan: 1.5, maks: 10 },
  start_bonus: { ad: 'Başlangıç Kartı', aciklama: 'Run başında seviye başına +1 kart', artis: 1, taban: 300, carpan: 2.2, maks: 3 },
  krit_sans: { ad: 'Kritik Şans', aciklama: 'Seviye başına +%2 kritik şansı', ...kademe(2) },
  krit_hasar: { ad: 'Kritik Hasar', aciklama: 'Seviye başına +%10 kritik hasarı', ...kademe(10) },
  hareket_hizi: { ad: 'Hareket Hızı', aciklama: 'Seviye başına +%3 hareket hızı', ...kademe(3) },
  xp_kazanim: { ad: 'XP Kazanımı', aciklama: 'Seviye başına +%5 XP', ...kademe(5) },
  coin_kazanim: { ad: 'Coin Kazanımı', aciklama: 'Seviye başına +%5 coin', ...kademe(5) },
  baslangic_cani: { ad: 'Başlangıç Canı', aciklama: 'Run başında seviye başına +10 ek sağlık (kalkan)', ...kademe(10, false) },
  baslangic_silah: { ad: 'Başlangıç Silah Seviyesi', aciklama: 'Silahların run\'a seviye başına +1 seviyeyle başlar', ...kademe(1, false) },
  ates_hizi: { ad: 'Ateş Hızı', aciklama: 'Seviye başına +%5 ateş hızı', ...kademe(5) },
  mermi_hizi: { ad: 'Mermi Hızı', aciklama: 'Seviye başına +%10 mermi hızı', ...kademe(10) },
  menzil: { ad: 'Menzil', aciklama: 'Seviye başına +%5 menzil', ...kademe(5) },
  sans: { ad: 'Şans', aciklama: 'Seviye başına +%5 düşme oranı', ...kademe(5) },
  altin_sans: { ad: 'Altın Şansı', aciklama: 'Seviye başına +%10 boss ganimeti', ...kademe(10) },
};
