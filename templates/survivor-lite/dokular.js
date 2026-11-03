import Phaser from 'phaser';
import { AssetManager } from '../../core/AssetManager.js';
import { SPRITE } from './tema.js';
import { KARAKTERLER, SILAHLAR } from './icerik.js';

// Tüm görseller kodla çizilir ve bir kez dokuya dönüştürülür (görsel dosyası yok).

function doku(scene, anahtar, gen, yuk, ciz) {
  if (scene.textures.exists(anahtar)) return;
  const g = scene.make.graphics({ add: false });
  ciz(g, gen, yuk);
  g.generateTexture(anahtar, gen, yuk);
  g.destroy();
}

const koyu = (c, o = 0.6) => (((c >> 16 & 255) * o) << 16) | (((c >> 8 & 255) * o) << 8) | ((c & 255) * o);

function goz(g, x, y, r) {
  g.fillStyle(0xffffff, 1).fillCircle(x, y, r);
  g.fillStyle(0x111111, 1).fillCircle(x + r * 0.25, y + r * 0.1, r * 0.5);
}

export function dokulariHazirla(scene) {
  // karakterler
  for (const [id, k] of Object.entries(KARAKTERLER)) {
    doku(scene, `sl-kahraman-${id}`, 72, 72, (g) => {
      g.fillStyle(0x000000, 0.25).fillEllipse(36, 62, 46, 14);
      g.fillStyle(koyu(k.renk), 1).fillCircle(36, 36, 28);
      g.fillStyle(k.renk, 1).fillCircle(36, 33, 25);
      g.fillStyle(0xffffff, 0.25).fillCircle(28, 24, 9);
      goz(g, 28, 32, 6); goz(g, 44, 32, 6);
      if (id === 'ninja') g.fillStyle(0x1b1b2f, 1).fillRect(11, 22, 50, 8);
      if (id === 'robot') { g.lineStyle(3, 0x495057, 1).lineBetween(36, 8, 36, 0); g.fillStyle(0xe84855, 1).fillCircle(36, 2, 4); }
      if (id === 'buyucu') g.fillStyle(0x5a189a, 1).fillTriangle(16, 16, 56, 16, 36, -6);
      if (id === 'okcu') g.fillStyle(0x1b4332, 1).fillTriangle(10, 22, 62, 22, 36, 6);
    });
  }
  // düşmanlar
  doku(scene, 'sl-zombi', 48, 48, (g) => {
    g.fillStyle(0x386641, 1).fillCircle(24, 26, 21);
    g.fillStyle(0x6a994e, 1).fillCircle(24, 23, 19);
    g.fillStyle(0xd62828, 1).fillCircle(17, 21, 4).fillCircle(31, 21, 4);
    g.fillStyle(0x1b4332, 1).fillRect(15, 32, 18, 3);
  });
  doku(scene, 'sl-yarasa', 52, 36, (g) => {
    g.fillStyle(0x9d0208, 1).fillTriangle(0, 8, 22, 18, 10, 30).fillTriangle(52, 8, 30, 18, 42, 30);
    g.fillStyle(0xf72585, 1).fillCircle(26, 18, 13);
    g.fillStyle(0xffffff, 1).fillCircle(21, 16, 3).fillCircle(31, 16, 3);
  });
  doku(scene, 'sl-golem', 70, 70, (g) => {
    g.fillStyle(0x5d4037, 1).fillRoundedRect(4, 8, 62, 60, 16);
    g.fillStyle(0x8d6e63, 1).fillRoundedRect(4, 4, 62, 58, 16);
    g.fillStyle(0xffb703, 1).fillCircle(24, 28, 5).fillCircle(46, 28, 5);
    g.lineStyle(3, 0x4e342e, 1).lineBetween(14, 46, 56, 46);
  });
  doku(scene, 'sl-boss', 150, 150, (g) => {
    g.fillStyle(0x000000, 0.3).fillEllipse(75, 136, 120, 26);
    g.fillStyle(0x6a040f, 1).fillCircle(75, 78, 64);
    g.fillStyle(0xd00000, 1).fillCircle(75, 72, 60);
    g.fillStyle(0xffba08, 1).fillTriangle(28, 34, 46, 22, 20, 0).fillTriangle(122, 34, 104, 22, 130, 0);
    g.fillStyle(0xffffff, 1).fillCircle(56, 66, 12).fillCircle(94, 66, 12);
    g.fillStyle(0x000000, 1).fillCircle(59, 68, 6).fillCircle(91, 68, 6);
    g.fillStyle(0x370617, 1).fillRoundedRect(48, 96, 54, 14, 6);
  });
  // mermiler
  doku(scene, 'sl-mermi', 18, 18, (g) => { g.fillStyle(0xffd166, 1).fillCircle(9, 9, 8); g.fillStyle(0xffffff, 1).fillCircle(7, 7, 3); });
  doku(scene, 'sl-ok', 40, 10, (g) => { g.fillStyle(0x95d5b2, 1).fillRect(0, 4, 30, 3); g.fillStyle(0xffffff, 1).fillTriangle(30, 0, 40, 5, 30, 10); });
  doku(scene, 'sl-kure', 34, 34, (g) => {
    g.fillStyle(0xc77dff, 0.35).fillCircle(17, 17, 17);
    g.fillStyle(0xc77dff, 1).fillCircle(17, 17, 11);
    g.fillStyle(0xffffff, 1).fillCircle(14, 14, 4);
  });
  doku(scene, 'sl-lazer', 34, 6, (g) => { g.fillStyle(0x4cc9f0, 1).fillRect(0, 0, 34, 6); g.fillStyle(0xffffff, 1).fillRect(4, 2, 26, 2); });
  doku(scene, 'sl-shuriken', 40, 40, (g) => {
    g.fillStyle(0xe0e1dd, 1);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g.fillTriangle(20, 20, 20 + Math.cos(a) * 20, 20 + Math.sin(a) * 20, 20 + Math.cos(a + 0.9) * 9, 20 + Math.sin(a + 0.9) * 9);
    }
    g.fillStyle(0x495057, 1).fillCircle(20, 20, 4);
  });
  // toplanabilirler
  doku(scene, 'sl-xp', 20, 24, (g) => {
    g.fillStyle(0x2d6a4f, 1).fillTriangle(10, 0, 20, 12, 10, 24).fillTriangle(10, 0, 0, 12, 10, 24);
    g.fillStyle(0x74c69d, 1).fillTriangle(10, 2, 17, 12, 10, 12).fillTriangle(10, 2, 3, 12, 10, 12);
  });
  doku(scene, 'sl-coin', 22, 22, (g) => { g.fillStyle(0xb8860b, 1).fillCircle(11, 12, 10); g.fillStyle(0xffc83d, 1).fillCircle(11, 10, 10); });
  doku(scene, 'sl-patlama', 64, 64, (g) => { g.fillStyle(0xffffff, 1).fillCircle(32, 32, 32); });
}

