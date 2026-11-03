import { IAPManager, TABAN_FIYAT_TRY } from '../IAPManager.js';

// Başlangıç paketi: ilk açılıştan (first_launch_date) itibaren 72 saat görünür, yalnızca 1 kez alınabilir.
// İçerik (varsayilan.js → starterPaket): 500 coin + 10 gem + 1 rare silah + 3 gün 2x coin.
//   gorunurMu() · kalanMs() · popupGerekli(runCount) · purchaseStarterPack() · coinCarpani()
// Teslim IAPManager kancasıyla gelir (onPurchaseSuccess) — uygulama kapanıp açılınca gelen onay da aynı yoldan.
// "Değer" uydurulmaz: içeriğin gem karşılığı (rare silah = koleksiyondaki gem bedeli) en küçük gem paketinin
// mağaza birim fiyatıyla hesaplanır (coin ve 2x coin değer sayılmaz) → degerBilgisi().

const SAAT_MS = 60 * 60 * 1000;
const GUN_MS = 24 * SAAT_MS;

export class StarterPackManager {
  constructor({ save, para, koleksiyon, saat, iap, analytics, ayar }) {
    Object.assign(this, { save, para, koleksiyon, saat, iap, analytics, ayar });
    const v = this.#v();
    if (!v.first_launch_date) {
      // FTUE'nin ilk açılış zamanı varsa o (eski oyuncular), yoksa şimdi
      v.first_launch_date = save.oku('ftue', {}).ilkAcilis || saat.simdi();
      this.#yaz(v);
    }
  }

  #v() { return this.save.oku('meta:starter', { first_launch_date: 0, gosterildi: false, alindi: false, coin2xBitis: 0 }); }
  #yaz(v) { this.save.yaz('meta:starter', v); }

  kalanMs() { return Math.max(0, this.#v().first_launch_date + this.ayar.sureSaat * SAAT_MS - this.saat.simdi()); }
  alindiMi() { return this.#v().alindi; }
  gorunurMu() { return !this.iap.kapali && !this.alindiMi() && this.kalanMs() > 0; }
  // İlk run (tutorial) bitmeden satış penceresi açılmaz; sonra 72 saat içinde bir kez
  popupGerekli(runCount) { return this.gorunurMu() && !this.#v().gosterildi && runCount >= 1; }
  gosterildi() {
    const v = this.#v(); v.gosterildi = true; this.#yaz(v);
    this.analytics.olay('starter_pack_shown', { kalan_saat: Math.round(this.kalanMs() / SAAT_MS) });
  }

  // Rare silah: kilitli silahlardan en değerlisi (eşitse rastgele); hepsi açıksa yerine 25 gem
  #rareAday() { return this.koleksiyon.rareSilahAday(); }

  icerik() {
    const aday = this.#rareAday();
    return { ...this.ayar.odul, silah: aday ? aday.ad : null, silahId: aday?.id ?? null, silahYerineGem: aday ? 0 : 25, coin2xGun: this.ayar.coin2xGun };
  }

  // Paketin değeri: içindeki gem + rare silahın koleksiyondaki gem bedeli, 100 gem paketinin mağaza birim
  // fiyatıyla (coin ve 2x coin değer sayılmaz). → { deger: "₺178,45", simdi: "₺79,99" } | null
  async degerBilgisi(gemShop) {
    const aday = this.#rareAday();
    const gem = (this.ayar.odul.gem ?? 0) + (aday ? aday.bedel : 25);
    const [birim, fiyat] = await Promise.all([gemShop.gemBirimFiyati(), this.iap.getPriceInfo('starter_pack')]);
    if (birim.paraBirimi !== fiyat.paraBirimi) return null;
    const deger = gem * birim.gemBasina;
    if (deger <= fiyat.tutar * 1.1) return null;
    return { deger: IAPManager.bicimle(deger, birim), simdi: fiyat.metin, gem };
  }

  // (eski) Gerçek değere göre indirim yüzdesi; anlamlı değilse null
  indirimYuzde() {
    const aday = this.#rareAday();
    const gem = (this.ayar.odul.gem ?? 0) + (aday ? aday.bedel : 25);
    const gemTl = TABAN_FIYAT_TRY.gems_100 / 100;
    const deger = gem * gemTl;
    const yuzde = Math.floor((1 - TABAN_FIYAT_TRY.starter_pack / deger) * 100);
    return yuzde >= 10 ? yuzde : null;
  }

  async purchaseStarterPack() {
    if (this.alindiMi()) return true;
    if (!this.gorunurMu()) return false;
    return this.iap.purchase('starter_pack');
  }

  // IAPManager teslim kancası (starter_pack)
  onPurchaseSuccess() {
    const v = this.#v();
    if (v.alindi) return;
    const odul = { ...this.ayar.odul };
    const aday = this.#rareAday();
    if (aday) { this.koleksiyon.unlock(aday.id, 0); odul.silah = aday.ad; odul.silahId = aday.id; }
    else odul.gem = (odul.gem ?? 0) + 25;
    this.para.odulVer(odul);
    v.alindi = true;
    v.coin2xBitis = this.saat.simdi() + this.ayar.coin2xGun * GUN_MS;
    this.#yaz(v);
    this.sonOdul = odul;
    this.analytics.olay('starter_pack_purchased', { silah: aday?.id ?? null });
  }

  // Run sonu coin çarpanı: paket alındıktan sonra 3 gün 2x
  coinCarpani() { return this.saat.simdi() < this.#v().coin2xBitis ? 2 : 1; }
  coin2xKalanMs() { return Math.max(0, this.#v().coin2xBitis - this.saat.simdi()); }

  debugSifirla() { this.#yaz({ first_launch_date: this.saat.simdi(), gosterildi: false, alindi: false, coin2xBitis: 0 }); }
}
