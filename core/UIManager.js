import Phaser from 'phaser';
import { i18n, t, DILLER } from './i18n/I18nManager.js';

// Tüm template'lerde aynı görünen ortak arayüz: ana menü, seviye seçimi, ayarlar, duraklatma ve seviye sonu.
// Template yalnızca başlık/alt başlık metnini verir; görünüm burada sabittir.
// Tüm metinler core/i18n üzerinden gelir (t('anahtar')); dil değişince açık sahneler yeniden çizilir.

export const TEMA = {
  zemin: 0x0f1020,
  panel: 0x1b1d3a,
  panelKenar: 0x2e3166,
  vurgu: 0xffc83d,
  vurguMetin: '#1a1400',
  metin: '#ffffff',
  soluk: '#9aa0c8',
  kilit: 0x34365c,
  yazi: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
};

export const SAHNE = {
  MENU: 'core:menu',
  SEVIYELER: 'core:seviyeler',
  AYARLAR: 'core:ayarlar',
  DURAKLAT: 'core:duraklat',
  SONUC: 'core:sonuc',
};

const svc = (scene) => scene.game.services;

// ---------------------------------------------------------------- yardımcılar
export class UIManager {
  constructor(services) { this.services = services; }

  // İsteğe bağlı görünüm (deri): template UI sprite'ı verirse butonlar/paneller onunla çizilir.
  //   UIManager.deri = { buton: { key, kenar: [sol, sağ, üst, alt] }, panel: { key, kenar },
  //                      renk: { birincil, birincilMetin, ikincil, ikincilMetin, panel, panelSaydamlik, neon } }
  // Deri yoksa ya da doku yüklenemediyse çizimle üretilen varsayılan görünüm kullanılır.
  static deri = null;

