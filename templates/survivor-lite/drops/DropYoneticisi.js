import { t } from '../../../core/i18n/I18nManager.js';
// Haritaya düşen ödül kapsülleri ("ışık düşüşü"): ekran dışındayken kenarda yön oku gösterir,
// 25 sn içinde alınmazsa kaybolur. Ödülün kendisi sahnede (dropOdulVer) verilir.
const ARALIK = [32, 48];     // iki düşüş arası sn
const OMUR = 25;             // sn
const MENZIL = [450, 900];   // oyuncuya uzaklık (dünya birimi)
const ALMA = 46;
const TURLER = [
  { tur: 'coin', agirlik: 30, renk: 0xffc83d, ad: 'Hazine' },
  { tur: 'can', agirlik: 22, renk: 0x3bd16f, ad: 'Şifa' },
  { tur: 'miknatis', agirlik: 18, renk: 0x4cc9f0, ad: 'Mıknatıs' },
  { tur: 'bomba', agirlik: 16, renk: 0xff7b54, ad: 'Patlama' },
  { tur: 'xp', agirlik: 14, renk: 0x74c69d, ad: 'Işık Akını' },
];

const rastgele = (a, b) => a + Math.random() * (b - a);

export class DropYoneticisi {
  constructor(sahne, dunya) {
    this.s = sahne;
    this.dunya = dunya;
    this.liste = [];
    this.acc = 0;
    this.sonraki = rastgele(...ARALIK) * 0.6; // ilk düşüş biraz erken
    this.ok = sahne.add.triangle(0, 0, 0, 0, 22, 0, 11, -26, 0xffffff, 0.9).setScrollFactor(0).setDepth(1600).setVisible(false);
  }

  get aktif() { return !this.s.sen?.xpKapali && !this.s.sen?.tutorial && !this.s.bitti; }

  guncelle(dt) {
    if (!this.aktif) { this.ok.setVisible(false); return; }
    this.acc += dt;
    if (this.acc >= this.sonraki && !this.s.boss && this.liste.length < 2) { this.acc = 0; this.sonraki = rastgele(...ARALIK); this.dusur(); }
    const o = this.s.oyuncu;
    let enYakin = null, enYakinU = Infinity;
    this.liste = this.liste.filter((d) => {
      d.omur -= dt;
      const u = Math.hypot(d.x - o.x, d.y - o.y);
      if (u < ALMA) { this.#al(d); return false; }
      if (d.omur <= 0) { this.#yokOl(d); return false; }
      d.gorsel.setAlpha(d.omur < 6 ? (Math.floor(d.omur * 6) % 2 ? 0.35 : 1) : 1);
      if (u < enYakinU) { enYakinU = u; enYakin = d; }
      return true;
    });
    this.#okuGuncelle(enYakin, enYakinU);
  }

  dusur(tur, x, y, altin = false) {
    const o = this.s.oyuncu;
    const secim = tur ? TURLER.find((t) => t.tur === tur) : this.#sec();
    if (x === undefined) {
      const a = Math.random() * Math.PI * 2, r = rastgele(...MENZIL);
      const sinir = this.dunya ? [60, this.dunya - 60] : null;
      x = o.x + Math.cos(a) * r; y = o.y + Math.sin(a) * r;
      if (sinir) { x = Math.min(Math.max(x, sinir[0]), sinir[1]); y = Math.min(Math.max(y, sinir[0]), sinir[1]); }
    }
    const k = this.s.add.container(x, y).setDepth(9);
    const halka = this.s.add.circle(0, 0, 34, secim.renk, 0.22).setStrokeStyle(3, secim.renk, 0.9);
    const kutu = this.s.add.rectangle(0, 2, 30, 22, altin ? 0xffd166 : secim.renk, 1).setStrokeStyle(3, 0xffffff, 0.9);
    const kapak = this.s.add.rectangle(0, -11, 34, 9, 0xffffff, 0.85);
    const isik = this.s.add.circle(0, -34, 5, 0xffffff, 0.9).setBlendMode('ADD');
    k.add([halka, kutu, kapak, isik]);
    this.s.tweens.add({ targets: halka, scale: 1.35, alpha: 0.05, duration: 900, repeat: -1 });
    this.s.tweens.add({ targets: isik, y: -52, alpha: 0.2, duration: 700, repeat: -1 });
    k.setScale(0.1); this.s.tweens.add({ targets: k, scale: altin ? 1.35 : 1, duration: 350, ease: 'Back.Out' });
    this.liste.push({ x, y, tur: secim.tur, renk: secim.renk, ad: secim.ad, gorsel: k, omur: OMUR, altin });
  }

  #sec() {
    let r = Math.random() * TURLER.reduce((t, x) => t + x.agirlik, 0);
    for (const t of TURLER) { r -= t.agirlik; if (r <= 0) return t; }
    return TURLER[0];
  }

  #al(d) {
    this.s.dropOdulVer(d.tur, d.x, d.y, d.altin);
    const yazi = this.s.add.text(d.x, d.y - 30, t(`drop.${d.tur}`), { fontFamily: 'sans-serif', fontSize: '26px', fontStyle: 'bold', color: '#fff', stroke: '#000', strokeThickness: 5 }).setOrigin(0.5).setDepth(1550);
    this.s.tweens.add({ targets: yazi, y: yazi.y - 60, alpha: 0, duration: 900, onComplete: () => yazi.destroy() });
    this.#yokOl(d);
  }

  #yokOl(d) { this.s.tweens.killTweensOf(d.gorsel.list); d.gorsel.destroy(); }

  #okuGuncelle(d, u) {
    const kam = this.s.cameras.main;
    if (!d || kam.worldView.contains(d.x, d.y)) { this.ok.setVisible(false); return; }
    const mx = kam.width / 2, my = kam.height / 2;
    const a = Math.atan2(d.y - (kam.worldView.centerY), d.x - kam.worldView.centerX);
    const kx = Math.cos(a), ky = Math.sin(a);
    const t = Math.min((mx - 50) / Math.abs(kx || 1e-6), (my - 50) / Math.abs(ky || 1e-6));
    this.ok.setVisible(true).setPosition(mx + kx * t, my + ky * t).setRotation(a + Math.PI / 2).setFillStyle(d.renk, 0.95);
  }
}
