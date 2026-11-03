import { UIManager } from './UIManager.js';

// Run içi HP (sağlık) barı — ekrana sabit, üst orta. Template oyun sahnesinde kullanır:
//   this.hp = new HpBar(this, { x: w / 2, y: 108 });   her karede: this.hp.guncelle(can, maksCan)
//   this.hp.parla(2000)  → dikkat çekmek için parlar (run başı; %25 altına düşünce kendiliğinden)
//   this.hp.gizle() / goster()
// Renk: >%50 turkuaz · %25–50 sarı · <%25 kırmızı. İçinde "85/100". Hasar alınca 0,1 sn beyaz flaş + sarsılma;
// kritikte (<%25) hafif sürekli titreme. Solunda biyolüminesans kalkan ikonu. HP 0 olunca bar kaybolur.

export const HP_RENK = { iyi: 0x00e5cc, orta: 0xffc83d, kritik: 0xff4757 };
const KRITIK = 0.25, ORTA = 0.5;

export class HpBar {
  constructor(scene, { x, y, gen = 360, yuk = 20, derinlik = 2000 } = {}) {
    this.scene = scene;
    this.gen = gen; this.yuk = yuk;
    const k = this.k = scene.add.container(x, y).setDepth(derinlik).setScrollFactor(0);
    this.isik = scene.add.rectangle(0, 0, gen + 26, yuk + 22, HP_RENK.iyi, 0).setBlendMode('ADD');
    const zemin = scene.add.rectangle(0, 0, gen + 6, yuk + 6, 0x000000, 0.65).setStrokeStyle(2, 0xffffff, 0.35);
    this.dolgu = scene.add.rectangle(-gen / 2, 0, gen, yuk, HP_RENK.iyi).setOrigin(0, 0.5);
    this.parilti = scene.add.rectangle(-gen / 2, -yuk / 4, gen, yuk / 3, 0xffffff, 0.22).setOrigin(0, 0.5);
    this.flas = scene.add.rectangle(0, 0, gen, yuk, 0xffffff, 0);
    this.metin = UIManager.metin(scene, 0, 1, '', { boyut: 15, kalin: true });
    this.metin.setStroke('#000000', 4);
    this.kalkan = this.#kalkan(-gen / 2 - 30, 0);
    k.add([this.isik, zemin, this.dolgu, this.parilti, this.flas, this.metin, this.kalkan]);
    k.list.forEach((o) => o.setScrollFactor(0)); // kamera takip ederken yerinde kalsın
    this.x0 = x;
    this.onceki = null;
    this.oran = 1;
    this.renk = HP_RENK.iyi;
    this.kritik = false;
  }

  // Biyolüminesans kalkan
  #kalkan(x, y) {
    const g = this.scene.add.graphics({ x, y });
    const s = 15;
    const nokta = (a, b) => ({ x: a * s, y: b * s });
    const sekil = [nokta(0, -1.15), nokta(0.95, -0.7), nokta(0.85, 0.35), nokta(0, 1.15), nokta(-0.85, 0.35), nokta(-0.95, -0.7)];
    g.fillStyle(HP_RENK.iyi, 0.22).fillCircle(0, 0, s * 1.7);
    g.fillStyle(0x0b3d4a, 1).fillPoints(sekil, true);
    g.lineStyle(3, HP_RENK.iyi, 1).strokePoints(sekil, true);
    g.fillStyle(0x9ff7ff, 1).fillCircle(0, -s * 0.15, s * 0.28);
    g.fillStyle(0x9ff7ff, 0.6).fillCircle(-s * 0.35, s * 0.4, s * 0.12).fillCircle(s * 0.38, s * 0.3, s * 0.1);
    this.scene.tweens.add({ targets: g, alpha: 0.7, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    return g;
  }

  guncelle(can, maks) {
    const c = Math.max(0, Math.ceil(can));
    if (this.onceki !== null && c === this.onceki && maks === this.maks) return;
    const azaldi = this.onceki !== null && c < this.onceki;
    this.onceki = c; this.maks = maks;
    const oran = this.oran = maks > 0 ? Math.max(0, Math.min(1, can / maks)) : 0;
    this.renk = oran > ORTA ? HP_RENK.iyi : oran >= KRITIK ? HP_RENK.orta : HP_RENK.kritik;
    this.dolgu.setFillStyle(this.renk).width = this.gen * oran;
    this.parilti.width = this.gen * oran;
    this.isik.setFillStyle(this.renk, this.isik.fillAlpha);
    this.metin.setText(`${c}/${Math.round(maks)}`);
    if (c <= 0) { this.gizle(); return; }
    if (azaldi) this.#hasarGeribildirim(oran);
    const kritik = oran < KRITIK;
    if (kritik && !this.kritik) { this.parla(2000); this.#titremeBaslat(); }
    if (!kritik && this.kritik) this.#titremeDurdur();
    this.kritik = kritik;
  }

  #hasarGeribildirim(oran) {
    this.scene.tweens.killTweensOf(this.flas);
    this.flas.setAlpha(1);
    this.scene.tweens.add({ targets: this.flas, alpha: 0, duration: 100 }); // 0,1 sn beyaz flaş
    if (this.titreme) return;
    const siddet = 3 + (1 - oran) * 5; // can azaldıkça daha çok sarsılır
    this.scene.tweens.add({ targets: this.k, x: { from: this.x0 - siddet, to: this.x0 + siddet }, duration: 40, yoyo: true, repeat: 2, onComplete: () => { this.k.x = this.x0; } });
  }

  #titremeBaslat() {
    this.#titremeDurdur();
    this.titreme = this.scene.time.addEvent({ delay: 70, loop: true, callback: () => { this.k.x = this.x0 + Math.random() * 3 - 1.5; } });
  }
  #titremeDurdur() { this.titreme?.remove(); this.titreme = null; this.k.x = this.x0; }

  parla(ms = 2000) {
    this.scene.tweens.killTweensOf(this.isik);
    this.isik.setFillStyle(this.renk, 0.55);
    this.parliyor = true;
    this.scene.tweens.add({ targets: this.isik, fillAlpha: 0.08, duration: 250, yoyo: true, repeat: Math.max(0, Math.round(ms / 500) - 1),
      onComplete: () => { this.isik.setFillStyle(this.renk, 0); this.parliyor = false; } });
  }

  gizle() { this.#titremeDurdur(); this.k.setVisible(false); }
  goster() { this.k.setVisible(true); this.onceki = null; }
  get gorunur() { return this.k.visible; }
}
