import { EventBus } from '../EventBus.js';

// Karakter gelişimi: seviye (1–30), yıldız (1–5), 3 dallı yetenek ağacı. Açık/kilitli bilgisi ve karakter
// seçimi CollectionManager'da kalır (koleksiyon bunu genişletir, API'sini bozmaz).
//   getCharacter(id)              → tüm veri (seviye, xp, yıldız, parça, yetenek ağacı, açık mı)
//   addXp(id, n)                  → seviye atlatır (analytics character_level_up)
//   addStarPiece(id, n) · starUp(id) → yıldız parçası ekler · yıldız yükseltir (10 / 20 / 40 / 80 parça)
//   levelUpWithPieces(id)         → "Seviye Atla": kalan XP'yi parçayla tamamlar (1 parça = 50 XP)
//   unlockSkill(id, yetenekId, 'gem' | 'parca') → yeteneğin bir sonraki seviyesini açar (en çok 3)
//   getStats(id)                  → run başında kullanılan statlar (temel + seviye + yıldız + yetenek)
//   imza(id) · imzaYukselt(id, 'gem' | 'parca') → karaktere özel aktif yetenek (template tanımlar: meta.imzaYetenekleri)
//       15. seviyede seviye 1 olarak açılır; seviye 2-3 bekleme süresini kısaltır (ör. 60 → 50 → 40 sn)
// Kurallar: her seviye +5 can, +2 hasar, +0,5 hız · 10. seviye: 4. yetenekler (özel yetenek yuvası) açılır ·
// 20. seviye: tüm statlar +%10 · 25. seviye: 6. yetenekler · 30. seviye: ultimate (5. yetenekler) · her yıldız +%5 · 5. yıldız: özel görünüm.

export const MAKS_SEVIYE = 30;
export const MAKS_YILDIZ = 5;
export const YILDIZ_PARCA = [10, 20, 40, 80]; // 1→2, 2→3, 3→4, 4→5
export const PARCA_XP = 50;
export const IMZA_SEVIYE = 15; // imza yeteneği bu karakter seviyesinde açılır (seviye 1), 2-3 gem/parça ile
const NADIRLIK = ['common', 'rare', 'epic', 'legendary'];

// etki: getStats'ta hangi değeri değiştirir; deger: yetenek seviyesi başına (1/3, 2/3, 3/3 → ×1, ×2, ×3)
export const YETENEK_AGACI = [
  { id: 'attack', yetenekler: [
    { id: 'a1', etki: 'hasarCarpan', deger: 0.10 }, { id: 'a2', etki: 'atesCarpan', deger: 0.15 },
    { id: 'a3', etki: 'kritik', deger: 0.10 }, { id: 'a4', etki: 'patlama', deger: 1 },
    { id: 'a5', etki: 'ultHasar', deger: 1, ultimate: true },
    { id: 'a6', etki: 'olumcul', deger: 0.01, taban: 0.02, sv25: true }, // Ölümcül Vuruş: %3 / %4 / %5
  ] },
  { id: 'defense', yetenekler: [
    { id: 'd1', etki: 'canCarpan', deger: 0.20 }, { id: 'd2', etki: 'zirh', deger: 0.05 },
    { id: 'd3', etki: 'yenileme', deger: 1 }, { id: 'd4', etki: 'kalkan', deger: 1 },
    { id: 'd5', etki: 'ultDokunulmaz', deger: 1, ultimate: true },
    { id: 'd6', etki: 'yenileme', deger: 1.5, taban: 0.5, sv25: true }, // Yenilenme: +2 / +3,5 / +5 can/sn
  ] },
  { id: 'utility', yetenekler: [
    { id: 'u1', etki: 'hizCarpan', deger: 0.10 }, { id: 'u2', etki: 'miknatisCarpan', deger: 0.25 },
    { id: 'u3', etki: 'coinCarpan', deger: 0.10 }, { id: 'u4', etki: 'ekKart', deger: 1 },
    { id: 'u5', etki: 'ultXp', deger: 1, ultimate: true },
    { id: 'u6', etki: 'hazine', deger: 1, sv25: true }, // Hazine Sandığı: her 10 / 8 / 6 düşmanda 1 coin
  ] },
];
const YETENEK = Object.fromEntries(YETENEK_AGACI.flatMap((d) => d.yetenekler.map((y, i) => [y.id, { ...y, dal: d.id, kademe: i + 1 }])));

export class CharacterManager {
  constructor({ save, para, koleksiyon, analytics, temelStat = {}, imzalar = {} }) {
    Object.assign(this, { save, para, koleksiyon, analytics, temelStat, imzalar });
  }

  // ------------------------------------------------------------ imza yeteneği
  imza(id) {
    const tanim = this.imzalar[id];
    if (!tanim) return null;
    const k = this.#k(id), acik = k.seviye >= IMZA_SEVIYE;
    const seviye = acik ? Math.max(1, k.imza ?? 0) : 0;
    return { ...tanim, seviye, acik, max: 3, gerekliSeviye: IMZA_SEVIYE, bekleme: tanim.cd[Math.max(0, seviye - 1)],
      maliyet: seviye > 0 && seviye < 3 ? { gem: 100 * seviye, parca: 10 * seviye } : null };
  }

