// Meta katmanının ortak saati. Enerji dolumu, günlük ödül ve günlük sınırlar buradan okur;
// geliştirirken zamanı ileri sarmak için: gf.meta.saat.ileriSar(30)  (dakika)

const GUN_MS = 24 * 60 * 60 * 1000;

export class Saat {
  constructor(save) {
    this.save = save;
    this.kayma = import.meta.env.DEV ? save.oku('meta:saatKayma', 0) : 0;
  }

  simdi() { return Date.now() + this.kayma; }

  // Yerel takvim günü: "2026-10-23"
  gun(zaman = this.simdi()) {
    const d = new Date(zaman);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // İki takvim günü arasındaki gün farkı
  gunFarki(a, b) {
    const t = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
    return Math.round((t(b) - t(a)) / GUN_MS);
  }

  ileriSar(dakika) {
    if (!import.meta.env.DEV) return;
    this.kayma += dakika * 60 * 1000;
    this.save.yaz('meta:saatKayma', this.kayma);
    console.log(`[Meta] saat ${dakika} dk ileri sarıldı → ${new Date(this.simdi()).toLocaleString('tr-TR')}`);
  }
}
