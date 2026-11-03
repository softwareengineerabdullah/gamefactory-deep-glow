import { PARA } from './CurrencyManager.js';

// Sandık (gacha): gem ile açılır, ağırlıklı rastgele ödül. Bazen kilitli bir silahı doğrudan açar.
// İlk sandık bedava (FTUE hediyesi). Olasılıklar ekranda gösterilir (mağaza kuralları gereği şeffaflık).
// Ek: 4 sandık (openChest) + pity sayaçları + 10x açma — eski tek sandık API'si (ac, olasiliklar, ucretsizVar) aynen durur.

export class GachaManager {
  constructor(save, para, koleksiyon, ayar) {
    this.save = save;
    this.para = para;
    this.koleksiyon = koleksiyon;
    this.bedel = ayar.bedel;
    this.havuz = ayar.havuz; // [{ odul: {coin|gem|parca|silah}, agirlik }]
    this.sandiklar = ayar.sandiklar ?? {};
    this.rastgele = Math.random;
  }

  ucretsizVar() { return !this.save.oku('meta:gachaIlk', false); }

  olasiliklar() {
    const toplam = this.havuz.reduce((t, x) => t + x.agirlik, 0);
    return this.havuz.map((x) => ({ ...x, yuzde: Math.round((x.agirlik / toplam) * 1000) / 10 }));
  }

  ac() {
    const ucretsiz = this.ucretsizVar();
    if (!ucretsiz && !this.para.spendCurrency(PARA.GEM, this.bedel)) return null;
    if (ucretsiz) this.save.yaz('meta:gachaIlk', true);
    let r = Math.random() * this.havuz.reduce((t, x) => t + x.agirlik, 0);
    let secilen = this.havuz[this.havuz.length - 1];
    for (const x of this.havuz) { r -= x.agirlik; if (r <= 0) { secilen = x; break; } }
    const odul = { ...secilen.odul };
    if (Array.isArray(odul.parca)) odul.parca = araliktan(odul.parca); // [5, 10] → 5..10 arası
    if (Array.isArray(odul.silahParca)) odul.silahParca = araliktan(odul.silahParca);
    if (odul.silah) {
      // Kilitli bir silahı aç; hepsi açıksa gem'e çevir
      const kilitli = this.koleksiyon.kilitliSilahlar();
      if (kilitli.length) { const s = kilitli[Math.floor(Math.random() * kilitli.length)]; this.koleksiyon.unlock(s.id, 0); odul.silah = s.ad; odul.silahId = s.id; }
      else { delete odul.silah; odul.gem = (odul.gem ?? 0) + 50; }
    }
    this.para.odulVer(odul);
    this.ekOdul?.(odul); // meta katmanı: silah parçası vb.
    if (odul.parca) this.koleksiyon.parcaEkle(this.koleksiyon.parcaHedefi(), odul.parca);
    return { odul, ucretsiz };
  }

  // ================================================================ 4 sandık (Common / Rare / Epic / Legendary) + pity
  // ayar.sandiklar: { common: { para: 'coin', bedel, parca, karakter, silah, ekipman, ekipmanNadirlik, pity }, … }
  // Her açılış: sabit karakter parçası + olasılıkla yeni karakter / yeni silah / ekipman.
  // Pity: "nadir ödül" (yeni karakter; Legendary'de efsanevi ekipman) gelmeyen her açılış sayacı artırır;
  //       sayaç eşiğe (10, Legendary 5) ulaşınca o açılışta nadir ödül garanti, sayaç sıfırlanır.
  sandikTanimlari() { return this.sandiklar ?? {}; }

  #pv() { return this.save.oku('meta:gachaPity', {}); }
  pity(tur) {
    const t = this.sandiklar[tur], n = this.#pv()[tur] ?? 0;
    return { sayac: n, esik: t.pity, kalan: t.pity - n };
  }
  pitySifirla() { this.save.yaz('meta:gachaPity', {}); }

  bedelHesapla(tur, adet = 1) { const t = this.sandiklar[tur]; return { para: t.para, miktar: t.bedel * adet }; }

