import { EventBus } from '../EventBus.js';

// Battle Pass: 30 günlük sezon, 30 seviye, iki ray (ücretsiz + premium). FTUE: run_count ≥ 7'de açılır.
//   XP (EventBus'tan): run bitti +50 · boss +30 · günlük görev tamamlandı +40 · haftalık meydan okuma +100
//   Seviye n için gereken XP: 100, 150, 200, 250 … (ayar.esik: taban + artis × (n − 1))
//   getProgress()                 → sezon, seviye, seviyedeki XP / gereken, kalan gün, premium
//   claimReward(seviye, 'free' | 'premium') → ödül ya da null
//   purchasePremium()             → IAPManager.purchase('battle_pass_premium'); teslimde onPurchaseSuccess()
// Sezon oyuncuya özeldir: Battle Pass açıldığı gün başlar, 30 günde biter, yenisi kendiliğinden başlar.
// Sezon biterken ulaşılmış ama alınmamış ödüller otomatik verilir; kozmetikler kalıcıdır (CosmeticManager).
// Eski API korunur: durum(), xpEkle(), alinabilirMi(), odulAl(), sezon(), sezonBitir(), premiumAc().

const GUN_MS = 24 * 60 * 60 * 1000;
const SERIT = { free: 'ucretsiz', ucretsiz: 'ucretsiz', premium: 'premium' };

