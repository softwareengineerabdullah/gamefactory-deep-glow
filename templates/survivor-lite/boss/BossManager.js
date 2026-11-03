import Phaser from 'phaser';

// Boss davranış motoru: fazlar (can eşikleri) + saldırı desenleri. Tanımlar bosslar.js'ten gelir.
//   new BossManager(scene, api, tanim, d)  — d: boss sprite (physics image)
//   guncelle(dt)          → her kare: hareket, desen zamanlayıcı, mermiler, alanlar
//   hasarFiltre(miktar)   → kalkan fazında azaltılmış hasar
//   olumuOnle()           → true: boss ölmedi (Anka: yeniden doğuş)
//   temizle()             → mermi / alan / grafikleri sil
// api: { oyuncu, hasar(n), cagir(n, x, y), oyuncuYavas(ms), ipucu(metin, renk), taban: { hiz, hasar, atilmaHiz } }
// Desenler: atil · ciftAtil · halka · yelpaze · alanlar · kolIsini · donenKol · dalga · isinlan · cagir · kalkan · izBirak · yercekimi · zamanYavas · nefes

const MERMI_HIZ = 270;

export class BossManager {
  constructor(scene, api, tanim, d) {
    Object.assign(this, { scene, api, tanim, d });
    this.faz = 0;
    this.desenNo = 0;
    this.sayac = 1400; // ilk saldırıdan önce kısa nefes
    this.mermiler = [];
    this.alanlar = [];
    this.kullanilan = {};
    this.fazGecisleri = [];
    this.kilitSon = 0; // telegraf / atılma sırasında hareket yok
    this.kalkanSon = 0;
    this.dogdu = false;
    this.grafik = scene.add.graphics().setDepth(3500);
  }

  get fazTanim() { return this.tanim.fazlar[this.faz]; }
  get simdi() { return this.scene.time.now; }
  #hasar(oran) { return this.api.taban.hasar * oran; }

  // ------------------------------------------------------------ her kare
  guncelle(dt) {
    const d = this.d, o = this.api.oyuncu;
    if (!d.active) return;
    d.setDepth(this.scene.yDerinlik ? this.scene.yDerinlik(d.y) : d.y);
    this.#fazKontrol();
    // hareket
    if (d.atiliyor > 0) {
      d.atiliyor -= dt;
      if (d.atiliyor <= 0) this.#renkGeri();
    } else if (this.simdi < this.kilitSon) d.setVelocity(0, 0);
    else this.scene.physics.moveToObject(d, o, this.api.taban.hiz * (this.tanim.hiz ?? 1) * (this.fazTanim.hiz ?? 1));
    // desen zamanlayıcı
    this.sayac -= dt * 1000;
    if (this.sayac <= 0 && d.atiliyor <= 0 && this.simdi >= this.kilitSon) {
      const liste = this.fazTanim.desenler;
      const desen = liste[this.desenNo++ % liste.length];
      this.sayac = this.fazTanim.araMs ?? 2600;
      this.kullan(desen);
    }
    // kalkan görseli
    this.grafik.clear();
    if (this.simdi < this.kalkanSon) this.grafik.lineStyle(6, 0x9be7ff, 0.8).strokeCircle(d.x, d.y, d.tip.yaricap + 18);
    this.#mermiler(dt);
    this.#alanlar(dt);
    if (this.yercekimiSon > this.simdi) { // oyuncuyu kendine çeker
      const a = Phaser.Math.Angle.Between(o.x, o.y, d.x, d.y);
      o.x += Math.cos(a) * 110 * dt; o.y += Math.sin(a) * 110 * dt;
    }
  }

