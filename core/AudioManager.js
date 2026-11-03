// Ses ve müzik kontrolü. Ayarlar SaveManager'da kalıcıdır.
// Yüklenmemiş bir ses anahtarı çağrılırsa sessizce atlanır (template henüz ses eklemediyse oyun çökmez).
//
// Olay → ses haritası: oyun kodu dosya adı yerine olay adı çalar, hangi sesin çalacağı template'in
// haritasından gelir (ör. theme-pack/audio-mapping.json). Harita yoksa olay sessizce geçilir.
//   audio.haritaKur({ player_shoot: { key: 'ses:player_shoot', ses: 0.3, aralikMs: 90 }, ... })
//   audio.olay('player_shoot')
export const SES_OLAYLARI = [
  'player_shoot', 'enemy_hit', 'enemy_death', 'pickup_xp', 'pickup_coin', 'level_up',
  'card_select', 'button_click', 'boss_spawn', 'player_death', 'revive',
  'drop', 'merge', 'boom', 'fail',
  'scratch', 'success',
];

export class AudioManager {
  constructor(save) {
    this.save = save;
    this.game = null;
    this.muzikAnahtari = null;
    this.muzik = null;
    this.harita = {};
    this.sonCalma = {};
  }

  haritaKur(harita) {
    this.harita = { ...this.harita, ...harita };
    const bilinmeyen = Object.keys(harita).filter((o) => !SES_OLAYLARI.includes(o));
    if (bilinmeyen.length) console.warn('[Audio] haritada core\'un tanımadığı olaylar var:', bilinmeyen);
  }

  // Olay adına göre ses çalar; aynı olay aralikMs içinde tekrar gelirse atlanır (ör. hızlı ateş).
  olay(ad) {
    const h = this.harita[ad];
    if (!h) return;
    const simdi = performance.now();
    if (simdi - (this.sonCalma[ad] ?? -Infinity) < (h.aralikMs ?? 0)) return;
    this.sonCalma[ad] = simdi;
    this.efekt(h.key, { ses: h.ses ?? 1 });
  }

  bagla(game) { this.game = game; }

  get muzikAcik() { return this.save.ayar('muzik'); }
  get efektAcik() { return this.save.ayar('efekt'); }

  #var(anahtar) { return this.game?.cache.audio.exists(anahtar); }

  muzikCal(anahtar, { ses = 0.5 } = {}) {
    this.muzikAnahtari = anahtar;
    if (this.muzik?.key === anahtar && this.muzik.isPlaying) return;
    this.muzik?.stop();
    this.muzik = null;
    if (!this.muzikAcik || !this.#var(anahtar)) return;
    this.muzik = this.game.sound.add(anahtar, { loop: true, volume: ses });
    this.muzik.play();
  }

  muzikDurdur() { this.muzik?.stop(); this.muzik = null; }

  efekt(anahtar, { ses = 1 } = {}) {
    if (!this.efektAcik || !this.#var(anahtar)) return;
    this.game.sound.play(anahtar, { volume: ses });
  }

  muzikAyarla(acik) {
    this.save.ayarla('muzik', acik);
    if (acik && this.muzikAnahtari) this.muzikCal(this.muzikAnahtari);
    else this.muzikDurdur();
  }

  efektAyarla(acik) { this.save.ayarla('efekt', acik); }

  titret(ms = 15) {
    // Tarayıcı, oyuncu sayfaya dokunmadan titreşime izin vermez (konsola hata düşer) → önce etkileşim olmalı
    const etkilesim = navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
    if (this.save.ayar('titresim') && navigator.vibrate && etkilesim) navigator.vibrate(ms);
  }
}
