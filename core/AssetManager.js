import Phaser from 'phaser';

// Merkezi varlık kaydı ve yükleyici.
// ASSETS: anahtar → { key, path, type: 'image' | 'audio' | 'spritesheet', piksel?, frameConfig? }
// Core oyuna özel dosya yolu içermez; template kendi listesini kaydeder ve yükler:
//   AssetManager.kaydet([{ key: 'oyuncu', path: url, type: 'image', piksel: true }, ...]);
//   AssetManager.preload(scene);            // template.preload(scene) içinden
// Yüklenemeyen dosya oyunu durdurmaz: console.warn basılır, oyun o anahtar olmadan devam eder
// (template çizimle üretilmiş yedek dokuya düşebilir — bkz. AssetManager.var()).

export class AssetManager {
  static ASSETS = {};
  static hatali = new Set();

  static kaydet(liste) {
    for (const a of liste) {
      if (!a.key || !a.path || !['image', 'audio', 'spritesheet'].includes(a.type)) {
        console.warn('[AssetManager] geçersiz kayıt atlandı:', a);
        continue;
      }
      AssetManager.ASSETS[a.key] = a;
    }
  }

  static preload(scene, { sadece } = {}) {
    const yukle = scene.load;
    const liste = Object.values(AssetManager.ASSETS).filter((a) => !sadece || sadece.includes(a.key));
    let sayi = 0;
    for (const a of liste) {
      if (a.type === 'audio' ? scene.cache.audio.exists(a.key) : scene.textures.exists(a.key)) continue;
      if (a.type === 'image') yukle.image(a.key, a.path);
      else if (a.type === 'audio') yukle.audio(a.key, a.path);
      else yukle.spritesheet(a.key, a.path, a.frameConfig);
      sayi += 1;
    }
    if (!sayi) return;

    const hata = (dosya) => {
      AssetManager.hatali.add(dosya.key);
      console.warn(`[AssetManager] yüklenemedi, oyun devam ediyor: ${dosya.key} (${dosya.url})`);
    };
    yukle.on(Phaser.Loader.Events.FILE_LOAD_ERROR, hata);
    yukle.once(Phaser.Loader.Events.COMPLETE, () => {
      yukle.off(Phaser.Loader.Events.FILE_LOAD_ERROR, hata);
      // Piksel sanatı bulanıklaşmasın: yalnızca işaretli dokularda en yakın komşu filtresi
      for (const a of liste) {
        if (a.piksel && scene.textures.exists(a.key)) scene.textures.get(a.key).setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
      const yuklenen = liste.length - AssetManager.hatali.size;
      console.log(`[AssetManager] ${yuklenen}/${liste.length} varlık yüklendi`);
    });
  }

  // Varlık gerçekten yüklendi mi? (yüklenemediyse template yedeğine düşmek için)
  static var(scene, key) {
    const a = AssetManager.ASSETS[key];
    if (!a || AssetManager.hatali.has(key)) return false;
    return a.type === 'audio' ? scene.cache.audio.exists(key) : scene.textures.exists(key);
  }
}
