// Kozmetikler: envanter + kategori başına kuşanma. Oyunda nasıl görüneceğine template karar verir.
// Kategoriler: aura (karakter tonu / ışık) · skin (karakter rengi) · silahIzi (mermi izi) · ayakIzi · zafer (kazanma efekti)
// Tanım: { ad, kategori, nadirlik, kosul, renk?, aura?, … }
//   kosul: { tur: 'meydan' } · { tur: 'battlepass', seviye, serit } · { tur: 'bolum', bolum, yildiz } · { tur: 'yildiz', toplam } · { tur: 'gacha' }
// Eski API korunur: sahipMi · sahipOlunanlar · ver · sec · secili (aura kategorisi)
//   envanter() · kusan(id) · cikar(kategori) · giyili(kategori) · yildizKontrol(toplamYildiz) · gachaAday()

export const KOZMETIK_KATEGORILERI = ['aura', 'skin', 'silahIzi', 'ayakIzi', 'zafer'];

export class CosmeticManager {
  constructor(save, tanimlar) {
    this.save = save;
    this.tanimlar = tanimlar;
  }

  #v() { return { sahip: [], secili: null, giyili: {}, ...this.save.oku('meta:kozmetik', {}) }; }
  #yaz(v) { this.save.yaz('meta:kozmetik', v); }
  kategori(id) { return this.tanimlar[id]?.kategori ?? 'aura'; }

  sahipMi(id) { return this.#v().sahip.includes(id); }
  sahipOlunanlar() { return this.#v().sahip.filter((id) => this.tanimlar[id]).map((id) => ({ id, ...this.tanimlar[id] })); }

  // Tüm kozmetikler: sahip olunan + kilitli (açılma koşuluyla)
  envanter(kategori = null) {
    const v = this.#v();
    return Object.entries(this.tanimlar)
      .filter(([id]) => !kategori || this.kategori(id) === kategori)
      .map(([id, t]) => ({ id, ...t, kategori: this.kategori(id), sahip: v.sahip.includes(id), giyili: this.giyili(this.kategori(id))?.id === id }));
  }

  ver(id) {
    const v = this.#v();
    if (!this.tanimlar[id] || v.sahip.includes(id)) return false;
    v.sahip.push(id);
    this.#yaz(v);
    this.kusan(id); // yeni kazanılan hemen giyilir
    return true;
  }

  kusan(id) {
    const v = this.#v();
    if (!v.sahip.includes(id)) return false;
    const k = this.kategori(id);
    if (k === 'aura') v.secili = id; else v.giyili = { ...v.giyili, [k]: id };
    this.#yaz(v);
    return true;
  }

  cikar(kategori) {
    const v = this.#v();
    if (kategori === 'aura') v.secili = null; else v.giyili = { ...v.giyili, [kategori]: null };
    this.#yaz(v);
  }

  giyili(kategori) {
    const v = this.#v();
    const id = kategori === 'aura' ? v.secili : v.giyili?.[kategori];
    return id && this.tanimlar[id] ? { id, ...this.tanimlar[id] } : null;
  }

  // Eski API: aura kategorisinde seç / çıkar
  sec(id) {
    if (id === null) { this.cikar('aura'); return true; }
    return this.kusan(id);
  }

  secili() { return this.giyili('aura'); }

  // Harita toplam yıldızıyla açılan kozmetikler → yeni verilenlerin listesi
  yildizKontrol(toplamYildiz) {
    const verilen = [];
    for (const [id, t] of Object.entries(this.tanimlar)) {
      if (t.kosul?.tur === 'yildiz' && toplamYildiz >= t.kosul.toplam && this.ver(id)) verilen.push(id);
    }
    return verilen;
  }

  // Sandıktan çıkabilecek, henüz sahip olunmayan kozmetiklerden biri
  gachaAday() {
    const v = this.#v();
    const aday = Object.keys(this.tanimlar).filter((id) => this.tanimlar[id].kosul?.tur === 'gacha' && !v.sahip.includes(id));
    return aday.length ? aday[Math.floor(Math.random() * aday.length)] : null;
  }
}