export class BattlePassManager {
  constructor(save, para, koleksiyon, ayar, { saat = null, kozmetik = null, iap = null, analytics = null, aktifMi = () => true } = {}) {
    this.save = save;
    this.para = para;
    this.koleksiyon = koleksiyon;
    Object.assign(this, { saat, kozmetik, iap, analytics, aktifMi });
    this.ayar = ayar;
    this.seviyeSayisi = ayar.seviye;
    this.sezonMs = (ayar.sezonGun ?? 30) * GUN_MS;
    // birikimli eşikler: toplamXp[n] = n. seviyeye ulaşmak için gereken toplam XP
    this.toplamXp = [0];
    for (let n = 1; n <= this.seviyeSayisi; n++) this.toplamXp.push(this.toplamXp[n - 1] + this.gerekenXp(n));
    this.yol = this.#yolUret();
    this.runXp = 0;
    this.runOnce = 0;

    const xp = ayar.xp ?? {};
    EventBus.on('run_started', () => { this.runXp = 0; this.runOnce = this.durum().seviye; });
    EventBus.on('run_completed', () => this.#kazan(xp.run ?? 0));
    EventBus.on('boss_killed', () => this.#kazan(xp.boss ?? 0));
    EventBus.on('quest_completed', () => this.#kazan(xp.gorev ?? 0));
    EventBus.on('weekly_completed', () => this.#kazan(xp.haftalik ?? 0));
  }

  gerekenXp(n) { return (this.ayar.esik?.taban ?? 100) + (this.ayar.esik?.artis ?? 50) * (n - 1); }

  #yolUret() {
    const a = this.ayar;
    return Array.from({ length: this.seviyeSayisi }, (_, i) => {
      const s = i + 1;
      const ucretsiz = { coin: s % 5 === 0 ? 200 : 100, ...(s % 2 === 0 ? { gem: 1 } : {}), ...(s % 3 === 0 ? { silahParca: 5 } : {}),
        ...(a.ucretsizKozmetik?.[s] ? { kozmetik: a.ucretsizKozmetik[s] } : {}) };
      let premium;
      if (s === this.seviyeSayisi && a.buyukOdul) premium = { ...a.buyukOdul };
      else if (a.kozmetik?.[s]) premium = { kozmetik: a.kozmetik[s] };
      else if (a.parcaSeviye?.[s]) premium = { parca: a.parcaSeviye[s] };
      else premium = s % 2 ? { coin: 500 } : { gem: 5 };
      if (s % 4 === 0 && !premium.kozmetik && s !== this.seviyeSayisi) premium.silahParca = 10; // silah parçası (5-10)
      if (a.ekipman?.[s] && !premium.kozmetik) premium.ekipman = a.ekipman[s]; // destansı / efsanevi ekipman
      return { seviye: s, ucretsiz, premium };
    });
  }

  #veri() { return this.save.oku('meta:battlePass', { xp: 0, alinan: [], premium: false, sezon: 1, sezonBas: 0 }); }
  #yaz(v) { this.save.yaz('meta:battlePass', v); }
  #simdi() { return this.saat ? this.saat.simdi() : Date.now(); }

  #kazan(miktar) {
    if (!(miktar > 0) || !this.aktifMi()) return;
    this.sezonKontrol();
    this.runXp += miktar;
    this.xpEkle(miktar);
  }

  // ------------------------------------------------------------ durum
  durum() {
    const v = this.#veri();
    let seviye = 0;
    while (seviye < this.seviyeSayisi && v.xp >= this.toplamXp[seviye + 1]) seviye++;
    const maks = seviye >= this.seviyeSayisi;
    const seviyeXp = maks ? 0 : v.xp - this.toplamXp[seviye];
    const gerekli = maks ? 0 : this.gerekenXp(seviye + 1);
    const bitis = v.sezonBas ? v.sezonBas + this.sezonMs : 0;
    const kalanMs = bitis ? Math.max(0, bitis - this.#simdi()) : this.sezonMs;
    return {
      xp: v.xp, seviye, ilerleme: maks ? 1 : seviyeXp / gerekli, seviyeXp, gerekli, maks,
      premium: v.premium, alinan: v.alinan, yol: this.yol, sezon: v.sezon ?? 1,
      bitis, kalanMs, kalanGun: Math.ceil(kalanMs / GUN_MS),
    };
  }

  getProgress() {
    const d = this.durum();
    return { season: d.sezon, level: d.seviye, maxLevel: this.seviyeSayisi, levelXp: d.seviyeXp, levelXpNeeded: d.gerekli,
      totalXp: d.xp, daysLeft: d.kalanGun, premium: d.premium, claimable: this.alinabilirSayisi(), ...d };
  }

  // Son run'da kazanılan XP (run sonu ekranı için)
  runOzeti() { return { xp: this.runXp, once: this.runOnce, simdi: this.durum().seviye }; }

  xpEkle(miktar) {
    const v = this.#veri();
    const once = this.durum().seviye;
    v.xp += Math.max(0, Math.floor(miktar));
    this.#yaz(v);
    return { once, simdi: this.durum().seviye };
  }

  // ------------------------------------------------------------ ödüller
  alinabilirMi(seviye, serit) {
    serit = SERIT[serit] ?? serit;
    const d = this.durum();
    if (seviye > d.seviye || seviye < 1) return false;
    if (serit === 'premium' && !d.premium) return false;
    return !d.alinan.includes(`${serit}:${seviye}`);
  }

  alinabilirSayisi() {
    return this.yol.reduce((n, y) => n + (this.alinabilirMi(y.seviye, 'ucretsiz') ? 1 : 0) + (this.alinabilirMi(y.seviye, 'premium') ? 1 : 0), 0);
  }

  odulAl(seviye, serit = 'ucretsiz') {
    serit = SERIT[serit] ?? serit;
    if (!this.alinabilirMi(seviye, serit)) return null;
    const odul = { ...this.yol[seviye - 1][serit] };
    this.#ver(odul);
    const v = this.#veri();
    v.alinan.push(`${serit}:${seviye}`);
    this.#yaz(v);
    return odul;
  }

  claimReward(seviye, track = 'free') { return this.odulAl(seviye, track); }

  #ver(odul) {
    this.para.odulVer(odul);
    if (odul.parca) this.koleksiyon.parcaEkle(this.koleksiyon.parcaHedefi(), odul.parca);
    if (odul.kozmetik) this.kozmetik?.ver(odul.kozmetik);
    if (odul.silahParca) this.silahParcaVer?.(odul.silahParca); // meta: ana silaha
    if (odul.ekipman && !odul.ekipmanId) odul.ekipmanId = this.ekipmanVer?.(odul.ekipman); // meta: EquipmentManager
  }

  // ------------------------------------------------------------ sezon
  sezon() { return this.#veri().sezon ?? 1; }

  // Gün kontrolünde çağrılır. Döner: null | { yeni: n } (ilk sezon başladı) | { bitti: {...}, yeni: n }
  sezonKontrol() {
    if (!this.aktifMi()) return null;
    const v = this.#veri();
    const simdi = this.#simdi();
    if (!v.sezonBas) { v.sezonBas = simdi; v.sezon ??= 1; this.#yaz(v); return { yeni: v.sezon, ilk: true }; }
    if (simdi < v.sezonBas + this.sezonMs) return null;
    const gecen = Math.floor((simdi - v.sezonBas) / this.sezonMs); // uzun süre gelmediyse birden çok sezon atlanır
    const bitti = this.#sezonuKapat();
    const yeni = this.#veri();
    yeni.sezon = bitti.sezon + gecen;
    yeni.sezonBas = v.sezonBas + gecen * this.sezonMs;
    this.#yaz(yeni);
    return { bitti, yeni: yeni.sezon };
  }

  // Ulaşılmış ama alınmamış ödülleri verir, yolu sıfırlar
  #sezonuKapat() {
    const d = this.durum();
    const toplam = { coin: 0, gem: 0, parca: 0 };
    const kozmetikler = [];
    for (const y of this.yol) {
      for (const serit of ['ucretsiz', 'premium']) {
        if (!this.alinabilirMi(y.seviye, serit)) continue;
        const o = this.yol[y.seviye - 1][serit];
        this.#ver(o);
        for (const k of ['coin', 'gem', 'parca']) toplam[k] += o[k] ?? 0;
        if (o.kozmetik) kozmetikler.push(o.kozmetik);
      }
    }
    const v = this.#veri();
    this.#yaz({ xp: 0, alinan: [], premium: false, sezon: v.sezon ?? 1, sezonBas: v.sezonBas, uyarilan: null });
    this.analytics?.olay('battle_pass_sezon_bitti', { sezon: d.sezon, seviye: d.seviye, premium: d.premium });
    return { sezon: d.sezon, seviye: d.seviye, odul: Object.fromEntries(Object.entries(toplam).filter(([, n]) => n > 0)), kozmetikler };
  }

  // Eski API: sezonu hemen bitirip yenisini başlatır
  sezonBitir() {
    const b = this.#sezonuKapat();
    const v = this.#veri();
    this.#yaz({ ...v, sezon: b.sezon + 1, sezonBas: this.#simdi() });
    return b;
  }

  // "Sezon bitiyor!" uyarısı: son 3 günde, her sezon bir kez
  uyariGerekli() {
    if (!this.aktifMi()) return false;
    const d = this.durum(), v = this.#veri();
    return Boolean(d.bitis) && d.kalanGun <= (this.ayar.uyariGun ?? 3) && v.uyarilan !== d.sezon;
  }
  uyariGosterildi() { const v = this.#veri(); v.uyarilan = v.sezon ?? 1; this.#yaz(v); }

  // ------------------------------------------------------------ premium
  async purchasePremium() {
    if (this.durum().premium) return true;
    if (!this.iap) return this.premiumAc();
    return this.iap.purchase('battle_pass_premium');
  }

  // IAPManager teslim kancası (battle_pass_premium)
  onPurchaseSuccess() {
    this.premiumAc();
    this.analytics?.olay('battle_pass_purchased', { sezon: this.sezon(), seviye: this.durum().seviye });
  }

  async premiumAc() {
    const v = this.#veri();
    v.premium = true;
    this.#yaz(v);
    return true;
  }

  // Geliştirici: n seviye atla
  seviyeAtla(n = 1) {
    const d = this.durum();
    const hedef = Math.min(this.seviyeSayisi, d.seviye + n);
    return this.xpEkle(this.toplamXp[hedef] - d.xp);
  }
}