  static #deriVar(scene, tur) {
    const d = UIManager.deri?.[tur];
    return d && scene.textures.exists(d.key) ? d : null;
  }

  // Panel: sol üst (x, y), boyut (gen, yuk). Deri varsa yarı saydam UI Pack paneli + neon kenar.
  static panel(scene, x, y, gen, yuk, { kenar = null, kalinlik = 3, dolgu = null, alfa = null, yaricap = 24 } = {}) {
    const d = UIManager.#deriVar(scene, 'panel');
    const r = UIManager.deri?.renk ?? {};
    const k = scene.add.container(x, y);
    if (d) {
      const ns = scene.add.nineslice(0, 0, d.key, null, gen, yuk, ...d.kenar).setOrigin(0);
      ns.setTint(dolgu ?? r.panel ?? TEMA.panel).setAlpha(alfa ?? r.panelSaydamlik ?? 1);
      k.add(ns);
      const g = scene.add.graphics();
      const neon = kenar ?? r.neon ?? TEMA.panelKenar;
      g.lineStyle(kalinlik + 6, neon, 0.18).strokeRoundedRect(0, 0, gen, yuk, yaricap); // hafif ışıma
      g.lineStyle(kalinlik, neon, 1).strokeRoundedRect(0, 0, gen, yuk, yaricap);
      k.add(g);
    } else {
      const g = scene.add.graphics().fillStyle(dolgu ?? TEMA.panel, alfa ?? 1).fillRoundedRect(0, 0, gen, yuk, yaricap);
      g.lineStyle(kalinlik, kenar ?? TEMA.panelKenar, 1).strokeRoundedRect(0, 0, gen, yuk, yaricap);
      k.add(g);
    }
    return k;
  }

  static metin(scene, x, y, yazi, { boyut = 32, renk = TEMA.metin, kalin = false, hiza = 0.5, aile = TEMA.yazi } = {}) {
    return scene.add.text(x, y, yazi, {
      fontFamily: aile, fontSize: `${boyut}px`, color: renk,
      fontStyle: kalin ? 'bold' : 'normal', align: 'center', rtl: i18n.isRTL(),
    }).setOrigin(hiza, 0.5);
  }

  // RTL'de yatay konumu aynalar (soldan sağa dizilen öğeler sağdan sola dizilir)
  static ayna(scene, x) { return i18n.isRTL() ? scene.scale.width - x : x; }

  // Metin verilen genişliğe sığmazsa küçültülür; setText sonrası da yeniden sığdırılır (uzun çeviriler için)
  static sigdir(yazi, maksGen) {
    const ilk = yazi.setText.bind(yazi);
    const olc = () => { yazi.setScale(1); if (yazi.width > maksGen) yazi.setScale(maksGen / yazi.width); };
    yazi.setText = (v) => { ilk(v); olc(); return yazi; };
    olc();
    return yazi;
  }

  static buton(scene, x, y, yazi, tikla, { gen = 420, yuk = 96, birincil = true, boyut = 34 } = {}) {
    if (UIManager.#deriVar(scene, 'buton')) return UIManager.#deriButon(scene, x, y, yazi, tikla, { gen, yuk, birincil, boyut });
    const k = scene.add.container(x, y);
    const zemin = scene.add.graphics();
    const ciz = (basili) => {
      zemin.clear();
      zemin.fillStyle(birincil ? TEMA.vurgu : TEMA.panel, 1);
      zemin.lineStyle(4, birincil ? 0xffffff : TEMA.panelKenar, birincil ? 0.35 : 1);
      const dy = basili ? 4 : 0;
      if (!basili) { zemin.fillStyle(0x000000, 0.25); zemin.fillRoundedRect(-gen / 2, -yuk / 2 + 8, gen, yuk, 28); }
      zemin.fillStyle(birincil ? TEMA.vurgu : TEMA.panel, 1);
      zemin.fillRoundedRect(-gen / 2, -yuk / 2 + dy, gen, yuk, 28);
      zemin.strokeRoundedRect(-gen / 2, -yuk / 2 + dy, gen, yuk, 28);
      etiket.y = dy;
    };
    const etiket = UIManager.metin(scene, 0, 0, yazi, { boyut, kalin: true, renk: birincil ? TEMA.vurguMetin : TEMA.metin });
    UIManager.sigdir(etiket, gen - 36);
    k.add([zemin, etiket]);
    ciz(false);
    k.setSize(gen, yuk).setInteractive({ useHandCursor: true });
    k.on('pointerdown', () => { ciz(true); svc(scene).audio.titret(); svc(scene).audio.olay('button_click'); });
    k.on('pointerout', () => ciz(false));
    k.on('pointerup', () => { ciz(false); tikla(); });
    k.etiket = etiket;
    return k;
  }

  static #deriButon(scene, x, y, yazi, tikla, { gen, yuk, birincil, boyut }) {
    const d = UIManager.deri.buton, r = UIManager.deri.renk ?? {};
    const renk = birincil ? (r.birincil ?? TEMA.vurgu) : (r.ikincil ?? TEMA.panel);
    const basik = Phaser.Display.Color.ValueToColor(renk).darken(18).color;
    const k = scene.add.container(x, y);
    const ns = scene.add.nineslice(0, 0, d.key, null, gen, yuk, ...d.kenar).setTint(renk);
    const etiket = UIManager.metin(scene, 0, -3, yazi, { boyut, kalin: true, renk: birincil ? (r.birincilMetin ?? TEMA.vurguMetin) : (r.ikincilMetin ?? TEMA.metin) });
    UIManager.sigdir(etiket, gen - 36);
    k.add([ns, etiket]);
    const ciz = (b) => { ns.setTint(b ? basik : renk); ns.y = b ? 3 : 0; etiket.y = b ? 0 : -3; };
    k.setSize(gen, yuk).setInteractive({ useHandCursor: true });
    k.on('pointerdown', () => { ciz(true); svc(scene).audio.titret(); svc(scene).audio.olay('button_click'); });
    k.on('pointerout', () => ciz(false));
    k.on('pointerup', () => { ciz(false); tikla(); });
    k.etiket = etiket;
    return k;
  }

  // Emoji yerine çizilmiş kilit: bazı WebView'larda emoji kutu olarak görünür.
  static kilit(scene, x, y) {
    const g = scene.add.graphics();
    g.lineStyle(7, 0x9aa0c8, 1).beginPath().arc(x, y - 10, 16, Math.PI, 0).strokePath();
    g.fillStyle(0x9aa0c8, 1).fillRoundedRect(x - 24, y - 10, 48, 38, 8);
    return g;
  }

  static yuvarlakButon(scene, x, y, simge, tikla, { cap = 92 } = {}) {
    return UIManager.buton(scene, x, y, simge, tikla, { gen: cap, yuk: cap, birincil: false, boyut: 40 });
  }

  static zemin(scene) {
    const { width: w, height: h } = scene.scale;
    scene.cameras.main.setBackgroundColor(TEMA.zemin);
    const g = scene.add.graphics();
    for (let i = 0; i < 18; i++) {
      g.fillStyle(0xffffff, 0.03 + (i % 3) * 0.015);
      g.fillCircle((i * 197) % w, (i * 331) % h, 40 + ((i * 53) % 120));
    }
    return g;
  }

  // Oyun sahnesine sağ üstte duraklat butonu ekler.
  duraklatButonuEkle(scene) {
    const { width: w } = scene.scale;
    return UIManager.yuvarlakButon(scene, w - 70, 80, 'II', () => {
      scene.scene.pause();
      scene.scene.launch(SAHNE.DURAKLAT, { oyunSahnesi: scene.scene.key });
      scene.scene.bringToTop(SAHNE.DURAKLAT);
    }).setDepth(1000);
  }

  static sahneler() { return [MenuScene, SeviyeScene, AyarlarScene, DuraklatScene, SonucScene]; }
}

