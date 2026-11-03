import MarbleScene from './scenes/MarbleScene.js';

// Marble Screw: vidaları doğru sırayla sök, tahtalar düşsün, açığa çıkan bilyeleri renk kaplarına sürükle.
// Seviyeler: levels/level_01..10.json — üretmek/doğrulamak için tools/seviye-uret.mjs
export default {
  id: 'marble-screw',
  title: 'Marble Screw',
  subtitle: 'Sök, düşür, sırala',
  gameScene: MarbleScene.KEY,
  scenes: [MarbleScene],

  preload(scene) {
    // Görseller kod ile çiziliyor (izometrik.js). Ses eklenince buradan yüklenir:
    // scene.load.audio('vida', new URL('./assets/vida.mp3', import.meta.url).href);
  },

  ads: { gecisArasiSeviye: 3, gecisArasiMinSn: 60 },
};
