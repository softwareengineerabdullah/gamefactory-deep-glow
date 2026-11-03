// Silah gelişimi: seviye (1–20), evrim (0–4), parça, füzyon, run donanımı (ana + ikincil silah).
// Silah tanımları template'ten gelir (meta.silahTanimlari: { id: { ad, nadirlik, tur, hasar, beklemeMs, …, evrimler } }).
// Açık/kilitli bilgisi CollectionManager'da kalır.
//   getWeapon(id) · getStats(id, { karakterBonus, runSeviye }) · levelUp(id) · addXp(id, n) · addPieces(id, n)
//   evolve(id) · fuse(a, b) · donanim() · donanimAyarla(ana, ikincil) · runSonuParcalari({ tasinan, bossOlduren })
// Kurallar:
//   seviye: 5 parça = 1 seviye — addPieces kaç seviye atlanabileceğini hesaplar (seviyeAtlanabilir), oyuncu
//           "Seviye Atla" ile harcar; böylece parça seviyeye, evrime ya da füzyona istenildiği gibi ayrılır.
//           Run XP'si de seviye atlatır (eşikler 100, 150, 200 …). Her seviye +%10 hasar, +%5 ateş hızı.
//   evrim: seviye 5 / 10 / 15 / 20'de 20 parça ile. Evrim yapılmadan seviye sınırı aşılamaz (evrim 0 → en çok sv 5 …).
//          Her evrim +%20 hasar + görsel değişim; 2. evrim özel efekt, 3. evrim alan etkisi, 4. evrim ultimate form.
//   hasar = taban × (1 + 0,10 × (sv − 1) + 0,20 × evrim + karakter saldırı bonusu)
//   füzyon: iki silah da sv 10+ ve evrim 2+ → 50 parça (25 + 25) + 20 gem → füzyon silahı açılır (kaynaklar kalır).

export const MAKS_SILAH_SEVIYE = 20;
export const MAKS_EVRIM = 4;
export const SEVIYE_PARCA = 5;
export const EVRIM_PARCA = 20;
export const FUZYON_PARCA = 25; // her iki silahtan (toplam 50)
export const FUZYON_SEVIYE = 10;
export const FUZYON_EVRIM = 2;
export const FUZYON_GEM = 20;

export class WeaponManager {
  constructor({ save, para, koleksiyon, analytics, tanimlar = {}, fuzyonlar = [], goc = {} }) {
    Object.assign(this, { save, para, koleksiyon, analytics, tanimlar, fuzyonlar });
    this.#goc(goc);
  }

