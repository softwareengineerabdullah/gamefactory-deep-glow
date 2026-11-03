import { PARA } from './CurrencyManager.js';
import { EventBus } from '../EventBus.js';

// Koleksiyon: karakterler ve silahlar. Gem ile açılır; karakterler parça toplayarak da açılabilir.
// Başlangıçta bedeli 0 olan (1 karakter + 1 silah) açıktır.

export class CollectionManager {
  constructor(save, para, icerik) {
    this.save = save;
    this.para = para;
    this.karakterler = icerik.karakterler;
    this.silahlar = icerik.silahlar;
    this.parcaGerekli = icerik.parcaGerekli;
  }

  #durum() {
    const varsayilan = {
      acik: [...this.karakterler, ...this.silahlar].filter((x) => x.bedel === 0).map((x) => x.id),
      parca: {},
      secili: { karakter: this.karakterler[0].id, silah: this.silahlar[0].id },
    };
    return this.save.oku('meta:koleksiyon', null) ?? varsayilan;
  }
  #yaz(d) { this.save.yaz('meta:koleksiyon', d); }

  tanim(id) { return [...this.karakterler, ...this.silahlar].find((x) => x.id === id); }
  tur(id) { return this.karakterler.some((k) => k.id === id) ? 'karakter' : 'silah'; }
  acikMi(id) { return this.#durum().acik.includes(id); }

  getUnlocked() { return [...this.#durum().acik]; }
  acikKarakterler() { return this.karakterler.filter((k) => this.acikMi(k.id)); }
  acikSilahlar() { return this.silahlar.filter((s) => this.acikMi(s.id)); }
  // Ödüllerle açılabilecek kilitli silahlar (füzyon silahları yalnızca füzyonla açılır)
  kilitliSilahlar() { return this.silahlar.filter((s) => !this.acikMi(s.id) && !s.fuzyon); }
  // "Rare silah" ödülü: önce nadir (rare) olanlardan, yoksa en değerli kilitli silahtan rastgele
  rareSilahAday() {
    const kilitli = this.kilitliSilahlar();
    if (!kilitli.length) return null;
    const nadir = kilitli.filter((s) => s.nadirlik === 'rare');
    const havuz = nadir.length ? nadir : kilitli.filter((s) => s.bedel === Math.max(...kilitli.map((x) => x.bedel ?? 0)));
    return havuz[Math.floor(Math.random() * havuz.length)];
  }

  unlock(id, cost = this.tanim(id)?.bedel) {
    if (!this.tanim(id) || this.acikMi(id)) return false;
    if (this.tanim(id).fuzyon && cost !== 0) return false; // füzyon silahı satın alınamaz
    if (cost > 0 && !this.para.spendCurrency(PARA.GEM, cost)) return false;
    const d = this.#durum();
    d.acik.push(id);
    this.#yaz(d);
    EventBus.emit('item_unlocked', { id, tur: this.tur(id) });
    return true;
  }

  // --- reklamla açma: tanımda reklamAdet varsa o kadar ödüllü reklam izleyince açılır
  reklamIlerleme(id) { return this.save.oku('meta:reklamAc', {})[id] ?? 0; }

  reklamlaIlerlet(id) {
    const t = this.tanim(id);
    if (!t?.reklamAdet || this.acikMi(id)) return false;
    const r = this.save.oku('meta:reklamAc', {});
    r[id] = (r[id] ?? 0) + 1;
    this.save.yaz('meta:reklamAc', r);
    if (r[id] >= t.reklamAdet) { this.unlock(id, 0); return true; }
    return false;
  }

  // --- karakter parçaları
  parca(id) { return this.#durum().parca[id] ?? 0; }

  // Kilitli karakter kalmadıysa (id yok) parça boşa gitmesin: meta katmanı yedeği bağlar
  // (CharacterManager → seçili karakterin yıldız parçası)
  parcaYedek = null;

  parcaEkle(id, adet) {
    if (!id && this.parcaYedek) { this.parcaYedek(adet); return false; }
    if (!id || this.acikMi(id)) return false;
    const d = this.#durum();
    d.parca[id] = (d.parca[id] ?? 0) + adet;
    const acildi = d.parca[id] >= this.parcaGerekli;
    if (acildi) { d.acik.push(id); delete d.parca[id]; }
    this.#yaz(d);
    if (acildi) EventBus.emit('item_unlocked', { id, tur: this.tur(id) });
    return acildi;
  }

  // Parça ödülü için hedef: en ucuz kilitli karakter (yoksa null)
  parcaHedefi() {
    return this.karakterler.filter((k) => !this.acikMi(k.id)).sort((a, b) => a.bedel - b.bedel)[0]?.id ?? null;
  }

  // --- seçim (run'da kullanılacak karakter ve başlangıç silahı)
  secili() { return { ...this.#durum().secili }; }

  sec(id) {
    if (!this.acikMi(id)) return false;
    const d = this.#durum();
    const tur = this.tur(id);
    const degisti = d.secili[tur] !== id;
    d.secili[tur] = id;
    this.#yaz(d);
    if (degisti && tur === 'karakter') EventBus.emit('character_changed', { id });
    return true;
  }
}
