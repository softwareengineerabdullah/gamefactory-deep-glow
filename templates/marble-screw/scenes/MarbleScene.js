import Phaser from 'phaser';
import { UIManager, TEMA } from '../../../core/UIManager.js';
import { Izometrik, RENKLER } from '../izometrik.js';

const icinde = (t, x, y) => x >= t.x && x < t.x + t.gen && y >= t.y && y < t.y + t.derin;
const ortusur = (a, b) => a.x < b.x + b.gen && b.x < a.x + a.gen && a.y < b.y + b.derin && b.y < a.y + a.derin;
const KAP_Y_PAYI = 210; // kapların ekranın altından uzaklığı
const PARMAK_PX = 26;   // parmak dokunuşunun yarıçapı (CSS piksel ≈ pt): ~52 pt çaplı alan, Apple'ın 44 pt alt sınırının üstü
const KALDIR = 64;      // tutulan bilye parmağın bu kadar üstünde durur (oyun birimi) — parmak bilyeyi örtmesin

export default class MarbleScene extends Phaser.Scene {
  static KEY = 'marble-screw:oyun';

  constructor() {
    // Matter.js yalnızca bu sahnede açılır; core'un oyun ayarına dokunmaya gerek kalmaz.
    super({ key: MarbleScene.KEY, physics: { default: 'matter', matter: { gravity: { y: 1.6 }, debug: false } } });
  }

  init({ seviye, index }) {
    this.seviye = seviye;
    this.index = index;
    this.hata = 0;
    this.bitti = false;
    this.yerlesen = 0;
  }

  create() {
    const { width: w, height: h } = this.scale;
    const s = this.seviye;
    this.srv = this.game.services;

    this.#arkaPlan(w, h);
    this.iso = new Izometrik({
      gen: s.platform.gen, derin: s.platform.derin, ekranGen: w,
      merkezY: (h - KAP_Y_PAYI) * 0.52 + 40, maksKat: Math.max(...s.tahtalar.map((t) => t.kat)),
    });
    this.iso.dokulariUret(this);
    this.iso.platformCiz(this);

    this.#bilyeleriKur();
    this.#tahtalariKur();
    this.#kaplariKur(w, h);
    this.#arayuz(w);
    this.#dokunmaKur();
    this.acigaCikar(false);

    this.events.once('shutdown', () => this.#temizle());
  }

  // ------------------------------------------------------------ kurulum
  #arkaPlan(w, h) {
    const g = this.add.graphics().setDepth(-10);
    g.fillGradientStyle(0x2b1e45, 0x2b1e45, 0x120f22, 0x120f22, 1);
    g.fillRect(0, 0, w, h);
    g.fillStyle(0xffffff, 0.04).fillCircle(w * 0.15, h * 0.2, 180).fillCircle(w * 0.9, h * 0.55, 240);
  }