  #fazKontrol() {
    const d = this.d, oran = d.can / d.maksCan;
    const sonraki = this.tanim.fazlar[this.faz + 1];
    if (!sonraki || oran > sonraki.esik) return;
    this.faz += 1;
    this.desenNo = 0;
    this.sayac = 900;
    this.fazGecisleri.push({ faz: this.faz + 1, can: Math.round(oran * 100) });
    this.scene.cameras.main.flash(260, 255, 120, 120);
    this.scene.cameras.main.shake(260, 0.008);
    this.api.ipucu(this.api.fazMetni(this.faz + 1, this.fazTanim.ad), this.tanim.renk);
    if (this.fazTanim.renk) d.anaRenk = Phaser.Display.Color.HexStringToColor(this.fazTanim.renk).color;
    this.#renkGeri();
  }

  #renkGeri() { const d = this.d; if (d.active) (d.anaRenk ? d.setTint(d.anaRenk) : d.clearTint()); }

  hasarFiltre(miktar) { return this.simdi < this.kalkanSon ? miktar * 0.3 : miktar; }

  // Anka: ilk ölümde yarı canla yeniden doğar (2. faza geçer)
  olumuOnle() {
    if (!this.tanim.yenidenDogar || this.dogdu) return false;
    this.dogdu = true;
    const d = this.d;
    d.can = d.maksCan * 0.5;
    this.faz = Math.max(this.faz, this.tanim.fazlar.length - 1);
    this.desenNo = 0;
    this.sayac = 1200;
    this.fazGecisleri.push({ faz: this.faz + 1, can: 50, yenidenDogdu: true });
    this.kalkanSon = this.simdi + 1500;
    this.scene.cameras.main.flash(500, 255, 160, 60);
    this.api.ipucu(this.api.dogusMetni(), '#ff9f1c');
    this.api.efekt?.(d.x, d.y, 0xff9f1c, 260);
    return true;
  }

  temizle() {
    this.mermiler.forEach((m) => m.g.destroy());
    this.alanlar.forEach((a) => a.g?.destroy());
    this.mermiler = []; this.alanlar = [];
    this.grafik.destroy();
  }

  // ------------------------------------------------------------ desenler
  kullan(desen) {
    this.kullanilan[desen] = (this.kullanilan[desen] ?? 0) + 1;
    const f = this[`d_${desen}`];
    if (f) f.call(this, this.fazTanim.ayar?.[desen] ?? {});
  }

  #telegraf(ms, renk = 0xff7070) {
    this.kilitSon = this.simdi + ms;
    this.d.setTint(renk);
  }

  d_atil({ hiz = 1 } = {}) {
    const d = this.d;
    this.#telegraf(450);
    this.scene.time.delayedCall(450, () => {
      if (!d.active) return;
      this.scene.physics.moveToObject(d, this.api.oyuncu, this.api.taban.atilmaHiz * hiz * (this.fazTanim.hiz ?? 1));
      d.atiliyor = 0.6;
      if (this.izAcik) this.#izBirak();
    });
  }

  d_ciftAtil(a) {
    this.d_atil(a);
    this.scene.time.delayedCall(1150, () => this.d.active && this.d_atil(a));
  }

  #mermi(x, y, aci, { hiz = MERMI_HIZ, renk = 0xff4d6d, r = 12, hasar = 0.45, yanma = false } = {}) {
    const g = this.scene.add.circle(x, y, r, renk, 0.95).setStrokeStyle(3, 0xffffff, 0.7).setDepth(3550);
    this.mermiler.push({ g, vx: Math.cos(aci) * hiz, vy: Math.sin(aci) * hiz, bitis: this.simdi + 4500, r, hasar, yanma });
  }

  d_halka({ adet = 10, renk } = {}) {
    const d = this.d, kay = Math.random() * Math.PI;
    for (let i = 0; i < adet; i++) this.#mermi(d.x, d.y, kay + (i / adet) * Math.PI * 2, { renk: renk ?? this.#renk() });
  }

  d_yelpaze({ adet = 5, aci = 0.9, renk, yanma = false } = {}) {
    const d = this.d, o = this.api.oyuncu, merkez = Phaser.Math.Angle.Between(d.x, d.y, o.x, o.y);
    this.#telegraf(300);
    this.scene.time.delayedCall(300, () => {
      if (!d.active) return;
      for (let i = 0; i < adet; i++) this.#mermi(d.x, d.y, merkez - aci / 2 + (adet > 1 ? (i / (adet - 1)) * aci : aci / 2), { renk: renk ?? this.#renk(), hiz: MERMI_HIZ * 1.2, yanma });
      this.#renkGeri();
    });
  }

  // oyuncunun bulunduğu yere ve çevresine uyarı halkaları → 0,9 sn sonra patlar
  d_alanlar({ adet = 3, r = 90, renk = 0xff4d6d } = {}) {
    const o = this.api.oyuncu;
    for (let i = 0; i < adet; i++) {
      const x = o.x + (i ? Phaser.Math.Between(-220, 220) : 0), y = o.y + (i ? Phaser.Math.Between(-220, 220) : 0);
      const g = this.scene.add.circle(x, y, r, renk, 0.18).setStrokeStyle(4, renk, 0.9).setDepth(5);
      this.scene.tweens.add({ targets: g, alpha: 0.5, duration: 450, yoyo: true });
      this.alanlar.push({ tur: 'patlama', x, y, r, g, zaman: this.simdi + 900, renk });
    }
  }

  // 8 kol: önce ince uyarı çizgileri, 0,7 sn sonra ışın; donenKol: iki tur, ikincisi 22,5° kayık
  d_kolIsini({ adet = 8, kay = 0 } = {}) {
    const d = this.d, uzun = 560, baslangic = kay + Math.random() * 0.4;
    const kollar = Array.from({ length: adet }, (_, i) => baslangic + (i / adet) * Math.PI * 2);
    const g = this.scene.add.graphics().setDepth(3540);
    kollar.forEach((a) => g.lineStyle(3, 0xff4d6d, 0.7).lineBetween(d.x, d.y, d.x + Math.cos(a) * uzun, d.y + Math.sin(a) * uzun));
    this.#telegraf(700, 0xc77dff);
    this.alanlar.push({ tur: 'kol', x: d.x, y: d.y, kollar, uzun, g, zaman: this.simdi + 700 });
  }

  d_donenKol() {
    this.d_kolIsini({ adet: 8 });
    this.scene.time.delayedCall(1000, () => this.d.active && this.d_kolIsini({ adet: 8, kay: Math.PI / 8 }));
  }

  // genişleyen halka: geçerken hasar verir ve iter
  d_dalga({ hizi = 420, renk = 0x4cc9f0 } = {}) {
    const d = this.d;
    const g = this.scene.add.circle(d.x, d.y, 10).setStrokeStyle(10, renk, 0.8).setDepth(3540);
    this.alanlar.push({ tur: 'dalga', x: d.x, y: d.y, r: 10, hizi, g, bitis: this.simdi + 1400, vurdu: false });
  }

  d_isinlan() {
    const d = this.d, o = this.api.oyuncu;
    this.scene.tweens.add({ targets: d, alpha: 0, duration: 220, onComplete: () => {
      if (!d.active) return;
      const a = Math.random() * Math.PI * 2;
      d.setPosition(o.x + Math.cos(a) * 230, o.y + Math.sin(a) * 230);
      this.scene.tweens.add({ targets: d, alpha: 1, duration: 180 });
      this.isinlanma = (this.isinlanma ?? 0) + 1;
      this.scene.time.delayedCall(200, () => d.active && this.d_atil({ hiz: 1.25 }));
    } });
    this.kilitSon = this.simdi + 420;
  }

  d_cagir({ adet = 6 } = {}) { this.api.cagir(adet, this.d.x, this.d.y); }

  d_kalkan({ ms = 3000 } = {}) { this.kalkanSon = this.simdi + ms; }

  // atılırken yanan iz bırakır (bu fazda açık kalır)
  d_izBirak() { this.izAcik = true; this.d_atil(); }
  #izBirak() {
    for (let i = 0; i < 6; i++) this.scene.time.delayedCall(i * 100, () => {
      if (!this.d.active) return;
      const g = this.scene.add.circle(this.d.x, this.d.y, 44, 0xff7b2e, 0.35).setDepth(4);
      this.alanlar.push({ tur: 'iz', x: this.d.x, y: this.d.y, r: 44, g, bitis: this.simdi + 3000, tik: 0 });
    });
  }

  d_yercekimi() {
    this.yercekimiSon = this.simdi + 2500;
    const d = this.d;
    const g = this.scene.add.circle(d.x, d.y, 300, 0x9d4edd, 0.1).setStrokeStyle(4, 0xc77dff, 0.6).setDepth(4);
    this.scene.tweens.add({ targets: g, scale: 0.2, alpha: 0, duration: 2500, onComplete: () => g.destroy() });
    this.scene.time.delayedCall(2500, () => d.active && this.d_halka({ adet: 14, renk: 0xc77dff }));
  }

  d_zamanYavas() {
    this.api.oyuncuYavas(3000);
    this.scene.cameras.main.flash(200, 180, 220, 255);
    this.d_isinlan();
  }

  // ateş + su: önce yanan yelpaze, ardından su dalgası
  d_nefes() {
    this.d_yelpaze({ adet: 7, aci: 1.1, renk: 0xff7b2e, yanma: true });
    this.scene.time.delayedCall(800, () => this.d.active && this.d_dalga({ renk: 0x00b4d8 }));
  }

  #renk() { return Phaser.Display.Color.HexStringToColor(this.fazTanim.renk ?? this.tanim.renk).color; }

  // ------------------------------------------------------------ mermiler ve alanlar
  #mermiler(dt) {
    const o = this.api.oyuncu;
    this.mermiler = this.mermiler.filter((m) => {
      m.g.x += m.vx * dt; m.g.y += m.vy * dt;
      if (Phaser.Math.Distance.Between(m.g.x, m.g.y, o.x, o.y) < m.r + 22) {
        this.api.hasar(this.#hasar(m.hasar));
        if (m.yanma) this.api.yanma?.(2000);
        m.g.destroy(); return false;
      }
      if (this.simdi > m.bitis) { m.g.destroy(); return false; }
      return true;
    });
  }

  #alanlar(dt) {
    const o = this.api.oyuncu, simdi = this.simdi;
    this.alanlar = this.alanlar.filter((a) => {
      if (a.tur === 'patlama') {
        if (simdi < a.zaman) return true;
        if (Phaser.Math.Distance.Between(a.x, a.y, o.x, o.y) < a.r + 16) this.api.hasar(this.#hasar(0.8));
        this.api.efekt?.(a.x, a.y, a.renk, a.r * 2);
        a.g.destroy(); return false;
      }
      if (a.tur === 'kol') {
        if (simdi < a.zaman) return true;
        a.g.clear();
        a.kollar.forEach((k) => a.g.lineStyle(26, 0xc77dff, 0.55).lineBetween(a.x, a.y, a.x + Math.cos(k) * a.uzun, a.y + Math.sin(k) * a.uzun));
        const vurdu = a.kollar.some((k) => {
          const l = new Phaser.Geom.Line(a.x, a.y, a.x + Math.cos(k) * a.uzun, a.y + Math.sin(k) * a.uzun);
          return Phaser.Geom.Line.GetNearestPoint(l, new Phaser.Geom.Point(o.x, o.y)) && Phaser.Geom.Intersects.LineToCircle(l, new Phaser.Geom.Circle(o.x, o.y, 26));
        });
        if (vurdu) this.api.hasar(this.#hasar(0.7));
        this.kolVurus = (this.kolVurus ?? 0) + 1;
        this.#renkGeri();
        this.scene.tweens.add({ targets: a.g, alpha: 0, duration: 260, onComplete: () => a.g.destroy() });
        return false;
      }
      if (a.tur === 'dalga') {
        a.r += a.hizi * dt;
        a.g.setRadius(a.r);
        const u = Phaser.Math.Distance.Between(a.x, a.y, o.x, o.y);
        if (!a.vurdu && Math.abs(u - a.r) < 26) {
          a.vurdu = true;
          this.api.hasar(this.#hasar(0.6));
          const ac = Phaser.Math.Angle.Between(a.x, a.y, o.x, o.y);
          o.x += Math.cos(ac) * 90; o.y += Math.sin(ac) * 90; // itme
        }
        if (simdi > a.bitis) { a.g.destroy(); return false; }
        return true;
      }
      if (a.tur === 'iz') {
        if ((a.tik -= dt) <= 0 && Phaser.Math.Distance.Between(a.x, a.y, o.x, o.y) < a.r + 12) { a.tik = 0.5; this.api.hasar(this.#hasar(0.25)); }
        if (simdi > a.bitis) { a.g.destroy(); return false; }
        return true;
      }
      return false;
    });
  }
}
