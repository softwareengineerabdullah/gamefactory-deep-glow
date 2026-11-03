// İzometrik (2.5D) çizim yardımcıları: ızgara → ekran dönüşümü, platform, tahta, vida ve bilye dokuları.
// Görsel dosya kullanılmaz; her şey Phaser Graphics ile çizilip dokuya (texture) dönüştürülür.

export const RENKLER = {
  kirmizi: 0xe84855,
  mavi: 0x3d8bfd,
  sari: 0xffc83d,
  yesil: 0x3bb273,
  mor: 0x9b5de5,
  turuncu: 0xff8c42,
};

const AHSAP = [
  { ust: 0xd9a066, sag: 0x9c6332, on: 0xb57a43 },
  { ust: 0xcf9258, sag: 0x93592b, on: 0xab6f3b },
  { ust: 0xe0ac74, sag: 0xa56c3a, on: 0xbd8550 },
];

const koyulas = (renk, oran) => {
  const r = ((renk >> 16) & 255) * oran, g = ((renk >> 8) & 255) * oran, b = (renk & 255) * oran;
  return (r << 16) | (g << 8) | b;
};

export class Izometrik {
  constructor({ gen, derin, ekranGen, merkezY, maksKat }) {
    this.gen = gen;
    this.derin = derin;
    this.yG = Math.min(88, (ekranGen * 0.9) / (gen + derin)); // hücre yarım genişliği
    this.yY = this.yG * 0.5;                                      // hücre yarım yüksekliği
    this.kalinlik = this.yY * 0.75;                               // bir tahta katının ekrandaki kalınlığı
    this.ox = ekranGen / 2 - ((gen - derin) * this.yG) / 2;
    this.oy = merkezY - ((gen + derin) * this.yY) / 2 + (maksKat * this.kalinlik) / 2;
  }

  // ızgara (gx, gy) ve kat yüksekliği z → ekran noktası
  nokta(gx, gy, z = 0) {
    return { x: this.ox + (gx - gy) * this.yG, y: this.oy + (gx + gy) * this.yY - z * this.kalinlik };
  }

  merkez(gx, gy, z = 0) { return this.nokta(gx + 0.5, gy + 0.5, z); }

  // Zemin platformu: üst yüz, iki yan yüz ve bilye yuvaları
  platformCiz(scene) {
    const g = scene.add.graphics().setDepth(0);
    const T = this.kalinlik * 1.6;
    const A = this.nokta(0, 0), B = this.nokta(this.gen, 0), C = this.nokta(this.gen, this.derin), D = this.nokta(0, this.derin);
    g.fillStyle(0x000000, 0.3).fillEllipse((B.x + D.x) / 2, C.y + T + 30, (B.x - D.x) * 1.05, 70);
    g.fillStyle(0x4a3a5e, 1).fillPoints([B, C, { x: C.x, y: C.y + T }, { x: B.x, y: B.y + T }], true);
    g.fillStyle(0x5c4a73, 1).fillPoints([D, C, { x: C.x, y: C.y + T }, { x: D.x, y: D.y + T }], true);
    g.fillStyle(0x7a6596, 1).fillPoints([A, B, C, D], true);
    g.lineStyle(2, 0xffffff, 0.08);
    for (let i = 1; i < this.gen; i++) g.lineBetween(this.nokta(i, 0).x, this.nokta(i, 0).y, this.nokta(i, this.derin).x, this.nokta(i, this.derin).y);
    for (let j = 1; j < this.derin; j++) g.lineBetween(this.nokta(0, j).x, this.nokta(0, j).y, this.nokta(this.gen, j).x, this.nokta(this.gen, j).y);
    for (let y = 0; y < this.derin; y++) {
      for (let x = 0; x < this.gen; x++) {
        const m = this.merkez(x, y);
        g.fillStyle(0x3b2d4d, 1).fillEllipse(m.x, m.y + 2, this.yG * 0.78, this.yY * 0.78);
        g.fillStyle(0x2a2038, 1).fillEllipse(m.x, m.y + 4, this.yG * 0.62, this.yY * 0.56);
      }
    }
    return g;
  }

