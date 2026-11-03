// Ödüllü reklam teklifleri. Hepsi AdManager.showRewarded() üzerinden çalışır; ödül yalnızca reklam
// sonuna kadar izlenirse verilir. Sonuç nesnesi döner: { izlendi, odul? }
//   level_end_2x_coins : run sonu coin'ini ikiye katlar        → secenek: { coin }
//   revive             : diriliş (ödülü oyun uygular)          → izlendi true ise dirilt
//   daily_chest        : günlük sandık (günde N kez)
//   spin_wheel         : çarkıfelek (günde N kez)             → odul + dilim (çarkta duracağı yer)

// Gelirin bel kemiği: TÜM ödüllü reklam yerleşimleri buradan geçer → tek analytics olayı ('ad_watched', type, run_count)
//   energy_refill : enerji bitince / günlük ekranda +1 enerji (günde N kez)
//   item_unlock   : koleksiyonda kilitli eşyayı reklam ilerlemesiyle açma
export const ODUL = {
  IKI_KAT: 'level_end_2x_coins', DIRIL: 'revive', SANDIK: 'daily_chest', CARK: 'spin_wheel',
  GIRIS_2X: 'login_streak_2x', SERI_KORUMA: 'streak_protect', ENERJI: 'energy_refill', ESYA: 'item_unlock',
};

export class RewardManager {
  constructor({ ads, para, koleksiyon, saat, save, analytics, icerik, runCount = () => 0 }) {
    Object.assign(this, { ads, para, koleksiyon, saat, save, analytics, runCount });
    this.limitler = { ...icerik.limitler, energy_refill: icerik.enerji?.gunlukReklam ?? 5 };
    this.sandik = icerik.sandik;
    this.cark = icerik.cark;
  }

  hazirMi() { return this.ads.isAdReady('rewarded'); }

  // Günlük sınırı olan teklifler için kalan hak
  kalan(tur) {
    const limit = this.limitler[tur];
    if (limit === undefined) return Infinity;
    const k = this.save.oku('meta:odulSayac', {});
    return k.gun === this.saat.gun() ? Math.max(0, limit - (k[tur] ?? 0)) : limit;
  }

  async showRewarded(tur, secenek = {}) {
    if (this.kalan(tur) <= 0) return { izlendi: false, sebep: 'limit' };
    let sonuc = { izlendi: false };
    await this.ads.showRewarded(() => {
      sonuc = { izlendi: true, ...this.#uygula(tur, secenek) };
      this.#say(tur);
    });
    if (sonuc.izlendi) this.analytics.adWatched(tur, this.runCount());
    this.analytics.olay('odullu_teklif', { tur, izlendi: sonuc.izlendi });
    return sonuc;
  }

  #uygula(tur, secenek) {
    if (tur === ODUL.IKI_KAT) { this.para.odulVer({ coin: secenek.coin ?? 0 }); return { odul: { coin: secenek.coin ?? 0 } }; }
    if (tur === ODUL.SANDIK) return { odul: this.#ver(this.#sec(this.sandik).odul) };
    if (tur === ODUL.CARK) {
      const dilim = this.#sec(this.cark);
      return { odul: this.#ver(dilim.odul), dilim: this.cark.indexOf(dilim) };
    }
    if (tur === ODUL.GIRIS_2X) return { odul: this.#ver({ ...secenek.odul, silah: undefined }) }; // silah iki kez verilmez
    if (tur === ODUL.ENERJI) { this.para.odulVer({ enerji: 1 }); return { odul: { enerji: 1 } }; }
    if (tur === ODUL.ESYA) return { acildi: this.koleksiyon.reklamlaIlerlet(secenek.id) };
    return {}; // revive, seri koruma: sonucu çağıran uygular
  }

  #ver(odul) {
    this.para.odulVer(odul);
    if (odul.parca) this.koleksiyon.parcaEkle(this.koleksiyon.parcaHedefi(), odul.parca);
    return odul;
  }

  #sec(liste) {
    let r = Math.random() * liste.reduce((t, x) => t + x.agirlik, 0);
    for (const x of liste) { r -= x.agirlik; if (r <= 0) return x; }
    return liste[liste.length - 1];
  }

  #say(tur) {
    if (this.limitler[tur] === undefined) return;
    const gun = this.saat.gun();
    const k = this.save.oku('meta:odulSayac', {});
    const yeni = k.gun === gun ? k : { gun };
    yeni[tur] = (yeni[tur] ?? 0) + 1;
    this.save.yaz('meta:odulSayac', yeni);
  }
}
