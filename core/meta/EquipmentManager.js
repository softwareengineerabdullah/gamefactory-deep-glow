import { EventBus } from '../EventBus.js';

// Ekipman: 6 slot × 4 nadirlik × 3 eşya = 72 tanım. Envanterde örnekler (uid) tutulur; aynı eşyadan birden çok olabilir.
//   Seviye 1-10: her seviye +%10 stat · 3 aynı eşya birleşir → +1 seviye (2 kopya harcanır)
//   Yıldız 1-5: 5. ve 10. seviyede +1; 10. seviyede 3 kopya birleşirse +1 yıldız (en çok 5) · her yıldız +%5 stat
//   Setler (6): nadir / destansı / efsanevi nadirlikte ikişer set; 2 parça +%5 sağlık · 4 parça +%10 hasar · 6 parça özel efekt
// API: tanimlar · envanter() · ver(id) · rastgeleVer(nadirlik) · kusan(uid) · cikar(slot) · kusanilanlar() · kopyaSayisi(id)
//      birlestirilebilirMi(uid) · birlestir(uid) · getTotalStats() · setDurumu() · kaynaklar (EventBus: run / boss / bölüm / görev)

export const SLOTLAR = ['helmet', 'armor', 'gloves', 'boots', 'necklace', 'ring'];
export const NADIRLIKLER = ['common', 'rare', 'epic', 'legendary'];
export const MAKS_SEVIYE = 10;
export const MAKS_YILDIZ = 5;

// Nadirlik taban statları (kritik ve kritik hasar yüzde puanı)
export const NADIRLIK_STAT = {
  common: { hp: 5, damage: 2, speed: 1, critChance: 0, critDamage: 0 },
  rare: { hp: 15, damage: 5, speed: 3, critChance: 3, critDamage: 0 },
  epic: { hp: 40, damage: 12, speed: 6, critChance: 6, critDamage: 10 },
  legendary: { hp: 100, damage: 30, speed: 15, critChance: 10, critDamage: 25 },
};
// Slot ağırlıkları: miğfer/zırh sağlık, eldiven hasar, bot hız, kolye kritik hasar, yüzük kritik şans
export const SLOT_AGIRLIK = {
  helmet: { hp: 1.4, damage: 0.6, speed: 0.6, critChance: 0.8, critDamage: 0.8 },
  armor: { hp: 1.8, damage: 0.4, speed: 0.4, critChance: 0.4, critDamage: 0.4 },
  gloves: { hp: 0.6, damage: 1.6, speed: 0.6, critChance: 1.2, critDamage: 1.0 },
  boots: { hp: 0.8, damage: 0.6, speed: 2.0, critChance: 0.6, critDamage: 0.6 },
  necklace: { hp: 0.8, damage: 1.0, speed: 0.6, critChance: 1.0, critDamage: 1.8 },
  ring: { hp: 0.6, damage: 1.2, speed: 0.8, critChance: 1.8, critDamage: 1.2 },
};

export const SETLER = {
  mercan_muhafiz: { ad: 'Mercan Muhafız', nadirlik: 'rare', ozel: 'dokunulmazSans', aciklama: 'Hasar alınca %15 şansla 1 sn dokunulmazlık' },
  dalga_avcisi: { ad: 'Dalga Avcısı', nadirlik: 'rare', ozel: 'hizBonus', aciklama: '+%15 hareket hızı' },
  derin_akinti: { ad: 'Derin Akıntı', nadirlik: 'epic', ozel: 'akintiDalgasi', aciklama: 'Her 5 sn çevreye akıntı dalgası (hasar + itme)' },
  firtina: { ad: 'Fırtına', nadirlik: 'epic', ozel: 'kritikYildirim', aciklama: 'Kritik vuruşlar yakındaki düşmana yıldırım sıçratır' },
  atlantis: { ad: 'Atlantis', nadirlik: 'legendary', ozel: 'diril', aciklama: 'Run başına bir kez %50 sağlıkla dirilme' },
  kozmik: { ad: 'Kozmik', nadirlik: 'legendary', ozel: 'kozmikGuc', aciklama: 'Tüm hasar ve XP +%25' },
};
const SET_SIRASI = { rare: ['mercan_muhafiz', 'dalga_avcisi'], epic: ['derin_akinti', 'firtina'], legendary: ['atlantis', 'kozmik'] };

