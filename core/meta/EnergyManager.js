// Enerji (arayüzde "CAN" / lives): run başlatmak 1 can harcar; her 30 dakikada 1 dolar (en fazla 5).
// Kodda adı enerji kalır; oyuncuya gösterilen metinler i18n'den gelir (cur.energy, energy.*).
// Dolum, kayıtlı "son dolum" zamanından hesaplanır — uygulama kapalıyken de dolar.

export class EnergyManager {
  constructor(save, ads, saat, ayar) {
    this.save = save;
    this.ads = ads;
    this.saat = saat;
    this.maks = ayar.maks;
    this.dolumMs = ayar.dolumDk * 60 * 1000;
    this.gunlukReklam = ayar.gunlukReklam;
  }

  #durum() {
    const d = this.save.oku('meta:enerji', null) ?? { miktar: this.maks, son: this.saat.simdi() };
    const simdi = this.saat.simdi();
    if (d.miktar < this.maks) {
      const dolan = Math.floor((simdi - d.son) / this.dolumMs);
      if (dolan > 0) {
        d.miktar = Math.min(this.maks, d.miktar + dolan);
        d.son = d.miktar >= this.maks ? simdi : d.son + dolan * this.dolumMs;
      }
    } else {
      d.son = simdi;
    }
    return d;
  }

  #yaz(d) { this.save.yaz('meta:enerji', d); }

  miktar() { const d = this.#durum(); this.#yaz(d); return d.miktar; }

  // Bir sonraki enerjiye kalan süre (ms); dolu ise 0
  sonrakiMs() {
    const d = this.#durum();
    return d.miktar >= this.maks ? 0 : Math.max(0, d.son + this.dolumMs - this.saat.simdi());
  }

  harca(adet = 1) {
    const d = this.#durum();
    if (d.miktar < adet) return false;
    if (d.miktar >= this.maks) d.son = this.saat.simdi(); // dolum sayacı harcanınca başlar
    d.miktar -= adet;
    d.doluBildir = true; // tekrar tam dolunca "Canın doldu!" gösterilsin
    this.#yaz(d);
    return true;
  }

  // Can harcandıktan sonra tekrar tam dolduysa bir kez true döner (menüde "Canın doldu!" penceresi)
  doluBildirimiAl() {
    const d = this.#durum();
    if (!d.doluBildir || d.miktar < this.maks) return false;
    d.doluBildir = false;
    this.#yaz(d);
    return true;
  }

  ekle(adet = 1) {
    const d = this.#durum();
    d.miktar = Math.min(this.maks, d.miktar + adet);
    this.#yaz(d);
  }

  // "Reklam izle → 1 enerji" (günlük sınırlı). Meta kurulumunda reklamYoneticisi (RewardManager) bağlanır:
  // böylece enerji reklamı da diğer yerleşimler gibi tek kapıdan geçer ve 'ad_watched' olayı üretir.
  reklamYoneticisi = null;

  reklamKaldi() {
    if (this.reklamYoneticisi) return Math.min(this.reklamYoneticisi.kalan('energy_refill'), this.gunlukReklam);
    const r = this.save.oku('meta:enerjiReklam', { gun: '', adet: 0 });
    return r.gun === this.saat.gun() ? Math.max(0, this.gunlukReklam - r.adet) : this.gunlukReklam;
  }

  async reklamIzle() {
    if (this.miktar() >= this.maks || this.reklamKaldi() <= 0) return false;
    if (this.reklamYoneticisi) return (await this.reklamYoneticisi.showRewarded('energy_refill')).izlendi;
    return this.ads.showRewarded(() => {
      const gun = this.saat.gun();
      const r = this.save.oku('meta:enerjiReklam', { gun, adet: 0 });
      this.save.yaz('meta:enerjiReklam', { gun, adet: (r.gun === gun ? r.adet : 0) + 1 });
      this.ekle(1);
    });
  }
}
