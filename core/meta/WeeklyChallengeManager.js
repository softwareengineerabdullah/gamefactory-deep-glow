import { EventBus } from '../EventBus.js';

// Haftalık meydan okuma (katman 2). Pencere OYUNCUYA ÖZELDİR: meydan okuma (FTUE) açıldığı gün 1. gündür,
// her 7 günde bir yeni meydan okuma gelir (havuzda sırayla; ilk pencere havuzun ilki). "X gün kaldı" bu pencereye göre.
// Ödül YALNIZCA o pencerede alınabilir: alınmadan pencere biterse gider (FOMO). Ödül: gem + o haftaya özel kozmetik.
// Kayıt: save.veri.retention.weekly_challenge + last_challenge_week (pencere başlangıcı) + challenge_start (ilk açılış günü).

const GUN_MS = 24 * 60 * 60 * 1000;

export class WeeklyChallengeManager {
  constructor({ save, para, saat, analytics, havuz, kozmetik, aktifMi = () => true }) {
    Object.assign(this, { save, para, saat, analytics, havuz, kozmetik, aktifMi });
    EventBus.on('boss_killed', () => this.updateProgress('boss_killed', 1));
    EventBus.on('run_completed', () => this.updateProgress('run_completed', 1));
    EventBus.on('enemy_killed', () => this.updateProgress('enemy_killed', 1));
    EventBus.on('weapon_used', ({ silah }) => {
      if (!silah || !this.aktifMi()) return;
      const w = this.#w();
      if (!w) return;
      w.silahlar ??= [];
      if (!w.silahlar.includes(silah)) { w.silahlar.push(silah); this.updateProgress('weapon_distinct', 1); }
    });
  }

  #r() { return this.save.veri.retention; }
  #w() { this.haftaKontrol(); return this.#r().weekly_challenge; }

  // Oyuncunun pencere başlangıcı: meydan okumanın açıldığı gün (yerel gece yarısı)
  #gunBas(gunMetni) { const [y, m, d] = gunMetni.split('-').map(Number); return new Date(y, m - 1, d).getTime(); }
  #pencere() {
    const r = this.#r();
    if (!r.challenge_start) return null;
    const bas = this.#gunBas(r.challenge_start);
    const no = Math.max(0, Math.floor(this.saat.gunFarki(r.challenge_start, this.saat.gun()) / 7));
    const pencereBas = new Date(bas); pencereBas.setDate(pencereBas.getDate() + no * 7);
    const bitis = new Date(pencereBas); bitis.setDate(bitis.getDate() + 7);
    return { no, anahtar: this.saat.gun(pencereBas.getTime()), bitis: bitis.getTime() };
  }
  haftaAnahtari() { return this.#pencere()?.anahtar ?? null; }

  haftaKontrol() {
    const r = this.#r();
    if (!r.challenge_start) {
      if (!this.aktifMi()) return null; // henüz açılmadı: pencere başlamaz
      r.challenge_start = this.saat.gun(); // bugün 1. gün
    }
    const p = this.#pencere();
    if (r.last_challenge_week !== p.anahtar || !r.weekly_challenge) {
      const t = this.havuz[p.no % this.havuz.length];
      r.weekly_challenge = { id: t.id, ilerleme: 0, tamam: false, alindi: false, silahlar: [], duyuruldu: false };
      r.last_challenge_week = p.anahtar;
      this.save.kaydet();
    }
    const w = r.weekly_challenge;
    if (!w.duyuruldu && this.aktifMi()) { w.duyuruldu = true; this.analytics.weeklyChallengeStarted(w.id); this.save.kaydet(); }
    return w;
  }

  // Açılmadan önce bile gösterilebilir: ilk pencerenin meydan okuması (kutlama önizlemesi için)
  ilkMeydanOkuma() { const t = this.havuz[0]; return { ...t, kozmetik: t.kozmetik ? { id: t.kozmetik, ...this.kozmetik.tanimlar[t.kozmetik] } : null }; }

  durum() {
    const w = this.#w();
    if (!w) { const t = this.ilkMeydanOkuma(); return { id: t.id, ad: t.ad, ilerleme: 0, hedef: t.hedef, tamam: false, alindi: false, odul: t.odul, kozmetik: t.kozmetik, kalanMs: 7 * GUN_MS, kalanGun: 7, baslamadi: true }; }
    const t = this.havuz.find((x) => x.id === w.id);
    const kalanMs = this.#pencere().bitis - this.saat.simdi();
    return {
      id: w.id, ad: t.ad, ilerleme: Math.min(w.ilerleme, t.hedef), hedef: t.hedef, tamam: w.tamam, alindi: w.alindi,
      odul: t.odul, kozmetik: t.kozmetik ? { id: t.kozmetik, ...this.kozmetik.tanimlar[t.kozmetik] } : null,
      kalanMs, kalanGun: Math.ceil(kalanMs / GUN_MS),
    };
  }

  updateProgress(olay, miktar = 1) {
    if (!this.aktifMi()) return;
    const w = this.#w();
    if (!w) return;
    const t = this.havuz.find((x) => x.id === w.id);
    if (!t || t.olay !== olay || w.tamam) return;
    w.ilerleme += miktar;
    if (w.ilerleme >= t.hedef) { w.tamam = true; this.analytics.weeklyChallengeCompleted(w.id); this.save.kaydet(); EventBus.emit('weekly_completed', { id: w.id }); }
    else if (olay !== 'enemy_killed') this.save.kaydet(); // düşman sayacı run sonunda yazılır (GameLoop/Daily kayıtla)
  }

  alinabilirMi() { const d = this.durum(); return d.tamam && !d.alindi; }

  claim() {
    if (!this.alinabilirMi()) return null;
    const d = this.durum();
    this.#r().weekly_challenge.alindi = true;
    this.para.odulVer(d.odul);
    if (d.kozmetik) this.kozmetik.ver(d.kozmetik.id);
    this.save.kaydet();
    return { odul: d.odul, kozmetik: d.kozmetik };
  }
}