// ---------------------------------------------------------------- ana menü
class MenuScene extends Phaser.Scene {
  constructor() { super(SAHNE.MENU); }

  create() {
    const { width: w, height: h } = this.scale;
    const { template, loop } = svc(this);
    UIManager.zemin(this);
    if (template.logo && this.textures.exists(template.logo)) {
      // Şablon logosu (logoPiksel: true → keskin NEAREST büyütme; yoksa yumuşak ölçekleme)
      if (template.logoPiksel) this.textures.get(template.logo).setFilter(Phaser.Textures.FilterMode.NEAREST);
      const logo = this.add.image(w / 2, h * 0.29, template.logo);
      logo.setScale(Math.min((w * 0.92) / logo.width, (h * 0.38) / logo.height));
      this.logo = logo;
    } else {
      const baslik = UIManager.metin(this, w / 2, h * 0.28, template.title, { boyut: 76, kalin: true });
      if (baslik.width > w * 0.9) baslik.setScale((w * 0.9) / baslik.width); // uzun başlık ekrana sığsın
      if (template.subtitle) UIManager.metin(this, w / 2, h * 0.28 + 80, t(template.subtitle), { boyut: 30, renk: TEMA.soluk });
    }

    // Template ilk oturumda bazı butonları gizleyebilir: menuButonlari(scene) → { seviyeler, ayarlar }
    const goster = { seviyeler: true, ayarlar: true, ...template.menuButonlari?.(this) };
    UIManager.buton(this, w / 2, h * 0.56, t('btn.play'), () => (template.oyna ? template.oyna(this) : loop.seviyeBaslat(loop.devamSeviyesi())));
    let y = h * 0.56;
    if (goster.seviyeler) UIManager.buton(this, w / 2, (y += 124), t('btn.levels'), () => this.scene.start(SAHNE.SEVIYELER), { birincil: false });
    if (goster.ayarlar) UIManager.buton(this, w / 2, (y += 124), t('btn.settings'), () => this.scene.start(SAHNE.AYARLAR, { geri: SAHNE.MENU }), { birincil: false });

    svc(this).ads.bannerGoster('alt');
    // Template menüye kendi parçalarını ekleyebilir (ör. meta katmanının para çubuğu ve sekmeleri).
    template.menuEk?.(this);
  }
}