// Zemin dokusu (bölgeye göre renk)
export function zeminDokusu(scene, anahtar, renk1, renk2) {
  doku(scene, anahtar, 128, 128, (g) => {
    g.fillStyle(renk1, 1).fillRect(0, 0, 128, 128);
    g.fillStyle(renk2, 1).fillRect(0, 0, 64, 64).fillRect(64, 64, 64, 64);
    g.fillStyle(0xffffff, 0.04);
    for (let i = 0; i < 10; i++) g.fillCircle((i * 37) % 128, (i * 71) % 128, 2 + (i % 3));
  });
}

// Koleksiyon ekranı için simge (core/meta → ikonCiz): tema sprite'ı varsa o, yoksa çizim yedeği
// gorsel: silah evrimi ({ renk, olcek }) — evrime göre renk ve boyut değişir
export function ikonCiz(scene, id, x, y, boyut, acik, gorsel = null) {
  dokulariHazirla(scene);
  const tema = SPRITE.oyuncu[id] ?? SPRITE.silah[id];
  const yedek = KARAKTERLER[id] ? `sl-kahraman-${id}` : (SILAHLAR[id]?.doku ?? 'sl-mermi');
  const temali = tema && AssetManager.var(scene, tema.key);
  const img = scene.add.image(x, y, temali ? tema.key : yedek);
  img.setScale((boyut * 2 * (temali ? tema.ikonOlcek ?? 1 : 1) * (gorsel?.olcek ?? 1)) / Math.max(img.width, img.height));
  if (!acik) img.setTint(0x444466);
  else if (gorsel?.renk) img.setTint(gorsel.renk);
  else if (temali && tema.tint) img.setTint(tema.tint);
  if (acik && temali && tema.key.startsWith('th-p-')) img.setBlendMode(Phaser.BlendModes.ADD); // parçacık ikonları ışık gibi
  return img;
}
