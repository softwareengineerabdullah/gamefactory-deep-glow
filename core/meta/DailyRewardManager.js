// Günlük giriş ödülü: her takvim günü bir kez alınır. 7 günlük seri; 7. gün büyük ödül, sonra baştan.
// Bir gün kaçırılırsa seri 1. güne döner.

export class DailyRewardManager {
  constructor(save, para, koleksiyon, saat, oduller) {
    this.save = save;
    this.para = para;
    this.koleksiyon = koleksiyon;
    this.saat = saat;
    this.oduller = oduller;
  }

  #veri() { return this.save.oku('meta:gunluk', { sonGun: null, siradaki: 0 }); }

  durum() {
    const v = this.#veri();
    const bugun = this.saat.gun();
    const alindi = v.sonGun === bugun;
    const kacti = v.sonGun && !alindi && this.saat.gunFarki(v.sonGun, bugun) > 1;
    const siradaki = kacti ? 0 : v.siradaki;
    return {
      alinabilir: !alindi,
      gun: alindi ? (v.siradaki + this.oduller.length - 1) % this.oduller.length : siradaki, // vurgulanacak gün (0-6)
      seriBozuldu: Boolean(kacti && v.siradaki > 0),
      liste: this.oduller,
    };
  }

  al() {
    const d = this.durum();
    if (!d.alinabilir) return null;
    const odul = this.oduller[d.gun];
    this.para.odulVer(odul);
    if (odul.parca) this.koleksiyon.parcaEkle(this.koleksiyon.parcaHedefi(), odul.parca);
    this.save.yaz('meta:gunluk', { sonGun: this.saat.gun(), siradaki: (d.gun + 1) % this.oduller.length });
    return { gun: d.gun, odul };
  }
}