  // → { basarili, sebep?, tur, adet, acilislar: [{ oduller: [...], pity }], ozet }
  //   ödül: { tur: 'parca' | 'karakter' | 'silah' | 'ekipman' | 'silahParca' | 'yildizParca', id?, ad?, miktar?, nadirlik, yeni }
  openChest(tur, adet = 1, { ucretsiz = false } = {}) {
    const t = this.sandiklar?.[tur];
    if (!t) return { basarili: false, sebep: 'tur' };
    const b = this.bedelHesapla(tur, adet);
    if (!ucretsiz && !this.para.spendCurrency(b.para === 'coin' ? PARA.COIN : PARA.GEM, b.miktar)) return { basarili: false, sebep: 'para', gerekli: b };
    const acilislar = [];
    for (let i = 0; i < adet; i++) acilislar.push(this.#tekAc(tur, t));
    const ozet = acilislar.flatMap((a) => a.oduller).map((o) => `${o.tur}:${o.id ?? o.miktar}`).join(',');
    this.analytics?.olay('gacha_opened', { type: tur, count: adet, rewards: ozet });
    return { basarili: true, tur, adet, acilislar, ozet };
  }

  #tekAc(tur, t) {
    const pv = this.#pv(), sayac = (pv[tur] ?? 0) + 1;
    const garanti = sayac >= t.pity;
    const r = () => this.rastgele();
    const oduller = [];
    oduller.push(this.#parcaVer(t.parca));
    let nadir = false;
    // yeni karakter (Legendary: garantili; diğerlerinde pity garantisi)
    if (r() < t.karakter || (garanti && tur !== 'legendary')) {
      const o = this.#karakterVer(t.nadirlik);
      if (o && garanti && tur !== 'legendary') o.garanti = true;
      if (o) { oduller.push(o); if (o.tur === 'karakter') nadir = true; }
    }
    if (r() < t.silah) { const o = this.#silahVer(); if (o) oduller.push(o); }
    // ekipman (Legendary pity: efsanevi ekipman garantili)
    const ekGaranti = garanti && tur === 'legendary';
    if (t.ekipman > 0 && (ekGaranti || r() < t.ekipman)) {
      const o = this.#ekipmanVer(t.ekipmanNadirlik);
      if (o && ekGaranti) o.garanti = true;
      if (o) { oduller.push(o); if (tur === 'legendary') nadir = true; }
    }
    if (tur === 'legendary' && !ekGaranti) nadir = oduller.some((o) => o.tur === 'ekipman');
    const pityTetik = garanti;
    pv[tur] = nadir || garanti ? 0 : sayac;
    this.save.yaz('meta:gachaPity', pv);
    if (pityTetik) this.analytics?.olay('gacha_pity_triggered', { type: tur, after: sayac });
    return { oduller, pity: pityTetik };
  }

  #parcaVer(n) {
    const hedef = this.koleksiyon.parcaHedefi?.();
    if (hedef) { this.koleksiyon.parcaEkle(hedef, n); const acildi = this.koleksiyon.acikMi(hedef); return { tur: 'parca', id: hedef, miktar: n, nadirlik: 'common', yeni: acildi, acildi }; } // parçalar tamamlanınca karakter açılır
    const id = this.karakter?.seciliId?.();
    this.karakter?.addStarPiece?.(id, n); // bütün karakterler açıksa seçili karakterin yıldız parçası
    return { tur: 'yildizParca', id, miktar: n, nadirlik: 'common', yeni: false };
  }

  #karakterVer() {
    const kilitli = this.koleksiyon.karakterler.filter((k) => !this.koleksiyon.acikMi(k.id));
    if (!kilitli.length) { // hepsi açık → rastgele karaktere 10 yıldız parçası
      const acik = this.koleksiyon.karakterler;
      const k = acik[Math.floor(this.rastgele() * acik.length)];
      this.karakter?.addStarPiece?.(k.id, 10);
      return { tur: 'yildizParca', id: k.id, ad: k.ad, miktar: 10, nadirlik: k.nadirlik ?? 'rare', yeni: false };
    }
    const k = kilitli[Math.floor(this.rastgele() * kilitli.length)];
    this.koleksiyon.unlock(k.id, 0);
    return { tur: 'karakter', id: k.id, ad: k.ad, nadirlik: k.nadirlik ?? 'rare', yeni: true };
  }

  #silahVer() {
    const kilitli = this.koleksiyon.kilitliSilahlar();
    if (!kilitli.length) { const id = this.silahParcaVer?.(10); return { tur: 'silahParca', id, miktar: 10, nadirlik: 'rare', yeni: false }; }
    const s = kilitli[Math.floor(this.rastgele() * kilitli.length)];
    this.koleksiyon.unlock(s.id, 0);
    return { tur: 'silah', id: s.id, ad: s.ad, nadirlik: s.nadirlik ?? 'common', yeni: true };
  }

  #ekipmanVer(nadirlik) {
    const once = new Set((this.ekipman?.envanter() ?? []).map((e) => e.id));
    const e = this.ekipman?.rastgeleVer(nadirlik);
    return e ? { tur: 'ekipman', id: e.id, ad: e.ad, slot: e.slot, nadirlik: e.rarity, yeni: !once.has(e.id) } : null;
  }
}

function araliktan([a, b]) { return a + Math.floor(Math.random() * (b - a + 1)); }