  // Tahta: dokusu çizilir, ekrandaki yerine bir Image olarak konur. Döndürülen image düşerken Matter gövdesi alır.
  tahtaCiz(scene, t, sira) {
    const renk = AHSAP[sira % AHSAP.length];
    const z = t.kat, z0 = t.kat - 1;
    const A = this.nokta(t.x, t.y, z), B = this.nokta(t.x + t.gen, t.y, z);
    const C = this.nokta(t.x + t.gen, t.y + t.derin, z), D = this.nokta(t.x, t.y + t.derin, z);
    const alt = (p) => ({ x: p.x, y: p.y + (z - z0) * this.kalinlik });
    const pay = 4;
    const minX = D.x - pay, maksX = B.x + pay, minY = A.y - pay, maksY = alt(C).y + pay;
    const yer = (p) => ({ x: p.x - minX, y: p.y - minY });

    const g = scene.make.graphics({ add: false });
    g.fillStyle(renk.sag, 1).fillPoints([B, C, alt(C), alt(B)].map(yer), true);
    g.fillStyle(renk.on, 1).fillPoints([D, C, alt(C), alt(D)].map(yer), true);
    g.fillStyle(renk.ust, 1).fillPoints([A, B, C, D].map(yer), true);
    // ahşap damarları: uzun kenara paralel ince çizgiler
    g.lineStyle(2, 0x7a4a22, 0.18);
    const uzunX = t.gen >= t.derin;
    for (let i = 1; i < 4; i++) {
      const f = i / 4;
      const [p, q] = uzunX
        ? [this.nokta(t.x, t.y + t.derin * f, z), this.nokta(t.x + t.gen, t.y + t.derin * f, z)]
        : [this.nokta(t.x + t.gen * f, t.y, z), this.nokta(t.x + t.gen * f, t.y + t.derin, z)];
      g.lineBetween(yer(p).x, yer(p).y, yer(q).x, yer(q).y);
    }
    g.lineStyle(2, 0xffffff, 0.35).strokePoints([D, A, B].map(yer), false);
    g.lineStyle(2, 0x4a2a10, 0.45).strokePoints([A, B, C, D].map(yer), true);

    const anahtar = `ms-tahta-${t.id}-${scene.sys.settings.key}-${Date.now()}`;
    g.generateTexture(anahtar, Math.ceil(maksX - minX), Math.ceil(maksY - minY));
    g.destroy();
    const img = scene.add.image(minX, minY, anahtar).setOrigin(0, 0);
    // Derinlik: yüksek kat her zaman üstte; aynı katta öndeki (gx+gy büyük) önde.
    img.setDepth(100 * t.kat + (t.x + t.gen + t.y + t.derin) * 0.5);
    img.dokuAnahtari = anahtar;
    return img;
  }

  // Ortak dokular: vida ve her renk için bilye (ölçeğe bağlı olduğu için seviye başına üretilir)
  dokulariUret(scene) {
    const sonek = Math.round(this.yG);
    const vidaR = Math.round(this.yY * 0.42);
    const bilyeR = Math.round(this.yY * 0.62);
    this.vidaAnahtari = `ms-vida-${sonek}`;
    this.bilyeR = bilyeR;

    if (!scene.textures.exists(this.vidaAnahtari)) {
      const g = scene.make.graphics({ add: false });
      const r = vidaR, c = r + 3;
      g.fillStyle(0x000000, 0.35).fillCircle(c + 1, c + 3, r);
      g.fillStyle(0x6b7280, 1).fillCircle(c, c, r);
      g.fillStyle(0xd7dbe3, 1).fillCircle(c, c, r * 0.82);
      g.fillStyle(0xffffff, 0.7).fillCircle(c - r * 0.3, c - r * 0.35, r * 0.25);
      g.lineStyle(Math.max(3, r * 0.22), 0x4b5260, 1);
      g.lineBetween(c - r * 0.5, c, c + r * 0.5, c);
      g.lineBetween(c, c - r * 0.5, c, c + r * 0.5);
      g.generateTexture(this.vidaAnahtari, c * 2 + 2, c * 2 + 4);
      g.destroy();
    }

    for (const [ad, renk] of Object.entries(RENKLER)) {
      const anahtar = `ms-bilye-${ad}-${sonek}`;
      if (scene.textures.exists(anahtar)) continue;
      const g = scene.make.graphics({ add: false });
      const r = bilyeR, c = r + 2;
      g.fillStyle(koyulas(renk, 0.62), 1).fillCircle(c, c, r);
      g.fillStyle(renk, 1).fillCircle(c - r * 0.08, c - r * 0.1, r * 0.88);
      g.fillStyle(0xffffff, 0.22).fillCircle(c - r * 0.2, c - r * 0.25, r * 0.55);
      g.fillStyle(0xffffff, 0.9).fillCircle(c - r * 0.38, c - r * 0.42, r * 0.2);
      g.generateTexture(anahtar, c * 2, c * 2);
      g.destroy();
    }
  }

  bilyeAnahtari(renk) { return `ms-bilye-${renk}-${Math.round(this.yG)}`; }
}
