// Para birimleri: coin (yumuşak), gem (sert), energy (EnergyManager'a yönlendirilir).
// coin ve gem SaveManager'daki cüzdanda durur — mağazadan alınan "starter_pack" coin'i de aynı cüzdana gelir.

export const PARA = { COIN: 'coin', GEM: 'gem', ENERJI: 'energy' };

export class CurrencyManager {
  constructor(save, enerji) {
    this.save = save;
    this.enerji = enerji;
    this.dinleyiciler = new Set();
    const c = save.veri.cuzdan;
    c.coin ??= 0;
    c.gem ??= 0;
  }

  get(tur) {
    if (tur === PARA.ENERJI) return this.enerji.miktar();
    return this.save.veri.cuzdan[tur] ?? 0;
  }

  addCurrency(tur, miktar) {
    if (!(miktar > 0)) return;
    if (tur === PARA.ENERJI) this.enerji.ekle(miktar);
    else {
      this.save.veri.cuzdan[tur] = this.get(tur) + Math.floor(miktar);
      this.save.kaydet();
    }
    this.#bildir(tur, miktar);
  }

  spendCurrency(tur, miktar) {
    if (tur === PARA.ENERJI) { const ok = this.enerji.harca(miktar); if (ok) this.#bildir(tur, -miktar); return ok; }
    if (this.get(tur) < miktar) return false;
    this.save.veri.cuzdan[tur] -= miktar;
    this.save.kaydet();
    this.#bildir(tur, -miktar);
    return true;
  }

  // Ödül nesnesini uygular: { coin, gem, enerji } (parça CollectionManager'a ait)
  odulVer(odul = {}) {
    if (odul.coin) this.addCurrency(PARA.COIN, odul.coin);
    if (odul.gem) this.addCurrency(PARA.GEM, odul.gem);
    if (odul.enerji) this.addCurrency(PARA.ENERJI, odul.enerji);
  }

  dinle(f) { this.dinleyiciler.add(f); return () => this.dinleyiciler.delete(f); }
  #bildir(tur, fark) { this.dinleyiciler.forEach((f) => f(tur, fark)); }
}