// [slot][nadirlik] → 3 ad. 1. ad A setine, 2. ad B setine ait (sıradan eşyalar setsiz), 3. ad setsiz
const ADLAR = {
  helmet: { common: ['Deri Başlık', 'Bez Bandana', 'Tahta Miğfer'], rare: ['Mercan Miğfer', 'Dalgıç Kaskı', 'Gümüş Başlık'],
    epic: ['Akıntı Tacı', 'Fırtına Miğferi', 'Ejder Kafası'], legendary: ['Atlantis Miğferi', 'Kozmik Taç', 'Leviathan Kafatası'] },
  armor: { common: ['Deri Yelek', 'Hasır Zırh', 'Kumaş Tunik'], rare: ['Mercan Zırhı', 'Dalga Yeleği', 'Pul Zırh'],
    epic: ['Akıntı Zırhı', 'Fırtına Zırhı', 'Köpekbalığı Derisi'], legendary: ['Atlantis Zırhı', 'Kozmik Zırh', 'Kraken Kabuğu'] },
  gloves: { common: ['Deri Eldiven', 'Bez Sargı', 'Balıkçı Eldiveni'], rare: ['Mercan Eldiven', 'Dalga Eldiveni', 'Yengeç Kıskacı'],
    epic: ['Akıntı Eldiveni', 'Fırtına Eldiveni', 'Ahtapot Vantuzu'], legendary: ['Atlantis Eldiveni', 'Kozmik Eldiven', 'Deniz Tanrısı Eli'] },
  boots: { common: ['Deri Çizme', 'Sandalet', 'Lastik Bot'], rare: ['Mercan Çizme', 'Dalga Botu', 'Palet'],
    epic: ['Akıntı Çizmesi', 'Fırtına Botu', 'Yunus Paleti'], legendary: ['Atlantis Çizmesi', 'Kozmik Bot', 'Gelgit Adımı'] },
  necklace: { common: ['İp Kolye', 'Kabuk Kolye', 'Taş Muska'], rare: ['Mercan Kolye', 'Dalga Kolyesi', 'İnci Kolye'],
    epic: ['Akıntı Madalyonu', 'Fırtına Kolyesi', 'Siren Gözü'], legendary: ['Atlantis Madalyonu', 'Kozmik Kolye', 'Okyanus Kalbi'] },
  ring: { common: ['Bakır Yüzük', 'Kemik Yüzük', 'Halat Yüzük'], rare: ['Mercan Yüzük', 'Dalga Yüzüğü', 'Gümüş Yüzük'],
    epic: ['Akıntı Yüzüğü', 'Fırtına Yüzüğü', 'Kara İnci Yüzük'], legendary: ['Atlantis Mührü', 'Kozmik Yüzük', 'Sonsuzluk Halkası'] },
};

const yuvarla = (v, ondalik) => (ondalik ? Math.round(v * 10) / 10 : Math.round(v));

export const EKIPMANLAR = Object.fromEntries(SLOTLAR.flatMap((slot) => NADIRLIKLER.flatMap((nad) => ADLAR[slot][nad].map((ad, i) => {
  const id = `${slot}_${nad[0]}${i + 1}`;
  const stats = Object.fromEntries(Object.entries(NADIRLIK_STAT[nad]).map(([k, v]) => {
    if (!v) return [k, 0];
    const d = v * SLOT_AGIRLIK[slot][k];
    return [k, k.startsWith('crit') ? yuvarla(d, true) : Math.max(1, yuvarla(d))];
  }));
  const setId = nad !== 'common' && i < 2 ? SET_SIRASI[nad][i] : null;
  return [id, { id, ad, slot, rarity: nad, stats, setId }];
}))));

