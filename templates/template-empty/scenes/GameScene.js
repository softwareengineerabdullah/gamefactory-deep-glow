import Phaser from 'phaser';
import { UIManager, TEMA } from '../../../core/UIManager.js';

// En küçük örnek oyun sahnesi: seviye verisini gösterir, "Kazan" / "Kaybet" ile akışı dener.
export default class GameScene extends Phaser.Scene {
  static KEY = 'template-empty:oyun';

  constructor() { super(GameScene.KEY); }

  init({ seviye, index, devam }) {
    this.seviye = seviye;
    this.index = index;
    this.devam = devam;
  }

  create() {
    const { width: w, height: h } = this.scale;
    const { ui, loop } = this.game.services;
    UIManager.zemin(this);
    ui.duraklatButonuEkle(this);

    UIManager.metin(this, w / 2, 160, this.seviye.ad, { boyut: 52, kalin: true });
    UIManager.metin(this, w / 2, 230, this.seviye.aciklama ?? '', { boyut: 28, renk: TEMA.soluk });
    if (this.devam) UIManager.metin(this, w / 2, 290, '(ödüllü reklamla devam)', { boyut: 24, renk: TEMA.soluk });

    // Seviye JSON'undaki "hedef" değeri kadar kutu: template'ler veriyi istediği gibi yorumlar.
    const adet = this.seviye.hedef ?? 3;
    for (let i = 0; i < adet; i++) {
      const x = w / 2 + (i - (adet - 1) / 2) * 110;
      this.add.rectangle(x, h * 0.45, 80, 80, 0xffc83d).setAngle(45);
    }

    UIManager.buton(this, w / 2, h * 0.65, 'Kazan', () => loop.kazan({ yildiz: Phaser.Math.Between(1, 3), skor: 100 * adet }));
    UIManager.buton(this, w / 2, h * 0.65 + 124, 'Kaybet', () => loop.kaybet({ sebep: 'test' }), { birincil: false });
  }
}