// ---------------------------------------------------------------- seviye seçimi
class SeviyeScene extends Phaser.Scene {
  constructor() { super(SAHNE.SEVIYELER); }

  create() {
    const { width: w, height: h } = this.scale;
    const { levels, save, loop } = svc(this);
    UIManager.zemin(this);
    UIManager.metin(this, w / 2, 150, t('btn.levels'), { boyut: 56, kalin: true });

    const sutun = 4, hucre = 140, bosluk = 24;
    const solX = w / 2 - ((sutun - 1) * (hucre + bosluk)) / 2;
    levels.tumu().forEach((s, i) => {
      const x = solX + (i % sutun) * (hucre + bosluk);
      const y = 300 + Math.floor(i / sutun) * (hucre + bosluk);
      const acik = save.seviyeAcikMi(i);
      const g = this.add.graphics();
      g.fillStyle(acik ? TEMA.panel : TEMA.kilit, 1).lineStyle(4, acik ? TEMA.panelKenar : TEMA.kilit, 1);
      g.fillRoundedRect(x - hucre / 2, y - hucre / 2, hucre, hucre, 24).strokeRoundedRect(x - hucre / 2, y - hucre / 2, hucre, hucre, 24);
      if (!acik) UIManager.kilit(this, x, y);
      if (acik) {
        UIManager.metin(this, x, y - 12, String(i + 1), { boyut: 48, kalin: true });
        const yildiz = save.yildiz(i);
        UIManager.metin(this, x, y + 38, '★'.repeat(yildiz) + '☆'.repeat(3 - yildiz), { boyut: 22, renk: '#ffc83d' });
        this.add.zone(x, y, hucre, hucre).setInteractive({ useHandCursor: true }).on('pointerup', () => loop.seviyeBaslat(i));
      }
    });

    UIManager.buton(this, w / 2, h - 140, t('btn.back'), () => this.scene.start(SAHNE.MENU), { birincil: false });
  }
}

// ---------------------------------------------------------------- ayarlar
class AyarlarScene extends Phaser.Scene {
  constructor() { super(SAHNE.AYARLAR); }

  init(data) { this.geri = data?.geri ?? SAHNE.MENU; this.geriVeri = data?.geriVeri; }