  #bilyeleriKur() {
    this.bilyeler = this.seviye.bilyeler.map((b) => {
      const m = this.iso.merkez(b.x, b.y, 0);
      const img = this.add.image(m.x, m.y - this.iso.bilyeR * 0.45, this.iso.bilyeAnahtari(b.renk));
      img.setDepth(10 + (b.x + b.y) * 0.1);
      Object.assign(img, { renk: b.renk, gx: b.x, gy: b.y, evX: img.x, evY: img.y, evDerinlik: img.depth, yerlesti: false, acik: false });
      return img;
    });
  }

  #tahtalariKur() {
    this.tahtalar = this.seviye.tahtalar.map((veri, i) => {
      const t = { ...veri, dustu: false };
      t.img = this.iso.tahtaCiz(this, t, i);
      t.vidalar = veri.vidalar.map(([vx, vy]) => {
        const m = this.iso.merkez(vx, vy, t.kat);
        const v = this.add.image(m.x, m.y, this.iso.vidaAnahtari).setDepth(t.img.depth + 0.05);
        Object.assign(v, { gx: vx, gy: vy, tahta: t, sokuluyor: false });
        return v;
      });
      return t;
    });
  }

  #kaplariKur(w, h) {
    const adet = this.seviye.gorunurKap;
    this.kapGen = Math.min(150, (w - 80) / adet - 24);
    this.kapYuk = 150;
    this.kapY = h - KAP_Y_PAYI + 40;
    this.kapXler = Array.from({ length: adet }, (_, i) => w / 2 + (i - (adet - 1) / 2) * (this.kapGen + 24));
    this.kuyruk = [...this.seviye.kaplar];
    this.kaplar = this.kapXler.map((x) => this.#kapOlustur(x));
    this.#kuyrukGoster();
  }

  #kapOlustur(x, { kaydir = false } = {}) {
    const veri = this.kuyruk.shift();
    if (!veri) return null;
    const { kapGen: kg, kapYuk: ky } = this;
    const renk = RENKLER[veri.renk];
    const kap = this.add.container(x, this.kapY).setDepth(900);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3).fillRoundedRect(-kg / 2 + 4, -ky / 2 + 8, kg, ky, 26);
    g.fillStyle(0xffffff, 0.08).fillRoundedRect(-kg / 2, -ky / 2, kg, ky, 26);
    g.lineStyle(6, renk, 1).strokeRoundedRect(-kg / 2, -ky / 2, kg, ky, 26);
    g.fillStyle(renk, 1).fillRoundedRect(-kg / 2 + 14, -ky / 2 - 10, kg - 28, 18, 9);
    kap.add(g);

    // bilye yuvaları: 2 sütun
    const sutun = 2, satir = Math.ceil(veri.kapasite / sutun);
    const aralik = Math.min((kg - 30) / sutun, (ky - 30) / satir);
    const yuvalar = [];
    for (let i = 0; i < veri.kapasite; i++) {
      const sx = ((i % sutun) - (sutun - 1) / 2) * aralik;
      const sy = (satir - 1) / 2 * aralik - Math.floor(i / sutun) * aralik; // alttan yukarı dolar
      g.lineStyle(3, renk, 0.35).strokeCircle(sx, sy, aralik * 0.36);
      yuvalar.push({ x: sx, y: sy });
    }
    const k = { ...veri, dolu: 0, kap, yuvalar, olcek: (aralik * 0.36) / this.iso.bilyeR, x };
    if (kaydir) {
      kap.y = this.kapY + 260;
      this.tweens.add({ targets: kap, y: this.kapY, duration: 380, ease: 'Back.Out' });
    }
    return k;
  }

  #kuyrukGoster() {
    this.kuyrukYazi?.destroy();
    this.kuyrukNoktalar?.destroy();
    if (!this.kuyruk.length) return;
    const { width: w } = this.scale;
    const y = this.kapY - this.kapYuk / 2 - 48;
    this.kuyrukYazi = UIManager.metin(this, w / 2 - 20 - this.kuyruk.length * 16, y, 'Sırada:', { boyut: 22, renk: TEMA.soluk, hiza: 1 }).setDepth(900);
    const g = this.add.graphics().setDepth(900);
    this.kuyruk.forEach((k, i) => g.fillStyle(RENKLER[k.renk], 1).fillCircle(w / 2 - this.kuyruk.length * 16 + i * 32, y, 11));
    this.kuyrukNoktalar = g;
  }

  #arayuz(w) {
    this.srv.ui.duraklatButonuEkle(this);
    UIManager.metin(this, w / 2, 80, this.seviye.ad, { boyut: 46, kalin: true }).setDepth(1000);
    this.hataYazi = UIManager.metin(this, 40, 80, '', { boyut: 26, renk: TEMA.soluk, hiza: 0 }).setDepth(1000);
    this.#hataGuncelle();
    if (this.seviye.ipucu) {
      UIManager.metin(this, w / 2, 150, this.seviye.ipucu, { boyut: 24, renk: '#ffe9a8' })
        .setWordWrapWidth(w - 100).setDepth(1000);
    }
  }

  #hataGuncelle() { this.hataYazi.setText(`Hata: ${this.hata}`); }

  // ------------------------------------------------------------ kurallar
  ortuluMu(gx, gy, kat) { return this.tahtalar.some((o) => !o.dustu && o.kat > kat && icinde(o, gx, gy)); }
  tasiyorMu(t) { return this.tahtalar.some((o) => !o.dustu && o.kat === t.kat + 1 && ortusur(o, t)); }
  bilyeAcikMi(b) { return !this.tahtalar.some((t) => !t.dustu && icinde(t, b.gx, b.gy)); }

  vidaSok(v) {
    if (this.bitti || v.sokuluyor) return;
    const t = v.tahta;
    if (this.ortuluMu(v.gx, v.gy, t.kat)) return; // üstte tahta var, vida görünmüyor
    if (this.tasiyorMu(t)) { this.#cok(v); return; }

    v.sokuluyor = true;
    t.vidalar = t.vidalar.filter((x) => x !== v);
    this.srv.audio.efekt('vida');
    this.srv.audio.titret(12);
    this.tweens.add({
      targets: v, angle: 720, y: v.y - this.iso.kalinlik * 2.2, duration: 380, ease: 'Cubic.Out',
      onComplete: () => this.tweens.add({ targets: v, alpha: 0, scale: 0.4, duration: 160, onComplete: () => v.destroy() }),
    });
    if (!t.vidalar.length) this.time.delayedCall(260, () => this.#tahtaDusur(t));
  }

  #tahtaDusur(t, { dagit = false } = {}) {
    t.dustu = true;
    const img = t.img;
    img.setDepth(5000 + t.kat);
    const ox = img.x + img.width / 2, oy = img.y + img.height / 2;
    img.setOrigin(0.5).setPosition(ox, oy);
    this.matter.add.gameObject(img, {
      shape: { type: 'rectangle', width: img.width * 0.8, height: img.height * 0.45 },
      isSensor: true, frictionAir: 0.008,
    });
    img.setVelocity(Phaser.Math.FloatBetween(-2.5, 2.5) + (dagit ? Phaser.Math.FloatBetween(-6, 6) : 0), dagit ? -8 : -3.5);
    img.setAngularVelocity(Phaser.Math.FloatBetween(-0.05, 0.05) * (dagit ? 3 : 1));
    this.tweens.add({ targets: img, alpha: 0, delay: 500, duration: 700 });
    this.time.delayedCall(1400, () => { if (img.body) this.matter.world.remove(img.body); img.destroy(); });
    if (!dagit) this.acigaCikar(true);
  }

  // Yanlış vida: tüm yapı çöker, seviye baştan başlar.
  #cok(v) {
    this.bitti = true;
    this.srv.analytics.olay('yanlis_vida', { seviye: this.index + 1, tahta: v.tahta.id });
    this.srv.audio.titret(120);
    this.cameras.main.shake(380, 0.012);
    this.cameras.main.flash(220, 255, 70, 70);
    const kalan = this.tahtalar.filter((t) => !t.dustu);
    kalan.forEach((t) => t.vidalar.forEach((x) => x.destroy()));
    kalan.forEach((t, i) => this.time.delayedCall(i * 35, () => this.#tahtaDusur(t, { dagit: true })));
    this.bilyeler.filter((b) => !b.yerlesti).forEach((b) => {
      this.matter.add.gameObject(b, { shape: { type: 'circle', radius: this.iso.bilyeR }, isSensor: true });
      b.setDepth(5100).setVelocity(Phaser.Math.FloatBetween(-7, 7), Phaser.Math.FloatBetween(-10, -4));
    });
    this.time.delayedCall(1500, () => this.srv.loop.kaybet({ sebep: 'cokme' }));
  }

  // Üstü açılan bilyeleri tutulabilir yapar.
  acigaCikar(animasyon) {
    for (const b of this.bilyeler) {
      if (b.yerlesti || b.acik || !this.bilyeAcikMi(b)) continue;
      b.acik = true;
      if (animasyon) this.tweens.add({ targets: b, y: b.evY - 14, duration: 160, yoyo: true, ease: 'Quad.Out' });
    }
  }

  // ------------------------------------------------------------ dokunma: en yakın hedef + sürükle-bırak
  // Nesnelerin kendi dokunma alanları yerine sahne dokunuşu kullanılır: parmak alanındaki en yakın
  // görünür vida ya da açık bilye seçilir. Böylece tam üstüne basmak gerekmez ve küçük ızgarada
  // komşu hedefler birbirinin dokunuşunu çalmaz.
  #dokunmaKur() {
    this.tutulan = null;
    this.input.on('pointerdown', (p, ustundekiler) => {
      if (this.bitti || this.tutulan || ustundekiler.length) return; // duraklat gibi bir butona basıldı
      this.#halka(p.worldX, p.worldY);
      const hedef = this.#hedefBul(p.worldX, p.worldY);
      if (!hedef) return;
      if (hedef.tur === 'vida') this.#vidayaBas(hedef.nesne);
      else this.#bilyeyiTut(hedef.nesne, p);
    });
    this.input.on('pointermove', (p) => {
      if (this.tutulan && !this.bitti) this.tutulan.setPosition(p.worldX, p.worldY - KALDIR);
    });
    const birak = (p) => {
      const b = this.tutulan;
      if (!b) return;
      this.tutulan = null;
      if (!this.bitti) this.#birak(b, p);
    };
    this.input.on('pointerup', birak);
    this.input.on('pointerupoutside', birak);
  }

  // Dokunulan noktaya parmak yarıçapı içinde en yakın hedef (merkez uzaklığı ile).
  #hedefBul(x, y) {
    const r = PARMAK_PX * this.scale.displayScale.x;
    let en = null;
    const dene = (tur, nesne, yaricap) => {
      const d = Math.hypot(nesne.x - x, nesne.y - y);
      if (d <= r + yaricap && (!en || d < en.d)) en = { tur, nesne, d };
    };
    for (const b of this.bilyeler) if (b.acik && !b.yerlesti && !b.donuyor) dene('bilye', b, this.iso.bilyeR);
    for (const t of this.tahtalar) {
      if (t.dustu) continue;
      for (const v of t.vidalar) if (!v.sokuluyor && !this.ortuluMu(v.gx, v.gy, t.kat)) dene('vida', v, v.width / 2);
    }
    return en;
  }

  #vidayaBas(v) {
    // Yapıyı çökertecek vida yalnızca gerçekten üstüne basılınca sökülür; yanına değen parmak kaybettirmez.
    if (this.tasiyorMu(v.tahta)) {
      const p = this.input.activePointer;
      if (Math.hypot(v.x - p.worldX, v.y - p.worldY) > v.width * 0.75) return;
    }
    this.tweens.add({ targets: v, scale: 1.3, duration: 70, yoyo: true });
    this.vidaSok(v);
  }

  #bilyeyiTut(b, p) {
    this.tutulan = b;
    this.tweens.killTweensOf(b);
    b.setDepth(8000);
    this.tweens.add({ targets: b, x: p.worldX, y: p.worldY - KALDIR, scale: 1.25, duration: 90, ease: 'Quad.Out' });
    this.srv.audio.efekt('bilye-al');
    this.srv.audio.titret(8);
  }

  // Dokunulan yerde kısa bir halka: oyuncu dokunuşunun nereye düştüğünü görür.
  #halka(x, y) {
    const r = PARMAK_PX * this.scale.displayScale.x;
    const c = this.add.circle(x, y, r * 0.55).setStrokeStyle(4, 0xffffff, 0.55).setFillStyle(0xffffff, 0.08).setDepth(9000);
    this.tweens.add({ targets: c, scale: 1.5, alpha: 0, duration: 260, ease: 'Quad.Out', onComplete: () => c.destroy() });
  }

  #birak(b, p) {
    // Kap kontrolü bilyenin göründüğü yere göre yapılır (bilye parmağın üstünde durur); alan cömerttir.
    const kg = this.kapGen, ky = this.kapYuk;
    const ic = (k, x, y) => Math.abs(x - k.x) < kg / 2 + 24 && Math.abs(y - this.kapY) < ky / 2 + 60;
    const kap = this.kaplar.find((k) => k && (ic(k, b.x, b.y) || ic(k, p.worldX, p.worldY)));
    if (kap && kap.renk === b.renk && kap.dolu < kap.kapasite) return this.#yerlestir(b, kap);
    if (kap) {
      this.hata += 1;
      this.#hataGuncelle();
      this.srv.audio.titret(40);
      this.tweens.add({ targets: kap.kap, x: kap.x + 12, duration: 50, yoyo: true, repeat: 3, onComplete: () => kap.kap.setX(kap.x) });
    }
    b.donuyor = true;
    this.tweens.add({
      targets: b, x: b.evX, y: b.evY, scale: 1, duration: 220, ease: 'Quad.Out',
      onComplete: () => { b.setDepth(b.evDerinlik); b.donuyor = false; },
    });
  }

  #yerlestir(b, kap) {
    const yuva = kap.yuvalar[kap.dolu];
    kap.dolu += 1;
    b.yerlesti = true;
    this.yerlesen += 1;
    this.srv.audio.efekt('bilye-koy');
    this.tweens.add({
      targets: b, x: kap.kap.x + yuva.x, y: kap.kap.y + yuva.y, scale: kap.olcek, duration: 200, ease: 'Quad.Out',
      onComplete: () => {
        kap.kap.add(b);
        b.setPosition(yuva.x, yuva.y);
        if (kap.dolu === kap.kapasite) this.#kapDoldu(kap);
        else this.#bittiMi();
      },
    });
  }

  #kapDoldu(kap) {
    const i = this.kaplar.indexOf(kap);
    this.tweens.add({ targets: kap.kap, scale: 1.1, duration: 120, yoyo: true });
    this.tweens.add({
      targets: kap.kap, y: this.kapY + 300, alpha: 0, delay: 260, duration: 340, ease: 'Back.In',
      onComplete: () => {
        kap.kap.destroy();
        this.kaplar[i] = this.#kapOlustur(this.kapXler[i], { kaydir: true });
        this.#kuyrukGoster();
        this.#bittiMi();
      },
    });
  }

  #bittiMi() {
    if (this.bitti || this.yerlesen < this.bilyeler.length) return;
    this.bitti = true;
    const yildiz = this.hata === 0 ? 3 : this.hata <= 2 ? 2 : 1;
    const skor = Math.max(0, this.bilyeler.length * 100 - this.hata * 50);
    this.time.delayedCall(450, () => this.srv.loop.kazan({ yildiz, skor }));
  }

  #temizle() {
    for (const t of this.tahtalar ?? []) if (this.textures.exists(t.img.dokuAnahtari)) this.textures.remove(t.img.dokuAnahtari);
  }
}