  // Eski silah kimlikleri (ör. yay → buz_oku) kayıtta yenisine taşınır
  #goc(goc) {
    if (!Object.keys(goc).length) return;
    const d = this.save.oku('meta:koleksiyon', null);
    if (!d) return;
    let degisti = false;
    d.acik = [...new Set((d.acik ?? []).map((id) => { if (goc[id]) { degisti = true; return goc[id]; } return id; }))];
    if (d.secili?.silah && goc[d.secili.silah]) { d.secili.silah = goc[d.secili.silah]; degisti = true; }
    if (degisti) this.save.yaz('meta:koleksiyon', d);
  }

  #v() { return this.save.oku('meta:silahlar', { silah: {}, donanim: null }); }
  #yaz(v) { this.save.yaz('meta:silahlar', v); }
  #s(id) { return { seviye: 1, xp: 0, parca: 0, evrim: 0, ...this.#v().silah[id] }; }
  #kaydet(id, s) { const v = this.#v(); v.silah[id] = s; this.#yaz(v); }

  tanim(id) { return this.tanimlar[id]; }
  liste() { return Object.keys(this.tanimlar); }
  acikMi(id) { return this.koleksiyon.acikMi(id); }
  sahipOlunanlar() { return this.liste().filter((id) => this.acikMi(id)); }
  seviyeSiniri(evrim) { return Math.min(MAKS_SILAH_SEVIYE, (evrim + 1) * 5); }
  xpGerekli(seviye) { return seviye >= MAKS_SILAH_SEVIYE ? 0 : 100 + 50 * (seviye - 1); }

  getWeapon(id) {
    const t = this.tanim(id), s = this.#s(id), sinir = this.seviyeSiniri(s.evrim);
    const evrimHazir = s.evrim < MAKS_EVRIM && s.seviye >= sinir && !t?.fuzyon;
    return {
      id, name: t?.ad ?? id, rarity: t?.nadirlik ?? 'common', unlocked: this.acikMi(id), fusion: Boolean(t?.fuzyon),
      level: s.seviye, xp: s.xp, xpNeeded: this.xpGerekli(s.seviye), pieces: s.parca, evolution: s.evrim,
      levelCap: sinir, canLevelUp: s.seviye < sinir, levelUpsAvailable: this.seviyeAtlanabilir(id), canEvolve: evrimHazir,
      levelUpCost: SEVIYE_PARCA, evolveCost: EVRIM_PARCA, nextEvolutionLevel: s.evrim < MAKS_EVRIM ? (s.evrim + 1) * 5 : null,
      fusions: this.fuzyonlar.filter((f) => f.a === id || f.b === id).map((f) => ({ ...f, partner: f.a === id ? f.b : f.a, owned: this.acikMi(f.sonuc) })),
      // açılmış evrimlerin özel efektleri (1..evrim) — arayüzde "özel efekt" satırı
      effects: Array.from({ length: s.evrim }, (_, i) => i + 1),
    };
  }

  // Run'da kullanılan değerler: taban + evrim etkileri + seviye/evrim/karakter çarpanı
  getStats(id, { karakterBonus = 0, runSeviye = 0 } = {}) {
    const t = this.tanim(id);
    if (!t) return null;
    const s = this.#s(id), sv = s.seviye - 1 + runSeviye;
    const o = { ...t };
    let gorsel = { renk: null, olcek: 1, ...(t.gorsel ?? {}) };
    (t.evrimler ?? []).slice(0, s.evrim).forEach((e) => {
      if (e.gorsel) gorsel = { ...gorsel, ...e.gorsel };
      for (const [k, x] of Object.entries(e.carp ?? {})) o[k] = (o[k] ?? 0) * x;
      for (const [k, x] of Object.entries(e.ekle ?? {})) o[k] = (o[k] ?? 0) + x;
      Object.assign(o, e.ata ?? {});
    });
    const hasarCarpan = 1 + 0.10 * sv + 0.20 * s.evrim + karakterBonus;
    o.hasar = (o.hasar ?? 0) * hasarCarpan;
    if (o.beklemeMs) o.beklemeMs = o.beklemeMs / (1 + 0.05 * sv);
    return { ...o, seviye: s.seviye, runSeviye, evrim: s.evrim, gorsel, hasarCarpan, atisHizi: o.beklemeMs ? 1000 / o.beklemeMs : null };
  }

  // ------------------------------------------------------------ gelişim
  // Parça ekler; toplam parçayı döner. Kaç seviye atlanabileceği: seviyeAtlanabilir(id) (5 parça = 1 seviye, sınıra kadar)
  addPieces(id, n) {
    const s = this.#s(id);
    s.parca += Math.max(0, Math.floor(n));
    this.#kaydet(id, s);
    return s.parca;
  }

  seviyeAtlanabilir(id) {
    const s = this.#s(id);
    return Math.max(0, Math.min(Math.floor(s.parca / SEVIYE_PARCA), this.seviyeSiniri(s.evrim) - s.seviye));
  }

  #seviyeAtlat(id, s) {
    s.seviye += 1;
    this.analytics.olay('weapon_level_up', { weapon_id: id, new_level: s.seviye });
  }

  levelUp(id) {
    const s = this.#s(id);
    if (!this.acikMi(id) || s.seviye >= this.seviyeSiniri(s.evrim) || s.parca < SEVIYE_PARCA) return null;
    s.parca -= SEVIYE_PARCA;
    this.#seviyeAtlat(id, s);
    this.#kaydet(id, s);
    return s.seviye;
  }

  // Run XP'si: evrim sınırına kadar seviye atlatır, sınırdaysa birikmez
  addXp(id, n) {
    const s = this.#s(id), once = s.seviye;
    s.xp += Math.max(0, Math.floor(n));
    while (s.seviye < this.seviyeSiniri(s.evrim) && s.xp >= this.xpGerekli(s.seviye)) { s.xp -= this.xpGerekli(s.seviye); this.#seviyeAtlat(id, s); }
    if (s.seviye >= this.seviyeSiniri(s.evrim)) s.xp = 0;
    this.#kaydet(id, s);
    return { once, simdi: s.seviye };
  }

  evolve(id) {
    const w = this.getWeapon(id), s = this.#s(id);
    if (!w.unlocked || !w.canEvolve || s.parca < EVRIM_PARCA) return null;
    s.parca -= EVRIM_PARCA;
    s.evrim += 1;
    this.#kaydet(id, s);
    this.analytics.olay('weapon_evolved', { weapon_id: id, evolution_tier: s.evrim });
    return s.evrim;
  }

  fuzyonDurumu(a, b) {
    const f = this.fuzyonlar.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
    if (!f) return { olur: false, neden: 'yok' };
    if (this.acikMi(f.sonuc)) return { olur: false, neden: 'sahip', f };
    for (const id of [f.a, f.b]) {
      const s = this.#s(id);
      if (!this.acikMi(id)) return { olur: false, neden: 'kilitli', f, id };
      if (s.seviye < FUZYON_SEVIYE || s.evrim < FUZYON_EVRIM) return { olur: false, neden: 'seviye', f, id };
      if (s.parca < FUZYON_PARCA) return { olur: false, neden: 'parca', f, id };
    }
    if (this.para.get('gem') < FUZYON_GEM) return { olur: false, neden: 'gem', f };
    return { olur: true, f };
  }

  fuse(a, b) {
    const d = this.fuzyonDurumu(a, b);
    if (!d.olur || !this.para.spendCurrency('gem', FUZYON_GEM)) return null;
    for (const id of [d.f.a, d.f.b]) { const s = this.#s(id); s.parca -= FUZYON_PARCA; this.#kaydet(id, s); }
    this.koleksiyon.unlock(d.f.sonuc, 0);
    this.analytics.olay('weapon_fused', { weapon_a: d.f.a, weapon_b: d.f.b, result: d.f.sonuc });
    return d.f.sonuc;
  }

  // ------------------------------------------------------------ run donanımı
  donanim() {
    const sahip = this.sahipOlunanlar();
    const d = this.#v().donanim ?? {};
    const ana = sahip.includes(d.ana) ? d.ana : (sahip[0] ?? null);
    const ikincil = d.ikincil && d.ikincil !== ana && sahip.includes(d.ikincil) ? d.ikincil : null;
    return { ana, ikincil };
  }

  donanimAyarla(ana, ikincil = null) {
    if (!this.acikMi(ana)) return false;
    const v = this.#v();
    v.donanim = { ana, ikincil: ikincil && ikincil !== ana && this.acikMi(ikincil) ? ikincil : null };
    this.#yaz(v);
    return true;
  }

  // Run sonu: %15 şansla 1 parça + her boss için %30 şansla 2 parça → sahip olunan rastgele bir silaha
  runSonuParcalari({ bossOlduren = 0, rastgele = Math.random } = {}) {
    const hedefler = this.sahipOlunanlar().filter((id) => !this.tanim(id)?.fuzyon);
    if (!hedefler.length) return null;
    let n = rastgele() < 0.15 ? 1 : 0;
    for (let i = 0; i < bossOlduren; i++) if (rastgele() < 0.3) n += 2;
    if (!n) return null;
    const id = hedefler[Math.floor(rastgele() * hedefler.length)];
    this.addPieces(id, n);
    return { id, n };
  }

  fuzyonTarifleri() {
    return this.fuzyonlar.map((f) => ({ ...f, durum: this.fuzyonDurumu(f.a, f.b), acik: this.acikMi(f.sonuc),
      maliyet: { parca: FUZYON_PARCA * 2, parcaHer: FUZYON_PARCA, gem: FUZYON_GEM, seviye: FUZYON_SEVIYE, evrim: FUZYON_EVRIM } }));
  }

  // Genel "silah parçası" ödülü (görev, sandık, Battle Pass): ana silaha
  parcaVer(n) {
    const id = this.donanim().ana;
    if (id) this.addPieces(id, n);
    return id;
  }
}
