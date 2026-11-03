import { EventBus } from '../EventBus.js';

// Günlük görevler (katman 1). Her gün yerel saatle 00:00'dan sonra ilk kontrolde havuzdan 3 görev seçilir
// (tarihten türetilen tohumla — aynı gün aynı görevler). İlerleme EventBus olaylarından otomatik gelir.
// Kayıt: save.veri.retention.daily_quests + last_quest_date.
//   getTodaysQuests() → [{ id, name, progress, target, reward, completed, claimed, icon }]
//   claimReward(id)   → ödül nesnesi ya da null
//   Üçü de alınınca bonus: claimBonus()

const tohumlu = (metin) => {
  let h = 2166136261;
  for (const c of metin) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
};

export class DailyQuestManager {
  constructor({ save, para, saat, analytics, havuz, bonus, aktifMi = () => true, uygunMu = () => true, runCount = () => 0, ekOdul = null }) {
    Object.assign(this, { save, para, saat, analytics, havuz, bonus, aktifMi, uygunMu, runCount, ekOdul });
    this.zamanlayici = null;
    // EventBus → ilerleme
    EventBus.on('run_completed', (v) => { this.updateProgress('run_completed', 1); this.updateProgress('play_seconds', v.sureSn ?? 0); this.#kaydet(true); });
    EventBus.on('enemy_killed', () => this.updateProgress('enemy_killed', 1));
    EventBus.on('boss_killed', () => this.updateProgress('boss_killed', 1));
    EventBus.on('upgrade_purchased', () => this.updateProgress('upgrade_purchased', 1));
    EventBus.on('ad_watched', () => this.updateProgress('ad_watched', 1));
    EventBus.on('item_unlocked', () => this.updateProgress('item_unlocked', 1));
    EventBus.on('card_selected', () => this.updateProgress('card_selected', 1));
    EventBus.on('character_changed', () => this.updateProgress('character_changed', 1));
    EventBus.on('weapon_used', ({ silah }) => {
      // "Yeni bir silah dene": daha önce hiç kullanılmamış bir silah
      const r = this.#r();
      r.kullanilan_silahlar ??= [];
      if (silah && !r.kullanilan_silahlar.includes(silah)) {
        const ilk = r.kullanilan_silahlar.length === 0; // başlangıç silahı "yeni" sayılmaz
        r.kullanilan_silahlar.push(silah);
        if (!ilk) this.updateProgress('weapon_new', 1);
        this.#kaydet();
      }
    });
  }

  #r() { return this.save.veri.retention; }
  #tanim(id) { return this.havuz.find((g) => g.id === id); }

  // Gün değiştiyse yeni 3 görev seçer. Dönen değer: yenilendi mi
  gunKontrol() {
    const r = this.#r();
    const bugun = this.saat.gun();
    if (r.last_quest_date === bugun && r.daily_quests) return false;
    const rnd = tohumlu(`gorev-${bugun}`);
    const aday = this.havuz.filter((g) => this.uygunMu(g));
    const secilen = [];
    while (secilen.length < 3 && aday.length) secilen.push(aday.splice(Math.floor(rnd() * aday.length), 1)[0]);
    r.daily_quests = { gorevler: secilen.map((g) => ({ id: g.id, ilerleme: 0, tamam: false, alindi: false })), bonusAlindi: false };
    r.last_quest_date = bugun;
    this.#kaydet(true);
    return true;
  }

  getTodaysQuests() {
    this.gunKontrol();
    return this.#r().daily_quests.gorevler.map((d) => {
      const t = this.#tanim(d.id);
      const bolen = t.birim ?? 1;
      return {
        id: d.id, name: t.ad, icon: t.ikon, reward: t.odul,
        progress: Math.floor(Math.min(d.ilerleme, t.hedef) / bolen), target: t.hedef / bolen, birim: t.birimAd ?? '',
        completed: d.tamam, claimed: d.alindi,
      };
    });
  }

  updateProgress(olay, miktar = 1) {
    if (!this.aktifMi() || !(miktar > 0)) return;
    this.gunKontrol();
    let degisti = false;
    for (const d of this.#r().daily_quests.gorevler) {
      const t = this.#tanim(d.id);
      if (!t || t.olay !== olay || d.tamam) continue;
      d.ilerleme += miktar;
      degisti = true;
      if (d.ilerleme >= t.hedef) {
        d.tamam = true;
        this.analytics.dailyQuestCompleted(d.id, this.runCount());
        EventBus.emit('quest_completed', { id: d.id }); // Battle Pass XP
      }
    }
    if (degisti) this.#kaydet();
  }

  claimReward(id) {
    const d = this.#r().daily_quests?.gorevler.find((x) => x.id === id);
    if (!d || !d.tamam || d.alindi) return null;
    d.alindi = true;
    const odul = this.#tanim(id).odul;
    this.para.odulVer(odul);
    this.#kaydet(true);
    // meta katmanı ek ödül verebilir (ör. seçili karaktere 1 yıldız parçası); gösterim için birleştirilir
    return this.ekOdul ? { ...odul, ...this.ekOdul(id) } : odul;
  }

  tumuAlindiMi() { return this.getTodaysQuests().every((g) => g.claimed); }
  bonusAlinabilir() { return this.tumuAlindiMi() && !this.#r().daily_quests.bonusAlindi; }
  bonusAlindiMi() { return Boolean(this.#r().daily_quests?.bonusAlindi); }

  claimBonus() {
    if (!this.bonusAlinabilir()) return null;
    this.#r().daily_quests.bonusAlindi = true;
    this.para.odulVer(this.bonus);
    this.#kaydet(true);
    return this.bonus;
  }

  alinabilirSayisi() {
    return this.getTodaysQuests().filter((g) => g.completed && !g.claimed).length + (this.bonusAlinabilir() ? 1 : 0);
  }
  tamamlanmamisVar() { return this.getTodaysQuests().some((g) => !g.completed); }

  // Gece yarısına kalan ms (yerel saat)
  yenilenmeyeKalanMs() {
    const simdi = new Date(this.saat.simdi());
    const yarin = new Date(simdi); yarin.setHours(24, 0, 0, 0);
    return yarin - simdi;
  }

  debugTamamla(id) {
    this.gunKontrol();
    const liste = this.#r().daily_quests.gorevler;
    const d = id ? liste.find((x) => x.id === id) : liste.find((x) => !x.tamam);
    if (!d || d.tamam) return false;
    d.ilerleme = this.#tanim(d.id).hedef;
    d.tamam = true;
    this.analytics.dailyQuestCompleted(d.id, this.runCount());
    this.#kaydet(true);
    return d.id;
  }

  // Sık gelen olaylarda (her düşman) kayıt yazımı birleştirilir
  #kaydet(hemen = false) {
    clearTimeout(this.zamanlayici);
    if (hemen) this.save.kaydet();
    else this.zamanlayici = setTimeout(() => this.save.kaydet(), 800);
  }
}