export class EquipmentManager {
  constructor({ save, analytics, rastgele = Math.random }) {
    Object.assign(this, { save, analytics, rastgele });
    this.tanimlar = EKIPMANLAR;
    this.setler = SETLER;
    this.sonKazanilan = []; // son run'da düşenler (run sonu ekranı)
    EventBus.on('run_started', () => { this.sonKazanilan = []; });
    EventBus.on('run_completed', () => { if (this.rastgele() < 0.05) this.#dus('common', 'run'); });
    EventBus.on('boss_killed', () => { if (this.rastgele() < 0.15) this.#dus('rare', 'boss'); });
    EventBus.on('chapter_completed', () => this.#dus('epic', 'bolum'));
    EventBus.on('quest_completed', () => { if (this.rastgele() < 0.3) this.#dus('common', 'gorev'); });
  }

  #v() { return { sayac: 0, envanter: [], kusanili: {}, ...this.save.oku('meta:ekipman', {}) }; }
  #yaz(v) { this.save.yaz('meta:ekipman', v); }

  #dus(nadirlik, kaynak) {
    const e = this.rastgeleVer(nadirlik);
    if (e) { this.sonKazanilan.push(e); this.analytics?.olay('equipment_dropped', { id: e.id, rarity: nadirlik, source: kaynak }); }
    return e;
  }

  // Örneğin tam görünümü: tanım + seviye/yıldız + hesaplanmış statlar
  #gorunum(o, v = this.#v()) {
    const t = this.tanimlar[o.id];
    const carpan = (1 + 0.1 * (o.level - 1)) * (1 + 0.05 * (o.stars - 1));
    const stats = Object.fromEntries(Object.entries(t.stats).map(([k, s]) => [k, k.startsWith('crit') ? yuvarla(s * carpan, true) : yuvarla(s * carpan)]));
    return { ...t, uid: o.uid, level: o.level, stars: o.stars, stats, taban: t.stats,
      kusanili: v.kusanili[t.slot] === o.uid, kopya: v.envanter.filter((x) => x.id === o.id).length, birlestirilebilir: this.birlestirilebilirMi(o.uid, v) };
  }

  envanter() {
    const v = this.#v();
    return v.envanter.map((o) => this.#gorunum(o, v));
  }
  ornek(uid) { const v = this.#v(); const o = v.envanter.find((x) => x.uid === uid); return o ? this.#gorunum(o, v) : null; }
  kopyaSayisi(id) { return this.#v().envanter.filter((x) => x.id === id).length; }

  ver(id) {
    if (!this.tanimlar[id]) return null;
    const v = this.#v();
    const o = { uid: `e${++v.sayac}`, id, level: 1, stars: 1 };
    v.envanter.push(o);
    this.#yaz(v);
    return this.#gorunum(o, this.#v());
  }

  rastgeleVer(nadirlik) {
    const aday = Object.values(this.tanimlar).filter((t) => t.rarity === nadirlik);
    return aday.length ? this.ver(aday[Math.floor(this.rastgele() * aday.length)].id) : null;
  }

  kusan(uid) {
    const v = this.#v();
    const o = v.envanter.find((x) => x.uid === uid);
    if (!o) return false;
    const onceSet = this.#setSayilari(v);
    const t = this.tanimlar[o.id];
    v.kusanili = { ...v.kusanili, [t.slot]: uid };
    this.#yaz(v);
    this.analytics?.olay('equipment_equipped', { id: o.id, slot: t.slot, rarity: t.rarity, level: o.level });
    this.#setOlaylari(onceSet, this.#setSayilari(this.#v()));
    return true;
  }

  cikar(slot) { const v = this.#v(); v.kusanili = { ...v.kusanili, [slot]: null }; this.#yaz(v); }

  kusanilanlar() {
    const v = this.#v();
    return Object.fromEntries(SLOTLAR.map((s) => {
      const o = v.envanter.find((x) => x.uid === v.kusanili[s]);
      return [s, o ? this.#gorunum(o, v) : null];
    }));
  }

  // 3 aynı eşya → +1 seviye (seviye 10'da +1 yıldız)
  birlestirilebilirMi(uid, v = this.#v()) {
    const o = v.envanter.find((x) => x.uid === uid);
    if (!o) return false;
    if (o.level >= MAKS_SEVIYE && o.stars >= MAKS_YILDIZ) return false;
    return v.envanter.filter((x) => x.id === o.id).length >= 3;
  }

  birlestir(uid) {
    const v = this.#v();
    const o = v.envanter.find((x) => x.uid === uid);
    if (!o || !this.birlestirilebilirMi(uid, v)) return null;
    // harcanacak 2 kopya: kuşanılı olmayan, en düşük seviyeli
    const yem = v.envanter.filter((x) => x.id === o.id && x.uid !== uid).sort((a, b) => (Object.values(v.kusanili).includes(a.uid) - Object.values(v.kusanili).includes(b.uid)) || a.level - b.level).slice(0, 2);
    v.envanter = v.envanter.filter((x) => !yem.includes(x));
    for (const [s, u] of Object.entries(v.kusanili)) if (yem.some((x) => x.uid === u)) v.kusanili[s] = null;
    this.#seviyeAtla(o);
    this.#yaz(v);
    this.analytics?.olay('equipment_upgraded', { id: o.id, level: o.level, stars: o.stars, method: 'merge' });
    return this.#gorunum(o, this.#v());
  }

  #seviyeAtla(o) {
    if (o.level < MAKS_SEVIYE) {
      o.level += 1;
      if (o.level === 5 || o.level === 10) o.stars = Math.min(MAKS_YILDIZ, o.stars + 1); // 5. ve 10. seviyede yıldız
    } else o.stars = Math.min(MAKS_YILDIZ, o.stars + 1);
  }

  // Geliştirici: kopya harcamadan +1 seviye
  seviyeVer(uid) {
    const v = this.#v();
    const o = v.envanter.find((x) => x.uid === uid);
    if (!o) return null;
    this.#seviyeAtla(o);
    this.#yaz(v);
    this.analytics?.olay('equipment_upgraded', { id: o.id, level: o.level, stars: o.stars, method: 'debug' });
    return this.#gorunum(o, this.#v());
  }

  // ------------------------------------------------------------ setler
  #setSayilari(v) {
    const say = {};
    for (const s of SLOTLAR) {
      const o = v.envanter.find((x) => x.uid === v.kusanili[s]);
      const set = o && this.tanimlar[o.id].setId;
      if (set) say[set] = (say[set] ?? 0) + 1;
    }
    return say;
  }

  #setOlaylari(once, sonra) {
    for (const [set, n] of Object.entries(sonra)) for (const esik of [2, 4, 6]) {
      if (n >= esik && (once[set] ?? 0) < esik) this.analytics?.olay('set_bonus_activated', { set_id: set, pieces: esik });
    }
  }

  // [{ id, ad, parca, aktif: [2, 4, 6] }]
  setDurumu() {
    return Object.entries(this.#setSayilari(this.#v())).map(([id, parca]) => ({ id, ...SETLER[id], parca, aktif: [2, 4, 6].filter((e) => parca >= e) }));
  }

  // Run başında CharacterManager.getStats() ile toplanır
  getTotalStats() {
    const top = { hp: 0, damage: 0, speed: 0, critChance: 0, critDamage: 0, hpYuzde: 0, hasarYuzde: 0, ozel: [] };
    for (const e of Object.values(this.kusanilanlar())) if (e) for (const k of ['hp', 'damage', 'speed', 'critChance', 'critDamage']) top[k] += e.stats[k];
    for (const s of this.setDurumu()) {
      if (s.parca >= 2) top.hpYuzde += 5;
      if (s.parca >= 4) top.hasarYuzde += 10;
      if (s.parca >= 6) top.ozel.push(s.ozel);
    }
    top.critChance = yuvarla(top.critChance, true); top.critDamage = yuvarla(top.critDamage, true);
    return top;
  }
}