  create() {
    const { width: w, height: h } = this.scale;
    const { audio, save, iap } = svc(this);
    UIManager.zemin(this);
    UIManager.metin(this, w / 2, 130, t('btn.settings'), { boyut: 56, kalin: true });

    const anahtar = (y, ad, oku, yaz) => {
      const b = UIManager.buton(this, w / 2, y, '', () => { yaz(!oku()); guncelle(); }, { birincil: false, gen: 520, yuk: 84 });
      const guncelle = () => b.etiket.setText(t('settings.toggle', { name: t(ad), state: t(oku() ? 'settings.on' : 'settings.off') }));
      guncelle();
    };
    anahtar(250, 'settings.music', () => audio.muzikAcik, (v) => audio.muzikAyarla(v));
    anahtar(350, 'settings.sfx', () => audio.efektAcik, (v) => audio.efektAyarla(v));
    anahtar(450, 'settings.haptics', () => save.ayar('titresim'), (v) => save.ayarla('titresim', v));
    // Dil / Language: seçilince anında uygulanır (sahne yeni dille yeniden çizilir)
    UIManager.metin(this, w / 2, 545, t('settings.languageTitle'), { boyut: 26, kalin: true, renk: TEMA.soluk });
    DILLER.forEach((d, i) => {
      const secili = d.kod === i18n.getCurrentLanguage();
      const x = w / 2 + (i % 2 ? 135 : -135), y = 610 + Math.floor(i / 2) * 72;
      const b = UIManager.buton(this, UIManager.ayna(this, x), y, secili ? `✓ ${d.ad}` : d.ad, () => { if (!secili) i18n.setLanguage(d.kod); },
        { birincil: secili, gen: 255, yuk: 62, boyut: 24 });
      b.dil = d.kod;
    });

    // Meta katmanı varsa (Gem Al ekranı kayıtlıysa) mağaza bağlantısı
    const gemAlVar = Boolean(this.game.scene.keys['meta:gemshop']) && !iap.kapali;
    if (gemAlVar) {
      UIManager.buton(this, w / 2, 850, t('gem_shop_title'), () => this.scene.start('meta:gemshop', { geri: SAHNE.AYARLAR }), { birincil: false, gen: 520, yuk: 76, boyut: 30 });
    }
    const ry = gemAlVar ? 945 : 860;
    // "Reklamları Kaldır" (no_ads): yalnızca geçiş reklamlarını kaldırır, ödüllü reklamlar isteğe bağlı kalır.
    // Fiyat IAPManager'dan gelir; işlem sürerken tekrar basılamaz.
    if (!iap.kapali) {
      let mesgul = false;
      const reklamsizSatinAl = () => this.game.services.meta?.reklamsiz?.purchaseNoAds() ?? iap.purchase('no_ads');
      const reklamEtiketi = () => {
        if (iap.reklamsizMi()) return t('noads.active');
        return fiyat ? t('iap.withPrice', { label: t('iap.removeAds'), price: fiyat }) : t('iap.removeAds');
      };
      let fiyat = null;
      const fiyatYukle = () => iap.getLocalizedPrice('no_ads').then((f) => {
        fiyat = f;
        if (!mesgul && this.sys.isActive()) reklam.etiket.setText(reklamEtiketi());
      }).catch(() => {});
      const reklam = UIManager.buton(this, w / 2, ry, reklamEtiketi(), async () => {
        if (mesgul || iap.reklamsizMi()) return;
        mesgul = true;
        reklam.etiket.setText(t('settings.processing'));
        const tamam = await reklamsizSatinAl();
        mesgul = false;
        if (!this.sys.isActive()) return;
        reklam.etiket.setText(reklamEtiketi());
        bilgi.setText(tamam ? t('settings.noAdsThanks')
          : navigator.onLine === false ? `${t('error.connection')} · ${t('error.retry')}` : t('iap.failed'));
      }, { gen: 520, yuk: 84 });
      fiyatYukle();
      if (iap.reklamsizMi()) reklam.setAlpha(0.85);
      const geri = UIManager.buton(this, w / 2, ry + 92, t('settings.restore'), async () => {
        if (mesgul) return;
        mesgul = true;
        geri.etiket.setText(t('settings.checking'));
        const sahip = await iap.restore();
        mesgul = false;
        if (!this.sys.isActive()) return;
        geri.etiket.setText(t('settings.restore'));
        reklam.etiket.setText(reklamEtiketi());
        bilgi.setText(t(sahip.length ? 'settings.restored' : 'settings.nothingToRestore'));
      }, { birincil: false, gen: 520, yuk: 70, boyut: 26 });
      const bilgi = UIManager.metin(this, w / 2, ry + 155, iap.reklamsizMi() ? t('noads.note') : '', { boyut: 22, renk: TEMA.soluk });
      // Fiyat mağazadan sonradan gelirse etiketi güncelle.
      const birak = iap.degisinceDinle(() => { if (!mesgul && this.sys.isActive()) fiyatYukle(); });
      this.events.once('shutdown', birak);
    }

    UIManager.buton(this, w / 2, Math.max(h - 90, 1190), t('btn.back'), () => this.scene.start(this.geri, this.geriVeri), { birincil: false, yuk: 84 });
  }
}

// ---------------------------------------------------------------- duraklatma (oyun sahnesinin üstünde açılır)
class DuraklatScene extends Phaser.Scene {
  constructor() { super(SAHNE.DURAKLAT); }

  init(data) { this.oyunSahnesi = data.oyunSahnesi; }

