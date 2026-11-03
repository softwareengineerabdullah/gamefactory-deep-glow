import Phaser from 'phaser';
import { SaveManager } from './SaveManager.js';
import { LevelLoader } from './LevelLoader.js';
import { Analytics } from './Analytics.js';
import { IAPManager } from './IAPManager.js';
import { AdManager } from './AdManager.js';
import { AudioManager } from './AudioManager.js';
import { UIManager, SAHNE } from './UIManager.js';
import { i18n } from './i18n/I18nManager.js';

// Ana oyun döngüsü ve sahne yönetimi.
// Template sözleşmesi (templates/<ad>/index.js default export):
//   id          : klasör adıyla aynı (ör. 'template-empty')       [zorunlu]
//   title       : menüde görünen oyun adı                          [zorunlu]
//   subtitle    : menüde başlığın altındaki metin                  [isteğe bağlı]
//   logo        : menüde başlık yerine çizilecek doku anahtarı (preload'da yüklenir) · logoPiksel: true → NEAREST [isteğe bağlı]
//   ikon        : { favicon, appleTouch } — web sekmesi ikonu (URL)  [isteğe bağlı]
//   gameScene   : seviye oynanan sahnenin anahtarı                 [zorunlu]
//   scenes      : template'in Phaser sahne sınıfları               [zorunlu]
//   preload(scene) : template varlıklarını yükler                  [isteğe bağlı]
//   ads         : AdManager ayarları + gerçek AdMob birimleri        [isteğe bağlı] (bkz. core/AdManager.js)
//   iap         : { magazaId } mağaza ürün kimliği eşlemesi          [isteğe bağlı] (bkz. core/IAPManager.js)
//   width/height: mantıksal çözünürlük (varsayılan 720x1280 dikey) [isteğe bağlı]
//   menuEk(scene): ana menüye ek parça çizer (ör. core/meta)     [isteğe bağlı]
//   oyna(scene) : menüdeki OYNA butonu (yoksa sıradaki seviye)     [isteğe bağlı]
//   meta        : core/meta içerik ezmeleri                        [isteğe bağlı]
//   i18n        : template metinleri: import.meta.glob('./locales/*.json', { import: 'default' })  [isteğe bağlı] (bkz. core/i18n)
//
// Oyun sahnesi seviyeyi init(data) içinde { seviye, index, devam } olarak alır ve bitince
//   this.game.services.loop.kazan({ yildiz, skor })  ya da  .kaybet({ sebep })  çağırır.

const VARSAYILAN_GEN = 720;
const VARSAYILAN_YUK = 1280;

class BootScene extends Phaser.Scene {
  constructor() { super('core:boot'); }

  preload() {
    const { template } = this.game.services;
    const { width: w, height: h } = this.scale;
    const cubuk = this.add.rectangle(w / 2 - 200, h / 2, 0, 16, 0xffc83d).setOrigin(0, 0.5);
    this.load.on('progress', (p) => { cubuk.width = 400 * p; });
    template.preload?.(this);
  }

  async create() {
    this.game.services.analytics.oyunAcildi();
    await this.game.services.i18n.hazir; // dil dosyası yüklenmeden menü çizilmez (yedek TR her zaman hazır)
    this.scene.start(SAHNE.MENU);
  }
}

export class GameLoop {
  constructor(template, { parent = 'oyun' } = {}) {
    for (const alan of ['id', 'title', 'gameScene', 'scenes']) {
      if (!template[alan]) throw new Error(`Template "${template.id ?? '?'}" içinde "${alan}" eksik`);
    }
    this.template = template;
    this.parent = parent;
    this.aktifSeviye = 0;
    this.baslangic = 0;

    const save = new SaveManager(template.id);
    const analytics = new Analytics(template.id);
    const iap = new IAPManager(save, analytics, template.iap);
    this.services = {
      template,
      loop: this,
      save,
      analytics,
      iap,
      ads: new AdManager(iap, analytics, template.ads),
      audio: new AudioManager(save),
      levels: new LevelLoader(template.id),
      i18n,
    };
    i18n.baslat({ save, analytics, template });
    this.services.ui = new UIManager(this.services);
  }

