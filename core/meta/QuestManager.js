// Görevler: günlük (her gün sıfırlanır) ve haftalık (pazartesi sıfırlanır) hedefler.
// Oyun ilerleme bildirir: gorev.ilerle('run', 1) · ilerle('oldur', 34) · ilerle('boss', 1)
// Her görevin ödülü ayrı alınır; dönemin tüm görevleri alınınca bonus açılır.

export class QuestManager {
  constructor(save, para, saat, tanim) {
    this.save = save;
    this.para = para;
    this.saat = saat;
    this.tanim = tanim; // { gunluk: [...], gunlukBonus, haftalik: [...], haftalikBonus }
  }

  // Dönem anahtarı: günlük → "2026-10-23", haftalık → o haftanın pazartesisi
  #donem(periyot) {
    if (periyot === 'gunluk') return this.saat.gun();
    const d = new Date(this.saat.simdi());
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return `H${this.saat.gun(d.getTime())}`;
  }

  #veri(periyot) {
    const anahtar = `meta:gorev:${periyot}`;
    const v = this.save.oku(anahtar, null);
    const donem = this.#donem(periyot);
    if (v?.donem === donem) return v;
    const yeni = { donem, sayac: {}, alinan: [], bonus: false };
    this.save.yaz(anahtar, yeni);
    return yeni;
  }

  ilerle(tur, miktar = 1) {
    for (const periyot of ['gunluk', 'haftalik']) {
      if (!this.tanim[periyot]?.some((g) => g.tur === tur)) continue;
      const v = this.#veri(periyot);
      v.sayac[tur] = (v.sayac[tur] ?? 0) + miktar;
      this.save.yaz(`meta:gorev:${periyot}`, v);
    }
  }

  durum(periyot) {
    const v = this.#veri(periyot);
    const liste = (this.tanim[periyot] ?? []).map((g) => {
      const ilerleme = Math.min(v.sayac[g.tur] ?? 0, g.hedef);
      return { ...g, ilerleme, tamam: ilerleme >= g.hedef, alindi: v.alinan.includes(g.id) };
    });
    const hepsi = liste.length > 0 && liste.every((g) => g.alindi);
    return { liste, bonus: this.tanim[`${periyot}Bonus`], bonusAlinabilir: hepsi && !v.bonus, bonusAlindi: v.bonus, sifirlanmaMs: this.#kalanMs(periyot) };
  }

  alinabilirSayisi(periyot) {
    const d = this.durum(periyot);
    return d.liste.filter((g) => g.tamam && !g.alindi).length + (d.bonusAlinabilir ? 1 : 0);
  }

  odulAl(periyot, id) {
    const g = this.durum(periyot).liste.find((x) => x.id === id);
    if (!g || !g.tamam || g.alindi) return null;
    this.para.odulVer(g.odul);
    const v = this.#veri(periyot);
    v.alinan.push(id);
    this.save.yaz(`meta:gorev:${periyot}`, v);
    return g.odul;
  }

  bonusAl(periyot) {
    const d = this.durum(periyot);
    if (!d.bonusAlinabilir) return null;
    this.para.odulVer(d.bonus);
    const v = this.#veri(periyot);
    v.bonus = true;
    this.save.yaz(`meta:gorev:${periyot}`, v);
    return d.bonus;
  }

  #kalanMs(periyot) {
    const simdi = new Date(this.saat.simdi());
    const son = new Date(simdi);
    son.setHours(24, 0, 0, 0);
    if (periyot === 'haftalik') son.setDate(son.getDate() + ((7 - ((simdi.getDay() + 6) % 7) - 1)));
    return son - simdi;
  }
}
