import { IAPManager, TABAN_FIYAT_TRY } from '../IAPManager.js';

// Gem mağazası ("değer paketleri"). Paket içerikleri burada; TL taban fiyatları IAPManager.TABAN_FIYAT_TRY'de
// (8 ürünün tek fiyat tablosu, web mock da onu kullanır). Ekranda gösterilen fiyat her zaman mağazadan gelir.
//   paketler()                → [{ id, gem, bonus, toplam, tabanTRY, rozet }]
//   degerKarsilastirma(id)    → { ayriAyri: "₺122,47", simdi: "₺89,99" } | null
//   purchaseGems(id)          → Promise<{ basarili, sebep, gem }>  (IAPManager.satinAl)
// Rozetler otomatik: "En popüler" = POPULER_PAKET, "En iyi değer" = TL başına en çok gem veren paket.
// "Ayrı ayrı" tutarı uydurulmaz: paketin gem miktarı, en küçük paketin (100 gem) mağaza birim fiyatıyla çarpılır.
// Teslim: IAPManager kancası → onPurchaseSuccess(id) → CurrencyManager.addCurrency('gem', toplam)

export const GEM_PAKETLERI = [
  { id: 'gems_100', gem: 100, bonus: 0 },
  { id: 'gems_300', gem: 300, bonus: 50 },
  { id: 'gems_700', gem: 700, bonus: 150 },
  { id: 'gems_1500', gem: 1500, bonus: 400 },
  { id: 'gems_3500', gem: 3500, bonus: 1000 },
];
export const POPULER_PAKET = 'gems_300';

export class GemShopManager {
  constructor({ iap, para, analytics, paketler = GEM_PAKETLERI, populer = POPULER_PAKET }) {
    Object.assign(this, { iap, para, analytics });
    const liste = paketler.map((p) => ({ ...p, toplam: p.gem + (p.bonus ?? 0), tabanTRY: TABAN_FIYAT_TRY[p.id] }));
    const enIyi = liste.reduce((a, p) => (p.toplam / p.tabanTRY > a.toplam / a.tabanTRY ? p : a), liste[0]);
    this.liste = liste.map((p) => ({ ...p, rozet: p.id === populer ? 'popular' : p.id === enIyi.id ? 'bestValue' : null }));
    this.birimPaket = [...this.liste].sort((a, b) => a.gem - b.gem)[0];
    this.sonEklenen = 0;
  }

  paketler() { return this.liste; }
  paket(id) { return this.liste.find((p) => p.id === id); }

  // 1 gem'in mağaza birim fiyatı (en küçük paketten) — başka ürünlerin "değer"i de bununla hesaplanır
  async gemBirimFiyati() {
    const b = await this.iap.getPriceInfo(this.birimPaket.id);
    return { ...b, gemBasina: b.tutar / this.birimPaket.toplam };
  }

  async degerKarsilastirma(id) {
    const p = this.paket(id);
    if (!p || p.id === this.birimPaket.id) return null;
    const [birim, fiyat] = await Promise.all([this.gemBirimFiyati(), this.iap.getPriceInfo(id)]);
    if (birim.paraBirimi !== fiyat.paraBirimi || !(birim.tutar > 0) || !(fiyat.tutar > 0)) return null;
    const ayriAyri = birim.gemBasina * p.toplam;
    if (ayriAyri <= fiyat.tutar * 1.02) return null; // anlamlı fark yoksa gösterme
    return { ayriAyri: IAPManager.bicimle(ayriAyri, birim), simdi: fiyat.metin, tasarrufYuzde: Math.floor((1 - fiyat.tutar / ayriAyri) * 100) };
  }

  async purchaseGems(id) {
    const p = this.paket(id);
    if (!p) throw new Error(`Bilinmeyen gem paketi: ${id}`);
    const sonuc = await this.iap.satinAl(id);
    return { ...sonuc, gem: sonuc.basarili ? p.toplam : 0 };
  }

  // IAPManager teslim kancası (gems_*)
  onPurchaseSuccess(id) {
    const p = this.paket(id);
    if (!p) return;
    this.para.addCurrency('gem', p.toplam);
    this.sonEklenen = p.toplam;
    this.analytics.olay('gems_purchased', { pack_id: id, amount: p.toplam });
  }
}