  start() {
    const t = this.template;
    // Web sekmesi: oyun adı + ikon (index.html tüm şablonlara ortak olduğu için çalışma anında)
    if (typeof document !== 'undefined') {
      document.title = t.title;
      const link = (rel, href) => { if (!href) return; let l = document.querySelector(`link[rel="${rel}"]`); if (!l) { l = document.createElement('link'); l.rel = rel; document.head.appendChild(l); } l.href = href; };
      link('icon', t.ikon?.favicon); link('apple-touch-icon', t.ikon?.appleTouch);
    }
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: this.parent,
      backgroundColor: t.seffaf === true ? 'rgba(15,16,32,0)' : '#0F1020',
      transparent: t.seffaf === true, // true: Phaser tuvali şeffaf, altındaki başka bir tuval (ör. Three.js) görünür
      scale: {
        // EXPAND: tasarım alanı (varsayılan 720x1280) her zaman görünür; uzun/geniş ekranlarda
        // kenar şerit kalmaz, sahne genişler. Arayüzü this.scale.width/height oranlarıyla yerleştirin.
        mode: Phaser.Scale.EXPAND,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: t.width ?? VARSAYILAN_GEN,
        height: t.height ?? VARSAYILAN_YUK,
      },
      input: { activePointers: 2 },
      scene: [BootScene, ...UIManager.sahneler(), ...t.scenes],
    });
    this.game.services = this.services;
    if (t.seffaf === true && typeof document !== 'undefined') { document.body.style.background = '#0F1020'; const kap = this.game.canvas.parentElement; if (kap) kap.style.position = 'relative'; }
    // Dokunma koordinatları tuvalin ekrandaki yerine göre hesaplanır; yerleşim sonradan değişirse
    // (güvenli alan, klavye, yön, adres çubuğu) Phaser'ın sakladığı konum eskir ve dokunma kayar.
    const yenile = () => this.game.scale.refresh();
    window.visualViewport?.addEventListener('resize', yenile);
    window.addEventListener('orientationchange', () => setTimeout(yenile, 300));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) yenile(); });
    [100, 500, 1500].forEach((ms) => setTimeout(yenile, ms));

    this.services.audio.bagla(this.game);
    i18n.bagla(this.game);
    this.services.ads.bagla(this.game);
    // Mağaza ve reklamlar paralel başlar; oyun ikisini de beklemeden açılır. "Reklamsız mı" bilgisi
    // kayıttan okunduğu için reklamların mağazayı beklemesi gerekmez (mağaza yanıtı yavaş olabilir).
    this.services.iap.baslat();
    this.services.ads.baslat();
    if (import.meta.env.DEV) window.gf = this.services; // geliştirirken konsoldan erişim
    return this;
  }

  // ---- seviye akışı
  devamSeviyesi() {
    const { levels, save } = this.services;
    return Math.min(save.acikSeviye(), Math.max(levels.sayi() - 1, 0));
  }

  seviyeBaslat(index, { devam = false } = {}) {
    const { levels, save, analytics, ads } = this.services;
    if (!levels.varMi(index)) { console.warn('[GameLoop] seviye yok:', index); return this.menuyeDon(); }
    if (!save.seviyeAcikMi(index)) { console.warn('[GameLoop] seviye kilitli:', index); return; }
    this.aktifSeviye = index;
    this.baslangic = Date.now();
    ads.bannerGizle();
    if (!devam) analytics.seviyeBasladi(index);
    this.#tekSahne(this.template.gameScene, { seviye: levels.al(index), index, devam });
  }

  // Hazır seviye verisiyle başlatır (ör. meta haritası: bölüm/seviye). ek alanlar oyun sahnesine aynen gider.
  seviyeVerisiyleBaslat(seviye, { index = 0, ...ek } = {}) {
    const { analytics, ads } = this.services;
    this.aktifSeviye = index;
    this.baslangic = Date.now();
    ads.bannerGizle();
    analytics.seviyeBasladi(index);
    this.#tekSahne(this.template.gameScene, { seviye, index, devam: false, ...ek });
  }

  // Diğer sahneleri kapatıp verilen sahneyi açar (ör. run sonunda harita ekranı)
  sahneAc(anahtar, veri) { this.#tekSahne(anahtar, veri); }

  // Ödüllü reklamdan sonra aynı seviyeye "devam" bayrağıyla döner (template ne yapacağına kendisi karar verir).
  devamEt(index) { this.seviyeBaslat(index, { devam: true }); }

  async kazan({ yildiz = 3, skor = null } = {}) {
    const { save, analytics, ads, iap } = this.services;
    const index = this.aktifSeviye;
    const sureSn = Math.round((Date.now() - this.baslangic) / 1000);
    save.seviyeTamamla(index, { yildiz, skor });
    analytics.seviyeBitti(index, { yildiz, skor, sureSn });
    iap.xpEkle(10 + yildiz * 5);
    await ads.seviyeSonu();
    this.#sonucGoster({ kazandi: true, index, yildiz, skor });
  }

  kaybet({ sebep = '', skor = null } = {}) {
    const index = this.aktifSeviye;
    this.services.analytics.seviyeKaybedildi(index, sebep);
    this.#sonucGoster({ kazandi: false, index, skor });
  }

  menuyeDon() { this.#tekSahne(SAHNE.MENU); }

  // ---- sahne yardımcıları
  #sonucGoster(veri) {
    const sm = this.game.scene;
    sm.pause(this.template.gameScene);
    sm.run(SAHNE.SONUC, veri);
    sm.bringToTop(SAHNE.SONUC);
  }

  // Çekirdek ve template sahnelerinin hepsini durdurup yalnızca istenen sahneyi açar.
  #tekSahne(anahtar, veri) {
    const sm = this.game.scene;
    sm.getScenes(false).forEach((s) => { if (s.scene.key !== anahtar && s.scene.key !== 'core:boot') sm.stop(s.scene.key); });
    sm.start(anahtar, veri);
  }
}
