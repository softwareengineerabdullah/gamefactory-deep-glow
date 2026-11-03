import GameScene from './scenes/GameScene.js';

// Referans şablon. Yeni oyun: `npm run yeni -- oyun-adi` bu klasörü kopyalar.
// Sözleşmenin tamamı core/GameLoop.js dosyasının başında yazılı.
export default {
  id: 'template-empty',
  title: 'GameFactory',
  subtitle: 'Merhaba, GameFactory hazır',
  gameScene: GameScene.KEY,
  scenes: [GameScene],

  preload(scene) {
    // Template varlıkları burada yüklenir, ör.:
    // scene.load.image('oyuncu', new URL('./assets/oyuncu.png', import.meta.url).href);
    // scene.load.audio('muzik', new URL('./assets/muzik.mp3', import.meta.url).href);
  },

  ads: { gecisArasiSeviye: 3 },
};
