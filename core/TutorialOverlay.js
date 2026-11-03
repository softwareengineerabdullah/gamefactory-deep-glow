import { UIManager, TEMA } from './UIManager.js';

// Öğretici katman: yarı saydam karartma + hedefi gösteren parlayan halka ve hareket eden parmak + metin balonu.
// Katman dokunmayı ENGELLEMEZ (oyuncu öğretilen hareketi yapabilsin).
// ilerleme() 0..1 döndürür; 1'e ulaşınca katman kaybolur ve bitince() çağrılır.
//
//   new TutorialOverlay(scene, {
//     hedef: { x, y },                       // ekran koordinatı (kamera kaymasından etkilenmez)
//     metin: 'Sağ alttaki joystick ile hareket et',
//     ilerleme: () => joystickSuresi / 3,
//     bitince: () => { ... },
//   });

export class TutorialOverlay {
  constructor(scene, { hedef, metin, ilerleme, bitince, karartma = 0.5, parmakHareket = 'daire' }) {
    this.scene = scene;
    this.ilerleme = ilerleme;
    this.bitince = bitince;
    this.bitti = false;
    const { width: w, height: h } = scene.scale;
    const D = 4500;
    const sabit = (o) => { o.setScrollFactor?.(0); o.setDepth?.(D); o.list?.forEach(sabit); return o; };

    this.parcalar = [];
    const ekle = (o) => { this.parcalar.push(sabit(o)); return o; };

    ekle(scene.add.rectangle(0, 0, w, h, 0x000000, karartma).setOrigin(0));
    // hedefin etrafı aydınlık kalsın: parlak halka + yumuşak ışık
    ekle(scene.add.circle(hedef.x, hedef.y, 130, 0xffffff, 0.08));
    const halka = ekle(scene.add.circle(hedef.x, hedef.y, 110).setStrokeStyle(6, TEMA.vurgu, 1));
    this.tweenler = [];
    this.tweenler.push(scene.tweens.add({ targets: halka, scale: 1.18, alpha: 0.35, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' }));

    // parmak: çizim (emoji değil) — hedefin üzerinde küçük daireler çizer, joystick hareketini taklit eder
    const parmak = ekle(TutorialOverlay.parmak(scene, hedef.x, hedef.y));
    if (parmakHareket === 'daire') {
      const yol = { a: 0 };
      this.tweenler.push(scene.tweens.add({
        targets: yol, a: Math.PI * 2, duration: 1600, repeat: -1,
        onUpdate: () => parmak.setPosition(hedef.x + Math.cos(yol.a) * 46, hedef.y + Math.sin(yol.a) * 46 + 20),
      }));
    } else {
      this.tweenler.push(scene.tweens.add({ targets: parmak, y: hedef.y + 34, duration: 500, yoyo: true, repeat: -1 }));
    }

    // metin balonu hedefin üstünde
    const by = Math.max(140, hedef.y - 290);
    const balon = scene.add.container(w / 2, by);
    balon.add(UIManager.panel(scene, -300, -70, 600, 140, { kenar: TEMA.vurgu, kalinlik: 4, yaricap: 26 }));
    balon.add(UIManager.metin(scene, 0, -20, metin, { boyut: 30, kalin: true }).setWordWrapWidth(540));
    balon.add(scene.add.rectangle(-240, 40, 480, 12, 0x34365c).setOrigin(0, 0.5));
    this.cubuk = scene.add.rectangle(-240, 40, 0, 12, TEMA.vurgu).setOrigin(0, 0.5);
    balon.add(this.cubuk);
    ekle(balon);
    balon.setScale(0.9).setAlpha(0);
    scene.tweens.add({ targets: balon, scale: 1, alpha: 1, duration: 250, ease: 'Back.Out' });

    this.guncelle = () => this.#guncelle();
    scene.events.on('update', this.guncelle);
    scene.events.once('shutdown', () => this.yokEt());
  }

  static parmak(scene, x, y) {
    const k = scene.add.container(x, y);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-17, 6, 40, 70, 18);
    g.fillStyle(0xffe0c2, 1).fillRoundedRect(-20, 0, 40, 70, 18);   // parmak
    g.fillStyle(0xffe0c2, 1).fillRoundedRect(-34, 34, 68, 64, 22);  // avuç
    g.fillStyle(0xffffff, 0.9).fillRoundedRect(-12, 6, 24, 18, 8);  // tırnak
    g.lineStyle(3, 0x8a5a3b, 0.6).strokeRoundedRect(-20, 0, 40, 70, 18).strokeRoundedRect(-34, 34, 68, 64, 22);
    k.add(g);
    return k;
  }

  #guncelle() {
    if (this.bitti) return;
    const p = Math.max(0, Math.min(1, this.ilerleme()));
    this.cubuk.width = 480 * p;
    if (p >= 1) {
      this.bitti = true;
      this.scene.tweens.add({ targets: this.parcalar, alpha: 0, duration: 300, onComplete: () => { this.yokEt(); this.bitince?.(); } });
    }
  }

  yokEt() {
    this.scene.events.off('update', this.guncelle);
    this.tweenler?.forEach((t) => t.remove());
    this.tweenler = [];
    this.parcalar.forEach((o) => o.destroy());
    this.parcalar = [];
  }
}