  create() {
    const { width: w, height: h } = this.scale;
    const { loop } = svc(this);
    this.add.rectangle(0, 0, w, h, TEMA.zemin, 0.96).setOrigin(0).setInteractive();
    UIManager.metin(this, w / 2, h * 0.3, t('pause.title'), { boyut: 60, kalin: true });

    const kapat = () => this.scene.stop();
    UIManager.buton(this, w / 2, h * 0.46, t('btn.continue'), () => { kapat(); this.scene.resume(this.oyunSahnesi); });
    UIManager.buton(this, w / 2, h * 0.46 + 124, t('btn.restart'), () => { kapat(); loop.seviyeBaslat(loop.aktifSeviye); }, { birincil: false });
    UIManager.buton(this, w / 2, h * 0.46 + 248, t('btn.mainMenu'), () => { kapat(); loop.menuyeDon(); }, { birincil: false });
  }
}

// ---------------------------------------------------------------- seviye sonu (kazandı / kaybetti)
class SonucScene extends Phaser.Scene {
  constructor() { super(SAHNE.SONUC); }

  init(data) { this.d = data; }

  create() {
    const { width: w, height: h } = this.scale;
    const { loop, levels, ads } = svc(this);
    const { kazandi, index, yildiz = 0, skor = null } = this.d;
    this.add.rectangle(0, 0, w, h, TEMA.zemin, 0.8).setOrigin(0).setInteractive();

    // Sonuç paneli: nineslice olduğu için içerik uzasa da köşeler bozulmaz.
    const reklamVar = !kazandi && !svc(this).template.sonucOdulluReklamYok;
    const pg = Math.min(w - 80, 580), py = kazandi ? 640 : (reklamVar ? 760 : 560);
    const px = w / 2, ps = h * 0.5 - py / 2;
    UIManager.panel(this, px - pg / 2, ps, pg, py, { yaricap: 28, kalinlik: 4 });

    UIManager.sigdir(UIManager.metin(this, w / 2, ps + 90, t(kazandi ? 'reward.congrats' : 'result.lose'), { boyut: 64, kalin: true }), pg - 60);
    if (kazandi) UIManager.metin(this, w / 2, ps + 190, '★'.repeat(yildiz) + '☆'.repeat(3 - yildiz), { boyut: 64, renk: '#ffc83d' });
    if (skor !== null) UIManager.sigdir(UIManager.metin(this, w / 2, ps + (kazandi ? 270 : 200), t('result.score', { n: skor }), { boyut: 38, renk: TEMA.soluk }), pg - 60);

    const y0 = ps + (kazandi ? 380 : 330);
    const bg = pg - 80;
    if (kazandi && levels.varMi(index + 1)) {
      UIManager.buton(this, w / 2, y0, t('btn.nextLevel'), () => loop.seviyeBaslat(index + 1), { gen: bg });
    } else if (kazandi) {
      UIManager.metin(this, w / 2, y0, t('result.allDone'), { boyut: 36 });
    } else {
      UIManager.buton(this, w / 2, y0, t(reklamVar ? 'btn.retry' : 'btn.playAgain'), () => loop.seviyeBaslat(index), { gen: bg });
      if (reklamVar) {
        // Ödüllü reklam: hazır değilse buton soluk durur ve hazır olunca kendiliğinden açılır.
        const izle = UIManager.buton(this, w / 2, y0 + 124, '', () => {
          if (ads.isAdReady('rewarded')) ads.showRewarded(() => loop.devamEt(index));
        }, { birincil: false, gen: bg });
        const durum = () => {
          const hazir = ads.isAdReady('rewarded');
          izle.setAlpha(hazir ? 1 : 0.5);
          izle.etiket.setText(t(hazir ? 'ad.watchContinue' : 'ad.loading'));
        };
        durum();
        this.time.addEvent({ delay: 500, loop: true, callback: durum });
      }
    }
    UIManager.buton(this, w / 2, y0 + (reklamVar ? 248 : 124), t('btn.mainMenu'), () => loop.menuyeDon(), { birincil: false, gen: bg });
  }
}