  imzaYukselt(id, odeme = 'gem') {
    const im = this.imza(id);
    if (!im?.maliyet) return null;
    const k = this.#k(id);
    if (odeme === 'parca') {
      if (k.parca < im.maliyet.parca) return null;
      k.parca -= im.maliyet.parca;
    } else if (!this.para.spendCurrency('gem', im.maliyet.gem)) return null;
    k.imza = im.seviye + 1;
    this.#yaz(id, k);
    this.analytics.olay('signature_upgraded', { character_id: id, skill_id: im.id, level: k.imza });
    return k.imza;
  }

  #v() { return this.save.oku('meta:karakterler', {}); }
  #k(id) { return { seviye: 1, xp: 0, yildiz: 1, parca: 0, yetenek: {}, ...this.#v()[id] }; }
  #yaz(id, k) { const v = this.#v(); v[id] = k; this.save.yaz('meta:karakterler', v); }

  tanim(id) { return this.koleksiyon.karakterler.find((k) => k.id === id); }
  seciliId() { return this.koleksiyon.secili().karakter; }
  // Karakter evrimi: 5, 10, 15, 20. seviyede görsel kademe (ışık halkası → parıltı → taç)
  evrim(id) { return Math.min(4, Math.floor(this.#k(id).seviye / 5)); }

  xpGerekli(seviye) { return seviye >= MAKS_SEVIYE ? 0 : 100 + 50 * (seviye - 1); }
  yildizMaliyeti(yildiz) { return yildiz >= MAKS_YILDIZ ? 0 : YILDIZ_PARCA[yildiz - 1]; }
  nadirlik(id) {
    const t = this.tanim(id);
    if (t?.nadirlik) return t.nadirlik;
    const b = t?.bedel ?? 0;
    return NADIRLIK[b <= 50 ? 0 : b <= 100 ? 1 : b <= 150 ? 2 : 3];
  }

  // ------------------------------------------------------------ okuma
  getCharacter(id) {
    const t = this.tanim(id), k = this.#k(id);
    return {
      id, name: t?.ad ?? id, rarity: this.nadirlik(id), unlocked: this.koleksiyon.acikMi(id),
      evolution: this.evrim(id), // görsel evrim kademesi (sv 5 / 10 / 15 / 20)
      level: k.seviye, xp: k.xp, xpNeeded: this.xpGerekli(k.seviye), maxLevel: MAKS_SEVIYE,
      stars: k.yildiz, starPieces: k.parca, starPiecesNeeded: this.yildizMaliyeti(k.yildiz),
      skillTree: YETENEK_AGACI.map((d) => ({
        id: d.id,
        skills: d.yetenekler.map((y) => {
          const seviye = k.yetenek[y.id] ?? 0;
          return { id: y.id, tier: YETENEK[y.id].kademe, level: seviye, max: 3, unlocked: seviye > 0, ultimate: Boolean(y.ultimate),
            kilit: this.#kilitNedeni(k, y.id), maliyet: seviye < 3 ? this.yetenekMaliyeti(y.id, seviye + 1) : null };
        }),
      })),
    };
  }

  yetenekMaliyeti(yetenekId, hedefSeviye) {
    const t = YETENEK[yetenekId].kademe;
    return { gem: 10 * t * hedefSeviye, parca: t * hedefSeviye };
  }

  // null: açılabilir · 'onceki' (dalda önceki yetenek yok) · 'seviye10' · 'seviye25' · 'seviye30' · 'maks'
  // 6. yetenek (sv 25) ultimate'i değil 4. yeteneği ister
  #kilitNedeni(k, yetenekId) {
    const y = YETENEK[yetenekId];
    if ((k.yetenek[yetenekId] ?? 0) >= 3) return 'maks';
    if (y.kademe === 5 && k.seviye < 30) return 'seviye30';
    if (y.kademe === 4 && k.seviye < 10) return 'seviye10';
    if (y.sv25 && k.seviye < 25) return 'seviye25';
    if (y.kademe > 1) {
      const onceki = YETENEK_AGACI.find((d) => d.id === y.dal).yetenekler[y.sv25 ? 3 : y.kademe - 2].id;
      if (!(k.yetenek[onceki] > 0)) return 'onceki';
    }
    return null;
  }

  // ------------------------------------------------------------ gelişim
  addXp(id, miktar) {
    const k = this.#k(id), once = k.seviye;
    k.xp += Math.max(0, Math.floor(miktar));
    while (k.seviye < MAKS_SEVIYE && k.xp >= this.xpGerekli(k.seviye)) {
      k.xp -= this.xpGerekli(k.seviye);
      k.seviye += 1;
      this.analytics.olay('character_level_up', { character_id: id, new_level: k.seviye });
      EventBus.emit('character_level_up', { id, seviye: k.seviye });
    }
    if (k.seviye >= MAKS_SEVIYE) k.xp = 0;
    this.#yaz(id, k);
    return { once, simdi: k.seviye };
  }

  // "Seviye Atla" (parça ile): bir sonraki seviyeye kalan XP, 50 XP = 1 parça
  seviyeAtlaMaliyeti(id) {
    const k = this.#k(id);
    if (k.seviye >= MAKS_SEVIYE) return null;
    return Math.max(1, Math.ceil((this.xpGerekli(k.seviye) - k.xp) / PARCA_XP));
  }
  levelUpWithPieces(id) {
    const bedel = this.seviyeAtlaMaliyeti(id), k = this.#k(id);
    if (bedel === null || k.parca < bedel) return null;
    k.parca -= bedel;
    this.#yaz(id, k);
    return this.addXp(id, this.xpGerekli(k.seviye) - k.xp);
  }

  addStarPiece(id, miktar) {
    const k = this.#k(id);
    k.parca += Math.max(0, Math.floor(miktar));
    this.#yaz(id, k);
    return k.parca;
  }

  starUp(id) {
    const k = this.#k(id), bedel = this.yildizMaliyeti(k.yildiz);
    if (!bedel || k.parca < bedel) return null;
    k.parca -= bedel;
    k.yildiz += 1;
    this.#yaz(id, k);
    this.analytics.olay('character_star_up', { character_id: id, new_stars: k.yildiz });
    return k.yildiz;
  }

  unlockSkill(id, yetenekId, odeme = 'gem') {
    if (!YETENEK[yetenekId]) throw new Error(`Bilinmeyen yetenek: ${yetenekId}`);
    const k = this.#k(id);
    if (this.#kilitNedeni(k, yetenekId)) return null;
    const hedef = (k.yetenek[yetenekId] ?? 0) + 1;
    const m = this.yetenekMaliyeti(yetenekId, hedef);
    if (odeme === 'parca') {
      if (k.parca < m.parca) return null;
      k.parca -= m.parca;
    } else if (!this.para.spendCurrency('gem', m.gem)) return null;
    k.yetenek[yetenekId] = hedef;
    this.#yaz(id, k);
    this.analytics.olay('skill_unlocked', { character_id: id, skill_id: yetenekId, level: hedef });
    return hedef;
  }

  // Genel "karakter parçası" ödülü (Battle Pass, sandık, harita): kilitli karakter varsa onu açmaya,
  // yoksa seçili karakterin yıldız parçasına gider — hiçbir parça boşa gitmez.
  parcaVer(miktar) {
    const hedef = this.koleksiyon.parcaHedefi();
    if (hedef) { this.koleksiyon.parcaEkle(hedef, miktar); return { id: hedef, kilitAcma: true }; }
    this.addStarPiece(this.seciliId(), miktar);
    return { id: this.seciliId(), kilitAcma: false };
  }

  // Run sonu düşüşleri (seçili karaktere): %20 şansla 1 parça + her boss için %50 şansla 2 parça
  runSonuParcalari({ bossOlduren = 0, rastgele = Math.random } = {}) {
    let n = rastgele() < 0.2 ? 1 : 0;
    for (let i = 0; i < bossOlduren; i++) if (rastgele() < 0.5) n += 2;
    if (n) this.addStarPiece(this.seciliId(), n);
    return n;
  }

  // ------------------------------------------------------------ statlar
  getStats(id) {
    const k = this.#k(id);
    const temel = { can: 100, hasar: 0, hiz: 250, ...this.temelStat[id] };
    const sv = k.seviye - 1;
    let carpan = 1 + 0.05 * (k.yildiz - 1);
    if (k.seviye >= 20) carpan *= 1.1;
    const e = { hasarCarpan: 1, atesCarpan: 1, kritik: 0, patlama: 0, ultHasar: 0, canCarpan: 1, zirh: 0, yenileme: 0, kalkan: 0,
      ultDokunulmaz: 0, hizCarpan: 1, miknatisCarpan: 1, coinCarpan: 1, ekKart: 0, ultXp: 0, olumcul: 0, hazine: 0 };
    for (const [yid, sev] of Object.entries(k.yetenek)) if (YETENEK[yid] && sev > 0) e[YETENEK[yid].etki] += YETENEK[yid].deger * sev + (YETENEK[yid].taban ?? 0);
    return {
      ...e,
      can: Math.round((temel.can + 5 * sv) * carpan * e.canCarpan),
      hasar: Math.round((temel.hasar + 2 * sv) * carpan * 10) / 10,
      hiz: Math.round((temel.hiz + 0.5 * sv) * carpan * e.hizCarpan),
      seviye: k.seviye, yildiz: k.yildiz, besYildiz: k.yildiz >= MAKS_YILDIZ, ultimateAcik: k.seviye >= MAKS_SEVIYE, evrim: this.evrim(id),
    };
  }
}
