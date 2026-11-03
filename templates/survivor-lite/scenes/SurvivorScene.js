import Phaser from 'phaser';
import { UIManager, TEMA } from '../../../core/UIManager.js';
import { meta, PARA, ODUL, ikon, odulGoster } from '../../../core/meta/index.js';
import { KARAKTERLER, SILAHLAR, DUSMANLAR, BOSS, KARTLAR, MAKS_SILAH } from '../icerik.js';
import { dokulariHazirla, zeminDokusu } from '../dokular.js';
import { AssetManager } from '../../../core/AssetManager.js';
import { SPRITE } from '../tema.js';
import { ftue, acikMi } from '../../../core/FirstTimeUserExperience.js';
import { senaryo, yumusakCarpan, TUTORIAL_KEY } from '../senaryo.js';
import { DropYoneticisi } from '../drops/DropYoneticisi.js';
import { HaritaDekor } from '../drops/HaritaDekor.js';
import { OlayYoneticisi } from '../drops/OlayYoneticisi.js';
import { EventBus } from '../../../core/EventBus.js';
import { t, tAd } from '../../../core/i18n/I18nManager.js';
import { HpBar } from '../../../core/HpBar.js';
import { BossManager } from '../boss/BossManager.js';
import { BOSS_TANIMLARI } from '../boss/bosslar.js';

const DUNYA = 1_000_000;     // sonsuz harita: pratikte sınırsız dünya (oyuncu ortada başlar, sınır çizilmez)
const ARENA_R = [380, 560];  // boss arenası yarıçapı: boss canı azaldıkça [dar, geniş] arasında daralır
const JOY_R = 90;            // joystick yarıçapı
const DIRIL_SN = 3;          // "reklam izle, diril" geri sayımı
const renk = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;
const sure = (sn) => `${String(Math.floor(sn / 60)).padStart(2, '0')}:${String(Math.floor(sn % 60)).padStart(2, '0')}`;

export default class SurvivorScene extends Phaser.Scene {
  static KEY = 'survivor-lite:oyun';

  constructor(key = SurvivorScene.KEY) {
    // Hafif arcade fiziği yalnızca bu sahnede açılır.
    super({ key, physics: { default: 'arcade', arcade: { debug: false } } });
  }

  init(veri) {
    this.veri = veri;
    this.index = veri.index;
    this.harita = veri.harita ?? null; // { no, index } — haritadan başlatılan seviye (core/meta MapManager)
    // Başlamak üzere olan run'ın numarası (FTUE run_count run başında artar). İlk 6 run senaryoludur.
    const f = ftue(this.game.services);
    this.runNo = f ? f.runCount() + 1 : 99;
    this.sen = f ? senaryo(this.runNo) : null;
    this.derin = Boolean(veri.derin); // Derin Dalış: günlük sonsuz mod (skor + paylaşım)
    this.yumusak = f ? yumusakCarpan(this.runNo) : 1;
    this.seviye = this.sen ? { ...veri.seviye, sure: this.sen.sure, carpan: this.sen.carpan } : { ...veri.seviye, carpan: veri.seviye.carpan * this.yumusak };
    // Derin Dalış: 40 boss'luk sonsuz dizi (ilki 2 dk, sonra her 2,5 dk), zorluk 12 dk'da tavan
    if (this.derin) this.seviye = { ...this.seviye, sure: 720, carpan: 1.0, bosslar: Array.from({ length: 40 }, (_, i) => 120 + i * 150), araBoss: null };
  }

  create() {
    // 1. run'da özel öğretici sahne çalışır (scenes/tutorial_run.js)
    if (this.sen?.tutorial && this.scene.key === SurvivorScene.KEY) { this.durdu = true; this.scene.start(TUTORIAL_KEY, this.veri); return; }
    this.srv = this.game.services;
    this.m = meta(this.srv);
    dokulariHazirla(this);
    this.durdu = true;
    this.#dunyaKur();
    this.#oyuncuKur();
    this.#hudKur();
    this.#joystickKur();
    this.#imzaKur();
    this.#sabitle(this.srv.ui.duraklatButonuEkle(this)); // core butonu kamerayla kaymasın
    if (import.meta.env.DEV) window.gf.survivor = this;

    // Enerji sistemi açıldıysa (FTUE: 5. run) run başlatmak 1 enerji harcar
    if (!acikMi(this.srv, 'enerji', this.runNo)) this.#basla();
    else if (this.m.enerji.harca()) { this.#basla(); this.#enerjiHarcandi(); }
    else this.#enerjiYok();
  }

  // ------------------------------------------------------------ kurulum
  #dunyaKur() {
    const { width: w, height: h } = this.scale;
    const [r1, r2] = this.seviye.zemin ?? ['#1f3b2c', '#244534'];
    const anahtar = `sl-zemin-${this.index}`;
    zeminDokusu(this, anahtar, renk(r1), renk(r2));
    this.zemin = this.add.tileSprite(0, 0, w, h, anahtar).setOrigin(0).setScrollFactor(0).setDepth(-10);
    this.physics.world.setBounds(0, 0, DUNYA, DUNYA);
    this.cameras.main.setBounds(0, 0, DUNYA, DUNYA);
    this.dekor = new HaritaDekor(this, [renk(r2), 0x3b7a5a, renk(r1)]);
    this.arena = null;
    this.olaylar = null; // oyuncu oluşturulduktan sonra kurulur (#basla)

    this.dusmanlar = this.physics.add.group({ maxSize: 230 });
    this.mermiler = this.physics.add.group({ maxSize: 180 });
    this.orblar = [];
    this.drops = new DropYoneticisi(this, DUNYA);
    this.physics.add.collider(this.dusmanlar, this.dusmanlar);
    this.physics.add.overlap(this.mermiler, this.dusmanlar, (b, d) => this.#vur(b, d));

    this.gecen = 0;
    this.uretAcc = 0;
    this.dalgaAcc = 0;
    this.olduren = 0;
    this.toplananCoin = 0;
    this.boss = null;
    this.dirildi = false;
    this.bitti = false;
    this.alinanHasar = 0; // 3. yıldız koşulu
    // Phaser sahne nesnesini run'lar arasında yeniden kullanır: run'a özel her durum burada sıfırlanır
    Object.assign(this, {
      canHarcandi: false, kalkanVar: false, kalkanGorsel: null, kalkanAcc: 0, ultHasarAcc: 0, ultXpAcc: 0, ultKalkanAcc: undefined, patliyor: false,
      imza: null, imzaButon: null, imzaHazir: 0, imzaBitis: 0, cokluOkSon: 0, zincirSon: 0, gecisSon: 0, asiriSon: 0,
      zincirSayisi: 0, atisSayisi: 0, yildirimSayisi: 0, etkiSayisi: 0, bulutSayisi: 0, runFuzyon: null, meteorSayisi: 0, izSayisi: 0,
      sokSayisi: 0, patlamaSayisi: 0, firtinaSayisi: 0, yayilmaSayisi: 0, delikSayisi: 0,
      koniSayisi: 0, koniVurus: 0, delPatlaSayisi: 0, setDirildi: false, akintiAcc: 0, akintiSayisi: 0, setYildirim: 0, yildirimSicriyor: false, bossYonetici: null, bossVurus: 0, oyuncuYavasSon: 0, olumculSayisi: 0, hazineCoin: 0, hazineSayac: 0, ekCan: 0, ekCanMaks: 0, auraEtki: 0, kiyametSayisi: 0, lavSayisi: 0, zamanDurSayisi: 0, ahtapotSayisi: 0, tsunamiSayisi: 0,
      coinYagmurSon: 0, xpAvSon: 0, sirenSon: 0, kokSon: 0, kiskacSon: 0, kiskacTik: 0, evrimHalka: null, ayakIziSayisi: 0, silahIziSayisi: 0,
      zaferEfektiOynadi: null, sonIzX: 0, sonIzY: 0, silahSonuc: null, ikincilBekleyen: null, yildizSayisi: undefined, kosulYazilari: null, haritaSonuc: null, karakterSonuc: null, canHarcandiYazi: null, yildizIsik: null,
    });
  }

  #oyuncuKur() {
    const secili = this.m.koleksiyon.secili();
    const kar = KARAKTERLER[secili.karakter] ?? KARAKTERLER.savasci;
    const bonus = this.m.yukseltme.bonuslar();
    // Ekipman (EquipmentManager.getTotalStats): düz statlar + set yüzdeleri + 6 parça özel efektleri
    const eq = this.eq = this.m.ekipman?.getTotalStats() ?? { hp: 0, damage: 0, speed: 0, critChance: 0, critDamage: 0, hpYuzde: 0, hasarYuzde: 0, ozel: [] };
    const kozmik = eq.ozel.includes('kozmikGuc') ? 1.25 : 1;
    this.karakter = kar;
    // Karakter gelişimi (core/meta CharacterManager: seviye + yıldız + yetenek ağacı) + genel yükseltmeler
    const cs = this.cs = this.m.karakter.getStats(secili.karakter);
    this.st = {
      maksCan: Math.round((cs.can + bonus.max_hp + eq.hp) * (1 + (kar.etki.canCarpan ?? 0)) * (1 + eq.hpYuzde / 100)),
      can: Math.round((cs.can + bonus.max_hp + eq.hp) * (1 + (kar.etki.canCarpan ?? 0)) * (1 + eq.hpYuzde / 100)),
      hiz: (cs.hiz + eq.speed) * (1 + (bonus.hareket_hizi ?? 0) / 100) * (eq.ozel.includes('hizBonus') ? 1.15 : 1),
      hasarEk: bonus.damage + cs.hasar + eq.damage,
      hasarCarpan: (1 + (kar.etki.hasarCarpan ?? 0)) * (1 + eq.hasarYuzde / 100) * kozmik, // karakter saldırı ağacı silah hasarına eklenir (WeaponManager.getStats)
      atesCarpan: (1 + (kar.etki.atesHizi ?? 0)) * cs.atesCarpan * (1 + (bonus.ates_hizi ?? 0) / 100),
      miknatis: 120 * (1 + (kar.etki.miknatis ?? 0)) * cs.miknatisCarpan,
      zirh: Math.min(0.6, (kar.etki.zirh ?? 0) + cs.zirh),
      // yetenek ağacı: kritik, patlama, yenilenme, kalkan, coin bonusu, ultimate'ler
      kritik: cs.kritik + (bonus.krit_sans ?? 0) / 100 + eq.critChance / 100, patlama: cs.patlama, yenileme: cs.yenileme, kalkan: cs.kalkan,
      coinCarpan: cs.coinCarpan * (1 + (kar.etki.coinCarpan ?? 0)) * (1 + (bonus.coin_kazanim ?? 0) / 100),
      kritikCarpan: 2 + (bonus.krit_hasar ?? 0) / 100 + eq.critDamage / 100, olumcul: cs.olumcul ?? 0, hazine: cs.hazine ?? 0,
      xpCarpan: (1 + (kar.etki.xpCarpan ?? 0)) * (1 + (bonus.xp_kazanim ?? 0) / 100) * kozmik, yavaslatSure: 1 + (kar.etki.yavaslatSure ?? 0),
      ultHasar: cs.ultHasar, ultDokunulmaz: cs.ultDokunulmaz, ultXp: cs.ultXp,
    };
    this.kartKuyrugu = bonus.start_bonus + cs.ekKart;
    // yükseltmeler: başlangıç kalkanı (ek sağlık), mermi hızı, menzil, düşme şansı, boss ganimeti
    this.ekCan = this.ekCanMaks = bonus.baslangic_cani ?? 0;
    this.mermiHizCarpan = 1 + (bonus.mermi_hizi ?? 0) / 100;
    this.menzilCarpan = 1 + (bonus.menzil ?? 0) / 100;
    this.sansCarpan = 1 + (bonus.sans ?? 0) / 100;
    this.altinCarpan = 1 + (bonus.altin_sans ?? 0) / 100;
    this.baslangicSilahSv = bonus.baslangic_silah ?? 0;
    this.hazineSayac = 0; this.hazineCoin = 0; this.olumculSayisi = 0;
    this.baslangicKarti = this.kartKuyrugu;

    const oyuncuDoku = this.#doku(SPRITE.oyuncu[secili.karakter]?.key, `sl-kahraman-${secili.karakter}`);
    this.oyuncu = this.physics.add.image(DUNYA / 2, DUNYA / 2, oyuncuDoku);
    this.#govde(this.oyuncu, 66, 24);
    this.oyuncu.setCollideWorldBounds(true);
    // Haftalık meydan okumadan kazanılan kozmetik: renk tonu + karakterin altında ışık
    const koz = this.m.kozmetik.secili();
    const skin = this.m.kozmetik.giyili('skin');
    this.izKoz = this.m.kozmetik.giyili('silahIzi');
    this.ayakKoz = this.m.kozmetik.giyili('ayakIzi');
    this.zaferKoz = this.m.kozmetik.giyili('zafer');
    const ton = skin?.renk ?? koz?.renk ?? SPRITE.oyuncu[secili.karakter]?.tint ?? null;
    if (ton) this.oyuncu.setTint(ton);
    if (skin?.parilti) this.tweens.add({ targets: this.oyuncu, alpha: 0.82, duration: 420, yoyo: true, repeat: -1 }); // altın / neon parıltısı
    if (koz?.aura) {
      this.aura = this.add.circle(this.oyuncu.x, this.oyuncu.y, 46, koz.aura, 0.35).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: this.aura, scale: 1.2, alpha: 0.18, duration: 700, yoyo: true, repeat: -1 });
    }
    this.kozRenk = ton;
    this.#karakterAnim(kar.anim);
    // Karakter evrimi (sv 5/10/15/20): ayak altında karakter renginde halka, kademe arttıkça büyür ve parlar
    if (cs.evrim > 0) {
      this.evrimHalka = this.add.ellipse(this.oyuncu.x, this.oyuncu.y + 30, 70 + cs.evrim * 12, 22 + cs.evrim * 4, kar.renk, 0.18 + cs.evrim * 0.07).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: this.evrimHalka, scaleX: 1.15, alpha: 0.12, duration: 800 - cs.evrim * 80, yoyo: true, repeat: -1 });
    }
    if (kar.etki.ahtapotKol) this.ahtapotAcc = 0;
    // 5 yıldızlı karakter: özel görünüm (altın ışık + parıltı)
    if (cs.besYildiz) {
      this.yildizIsik = this.add.circle(this.oyuncu.x, this.oyuncu.y, 58, 0xffd166, 0.3).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: this.yildizIsik, scale: 1.25, alpha: 0.12, duration: 600, yoyo: true, repeat: -1 });
    }
    this.cameras.main.startFollow(this.oyuncu, true, 0.15, 0.15);
    this.physics.add.overlap(this.oyuncu, this.dusmanlar, (_o, d) => this.#temas(d));
    this.dokunulmazSon = 0;
    this.canCubugu = this.add.graphics().setDepth(4000);

    // Karakter element bonusları silah el'ine göre (su / ateş / yakın dövüş)
    this.elementBonus = { su: kar.etki.suHasar ?? 0, ates: kar.etki.atesHasar ?? 0, yakin: kar.etki.yakinHasar ?? 0 };
    // Donanım (WeaponManager): ana silah zorunlu; ikincil slot karakter Sv 10'da açılır
    this.karakterBonus = cs.hasarCarpan - 1;
    this.silahlar = [];
    const don = this.m.silah.donanim();
    this.#silahEkle(don.ana && SILAHLAR[don.ana] ? don.ana : 'tabanca');
    this.ikincilBekleyen = null;
    if (don.ikincil && SILAHLAR[don.ikincil] && cs.seviye >= 10) this.#silahEkle(don.ikincil);
    if (this.baslangicSilahSv) for (const ss of this.silahlar) { ss.runSeviye = this.baslangicSilahSv; ss.t = this.#silahStat(ss.id, ss.runSeviye); }
    this.alanlar = [];

    this.xp = 0;
    this.xpGerek = 5;
    this.lvl = 1;
  }

  #hudKur() {
    const { width: w } = this.scale;
    const d = 2000;
    const sabit = (o) => o.setScrollFactor(0).setDepth(d);
    sabit(this.add.rectangle(0, 0, w, 20, 0x000000, 0.5).setOrigin(0));
    this.xpCubuk = sabit(this.add.rectangle(0, 0, 0, 20, 0x74c69d).setOrigin(0));
    this.lvlYazi = sabit(UIManager.metin(this, 24, 48, 'Sv 1', { boyut: 26, kalin: true, hiza: 0 }));
    this.sayacYazi = sabit(UIManager.metin(this, w / 2, 62, '', { boyut: 44, kalin: true }));
    this.olumYazi = sabit(UIManager.metin(this, 24, 84, '', { boyut: 22, renk: TEMA.soluk, hiza: 0 }));
    sabit(ikon(this, 'coin', 34, 118, 12));
    this.coinYazi = sabit(UIManager.metin(this, 54, 118, '0', { boyut: 22, kalin: true, hiza: 0 }));
    // HP (sağlık) barı: üst orta, kalın, renk geçişli (core/HpBar.js)
    this.hp = new HpBar(this, { x: w / 2 + 14, y: 110, gen: Math.min(380, w - 260), yuk: 20, derinlik: d });
    this.bossCubukZemin = sabit(this.add.rectangle(w / 2, 158, w - 220, 18, 0x000000, 0.6).setVisible(false));
    this.bossCubuk = sabit(this.add.rectangle(110, 158, w - 220, 18, 0xe84855).setOrigin(0, 0.5).setVisible(false));
    this.bossYazi = sabit(UIManager.metin(this, w / 2, 186, '', { boyut: 22, kalin: true, renk: '#ff9aa2' }));
  }

  // İmza yeteneği butonu (sol alt; joystick sağda): dokun → etki, sonra bekleme süresi halkası
  #imzaKur() {
    const im = this.imza = this.m.karakter.imza(this.m.koleksiyon.secili().karakter);
    if (!im?.seviye) return;
    const { height: h } = this.scale;
    const renk = Phaser.Display.Color.HexStringToColor(im.renk).color;
    const k = this.imzaButon = this.add.container(104, h - 230).setDepth(1950);
    this.imzaIsik = this.add.circle(0, 0, 70, renk, 0).setBlendMode(Phaser.BlendModes.ADD);
    const zemin = this.add.circle(0, 0, 56, 0x0a0b18, 0.75).setStrokeStyle(5, renk, 1);
    const harf = UIManager.metin(this, 0, -4, t(`sig.${im.id}.name`).slice(0, 1), { boyut: 46, kalin: true, renk: im.renk });
    this.imzaPerde = this.add.graphics();
    this.imzaSayac = UIManager.metin(this, 0, 2, '', { boyut: 30, kalin: true });
    k.add([this.imzaIsik, zemin, harf, this.imzaPerde, this.imzaSayac]);
    k.setSize(124, 124).setInteractive({ useHandCursor: true }).on('pointerdown', (_p, _x, _y, olay) => { olay?.stopPropagation(); this.imzaKullan(); });
    this.#sabitle(k);
    this.imzaHazir = 0; // ilk kullanım hemen
  }

  imzaKullan() {
    const im = this.imza;
    if (!im?.seviye || this.durdu || this.bitti || this.time.now < this.imzaHazir) return false;
    const sure = im.sure * 1000, simdi = this.time.now;
    this.imzaHazir = simdi + im.bekleme * 1000;
    this.imzaBitis = simdi + sure;
    if (im.etki === 'dokunulmaz') this.dokunulmazSon = Math.max(this.dokunulmazSon, simdi + sure);
    else if (im.etki === 'cokluOk') this.cokluOkSon = simdi + sure;
    else if (im.etki === 'zincir') this.zincirSon = simdi + sure;
    else if (im.etki === 'gecis') { this.gecisSon = simdi + sure; this.oyuncu.setAlpha(0.5); }
    else if (im.etki === 'asiri') this.asiriSon = simdi + sure;
    else if (im.etki === 'coinYagmuru') this.coinYagmurSon = simdi + sure;                        // Denizci: coinler çekilir, 2x
    else if (im.etki === 'xpAv') { this.xpAvSon = simdi + sure; this.orblar.forEach((o) => { if (o.tur === 'xp') o.cekiliyor = true; }); } // Balıkçı
    else if (im.etki === 'siren') { this.sirenSon = simdi + sure; this.#ekranaEtki({ yavaslat: { oran: 0.3, sureMs: sure } }); } // Deniz Kızı
    else if (im.etki === 'kok') this.kokSon = simdi + sure;                                        // Yosun Adam: %50 az hasar + yenilenme
    else if (im.etki === 'kiskac') { this.kiskacSon = simdi + sure; this.kiskacTik = 0; }          // Yengeç Adam
    else if (im.etki === 'murekkep') { this.dokunulmazSon = Math.max(this.dokunulmazSon, simdi + sure); this.#ekranaEtki({ zehir: { dps: 14 * this.st.hasarCarpan, sureMs: 3000 } }, 260); } // Ahtapot
    else if (im.etki === 'tsunami') { // Deniz Ejderi: tüm ekrana hasar + itme
      const kam = this.cameras.main.worldView, hasar = (150 + this.st.hasarEk * 4) * this.st.hasarCarpan;
      for (const d of this.dusmanlar.getChildren().filter((x) => x.active && kam.contains(x.x, x.y))) {
        this.#hasarVer(d, d.boss ? hasar * 0.4 : hasar, null);
        if (!d.boss && d.body) { const a = Phaser.Math.Angle.Between(this.oyuncu.x, this.oyuncu.y, d.x, d.y); d.body.velocity.x += Math.cos(a) * 600; d.body.velocity.y += Math.sin(a) * 600; }
      }
      this.tsunamiSayisi = (this.tsunamiSayisi ?? 0) + 1;
    }
    const renk = Phaser.Display.Color.HexStringToColor(im.renk).color;
    const hale = this.add.circle(this.oyuncu.x, this.oyuncu.y, 64, renk, 0.22).setStrokeStyle(5, renk, 1).setDepth(this.oyuncu.depth + 1);
    this.tweens.add({ targets: hale, alpha: 0, duration: sure, onUpdate: () => hale.setPosition(this.oyuncu.x, this.oyuncu.y), onComplete: () => hale.destroy() });
    this.cameras.main.flash(160, (renk >> 16) & 255, (renk >> 8) & 255, renk & 255);
    this.srv.audio.olay('level_up');
    this.ipucu(t(`sig.${im.id}.name`), im.renk, 1200);
    this.srv.analytics.olay('signature_used', { skill_id: im.id, level: im.seviye });
    return true;
  }

  // Ekrandaki (ya da yarıçaptaki) düşmanlara etki
  #ekranaEtki(etki, yaricap = null) {
    const kam = this.cameras.main.worldView;
    for (const d of this.dusmanlar.getChildren()) {
      if (!d.active) continue;
      if (yaricap ? Phaser.Math.Distance.Between(this.oyuncu.x, this.oyuncu.y, d.x, d.y) > yaricap : !kam.contains(d.x, d.y)) continue;
      this.#etkiUygula(d, etki);
    }
  }

  #imzaGuncelle() {
    if (!this.imzaButon) return;
    const simdi = this.time.now, kalan = Math.max(0, this.imzaHazir - simdi), toplam = this.imza.bekleme * 1000;
    const p = this.imzaPerde.clear();
    if (kalan > 0) p.fillStyle(0x000000, 0.6).slice(0, 0, 56, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (kalan / toplam), false).fillPath();
    this.imzaSayac.setText(kalan > 0 ? String(Math.ceil(kalan / 1000)) : '');
    this.imzaIsik.setFillStyle(this.imzaIsik.fillColor, simdi < this.imzaBitis ? 0.45 : kalan === 0 ? 0.18 + 0.12 * Math.sin(simdi / 180) : 0);
    if (this.gecisSon && simdi >= this.gecisSon) { this.gecisSon = 0; this.oyuncu.setAlpha(1); }
  }

  #joystickKur() {
    const { height: h } = this.scale;
    this.joyEv = { x: this.scale.width - 150, y: h - 230 }; // dinlenme yeri: sağ alt köşe (sağ başparmak)
    this.joyTaban = this.add.circle(this.joyEv.x, this.joyEv.y, JOY_R, 0xffffff, 0.08).setStrokeStyle(4, 0xffffff, 0.25).setScrollFactor(0).setDepth(1900);
    this.joyTop = this.add.circle(this.joyEv.x, this.joyEv.y, 42, 0xffffff, 0.3).setScrollFactor(0).setDepth(1901);
    this.joy = { id: null, x: 0, y: 0 };
    // Ekranın herhangi bir yerine dokununca joystick oraya gelir (tek elle rahat kullanım).
    this.input.on('pointerdown', (p, ustundekiler) => {
      if (this.durdu || this.joy.id !== null || ustundekiler.length) return;
      this.joy.id = p.id;
      this.joyTaban.setPosition(p.x, p.y).setAlpha(1);
      this.joyTop.setPosition(p.x, p.y);
    });
    this.input.on('pointermove', (p) => {
      if (p.id !== this.joy.id) return;
      const dx = p.x - this.joyTaban.x, dy = p.y - this.joyTaban.y;
      const u = Math.hypot(dx, dy), k = u > JOY_R ? JOY_R / u : 1;
      this.joyTop.setPosition(this.joyTaban.x + dx * k, this.joyTaban.y + dy * k);
      this.joy.x = (dx * k) / JOY_R;
      this.joy.y = (dy * k) / JOY_R;
    });
    const birak = (p) => {
      if (p.id !== this.joy.id) return;
      this.joy = { id: null, x: 0, y: 0 };
      this.joyTaban.setPosition(this.joyEv.x, this.joyEv.y);
      this.joyTop.setPosition(this.joyEv.x, this.joyEv.y);
    };
    this.input.on('pointerup', birak);
    this.input.on('pointerupoutside', birak);
    this.tuslar = this.input.keyboard?.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT');
  }

  #basla() {
    this.hp?.guncelle(this.st.can, this.st.maksCan);
    this.hp?.parla(2000); // run başında 2 sn dikkat çeksin
    this.m.gunKontrol(); // gün değişti mi? (görevler, seri, meydan okuma)
    ftue(this.srv)?.runBasladi(); // run_count++ → analytics "run_started" + yeni açılanlar
    EventBus.emit('run_started', { run: this.runNo, bolge: this.index + 1 });
    this.silahlar.forEach((s) => EventBus.emit('weapon_used', { silah: s.id }));
    this.srv.analytics.olay('run_basladi', { bolge: this.index + 1, karakter: this.m.koleksiyon.secili().karakter, run: this.runNo });
    this.bossZamanlari = this.sen?.bosslar ?? this.seviye.bosslar ?? [this.seviye.sure];
    this.bossNo = 0;
    this.bossOlduren = 0;
    this.joySure = 0;
    this.hizCarpan = this.sen?.hizCarpan ?? 1;
    if (this.sen?.xpKapali) { this.xpCubuk.setVisible(false); this.lvlYazi.setVisible(false); }
    if (this.sen?.coinKapali) this.coinYazi.setVisible(false);
    if (this.kartKuyrugu > 0) this.#kartGoster(t('cards.startBonus'));
    else this.durdu = false;
  }

  #enerjiHarcandi() {
    this.canHarcandi = true; // run sonunda "Can harcandı (-1)" gösterilir
    const { width: w } = this.scale;
    const yazi = UIManager.metin(this, w / 2, 210, t('energy.spent', { n: this.m.enerji.miktar(), max: this.m.enerji.maks }), { boyut: 30, kalin: true, renk: '#3bd16f' })
      .setScrollFactor(0).setDepth(2100);
    this.tweens.add({ targets: yazi, y: 170, alpha: 0, delay: 1400, duration: 600, onComplete: () => yazi.destroy() });
  }

  // Kısa ekran bildirimi (ipucu, boss yenildi vb.)
  ipucu(yazi, renk = '#ffe9a8', sureMs = 2200) {
    const { width: w } = this.scale;
    const t = UIManager.metin(this, w / 2, 250, yazi, { boyut: 32, kalin: true, renk }).setScrollFactor(0).setDepth(2100).setWordWrapWidth(w - 120);
    this.tweens.add({ targets: t, alpha: 0, delay: sureMs, duration: 500, onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------ döngü
  update(_t, delta) {
    if (this.durdu || this.bitti) return;
    const dt = Math.min(delta, 50) / 1000;
    this.gecen += dt;
    this.#senaryoAnlari();
    this.#hareket();
    this.#uret(dt);
    this.#dusmanlariSur(dt);
    this.#silahlar(dt);
    this.#mermiler(dt);
    this.#orblar(dt);
    this.drops.guncelle(dt);
    this.olaylar ??= new OlayYoneticisi(this, this.index);
    this.olaylar.guncelle(dt);
    this.dekor.guncelle(this.oyuncu.x, this.oyuncu.y);
    this.#arenaIsle(dt);
    this.#yetenekler(dt);
    this.#alanlariIsle(dt);
    this.#imzaGuncelle();
    this.#hud();
  }

  // Karaktere özgü run animasyonu
  #karakterAnim(tur) {
    const o = this.oyuncu, sx = o.scaleX, sy = o.scaleY;
    if (tur === 'salla') this.tweens.add({ targets: o, angle: { from: -4, to: 4 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    else if (tur === 'nabiz') this.tweens.add({ targets: o, scaleX: sx * 1.08, scaleY: sy * 0.94, duration: 420, yoyo: true, repeat: -1 });
    else if (tur === 'suzul') this.tweens.add({ targets: o, scaleY: sy * 1.06, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    else if (tur === 'yalpala') this.tweens.add({ targets: o, angle: { from: -2, to: 2 }, scaleY: sy * 0.97, duration: 1100, yoyo: true, repeat: -1 });
    else if (tur === 'kiskac') this.tweens.add({ targets: o, scaleX: sx * 1.1, duration: 260, yoyo: true, repeat: -1, repeatDelay: 900 });
    else if (tur === 'dalga') this.tweens.add({ targets: o, angle: { from: -6, to: 6 }, scaleX: sx * 1.05, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.karakterAnimTur = tur ?? null;
  }

  // Yetenek ağacı etkileri (her kare)
  #yetenekler(dt) {
    const st = this.st;
    // Ahtapot pasifi: 2,5 sn'de bir 8 yöne kol darbesi (yakın alan)
    if (this.karakter?.etki.ahtapotKol && (this.ahtapotAcc = (this.ahtapotAcc ?? 0) + dt) >= 2.5) {
      this.ahtapotAcc = 0;
      const g = this.add.graphics().setDepth(3600).lineStyle(6, 0xc77dff, 0.9);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.lineBetween(this.oyuncu.x, this.oyuncu.y, this.oyuncu.x + Math.cos(a) * 140, this.oyuncu.y + Math.sin(a) * 140); }
      this.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
      this.#patlat(this.oyuncu.x, this.oyuncu.y, 140, (12 + st.hasarEk) * st.hasarCarpan, null, 0xc77dff);
      this.ahtapotSayisi = (this.ahtapotSayisi ?? 0) + 1;
    }
    if (this.eq?.ozel.includes('akintiDalgasi') && (this.akintiAcc = (this.akintiAcc ?? 0) + dt) >= 5) { // Derin Akıntı seti
      this.akintiAcc = 0; this.akintiSayisi = (this.akintiSayisi ?? 0) + 1;
      const g = this.add.circle(this.oyuncu.x, this.oyuncu.y, 20).setStrokeStyle(8, 0x4cc9f0, 0.8).setDepth(3600);
      this.tweens.add({ targets: g, scale: 8, alpha: 0, duration: 450, onComplete: () => g.destroy() });
      this.#patlat(this.oyuncu.x, this.oyuncu.y, 160, (20 + st.hasarEk) * st.hasarCarpan, null, 0x4cc9f0);
    }
    // imza etkileri: kıskaç (yakın alan darbeleri), kök salma (yenilenme)
    const simdiY = this.time.now;
    if (simdiY < (this.kiskacSon ?? 0) && simdiY >= (this.kiskacTik ?? 0)) {
      this.kiskacTik = simdiY + 500;
      this.#patlat(this.oyuncu.x, this.oyuncu.y, 130, (40 + st.hasarEk) * st.hasarCarpan, null, 0xff7b54);
    }
    if (simdiY < (this.kokSon ?? 0) && st.can > 0) st.can = Math.min(st.maksCan, st.can + 5 * dt);
    if (simdiY < (this.coinYagmurSon ?? 0)) this.orblar.forEach((o) => { if (o.tur === 'coin') o.cekiliyor = true; });
    if (st.yenileme && st.can > 0 && st.can < st.maksCan) st.can = Math.min(st.maksCan, st.can + st.yenileme * dt); // can yenileme
    if (st.kalkan && !this.kalkanVar && (this.kalkanAcc = (this.kalkanAcc ?? 0) + dt) >= 22 - 4 * st.kalkan) { this.kalkanAcc = 0; this.#kalkanAc(); }
    if (st.ultHasar && (this.ultHasarAcc = (this.ultHasarAcc ?? 0) + dt) >= 32 - 4 * st.ultHasar) { this.ultHasarAcc = 0; this.#ultHasar(); }
    if (st.ultXp && (this.ultXpAcc = (this.ultXpAcc ?? 0) + dt) >= 45 - 7 * st.ultXp) { this.ultXpAcc = 0; this.orblar.forEach((o) => { o.cekiliyor = true; }); this.#efekt(this.oyuncu.x, this.oyuncu.y, 'th-p-star', 0x74c69d, 24, 160, 400); }
    if (st.ultDokunulmaz) {
      this.ultKalkanAcc = (this.ultKalkanAcc ?? 999) + dt;
      if (st.can > 0 && st.can / st.maksCan < 0.3 && this.ultKalkanAcc >= 70 - 10 * st.ultDokunulmaz) {
        this.ultKalkanAcc = 0;
        this.dokunulmazSon = this.time.now + 3000; // ultimate: 3 sn dokunulmazlık
        const k = this.add.circle(this.oyuncu.x, this.oyuncu.y, 70, 0xffd166, 0.25).setStrokeStyle(5, 0xffd166, 1);
        this.tweens.add({ targets: k, alpha: 0, duration: 3000, onUpdate: () => k.setPosition(this.oyuncu.x, this.oyuncu.y), onComplete: () => k.destroy() });
      }
    }
  }

  #kalkanAc() {
    this.kalkanVar = true;
    this.kalkanGorsel = this.add.circle(this.oyuncu.x, this.oyuncu.y, 50, 0x00e5cc, 0.12).setStrokeStyle(4, 0x00e5cc, 0.9);
  }

  // Ultimate (saldırı): ekrandaki tüm düşmanlara hasar
  #ultHasar() {
    this.cameras.main.flash(180, 120, 220, 255);
    const kam = this.cameras.main.worldView;
    const hedefler = this.dusmanlar.getChildren().filter((d) => d.active && kam.contains(d.x, d.y));
    hedefler.forEach((d) => this.#hasarVer(d, 40 * this.st.ultHasar * this.st.hasarCarpan, null));
  }

  #hareket() {
    let x = this.joy.x, y = this.joy.y;
    const t = this.tuslar;
    if (t) {
      x += (t.D.isDown || t.RIGHT.isDown ? 1 : 0) - (t.A.isDown || t.LEFT.isDown ? 1 : 0);
      y += (t.S.isDown || t.DOWN.isDown ? 1 : 0) - (t.W.isDown || t.UP.isDown ? 1 : 0);
    }
    const u = Math.hypot(x, y);
    if (u > 1) { x /= u; y /= u; }
    if (u > 0.25) this.joySure += this.game.loop.delta / 1000; // öğretici: joystick kullanım süresi
    const yavasO = this.time.now < (this.oyuncuYavasSon ?? 0) ? 0.5 : 1; // Zaman Bekçisi
    this.oyuncu.setVelocity(x * this.st.hiz * yavasO, y * this.st.hiz * yavasO);
    if (x) this.oyuncu.setFlipX(x < 0);
    this.oyuncu.setDepth(this.yDerinlik(this.oyuncu.y));
    this.aura?.setPosition(this.oyuncu.x, this.oyuncu.y + 10).setDepth(this.oyuncu.depth - 0.3);
    this.yildizIsik?.setPosition(this.oyuncu.x, this.oyuncu.y + 6).setDepth(this.oyuncu.depth - 0.6);
    this.evrimHalka?.setPosition(this.oyuncu.x, this.oyuncu.y + 30).setDepth(this.oyuncu.depth - 0.9);
    // ayak izi kozmetiği: yürürken her ~70 px'de bir iz
    if (this.ayakKoz && u > 0.25 && Phaser.Math.Distance.Between(this.oyuncu.x, this.oyuncu.y, this.sonIzX ?? 0, this.sonIzY ?? 0) > 70) {
      this.sonIzX = this.oyuncu.x; this.sonIzY = this.oyuncu.y;
      const iz = this.add.ellipse(this.oyuncu.x, this.oyuncu.y + 30, 22, 12, this.ayakKoz.renk, 0.55).setDepth(2);
      this.tweens.add({ targets: iz, alpha: 0, scale: 1.6, duration: 1200, onComplete: () => iz.destroy() });
      this.ayakIziSayisi = (this.ayakIziSayisi ?? 0) + 1;
    }
    this.kalkanGorsel?.setPosition(this.oyuncu.x, this.oyuncu.y).setDepth(this.oyuncu.depth + 0.3);
    const kam = this.cameras.main;
    this.zemin.setTilePosition(kam.scrollX, kam.scrollY);
    // can çubuğu karakterin altında
    const c = this.canCubugu.clear();
    const o = this.oyuncu, oran = Math.max(0, this.st.can / this.st.maksCan);
    c.fillStyle(0x000000, 0.6).fillRect(o.x - 32, o.y + 34, 64, 9);
    c.fillStyle(oran > 0.35 ? 0x3bd16f : 0xe84855, 1).fillRect(o.x - 31, o.y + 35, 62 * oran, 7);
    if (this.ekCan > 0) c.fillStyle(0x4cc9f0, 1).fillRect(o.x - 31, o.y + 44, 62 * (this.ekCan / this.ekCanMaks), 4); // başlangıç kalkanı
    const yanip = this.time.now < this.dokunulmazSon && Math.floor(this.time.now / 90) % 2 === 0;
    o.setAlpha(yanip ? 0.45 : 1);
  }

  // Zamanla artan düşman akışı; her 40 sn'de çember dalgası; süre dolunca boss
  #uret(dt) {
    const s = this.seviye, oran = Math.min(1, this.gecen / s.sure);
    if (!this.boss && this.bossNo < this.bossZamanlari.length && this.gecen >= this.bossZamanlari[this.bossNo]) this.#bossGelsin();
    const aralik = Phaser.Math.Linear(0.95, 0.26, oran) / Math.pow(s.carpan, 0.35) * (this.boss ? 2.2 : 1) / (this.yumusak < 1 ? 0.85 + 0.15 * this.yumusak : 1) / (this.sen?.uretimCarpan ?? 1) / (this.time.now < (this.bahisSon ?? 0) ? 1.4 : 1);
    this.uretAcc += dt;
    while (this.uretAcc >= aralik) {
      this.uretAcc -= aralik;
      this.#dusmanUret(this.#dusmanTuru());
    }
    this.dalgaAcc += dt;
    if (this.sen?.dalga === false) return;
    const dalga = s.dalga ?? { aralikSn: 40, adet: 12 };
    if (this.dalgaAcc >= dalga.aralikSn && !this.boss) {
      this.dalgaAcc = 0;
      const adet = dalga.adet + Math.floor(this.gecen / 30) * 2;
      for (let i = 0; i < adet; i++) this.#dusmanUret(this.gecen > 100 ? 'yarasa' : 'zombi', (i / adet) * Math.PI * 2);
    }
  }

  #dogusNoktasi(aci = Math.random() * Math.PI * 2, uzaklik = null) {
    const { width: w, height: h } = this.scale;
    const r = uzaklik ?? Math.hypot(w, h) / 2 + 60;
    return {
      x: Phaser.Math.Clamp(this.oyuncu.x + Math.cos(aci) * r, 40, DUNYA - 40),
      y: Phaser.Math.Clamp(this.oyuncu.y + Math.sin(aci) * r, 40, DUNYA - 40),
    };
  }

  // Seviye verisindeki ağırlıklar (harita) ya da varsayılan akış: yarasa/golem belli saniyeden sonra katılır
  #dusmanTuru() {
    const s = this.seviye, r = Math.random();
    if (!s.dusmanlar) return this.gecen > 90 && r < 0.12 ? 'golem' : this.gecen > 40 && r < 0.45 ? 'yarasa' : 'zombi';
    const aday = Object.entries(s.dusmanlar).filter(([k]) => k === 'zombi' || (k === 'yarasa' && this.gecen >= (s.yarasaSn ?? 40)) || (k === 'golem' && this.gecen >= (s.golemSn ?? 90)));
    let x = r * aday.reduce((t, [, w]) => t + w, 0);
    for (const [k, w] of aday) { x -= w; if (x <= 0) return k; }
    return 'zombi';
  }

  #dusmanUret(tur, aci, uzaklik) {
    const tip = DUSMANLAR[tur];
    const { x, y } = this.#dogusNoktasi(aci, uzaklik);
    const doku = this.#doku(SPRITE.dusman[tur]?.key, tip.doku);
    const d = this.dusmanlar.get(x, y, doku);
    if (!d) return null;
    d.enableBody(true, x, y, true, true).setTexture(doku).clearTint().setAlpha(1);
    this.#govde(d, tip.yaricap * 2.4, tip.yaricap);
    d.setImmovable(false).setBounce(0);
    d.tip = tip;
    d.boss = false;
    d.anaRenk = null;
    d.yavasSon = d.donukSon = d.yanmaSon = d.yanmaTik = d.zehirSon = 0; d.donukPatlar = 0; d.zehirYayilir = false;
    d.can = tip.can * this.seviye.carpan * (1 + (this.gecen / this.seviye.sure) * 0.9);
    d.sonYorunge = 0;
    return d;
  }

  #bossGelsin() {
    const d = this.dusmanlar.get(0, 0, BOSS.doku) ?? this.dusmanlar.getFirstAlive();
    const { x, y } = this.#dogusNoktasi();
    d.enableBody(true, x, y, true, true).setTexture(this.#doku(SPRITE.boss.key, BOSS.doku)).clearTint().setAlpha(1);
    // Harita seviyesi: bölüm boss'u (son seviyede ara boss + bölüm sonu boss'u)
    const bt = this.seviye.araBoss && this.bossNo < this.bossZamanlari.length - 1 ? this.seviye.araBoss : this.seviye.boss;
    const boyut = (this.sen?.bossBoyut ?? 1) * (bt?.boyut ?? 1);
    this.#govde(d, BOSS.yaricap * 2.6 * boyut, BOSS.yaricap * boyut);
    d.setImmovable(true);
    d.tip = { ...BOSS, yaricap: BOSS.yaricap * boyut };
    d.boss = true;
    d.maksCan = d.can = BOSS.can * this.seviye.carpan * (this.sen?.bossCan ?? 1) * (bt?.can ?? 1) * (this.derin ? 1 + 0.3 * this.bossNo : 1);
    d.yavasSon = d.donukSon = d.yanmaSon = d.yanmaTik = d.zehirSon = 0; d.donukPatlar = 0; d.zehirYayilir = false;
    d.anaRenk = bt?.renk ? Phaser.Display.Color.HexStringToColor(bt.renk).color : null;
    if (d.anaRenk) d.setTint(d.anaRenk);
    if (bt?.tip === 'final') d.tip = { ...d.tip, atilmaAraMs: BOSS.atilmaAraMs * 0.75, atilmaHiz: BOSS.atilmaHiz * 1.15 };
    // 12 boss'un desen + faz davranışı (boss/bosslar.js); mini bosslar eski atılma davranışında kalır
    d.bm?.temizle();
    const bTanim = BOSS_TANIMLARI[bt?.id];
    d.bm = this.bossYonetici = bTanim ? new BossManager(this, this.#bossApi(), { ...bTanim, id: bt.id }, d) : null;
    d.atilmaAcc = 0;
    d.atiliyor = 0;
    this.boss = d;
    this.#arenaKur();
    this.cameras.main.flash(300, 255, 60, 60);
    this.srv.audio.titret(150);
    this.srv.audio.olay('boss_spawn');
    this.bossCubukZemin.setVisible(true);
    this.bossCubuk.setVisible(true);
    const coklu = this.derin ? `  #${this.bossNo + 1}` : this.bossZamanlari.length > 1 ? `  (${this.bossNo + 1}/${this.bossZamanlari.length})` : '';
    this.bossYazi.setText((bt ? tAd('boss', bt.id, bt.ad) : tAd('boss', `stage_${String(this.index + 1).padStart(2, '0')}`, this.seviye.bossAd ?? 'BOSS')) + coklu);
  }

  // Boss arenası: boss gelince oyuncunun etrafında ışık halkası kapanır; boss ölene kadar çıkış yok.
  // Boss canı azaldıkça halka daralır; kenara sürtünmek yavaş hasar verir.
  #arenaKur() {
    if (this.sen?.tutorial) return;
    this.#arenaKapat();
    this.arena = { x: this.oyuncu.x, y: this.oyuncu.y, r: ARENA_R[1] + 140, g: this.add.graphics().setDepth(-4), t: 0 };
    this.ipucu(t('hint.arenaClosed'), '#ffd166');
    this.cameras.main.shake(260, 0.006);
  }

  #arenaKapat() {
    if (!this.arena) return;
    const g = this.arena.g;
    this.tweens.add({ targets: g, alpha: 0, duration: 400, onComplete: () => g.destroy() });
    this.arena = null;
  }

  #arenaIsle(dt) {
    const a = this.arena;
    if (!a) return;
    if (!this.boss?.active) { this.#arenaKapat(); return; }
    a.t += dt;
    const oran = Phaser.Math.Clamp(this.boss.can / this.boss.maksCan, 0, 1);
    const hedef = Phaser.Math.Linear(ARENA_R[0], ARENA_R[1], oran);
    a.r += (hedef - a.r) * Math.min(1, dt * 1.5); // yumuşak daralma
    const o = this.oyuncu, dx = o.x - a.x, dy = o.y - a.y, u = Math.hypot(dx, dy);
    if (u > a.r - 6) {
      o.x = a.x + (dx / u) * (a.r - 6); o.y = a.y + (dy / u) * (a.r - 6);
      if (o.body) o.body.reset(o.x, o.y);
      this.arenaHasarAcc = (this.arenaHasarAcc ?? 0) + dt;
      if (this.arenaHasarAcc >= 0.5) { this.arenaHasarAcc = 0; this.#canKaybet(this.st.maksCan * 0.02); }
    }
    const nabiz = 0.5 + 0.5 * Math.sin(a.t * 4);
    a.g.clear().lineStyle(14, 0xffd166, 0.18 + 0.12 * nabiz).strokeCircle(a.x, a.y, a.r)
      .lineStyle(4, 0xffffff, 0.6).strokeCircle(a.x, a.y, a.r);
  }

  // Senaryoya bağlı zamanlanmış anlar: ilk kart (Run 2), kuşatma (Run 3), tutorial'da zorla bitirme
  #senaryoAnlari() {
    const sen = this.sen;
    if (!sen) return;
    if (sen.ilkKartSn && !this.ilkKartVerildi && this.gecen >= sen.ilkKartSn) {
      this.ilkKartVerildi = true;
      this.xp = 0;
      this.kartKuyrugu += 1;
      this.zorunluKartlar = sen.ilkKartlar;
      this.srv.audio.olay('level_up');
      this.lvl += 1;
      this.#kartGoster(t('reward.levelUp'));
    }
    if (sen.kusatmaSn && !this.kusatmaOldu && this.gecen >= sen.kusatmaSn) {
      this.kusatmaOldu = true;
      this.ipucu(t('hint.surrounded'), '#ff6b6b');
      this.cameras.main.shake(300, 0.008);
      for (let i = 0; i < 30; i++) this.#dusmanUret(i % 4 === 0 ? 'golem' : 'zombi', (i / 30) * Math.PI * 2, 380 + (i % 3) * 60);
    }
    if (sen.zorlaBitirSn && this.boss?.active && this.gecen >= sen.zorlaBitirSn) this.#hasarVer(this.boss, this.boss.can + 1);
  }

  #dusmanlariSur(dt) {
    const o = this.oyuncu;
    for (const d of this.dusmanlar.getChildren()) {
      if (!d.active) continue;
      if (d.boss) { this.#bossDavranis(d, dt); this.#yanma(d); continue; }
      const simdi = this.time.now;
      const yavas = (d.donukSon ?? 0) > simdi ? 0 : (d.yavasSon ?? 0) > simdi ? d.yavasOran : 1; // buz: yavaşlat / dondur
      this.physics.moveToObject(d, o, d.tip.hiz * this.hizCarpan * yavas);
      if (yavas < 1 && !d.anaRenk) d.setTint(yavas === 0 ? 0x9be7ff : 0xbde0fe); else if (!d.anaRenk && d.isTinted && !d.tintFill) d.clearTint();
      this.#yanma(d);
      d.setFlipX(d.x > o.x);
      d.setDepth(this.yDerinlik(d.y));
      // çok geride kalanı öne taşı (oyuncu kaçınca alan boşalmasın)
      if (Phaser.Math.Distance.Between(d.x, d.y, o.x, o.y) > 1500) {
        const p = this.#dogusNoktasi();
        d.body.reset(p.x, p.y);
      }
    }
  }

  // Boss: yavaşça yaklaşır; belli aralıklarla kızarıp oyuncuya doğru atılır
  // Yanma ve zehir: süre boyunca yarım saniyede bir hasar
  #yanma(d) {
    const simdi = this.time.now;
    if (!d.active || simdi < (d.yanmaTik ?? 0)) return;
    const yanar = (d.yanmaSon ?? 0) > simdi, zehirli = (d.zehirSon ?? 0) > simdi;
    if (!yanar && !zehirli) return;
    d.yanmaTik = simdi + 500;
    this.#hasarVer(d, ((yanar ? d.yanmaDps : 0) + (zehirli ? d.zehirDps : 0)) * 0.5, null);
    this.#efekt(d.x, d.y - 10, yanar ? 'th-p-fire' : 'th-p-smoke', yanar ? 0xff7b2e : 0x7bd36f, 3, 30, 200);
  }

  // Patlama (bumerang evrim 4, donan düşman): çevredeki düşmanlara hasar
  #patlat(x, y, r, hasar, haric = null, renk = 0xff9f1c) {
    for (const e of this.dusmanlar.getChildren()) if (e.active && e !== haric && Phaser.Math.Distance.Between(x, y, e.x, e.y) < r + e.tip.yaricap) this.#hasarVer(e, hasar, null);
    this.#efekt(x, y, 'th-p-flare', renk, 10, r * 1.6, 220);
    this.patlamaSayisi = (this.patlamaSayisi ?? 0) + 1;
  }

  // Buz fırtınası (Buz Oku evrim 4): ekrandaki tüm düşmanlar yavaşlar ve hasar alır
  #buzFirtinasi(s) {
    const kam = this.cameras.main.worldView, hasar = this.#hasar(s) * 0.6;
    this.cameras.main.flash(160, 190, 240, 255);
    for (const e of this.dusmanlar.getChildren().filter((x) => x.active && kam.contains(x.x, x.y))) {
      this.#hasarVer(e, hasar, null);
      this.#etkiUygula(e, { yavaslat: { oran: 0.35, sureMs: 2500 } });
    }
    this.firtinaSayisi = (this.firtinaSayisi ?? 0) + 1;
  }

  #bossDavranis(d, dt) {
    if (d.bm) { d.bm.guncelle(dt); return; }
    const o = this.oyuncu;
    d.setDepth(this.yDerinlik(d.y));
    if (d.atiliyor > 0) {
      d.atiliyor -= dt;
      if (d.atiliyor <= 0) (d.anaRenk ? d.setTint(d.anaRenk) : d.clearTint());
      return;
    }
    d.atilmaAcc += dt * 1000;
    if (d.atilmaAcc > BOSS.atilmaAraMs) {
      d.atilmaAcc = 0;
      d.setTint(0xff7070);
      d.setVelocity(0, 0);
      this.time.delayedCall(450, () => {
        if (!d.active || this.bitti) return;
        this.physics.moveToObject(d, this.oyuncu, BOSS.atilmaHiz);
        d.atiliyor = 0.6;
      });
      d.atiliyor = 0.45;
      return;
    }
    this.physics.moveToObject(d, o, BOSS.hiz);
  }

  // BossManager'ın sahneye erişimi
  #bossApi() {
    return {
      oyuncu: this.oyuncu,
      taban: { hiz: BOSS.hiz, atilmaHiz: BOSS.atilmaHiz, hasar: BOSS.hasar * Math.sqrt(this.seviye.carpan) },
      hasar: (n) => {
        this.bossVurus = (this.bossVurus ?? 0) + 1; // isabet (dokunulmazlıkta hasar yok)
        if (this.durdu || this.bitti || this.time.now < this.dokunulmazSon || this.time.now < (this.gecisSon ?? 0)) return;
        this.#canKaybet(n * (1 - this.st.zirh));
      },
      cagir: (n) => { for (let i = 0; i < n; i++) this.#dusmanUret(i % 3 ? 'zombi' : 'golem', (i / n) * Math.PI * 2, 340); },
      oyuncuYavas: (ms) => { this.oyuncuYavasSon = this.time.now + ms; },
      ipucu: (m, r) => this.ipucu(m, r ?? '#ffc83d', 1400),
      fazMetni: (n, ad) => t('boss.phase', { n, name: ad }),
      dogusMetni: () => t('boss.reborn'),
      efekt: (x, y, renk, cap) => this.#efekt(x, y, 'th-p-flare', renk, 40, cap, 320),
    };
  }

  // ------------------------------------------------------------ silahlar
  // Silahın run değerleri: icerik tanımı + WeaponManager (seviye, evrim, karakter bonusu, run içi "Silah Yükselt")
  #silahStat(id, runSeviye = 0) {
    const t = { ...SILAHLAR[id], ...this.m.silah.getStats(id, { karakterBonus: this.karakterBonus ?? 0, runSeviye }) };
    const el = t.el ?? '', eb = this.elementBonus ?? {};
    const bonus = (el.includes('su') ? eb.su ?? 0 : 0) + (el.includes('ates') ? eb.ates ?? 0 : 0) + (el.includes('yakin') ? eb.yakin ?? 0 : 0);
    if (bonus) t.hasar *= 1 + bonus; // karakter element bonusu (Deniz Kızı su, Yengeç Adam yakın, Deniz Ejderi ateş + su)
    if (this.menzilCarpan > 1) { t.menzil *= this.menzilCarpan; if (t.koniMenzil) t.koniMenzil *= this.menzilCarpan; } // Menzil yükseltmesi
    return t;
  }

  #silahEkle(id) {
    const t = this.#silahStat(id);
    const s = { id, t, bekleme: 0, seviye: 1, runSeviye: 0, bicaklar: [] };
    if (t.tur === 'yorunge') {
      const doku = this.#doku(SPRITE.silah[id]?.mermi, t.doku);
      for (let i = 0; i < Math.round(t.adet); i++) {
        const bc = this.add.image(this.oyuncu.x, this.oyuncu.y, doku).setDepth(3000);
        this.#boyutla(bc, 46 * (t.gorsel?.olcek ?? 1));
        const renk = t.gorsel?.renk ?? SPRITE.silah[id]?.tint;
        if (renk) bc.setTint(renk);
        s.bicaklar.push(bc);
      }
      s.aci = 0;
    }
    this.silahlar.push(s);
    if (this.bossZamanlari) EventBus.emit('weapon_used', { silah: id }); // run sırasında eklenen silah (başlangıçtakiler #basla'da)
  }

  #hasar(s) { return (s.t.hasar + this.st.hasarEk) * this.st.hasarCarpan * (this.time.now < (this.asiriSon ?? 0) ? 2 : 1); } // imza: aşırı yükleme 2x

  #enYakin(menzil) {
    let en = null, enD = menzil;
    for (const d of this.dusmanlar.getChildren()) {
      if (!d.active) continue;
      const u = Phaser.Math.Distance.Between(d.x, d.y, this.oyuncu.x, this.oyuncu.y);
      if (u < enD) { enD = u; en = d; }
    }
    return en;
  }

  #silahlar(dt) {
    for (const s of this.silahlar) {
      if (s.t.tur === 'yorunge') { this.#yorunge(s, dt); continue; }
      if (s.t.tur === 'aura') { this.#aura(s, dt); continue; }
      s.bekleme -= dt * 1000;
      if (s.bekleme > 0) continue;
      const hedef = this.#enYakin(s.t.menzil);
      if (!hedef) continue;
      s.bekleme = s.t.beklemeMs / this.st.atesCarpan;
      if (s.t.tur === 'zincir') { this.#yildirim(s, hedef); continue; }
      if (s.t.tur === 'koni') { this.#koni(s, hedef); continue; }
      if (s.t.tur === 'kiyamet') { this.#kiyamet(s); continue; }
      if (s.t.tur === 'bulut') { this.#bulut(s, hedef); continue; }
      if (s.t.tur === 'delik') { this.#delik(s, hedef); continue; }
      const aci = Phaser.Math.Angle.Between(this.oyuncu.x, this.oyuncu.y, hedef.x, hedef.y);
      if (s.t.meteor) { // evrim 4 (Alev Topu): meteor yağmuru — en yakın 3 düşmana aynı anda
        const hedefler = this.dusmanlar.getChildren().filter((e) => e.active && Phaser.Math.Distance.Between(e.x, e.y, this.oyuncu.x, this.oyuncu.y) < s.t.menzil)
          .sort((a, b) => Phaser.Math.Distance.Between(a.x, a.y, this.oyuncu.x, this.oyuncu.y) - Phaser.Math.Distance.Between(b.x, b.y, this.oyuncu.x, this.oyuncu.y)).slice(0, s.t.meteor);
        hedefler.forEach((e) => this.#ates(s, Phaser.Math.Angle.Between(this.oyuncu.x, this.oyuncu.y, e.x, e.y)));
        this.meteorSayisi = (this.meteorSayisi ?? 0) + hedefler.length;
      } else this.#ates(s, aci);
      if (s.t.coklu > 1) for (let c = 1; c < s.t.coklu; c++) this.#ates(s, aci + (c % 2 ? 1 : -1) * Math.ceil(c / 2) * 0.18); // çoklu atış (3 / 5)
      if (s.t.firtina && (s.atisNo = (s.atisNo ?? 0) + 1) % s.t.firtina === 0) this.#buzFirtinasi(s); // evrim 4 (Buz Oku)
      if (this.time.now < (this.cokluOkSon ?? 0)) { this.#ates(s, aci - 0.22); this.#ates(s, aci + 0.22); } // imza: çoklu ok
    }
  }

  #ates(s, aci) {
    const o = this.oyuncu;
    const tema = SPRITE.silah[s.id];
    const doku = this.#doku(tema?.mermi, s.t.doku);
    const temali = doku !== s.t.doku;
    const b = this.mermiler.get(o.x, o.y, doku);
    if (!b) return;
    this.atisSayisi = (this.atisSayisi ?? 0) + 1;
    b.enableBody(true, o.x, o.y, true, true).setTexture(doku).setRotation(aci + (temali ? tema.dondur : 0)).setDepth(3500);
    // Parçacık mermiler (asa, lazer) ışık gibi parlasın; sprite mermiler normal çizilsin
    const parcacik = temali && doku.startsWith('th-p-');
    b.setBlendMode(parcacik ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    const evrimRengi = s.t.gorsel?.renk ?? tema?.tint;
    if (parcacik || evrimRengi) b.setTint(evrimRengi ?? s.t.renk); else b.clearTint();
    this.#boyutla(b, ({ tabanca: 36, buz_oku: 50, alev_topu: 72 }[s.id] ?? 36) * (s.t.gorsel?.olcek ?? 1));
    b.body.setSize(Math.max(8, b.width * 0.45), Math.max(8, b.height * 0.45), true);
    this.srv.audio.olay('player_shoot');
    this.physics.velocityFromRotation(aci, s.t.hiz * (this.mermiHizCarpan ?? 1), b.body.velocity);
    b.hasar = this.#hasar(s);
    b.delme = s.t.delme ?? 0;
    b.alan = s.t.alan ?? 0;
    b.omur = (s.t.menzil / s.t.hiz) * 1000 + 150;
    b.vurulan = new Set();
    b.etki = this.#etkiler(s.t);
    b.itme = s.t.itme ?? 0;
    b.delPatla = s.t.delPatla ? { r: s.t.delPatla, renk: s.t.gorsel?.renk ?? s.t.renk } : null;
    b.lav = s.t.lavHavuzu ? { ...s.t.lavHavuzu, dps: s.t.lavHavuzu.dps * (s.t.hasarCarpan ?? 1) } : null;
    b.izKoz = this.izKoz;
    b.iz = s.t.iz ? { ...s.t.iz, dps: s.t.iz.dps * (s.t.hasarCarpan ?? 1), sonX: o.x, sonY: o.y } : null; // evrim 1 (Alev Topu): alev izi
  }

  #mermiler(dt) {
    for (const b of this.mermiler.getChildren()) {
      if (!b.active) continue;
      // silah izi kozmetiği
      if (b.izKoz && (b.izTik = (b.izTik ?? 0) + dt) > 0.05) {
        b.izTik = 0;
        this.#efekt(b.x, b.y, { fire: 'th-p-fire', spark: 'th-p-spark', smoke: 'th-p-smoke', star: 'th-p-star' }[b.izKoz.doku] ?? 'th-p-circle', b.izKoz.renk, 22, 6, 280);
        this.silahIziSayisi = (this.silahIziSayisi ?? 0) + 1;
      }
      if (b.iz && Phaser.Math.Distance.Between(b.x, b.y, b.iz.sonX, b.iz.sonY) > 70) { // alev izi: yolda yanan küçük alanlar
        b.iz.sonX = b.x; b.iz.sonY = b.y;
        const img = this.add.image(b.x, b.y, this.#doku('th-p-fire', 'sl-kure')).setTint(0xff7b2e).setAlpha(0.7).setBlendMode(Phaser.BlendModes.ADD).setDepth(4);
        this.#boyutla(img, 60);
        this.alanlar.push({ tur: 'iz', x: b.x, y: b.y, r: 32, bitis: this.time.now + b.iz.sureMs, dps: b.iz.dps / 0.3, tik: 0, img });
        this.izSayisi = (this.izSayisi ?? 0) + 1;
      }
      b.omur -= dt * 1000;
      if (b.omur <= 0) b.disableBody(true, true);
    }
  }

  #yorunge(s, dt) {
    s.aci += s.t.donus * dt;
    const o = this.oyuncu, n = s.bicaklar.length, simdi = this.time.now;
    // evrim 3: bumerang gidip gelir (yarıçap salınır) → gidişte de dönüşte de vurur
    const r = s.t.gidipGel ? 70 + (s.t.yaricap - 30) * (0.5 + 0.5 * Math.sin(simdi / 260)) : s.t.yaricap;
    s.bicaklar.forEach((bc, i) => {
      const a = s.aci + (i / n) * Math.PI * 2;
      bc.setPosition(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r).setRotation(s.aci * 3);
      for (const d of this.dusmanlar.getChildren()) {
        if (!d.active || simdi - d.sonYorunge < s.t.vurusAraMs) continue;
        if (Phaser.Math.Distance.Between(bc.x, bc.y, d.x, d.y) < d.tip.yaricap + 20 + (s.t.vurusAlani ?? 0)) {
          d.sonYorunge = simdi;
          this.#hasarVer(d, this.#hasar(s), bc);
          this.#etkiUygula(d, this.#etkiler(s.t));
          if (s.t.patlama) this.#patlat(bc.x, bc.y, s.t.patlama, this.#hasar(s) * 0.5, d); // evrim 4: patlama efekti
        }
      }
    });
  }

  #vur(b, d) {
    if (!b.active || !d.active || b.vurulan.has(d)) return;
    b.vurulan.add(d);
    if (b.alan) {
      this.#efekt(b.x, b.y, 'th-p-flare', 0xc77dff, 40, b.alan * 2.4, 280);
      for (const x of this.dusmanlar.getChildren()) {
        if (x.active && Phaser.Math.Distance.Between(b.x, b.y, x.x, x.y) < b.alan + x.tip.yaricap) { this.#hasarVer(x, b.hasar, b); this.#etkiUygula(x, b.etki); }
      }
      if (b.lav) this.#lavHavuzu(b.x, b.y, b.lav); // Lav Fırlatıcı evrim 2: yerde yanan havuz
      b.disableBody(true, true);
      return;
    }
    this.#hasarVer(d, b.hasar, b);
    if (b.delPatla) { this.#patlat(d.x, d.y, b.delPatla.r, b.hasar * 0.5, d, b.delPatla.renk); this.delPatlaSayisi = (this.delPatlaSayisi ?? 0) + 1; } // Mercan Mızrağı evrim 3
    if (b.itme && !d.boss && d.body) { const a = Phaser.Math.Angle.Between(b.x - b.body.velocity.x, b.y - b.body.velocity.y, d.x, d.y); d.body.velocity.x += Math.cos(a) * 180 * b.itme; d.body.velocity.y += Math.sin(a) * 180 * b.itme; }
    this.#etkiUygula(d, b.etki);
    if (this.time.now < (this.zincirSon ?? 0)) this.#zincir(d, b.hasar); // imza: zincirleme
    if (b.delme > 0) b.delme -= 1;
    else b.disableBody(true, true);
  }

  #hasarVer(d, miktar, kaynak) {
    const kritik = Boolean(kaynak) && this.st?.kritik > 0 && Math.random() < this.st.kritik; // kritik vuruş: 2x
    if (kritik) miktar *= this.st?.kritikCarpan ?? 2;
    if (kritik && this.eq?.ozel.includes('kritikYildirim') && !this.yildirimSicriyor) { // Fırtına seti (6 parça)
      const e = this.dusmanlar.getChildren().find((x) => x.active && x !== d && Phaser.Math.Distance.Between(d.x, d.y, x.x, x.y) < 220);
      if (e) {
        this.yildirimSicriyor = true; this.setYildirim = (this.setYildirim ?? 0) + 1;
        const g = this.add.graphics().setDepth(3600).lineStyle(4, 0x9be7ff, 1).lineBetween(d.x, d.y, e.x, e.y);
        this.tweens.add({ targets: g, alpha: 0, duration: 180, onComplete: () => g.destroy() });
        this.#hasarVer(e, miktar * 0.5, null);
        this.yildirimSicriyor = false;
      }
    }
    // Ölümcül Vuruş (6. saldırı yeteneği): normal düşman anında ölür; boss'ta %1 şansla azami canın %15'i
    if (kaynak !== undefined && this.st?.olumcul > 0 && d.can > miktar) {
      if (!d.boss && Math.random() < this.st.olumcul) { miktar = d.can; this.olumculSayisi += 1; }
      else if (d.boss && Math.random() < 0.01) { miktar += d.maksCan * 0.15; this.olumculSayisi += 1; }
    }
    if (d.boss && d.bm) miktar = d.bm.hasarFiltre(miktar); // boss kalkan fazı
    d.can -= miktar;
    this.srv.audio.olay('enemy_hit');
    d.setTintFill(0xffffff);
    this.time.delayedCall(60, () => { if (d.active) (d.atiliyor > 0 && d.boss ? d.setTint(0xff7070) : d.anaRenk ? d.setTint(d.anaRenk) : d.clearTint()); });
    if (!d.boss && kaynak) {
      const a = Phaser.Math.Angle.Between(kaynak.x, kaynak.y, d.x, d.y);
      d.body.velocity.x += Math.cos(a) * 160;
      d.body.velocity.y += Math.sin(a) * 160;
    }
    if (miktar >= 15 || d.boss || kritik) this.#hasarYazisi(d.x, d.y - d.tip.yaricap, Math.round(miktar), kritik);
    if (d.can <= 0) {
      if (d.boss) { if (!d.bm?.olumuOnle()) this.#bossOldu(d); } // Anka: bir kez yeniden doğar
      else this.#olum(d);
    }
  }

  #hasarYazisi(x, y, n, kritik = false) {
    if ((this.yaziSayisi ?? 0) > 30) return;
    this.yaziSayisi = (this.yaziSayisi ?? 0) + 1;
    const t = UIManager.metin(this, x, y, kritik ? `${n}!` : String(n), { boyut: kritik ? 34 : 26, kalin: true, renk: kritik ? '#ff9f1c' : '#ffe9a8' }).setDepth(3900);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 520, onComplete: () => { t.destroy(); this.yaziSayisi -= 1; } });
  }

  // ------------------------------------------------------------ silah etkileri (yavaşlatma, dondurma, yanma, sersemletme)
  #etkiler(t) {
    return (t.yavaslat || t.dondur || t.yanma || t.sersemlet || t.sok || t.zehir) ? { yavaslat: t.yavaslat, dondur: t.dondur, yanma: t.yanma, sersemlet: t.sersemlet,
      sok: t.sok, zehir: t.zehir ? { ...t.zehir, dps: t.zehir.dps * (t.hasarCarpan ?? 1) } : null, yayilir: t.yayilir, donukPatlar: t.donukPatlar ? t.donukPatlar * (t.hasarCarpan ?? 1) : 0 } : null;
  }

  #etkiUygula(d, e) {
    if (!e || !d.active || d.boss && e.dondur && !e.yavaslat) return;
    const simdi = this.time.now;
    if (e.yavaslat) { d.yavasSon = simdi + e.yavaslat.sureMs * (this.st?.yavaslatSure ?? 1); d.yavasOran = e.yavaslat.oran; }
    if (e.dondur && !d.boss && Math.random() < e.dondur.sans) d.donukSon = simdi + e.dondur.sureMs;
    if (e.sersemlet && !d.boss) d.donukSon = Math.max(d.donukSon ?? 0, simdi + e.sersemlet);
    if (e.yanma) { d.yanmaSon = simdi + e.yanma.sureMs; d.yanmaDps = e.yanma.dps * (1 + (this.karakterBonus ?? 0)); }
    if (e.sok && !d.boss && Math.random() < e.sok.sans) { d.donukSon = Math.max(d.donukSon ?? 0, simdi + e.sok.sureMs); this.sokSayisi = (this.sokSayisi ?? 0) + 1; } // şok: saldıramaz
    if (e.zehir) { d.zehirSon = simdi + e.zehir.sureMs; d.zehirDps = e.zehir.dps; d.zehirYayilir = Boolean(e.yayilir); }
    if (e.donukPatlar) d.donukPatlar = e.donukPatlar;
    this.etkiSayisi = (this.etkiSayisi ?? 0) + 1;
  }

  // Koni: önündeki yayın içindeki tüm düşmanlar (yaba, ses dalgası, ejder nefesi); cevre: 360°
  #koni(s, hedef, ikinci = false) {
    const o = this.oyuncu, aci = Phaser.Math.Angle.Between(o.x, o.y, hedef.x, hedef.y);
    const yari = s.t.cevre ? Math.PI : Phaser.Math.DegToRad(s.t.koniAci) / 2, r = s.t.koniMenzil;
    const hasar = this.#hasar(s), etki = this.#etkiler(s.t), renk = s.t.gorsel?.renk ?? s.t.renk;
    let vurulan = 0;
    for (const d of [...this.dusmanlar.getChildren()]) {
      if (!d.active) continue;
      const u = Phaser.Math.Distance.Between(o.x, o.y, d.x, d.y);
      if (u > r + d.tip.yaricap) continue;
      const fark = Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(o.x, o.y, d.x, d.y) - aci));
      if (fark > yari) continue;
      this.#hasarVer(d, hasar, null);
      this.#etkiUygula(d, etki);
      if (s.t.itme && !d.boss && d.body) { const a = Phaser.Math.Angle.Between(o.x, o.y, d.x, d.y); d.body.velocity.x += Math.cos(a) * 220 * s.t.itme; d.body.velocity.y += Math.sin(a) * 220 * s.t.itme; }
      vurulan++;
    }
    const g = this.add.graphics().setDepth(3600).fillStyle(renk, s.t.nefes ? 0.22 : 0.32);
    g.slice(o.x, o.y, r, aci - yari, aci + yari, false).fillPath();
    this.tweens.add({ targets: g, alpha: 0, duration: s.t.nefes ? 140 : 220, onComplete: () => g.destroy() });
    if (s.t.nefes) this.#efekt(o.x + Math.cos(aci) * r * 0.6, o.y + Math.sin(aci) * r * 0.6, 'th-p-flame', renk, 30, 90, 200);
    this.koniSayisi = (this.koniSayisi ?? 0) + 1;
    this.koniVurus = (this.koniVurus ?? 0) + vurulan;
    if (s.t.ciftVurus && !ikinci) this.time.delayedCall(150, () => { if (hedef.active && !this.bitti) this.#koni(s, hedef, true); }); // çift saplama
    if (!s.t.nefes) this.srv.audio.olay('player_shoot');
  }

  // Aura (Zaman Bükümü): etrafındaki düşmanları sürekli yavaşlatır, düzenli hasar verir
  #aura(s, dt) {
    const o = this.oyuncu, simdi = this.time.now, r = s.t.yaricap;
    if (!s.halka) {
      s.halka = this.add.circle(o.x, o.y, r, s.t.gorsel?.renk ?? s.t.renk, 0.08).setStrokeStyle(3, s.t.gorsel?.renk ?? s.t.renk, 0.5).setDepth(3);
      this.tweens.add({ targets: s.halka, alpha: 0.5, duration: 900, yoyo: true, repeat: -1 });
    }
    s.halka.setPosition(o.x, o.y).setRadius(r);
    s.tik = (s.tik ?? 0) - dt * 1000;
    const vur = s.tik <= 0;
    if (vur) s.tik = 500;
    for (const d of [...this.dusmanlar.getChildren()]) {
      if (!d.active || Phaser.Math.Distance.Between(o.x, o.y, d.x, d.y) > r + d.tip.yaricap) continue;
      d.yavasSon = simdi + 250; d.yavasOran = Math.min(d.yavasOran ?? 1, s.t.yavaslatOran);
      if (vur) { this.#hasarVer(d, this.#hasar(s) * 0.5, null); if (s.t.dondur && !d.boss && Math.random() < s.t.dondur.sans) d.donukSon = simdi + s.t.dondur.sureMs; }
      this.auraEtki = (this.auraEtki ?? 0) + (vur ? 1 : 0);
    }
    // evrim 4: zamanı durdur — 12 sn'de bir ekrandaki herkes 2 sn donar
    if (s.t.zamanDur && (s.durAcc = (s.durAcc ?? 0) + dt * 1000) >= s.t.zamanDur) {
      s.durAcc = 0;
      const kam = this.cameras.main.worldView;
      this.dusmanlar.getChildren().forEach((d) => { if (d.active && !d.boss && kam.contains(d.x, d.y)) d.donukSon = simdi + 2000; });
      this.cameras.main.flash(200, 190, 230, 255);
      this.zamanDurSayisi = (this.zamanDurSayisi ?? 0) + 1;
    }
  }

  // Kıyamet: uzun beklemeli ekran temizliği (boss'a %25)
  #kiyamet(s) {
    const kam = this.cameras.main.worldView, hasar = this.#hasar(s), etki = this.#etkiler(s.t);
    this.cameras.main.flash(500, 255, 60, 110);
    this.cameras.main.shake(400, 0.012);
    for (const d of this.dusmanlar.getChildren().filter((x) => x.active && kam.contains(x.x, x.y))) { this.#hasarVer(d, d.boss ? hasar * 0.25 : hasar, null); this.#etkiUygula(d, etki); }
    this.kiyametSayisi = (this.kiyametSayisi ?? 0) + 1;
    this.srv.audio.olay('boss_spawn');
  }

  #lavHavuzu(x, y, lav) {
    const img = this.add.image(x, y, this.#doku('th-p-fire', 'sl-kure')).setTint(0xff5400).setAlpha(0.65).setBlendMode(Phaser.BlendModes.ADD).setDepth(4);
    this.#boyutla(img, 120);
    this.alanlar.push({ tur: 'iz', x, y, r: 60, bitis: this.time.now + lav.sureMs, dps: lav.dps / 0.3, tik: 0, img });
    this.lavSayisi = (this.lavSayisi ?? 0) + 1;
  }

  // Yıldırım: en yakından başlayıp zincirAdet düşmana sıçrar (her sıçrama %15 zayıflar)
  #yildirim(s, hedef) {
    const zincir = [hedef];
    while (zincir.length < Math.round(s.t.zincirAdet)) {
      const son = zincir.at(-1);
      const sonraki = this.dusmanlar.getChildren().filter((e) => e.active && !zincir.includes(e) && Phaser.Math.Distance.Between(son.x, son.y, e.x, e.y) < 190)
        .sort((a, b) => Phaser.Math.Distance.Between(son.x, son.y, a.x, a.y) - Phaser.Math.Distance.Between(son.x, son.y, b.x, b.y))[0];
      if (!sonraki) break;
      zincir.push(sonraki);
    }
    const renk = s.t.gorsel?.renk ?? 0x8be9ff;
    const g = this.add.graphics().setDepth(3600).lineStyle(4 * (s.t.gorsel?.olcek ?? 1), renk, 1);
    let onceki = this.oyuncu;
    const etki = this.#etkiler(s.t), hasar = this.#hasar(s);
    zincir.forEach((e, i) => {
      // kırık çizgi: gerçek yıldırım gibi
      const ara = 4; let px = onceki.x, py = onceki.y;
      for (let j = 1; j <= ara; j++) {
        const nx = Phaser.Math.Linear(onceki.x, e.x, j / ara) + (j < ara ? Phaser.Math.Between(-14, 14) : 0);
        const ny = Phaser.Math.Linear(onceki.y, e.y, j / ara) + (j < ara ? Phaser.Math.Between(-14, 14) : 0);
        g.lineBetween(px, py, nx, ny); px = nx; py = ny;
      }
      const ex = e.x, ey = e.y;
      this.#hasarVer(e, hasar * Math.pow(0.85, i), { x: onceki.x, y: onceki.y });
      this.#etkiUygula(e, etki);
      if (i === 0 && s.t.alan) for (const x of this.dusmanlar.getChildren()) if (x.active && x !== e && Phaser.Math.Distance.Between(ex, ey, x.x, x.y) < s.t.alan) this.#hasarVer(x, hasar * 0.5, null);
      this.#efekt(ex, ey, 'th-p-spark', renk, 6, 60, 180);
      onceki = { x: ex, y: ey };
    });
    this.yildirimSayisi = (this.yildirimSayisi ?? 0) + zincir.length;
    this.srv.audio.olay('player_shoot');
    this.tweens.add({ targets: g, alpha: 0, duration: 180, onComplete: () => g.destroy() });
  }

  // Zehir bulutu: hedefte belli süre kalan, içindekilere düzenli hasar veren alan
  #bulut(s, hedef) {
    const renk = s.t.gorsel?.renk ?? s.t.renk;
    for (let i = 0; i < Math.round(s.t.bulutAdet ?? 1); i++) {
      // evrim 4: ölümcül bulut — oyuncunun çevresinde ekranı kaplar
      const ekran = Boolean(s.t.ekran), r = ekran ? 900 : s.t.yaricap;
      const x = ekran ? this.oyuncu.x : hedef.x + (i ? Phaser.Math.Between(-120, 120) : 0), y = ekran ? this.oyuncu.y : hedef.y + (i ? Phaser.Math.Between(-120, 120) : 0);
      const img = this.add.image(x, y, this.#doku('th-p-smoke', 'sl-kure')).setTint(renk).setAlpha(ekran ? 0.28 : 0.55).setBlendMode(Phaser.BlendModes.ADD).setDepth(5);
      this.#boyutla(img, ekran ? 1800 : s.t.yaricap * 2.4);
      this.tweens.add({ targets: img, angle: 40, duration: s.t.sureMs });
      this.bulutSayisi = (this.bulutSayisi ?? 0) + 1;
      this.alanlar.push({ tur: 'bulut', x, y, r, bitis: this.time.now + s.t.sureMs, dps: this.#hasar(s), tik: 0, img, etki: this.#etkiler(s.t) });
    }
    this.srv.audio.olay('player_shoot');
  }

  // Kara delik: düşmanları merkeze çeker, hasar verir; 4. evrimde sonunda çöküp patlar
  #delik(s, hedef) {
    const renk = s.t.gorsel?.renk ?? s.t.renk;
    const ekran = Boolean(s.t.ekran); // evrim 4: süper kütleçekim — tüm ekranı çeker
    const r = ekran ? 900 : s.t.yaricap;
    const img = this.add.image(hedef.x, hedef.y, this.#doku('th-p-twirl', 'sl-kure')).setTint(renk).setBlendMode(Phaser.BlendModes.ADD).setDepth(6);
    this.#boyutla(img, ekran ? s.t.yaricap * 3 : s.t.yaricap * 1.6);
    this.tweens.add({ targets: img, angle: -720, duration: s.t.sureMs });
    this.delikSayisi = (this.delikSayisi ?? 0) + 1;
    this.alanlar.push({ tur: 'delik', x: hedef.x, y: hedef.y, r, bitis: this.time.now + s.t.sureMs, dps: this.#hasar(s), tik: 0, img,
      cekim: s.t.cekim, cokus: s.t.cokus ? s.t.cokus * (s.t.hasarCarpan ?? 1) : 0, etki: this.#etkiler(s.t) });
    this.srv.audio.olay('player_shoot');
  }

  #alanlariIsle(dt) {
    const simdi = this.time.now;
    this.alanlar = this.alanlar.filter((a) => {
      const bitti = simdi >= a.bitis;
      a.tik -= dt * 1000;
      const vur = a.tik <= 0;
      if (vur) a.tik = 300;
      for (const d of this.dusmanlar.getChildren()) {
        if (!d.active) continue;
        const u = Phaser.Math.Distance.Between(a.x, a.y, d.x, d.y);
        if (u > a.r + d.tip.yaricap) continue;
        if (a.tur === 'delik' && !d.boss && u > 12) { // çekim
          const ac = Phaser.Math.Angle.Between(d.x, d.y, a.x, a.y);
          d.x += Math.cos(ac) * a.cekim * dt; d.y += Math.sin(ac) * a.cekim * dt;
          d.cekildi = true;
        }
        if (vur) { this.#hasarVer(d, a.dps * 0.3, null); this.#etkiUygula(d, a.etki); }
        if (bitti && a.cokus && u < Math.min(a.r, 260) + d.tip.yaricap) this.#hasarVer(d, a.cokus, null);
      }
      if (bitti) {
        if (a.cokus) { this.cameras.main.shake(120, 0.004); this.#efekt(a.x, a.y, 'th-p-flare', 0xff006e, 30, a.r * 2, 300); }
        this.tweens.add({ targets: a.img, alpha: 0, duration: 250, onComplete: () => a.img.destroy() });
        return false;
      }
      return true;
    });
  }

  // Vuruş en yakın 2 düşmana daha atlar (toplam 3)
  #zincir(kaynak, hasar) {
    const adaylar = this.dusmanlar.getChildren().filter((e) => e.active && e !== kaynak && Phaser.Math.Distance.Between(kaynak.x, kaynak.y, e.x, e.y) < 200)
      .sort((a, b) => Phaser.Math.Distance.Between(kaynak.x, kaynak.y, a.x, a.y) - Phaser.Math.Distance.Between(kaynak.x, kaynak.y, b.x, b.y)).slice(0, 2);
    let onceki = kaynak;
    const g = this.add.graphics().setDepth(3600).lineStyle(4, 0xc77dff, 1);
    for (const e of adaylar) { g.lineBetween(onceki.x, onceki.y, e.x, e.y); this.#hasarVer(e, hasar * 0.7, null); onceki = e; }
    this.zincirSayisi = (this.zincirSayisi ?? 0) + adaylar.length;
    this.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }

  #olum(d) {
    this.olduren += 1;
    const simdiO = this.time.now;
    // Buz Oku evrim 3: donmuş düşman ölünce patlar · Zehir evrim 3: zehir düşmandan düşmana yayılır
    if (d.donukPatlar && (d.donukSon ?? 0) > simdiO && !this.patliyor) { this.patliyor = true; this.#patlat(d.x, d.y, 80, d.donukPatlar, d, 0x9be7ff); this.patliyor = false; }
    if (d.zehirYayilir && (d.zehirSon ?? 0) > simdiO) {
      this.dusmanlar.getChildren().filter((e) => e.active && e !== d && Phaser.Math.Distance.Between(d.x, d.y, e.x, e.y) < 140).slice(0, 2)
        .forEach((e) => { e.zehirSon = simdiO + 3000; e.zehirDps = d.zehirDps; e.zehirYayilir = true; this.yayilmaSayisi = (this.yayilmaSayisi ?? 0) + 1; });
    }
    if (this.st.patlama && !this.patliyor) { // patlama hasarı: ölen düşman çevresine hasar verir (zincirlenmez)
      this.patliyor = true;
      for (const e of this.dusmanlar.getChildren()) if (e.active && e !== d && Phaser.Math.Distance.Between(d.x, d.y, e.x, e.y) < 110) this.#hasarVer(e, 12 * this.st.patlama, null);
      this.patliyor = false;
      this.#efekt(d.x, d.y, 'th-p-star', 0xff9f1c, 10, 110, 220);
    }
    if (!this.sen?.xpKapali) this.#orbBirak(d.x, d.y, 'xp', d.tip.xp);
    if (!this.sen?.coinKapali && Math.random() < 0.12 * (this.sansCarpan ?? 1)) this.#orbBirak(d.x + 10, d.y, 'coin', 1 + Math.floor(this.seviye.carpan));
    if (this.st.hazine > 0 && !this.sen?.coinKapali && ++this.hazineSayac >= 12 - 2 * this.st.hazine) { // Hazine Sandığı: 10 / 8 / 6 düşmanda 1 coin
      this.hazineSayac = 0; this.hazineCoin += 1;
      this.#orbBirak(d.x - 10, d.y, 'coin', 1 + Math.floor(this.seviye.carpan));
    }
    this.#efekt(d.x, d.y, 'th-p-smoke', 0xffffff, 20, 70, 240);
    this.srv.audio.olay('enemy_death');
    EventBus.emit('enemy_killed', { tur: d.tip === DUSMANLAR.yarasa ? 'yarasa' : d.tip === DUSMANLAR.golem ? 'golem' : 'zombi' });
    d.disableBody(true, true);
  }

  #bossOldu(d) {
    this.drops?.dusur(null, d.x, d.y, true);
    this.#arenaKapat();
    d.bm?.temizle(); d.bm = null; this.bossYonetici = null;
    d.disableBody(true, true);
    this.cameras.main.flash(400, 255, 255, 200);
    this.cameras.main.shake(400, 0.01);
    this.olduren += 1;
    this.bossOlduren += 1;
    EventBus.emit('boss_killed', { bossNo: this.bossNo + 1 });
    if (!this.sen?.coinKapali) for (let i = 0; i < Math.round(20 * (this.altinCarpan ?? 1)); i++) this.#orbBirak(d.x + Phaser.Math.Between(-80, 80), d.y + Phaser.Math.Between(-80, 80), 'coin', 3);
    this.bossNo += 1;
    if (this.bossNo < this.bossZamanlari.length) {
      // sıradaki boss'a kadar run sürer (Run 4: iki boss)
      this.boss = null;
      this.bossCubuk.setVisible(false);
      this.bossCubukZemin.setVisible(false);
      this.bossYazi.setText('');
      this.ipucu(this.derin ? `Boss #${this.bossNo} yenildi!` : t('hint.bossDown', { n: this.bossNo, max: this.bossZamanlari.length }), '#ffc83d');
      return;
    }
    this.time.delayedCall(900, () => this.#runBitti(true));
  }

  // ------------------------------------------------------------ XP ve coin
  #orbBirak(x, y, tur, deger) {
    if (this.orblar.length > 350) return;
    const doku = tur === 'xp' ? this.#doku(SPRITE.toplanir.xp.key, 'sl-xp') : this.#doku(SPRITE.toplanir.coin.key, 'sl-coin');
    const img = this.add.image(x, y, doku).setDepth(10);
    // XP: parçacık görselinin çevresi boş, 70 px ölçekte görünen ışık ~24 px
    if (doku === SPRITE.toplanir.xp.key) { this.#boyutla(img, 70); img.setTint(0x74c69d).setBlendMode(Phaser.BlendModes.ADD); }
    else this.#boyutla(img, 26);
    img.tur = tur;
    img.deger = deger;
    img.cekiliyor = false;
    this.orblar.push(img);
  }

  #orblar(dt) {
    const o = this.oyuncu;
    this.orblar = this.orblar.filter((img) => {
      const u = Phaser.Math.Distance.Between(img.x, img.y, o.x, o.y);
      if (u < this.st.miknatis) img.cekiliyor = true;
      if (img.cekiliyor) {
        const a = Phaser.Math.Angle.Between(img.x, img.y, o.x, o.y);
        const v = 520 + 900 * (1 - Math.min(u, 400) / 400);
        img.x += Math.cos(a) * v * dt;
        img.y += Math.sin(a) * v * dt;
      }
      if (u < 28) { this.#topla(img); img.destroy(); return false; }
      return true;
    });
  }

  olayHasar(n) { this.#canKaybet(n); } // bölüm olayları (meteor) hasarı

  // Drop kapsülü alındı (drops/DropYoneticisi.js). altin: boss sandığı, ödül büyük
  dropOdulVer(tur, x, y, altin = false) {
    const st = this.st, k = altin ? 2 : 1;
    if (tur === 'coin') {
      for (let i = 0; i < 8 * k; i++) this.#orbBirak(x + Phaser.Math.Between(-50, 50), y + Phaser.Math.Between(-50, 50), 'coin', 3 + Math.floor(this.seviye.carpan));
      this.orblar.slice(-8 * k).forEach((o) => { o.cekiliyor = true; });
    } else if (tur === 'can') {
      st.can = Math.min(st.maksCan, st.can + st.maksCan * 0.35 * k);
      this.hp?.guncelle(st.can, st.maksCan);
      this.#efekt(this.oyuncu.x, this.oyuncu.y, 'th-p-star', 0x3bd16f, 14, 120, 300);
    } else if (tur === 'miknatis') {
      this.orblar.forEach((o) => { o.cekiliyor = true; });
      this.#efekt(this.oyuncu.x, this.oyuncu.y, 'th-p-star', 0x4cc9f0, 24, 200, 450);
    } else if (tur === 'bomba') {
      const kam = this.cameras.main.worldView;
      for (const e of this.dusmanlar.getChildren()) if (e.active && !e.boss && kam.contains(e.x, e.y)) this.#hasarVer(e, 400 * k, null);
      this.cameras.main.flash(220, 255, 180, 120); this.cameras.main.shake(180, 0.006);
    } else if (tur === 'xp') {
      this.#topla({ tur: 'xp', deger: this.xpGerek * 0.55 * k });
    }
    this.srv.audio.olay('pickup_coin');
  }

  #topla(img) {
    if (img.tur === 'coin') { this.toplananCoin += img.deger * (this.time.now < (this.coinYagmurSon ?? 0) ? 2 : 1) * (this.time.now < (this.bahisSon ?? 0) ? 1.6 : 1); this.srv.audio.olay('pickup_coin'); return; }
    this.srv.audio.olay('pickup_xp');
    this.xp += img.deger * (this.st.xpCarpan ?? 1) * (this.time.now < (this.xpAvSon ?? 0) ? 2 : 1) * (this.time.now < (this.bahisSon ?? 0) ? 1.6 : 1); // Balıkçı +%15, Büyük Av 2x
    // Run 2: ilk seviye atlama senaryoda belirlenen saniyede (öncesinde çubuk dolu bekler)
    if (this.sen?.ilkKartSn && !this.ilkKartVerildi) { this.xp = Math.min(this.xp, this.xpGerek - 0.01); return; }
    while (this.xp >= this.xpGerek) {
      this.xp -= this.xpGerek;
      this.lvl += 1;
      this.xpGerek = Math.ceil(this.xpGerek * 1.28 + 3);
      this.kartKuyrugu += 1;
    }
    this.#ikincilKontrol();
    if (this.kartKuyrugu > 0 && !this.kartAcik) { this.srv.audio.olay('level_up'); this.#kartGoster(t('reward.levelUp')); }
  }

  // ------------------------------------------------------------ kartlar
  // Run içi 10. seviye: ikincil silah slotu açılır (karakter Sv 10 altındaysa)
  #ikincilKontrol() {
    if (!this.ikincilBekleyen || this.lvl < 10) return;
    const id = this.ikincilBekleyen;
    this.ikincilBekleyen = null;
    this.#silahEkle(id);
    this.ipucu(t('cards.secondArrived', { name: tAd('weapon', id, SILAHLAR[id].ad) }), '#ffc83d', 2200);
  }

  #runFuzyonu() {
    if (this.runFuzyon || this.silahlar.length < 2) return null;
    const [x, y] = this.silahlar.map((s) => s.id);
    const f = (this.m.silah.fuzyonlar ?? []).find((q) => (q.a === x && q.b === y) || (q.a === y && q.b === x));
    if (!f || this.m.silah.getWeapon(x).evolution < 2 || this.m.silah.getWeapon(y).evolution < 2) return null;
    return f;
  }

  #kartSecenekleri() {
    if (this.zorunluKartlar) { const z = this.zorunluKartlar.map((id) => ({ id })); this.zorunluKartlar = null; return z; }
    const tasinan = new Set(this.silahlar.map((s) => s.id));
    // Run 4: "Yeni Silah: Bumerang" ilk kart seçiminde garanti
    if (this.sen?.bumerangKarti && !this.bumerangSunuldu && !tasinan.has('bumerang')) {
      this.bumerangSunuldu = true;
      return Phaser.Utils.Array.Shuffle([{ id: 'yeniSilah', silah: 'bumerang' }, { id: 'hasar' }, { id: 'atesHizi' }]);
    }
    // Silahlar run başında seçilir (en çok 2); kartlar taşınan silahların seviyesini yükseltir
    const havuz = Phaser.Utils.Array.Shuffle(['hasar', 'atesHizi', 'can', 'hiz', 'miknatis']);
    const secim = [];
    // "Fusion Dene": iki taşınan silah da evrim 2+ ve bir füzyon tarifi oluşturuyorsa (run içi, kalıcı değil)
    const fz = this.#runFuzyonu();
    if (fz) secim.push({ id: 'fuzyonDene', silah: fz.sonuc, a: fz.a, b: fz.b });
    if (this.silahlar.length && Math.random() < 0.7) secim.push({ id: 'silahYukselt', silah: Phaser.Utils.Array.GetRandom(this.silahlar).id });
    // Spec'teki dört kart (hasar, ateş hızı, yeni silah, can) önceliklidir; hareket/mıknatıs boşluk doldurur.
    for (const id of ['hasar', 'atesHizi', 'can', ...havuz]) {
      if (secim.length >= 3) break;
      if (!secim.some((s) => s.id === id) && Math.random() < (['hiz', 'miknatis'].includes(id) ? 0.35 : 0.75)) secim.push({ id });
    }
    for (const id of havuz) if (secim.length < 3 && !secim.some((s) => s.id === id)) secim.push({ id });
    // Riskli anlaşma: senaryo turları bittikten sonra, boss yokken ara sıra son kartın yerine teklif edilir
    if (!this.sen && this.runNo >= 7 && !this.boss && this.time.now > (this.bahisSon ?? 0) && Math.random() < 0.22) secim[secim.length - 1] = { id: 'bahis' };
    return Phaser.Utils.Array.Shuffle(secim);
  }

  // Y'ye göre çizim sırası (aşağıdaki öne). Harita 1.000.000 birim olduğu için dünya y'si doğrudan kullanılamaz:
  // arayüz katmanlarını (HUD 2100+, paneller 3000-5600) aşar. Kameraya göre 10-1460 aralığına sıkıştırılır.
  yDerinlik(y) { return 10 + Phaser.Math.Clamp(y - this.cameras.main.scrollY + 400, 0, 2900) * 0.5; }

  #kartGoster(baslik) {
    this.durdu = true;
    this.kartAcik = true;
    this.physics.pause();
    const { width: w, height: h } = this.scale;
    const k = this.add.container(0, 0).setScrollFactor(0).setDepth(5000);
    k.add(this.add.rectangle(0, 0, w, h, TEMA.zemin, 0.82).setOrigin(0).setInteractive());
    k.add(UIManager.metin(this, w / 2, h * 0.2, baslik, { boyut: 52, kalin: true }));
    if (this.kartKuyrugu > 1) k.add(UIManager.metin(this, w / 2, h * 0.2 + 60, t('cards.pickN', { n: this.kartKuyrugu }), { boyut: 24, renk: TEMA.soluk }));
    this.#kartSecenekleri().forEach((secim, i) => {
      const tanim = KARTLAR[secim.id];
      const kartAdi = tAd('card', `${secim.id}.name`, tanim.ad);
      const y = h * 0.36 + i * 210;
      k.add(UIManager.panel(this, w / 2 - 300, y - 90, 600, 180, { kenar: tanim.renk, kalinlik: 4, yaricap: 28 }));
      k.add(UIManager.panel(this, w / 2 - 280, y - 70, 120, 140, { dolgu: tanim.renk, alfa: 0.3, kenar: tanim.renk, kalinlik: 2, yaricap: 20 }));
      const silahKarti = secim.id === 'yeniSilah' || secim.id === 'silahYukselt' || secim.id === 'fuzyonDene';
      const ik = silahKarti ? SPRITE.silah[secim.silah] : SPRITE.kart[secim.id];
      const ikDoku = this.#doku(ik?.key, silahKarti ? SILAHLAR[secim.silah].doku : null);
      if (ikDoku) {
        const img = this.add.image(w / 2 - 220, y, ikDoku);
        // Parçacık görsellerinin çevresi boş: ışık ikonları daha büyük ölçeklenir
        this.#boyutla(img, ik?.tint ? 230 : 92);
        if (ik?.tint) img.setTint(ik.tint).setBlendMode(Phaser.BlendModes.ADD);
        k.add(img);
      } else k.add(UIManager.metin(this, w / 2 - 220, y, kartAdi.replace(' +', '').slice(0, 1), { boyut: 64, kalin: true }));
      const silahAd = silahKarti ? tAd('weapon', secim.silah, SILAHLAR[secim.silah].ad) : '';
      const baslik = secim.id === 'yeniSilah' ? t('cards.newWeapon', { name: silahAd }) : secim.id === 'silahYukselt' ? t('cards.weaponUp', { name: silahAd })
        : secim.id === 'fuzyonDene' ? t('cards.fusionTry', { name: silahAd }) : kartAdi;
      k.add(UIManager.sigdir(UIManager.metin(this, w / 2 - 130, y - 30, baslik, { boyut: 34, kalin: true, hiza: 0 }), 410));
      const ss = this.silahlar.find((x) => x.id === secim.silah);
      const aciklama = secim.id === 'fuzyonDene' ? t('cards.fusionTryDesc', { a: tAd('weapon', secim.a, SILAHLAR[secim.a].ad), b: tAd('weapon', secim.b, SILAHLAR[secim.b].ad) })
        : secim.id === 'yeniSilah' ? t('cards.newWeaponDesc') : secim.id === 'silahYukselt' ? t('cards.weaponUpDesc', { n: (ss?.t.seviye ?? 1) + (ss?.runSeviye ?? 0) + 1 }) : tAd('card', `${secim.id}.desc`, tanim.aciklama);
      k.add(UIManager.metin(this, w / 2 - 130, y + 22, aciklama, { boyut: 22, renk: TEMA.soluk, hiza: 0 }).setWordWrapWidth(400));
      const z = this.add.zone(w / 2, y, 600, 180).setInteractive({ useHandCursor: true });
      z.kart = secim.id;
      z.on('pointerup', () => this.#kartSec(secim, k));
      k.add(z);
    });
    this.#sabitle(k);
    k.setAlpha(0);
    this.tweens.add({ targets: k, alpha: 1, duration: 150 });
  }

  #kartSec(secim, k) {
    const st = this.st;
    this.srv.audio.olay('card_select');
    if (secim.id === 'hasar') st.hasarCarpan *= 1.2;
    else if (secim.id === 'atesHizi') st.atesCarpan *= 1.15;
    else if (secim.id === 'can') { st.maksCan += 20; st.can = st.maksCan; }
    else if (secim.id === 'hiz') st.hiz *= 1.1;
    else if (secim.id === 'miknatis') st.miknatis *= 1.4;
    else if (secim.id === 'bahis') { this.bahisSon = this.time.now + 60000; this.ipucu(t('hint.riskyDeal'), '#ff6b81', 2200); }
    else if (secim.id === 'yeniSilah') this.#silahEkle(secim.silah);
    else if (secim.id === 'fuzyonDene') { // iki silah bu run için füzyon silahına dönüşür
      this.silahlar.forEach((x) => x.bicaklar.forEach((bc) => bc.destroy()));
      this.silahlar = [];
      this.runFuzyon = secim.silah;
      this.#silahEkle(secim.silah);
      this.cameras.main.flash(300, 200, 140, 255);
    }
    else if (secim.id === 'silahYukselt') { const ss = this.silahlar.find((x) => x.id === secim.silah); if (ss) { ss.runSeviye += 1; ss.t = this.#silahStat(ss.id, ss.runSeviye); } }
    this.srv.analytics.cardSelected(secim.id === 'yeniSilah' ? `yeniSilah:${secim.silah}` : secim.id, this.runNo);
    EventBus.emit('card_selected', { kart: secim.id });
    if (secim.silah === 'bumerang') this.m.koleksiyon.unlock('bumerang', 0); // ilk silah koleksiyona girer
    k.destroy();
    this.kartKuyrugu -= 1;
    if (this.kartKuyrugu > 0) return this.#kartGoster(t('cards.oneMore'));
    this.kartAcik = false;
    this.durdu = false;
    this.physics.resume();
  }

  // ------------------------------------------------------------ hasar alma, ölüm, diriliş
  #temas(d) {
    if (this.durdu || this.bitti || this.time.now < this.dokunulmazSon || this.time.now < (this.gecisSon ?? 0)) return; // imza: gölge adım
    if (!d.boss && (d.donukSon ?? 0) > this.time.now) return; // donmuş / şoklu düşman saldıramaz
    if (!d.boss && this.time.now < (this.sirenSon ?? 0)) return; // Siren Şarkısı: büyülenen düşman saldıramaz
    this.#canKaybet(d.tip.hasar * (1 - this.st.zirh) * Math.sqrt(this.seviye.carpan));
  }

  #canKaybet(hasar) {
    if (this.kalkanVar) { // kalkan yeteneği: bir darbeyi emer
      this.kalkanVar = false;
      this.kalkanGorsel?.destroy(); this.kalkanGorsel = null;
      this.dokunulmazSon = this.time.now + 450;
      this.#efekt(this.oyuncu.x, this.oyuncu.y, 'th-p-star', 0x00e5cc, 14, 120, 260);
      return;
    }
    const once = this.st.can;
    if (this.time.now < (this.kokSon ?? 0)) hasar *= 0.5; // Kök Salma
    if (this.ekCan > 0) { const emilen = Math.min(this.ekCan, hasar); this.ekCan -= emilen; hasar -= emilen; } // Başlangıç Canı kalkanı
    if (!this.sen?.olumsuz) this.st.can -= hasar; // tutorial: ölüm imkânsız
    this.alinanHasar += Math.max(0, once - Math.max(0, this.st.can));
    this.hp?.guncelle(this.st.can, this.st.maksCan); // flaş + titreme hemen
    this.dokunulmazSon = this.time.now + (this.eq?.ozel.includes('dokunulmazSans') && Math.random() < 0.15 ? 1000 : 450); // Mercan Muhafız seti
    this.oyuncu.setTintFill(0xff4d4d);
    this.time.delayedCall(90, () => (this.kozRenk ? this.oyuncu.setTint(this.kozRenk) : this.oyuncu.clearTint()));
    this.cameras.main.shake(90, 0.004);
    this.srv.audio.titret(25);
    if (this.st.can <= 0) this.#oldu();
  }

  #oldu() {
    if (this.eq?.ozel.includes('diril') && !this.setDirildi) { // Atlantis seti
      this.setDirildi = true;
      this.st.can = this.st.maksCan * 0.5;
      this.dokunulmazSon = this.time.now + 2000;
      this.hp?.guncelle(this.st.can, this.st.maksCan);
      this.cameras.main.flash(400, 255, 214, 102);
      this.ipucu(t('eq.revived'), '#ffd166', 1400);
      return;
    }
    this.durdu = true;
    this.srv.audio.olay('player_death');
    this.physics.pause();
    this.oyuncu.setTint(0x666666);
    const f = ftue(this.srv);
    if (f && !f.anGoruldu('first_death')) { f.anIsaretle('first_death'); this.srv.analytics.firstDeath(this.runNo); }
    // Diriliş FTUE ile 3. run'da açılır; ilk diriliş ekranı bir kez özeldir
    if (!this.dirildi && acikMi(this.srv, 'dirilis', this.runNo)) {
      const ozel = Boolean(f && !f.anGoruldu('ilk_dirilis_ekrani'));
      if (ozel) f.anIsaretle('ilk_dirilis_ekrani');
      this.#dirilTeklif(ozel);
    } else this.#runBitti(false);
  }

  #dirilTeklif(ozel = false) {
    const { width: w, height: h } = this.scale;
    const k = this.add.container(0, 0).setScrollFactor(0).setDepth(5000);
    k.add(this.add.rectangle(0, 0, w, h, 0x200008, 0.78).setOrigin(0).setInteractive());
    k.add(UIManager.metin(this, w / 2, h * 0.28, t(ozel ? 'death.continue' : 'death.title'), { boyut: ozel ? 56 : 72, kalin: true }));
    const sayi = UIManager.metin(this, w / 2, h * 0.42, String(DIRIL_SN), { boyut: 96, kalin: true, renk: '#ffc83d' });
    const halka = this.add.graphics();
    k.add([halka, sayi]);
    const sureSn = DIRIL_SN; // 3 sn geri sayım, "Vazgeç" ile iptal edilebilir
    let kalan = sureSn, karar = false;
    const bitir = (diril) => {
      if (karar) return;
      karar = true;
      sayac.remove();
      k.destroy();
      this.srv.analytics.revive(diril, this.runNo);
      if (diril) this.#diril();
      else this.#runBitti(false);
    };
    const hazir = this.m.odul.hazirMi();
    const b = UIManager.buton(this, w / 2, h * 0.58, t(hazir ? (ozel ? 'ad.reviveFirst' : 'ad.revive') : 'ad.notReady'), async () => {
      if (karar || !this.m.odul.hazirMi()) return;
      karar = true;
      sayac.remove();
      const s = await this.m.odul.showRewarded(ODUL.DIRIL);
      karar = false;
      bitir(s.izlendi);
    }, ozel ? { gen: 620, yuk: 130, boyut: 40 } : { gen: 520 });
    if (!hazir) b.setAlpha(0.5);
    else if (ozel) this.tweens.add({ targets: b, scale: 1.06, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    k.add(b);
    k.add(UIManager.buton(this, w / 2, h * 0.58 + (ozel ? 150 : 124), t(ozel ? 'btn.noThanks' : 'btn.cancel'), () => bitir(false), { birincil: false, gen: 320, boyut: ozel ? 26 : 34 }));
    this.#sabitle(k);
    const ciz = (o) => halka.clear().lineStyle(10, 0xffc83d, 1).beginPath().arc(w / 2, h * 0.42, 90, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * o).strokePath();
    ciz(1);
    const sayac = this.time.addEvent({
      delay: 50, repeat: sureSn * 20 - 1, callback: () => {
        const ilerleme = sayac.getOverallProgress();
        kalan = Math.ceil(sureSn * (1 - ilerleme));
        sayi.setText(String(Math.max(kalan, 0)));
        ciz(1 - ilerleme);
        if (sayac.getOverallProgress() >= 1) bitir(false);
      },
    });
  }

  #diril() {
    this.dirildi = true;
    this.st.can = this.st.maksCan;
    this.hp?.goster(); this.hp?.guncelle(this.st.can, this.st.maksCan); this.hp?.parla(2000);
    if (this.kozRenk) this.oyuncu.setTint(this.kozRenk); else this.oyuncu.clearTint();
    this.dokunulmazSon = this.time.now + 2500;
    const o = this.oyuncu;
    for (const d of this.dusmanlar.getChildren()) {
      if (!d.active || d.boss) continue;
      if (Phaser.Math.Distance.Between(d.x, d.y, o.x, o.y) < 380) this.#olum(d);
    }
    this.#efekt(o.x, o.y, 'th-p-flare', 0xffc83d, 40, 900, 480);
    this.srv.audio.olay('revive');
    this.srv.analytics.olay('dirildi', { bolge: this.index + 1, sn: Math.round(this.gecen) });
    this.physics.resume();
    this.durdu = false;
  }

  // ------------------------------------------------------------ run sonu
  #runBitti(kazandi) {
    if (this.bitti) return;
    this.bitti = true;
    this.durdu = true;
    this.physics.pause();
    this.#arenaKapat();
    this.olaylar?.temizle();
    const sn = Math.floor(this.gecen);
    // İlk run'larda ödül sabittir (senaryo): "kazandım" hissi için net, yuvarlak rakamlar
    // Başlangıç paketi alındıysa 3 gün boyunca run coin'i 2x (StarterPackManager)
    const coinCarpani = this.m.starter?.coinCarpani() ?? 1;
    const coin = Math.round((this.derin ? 0.6 : 1) * coinCarpani * (this.st.coinCarpan ?? 1) * (this.sen?.odul?.coin ?? this.toplananCoin + Math.floor(this.olduren / 10) + (kazandi ? Math.round(80 * this.seviye.carpan) : 0)));
    const derinSonuc = this.derin ? this.#derinKaydet(sn) : null;
    const gem = this.derin ? 0 : this.sen?.odul ? (this.sen.odul.gem ?? 0) : kazandi ? 5 + this.index * 2 : sn >= 120 ? 1 : 0;
    if (this.sen?.bumerangKarti) this.m.koleksiyon.unlock('bumerang', 0); // Run 4 sonunda koleksiyonda 2 silah açık
    // Görevler ve meydan okuma EventBus'tan dinler (core/meta/DailyQuestManager, WeeklyChallengeManager)
    EventBus.emit('run_completed', { kazandi, sureSn: sn, olduren: this.olduren, bossOlduren: this.bossOlduren });
    ftue(this.srv)?.runBitti();
    // Run sonu ödülleri meta katmanına yazılır
    this.m.para.addCurrency(PARA.COIN, coin);
    this.m.para.addCurrency(PARA.GEM, gem);
    // Battle Pass XP'si EventBus'tan gelir (run +50, boss +30 …); burada yalnızca bu run'ın özeti okunur
    const bp = this.m.battlePass.runOzeti();
    // Harita: yıldız hesabı (tamamla · süre · alınan hasar) → MapManager; karakter XP + parça düşüşü
    const hs = this.haritaSonuc = this.harita ? this.m.harita.tamamla(this.harita.no, this.harita.index, { kazandi, sureSn: sn, alinanHasar: Math.round(this.alinanHasar) }) : null;
    const kid = this.m.karakter.seciliId();
    const kxp = kazandi ? 40 + 20 * (hs?.yildiz ?? 1) + 15 * ((this.harita?.no ?? 1) - 1) : 15;
    const kar = this.m.karakter.addXp(kid, kxp);
    const parca = this.m.karakter.runSonuParcalari({ bossOlduren: this.bossOlduren });
    this.karakterSonuc = { id: kid, xp: kxp, ...kar, parca };
    // Taşınan silahlar XP kazanır (evrim sınırına kadar); %15 / boss başına %30 silah parçası
    const tasinan = this.silahlar.map((x) => x.id);
    const sxp = kazandi ? 30 + 10 * (hs?.yildiz ?? 1) : 10;
    tasinan.forEach((id) => this.m.silah.addXp(id, sxp));
    const sp = this.m.silah.runSonuParcalari({ bossOlduren: this.bossOlduren });
    this.silahSonuc = { xp: sxp, tasinan, parca: sp };
    this.srv.analytics.olay('run_bitti', { bolge: this.index + 1, kazandi, sn, olduren: this.olduren, coin, gem });

    const { width: w, height: h } = this.scale;
    const k = this.add.container(0, 0).setScrollFactor(0).setDepth(5000);
    k.add(this.add.rectangle(0, 0, w, h, TEMA.zemin, 0.9).setOrigin(0).setInteractive());
    k.add(UIManager.panel(this, 36, h * 0.07, w - 72, h * 0.44, { kenar: kazandi ? 0xffc83d : 0x4cc9f0, kalinlik: 4, yaricap: 32 }));
    k.add(UIManager.metin(this, w / 2, h * 0.14, this.derin ? t('deep.title') : t(this.sen?.baslik && kazandi ? this.sen.baslik : kazandi ? 'run.cleared' : 'run.over'), { boyut: 56, kalin: true }));
    k.add(UIManager.metin(this, w / 2, h * 0.14 + 64, derinSonuc ? t('deep.result', { score: derinSonuc.skor, best: derinSonuc.en }) + (derinSonuc.yeniRekor ? '  🏆' : '') : t('run.stats', { time: sure(sn), kills: this.olduren, lvl: this.lvl }), { boyut: 26, renk: derinSonuc?.yeniRekor ? '#ffc83d' : TEMA.soluk, kalin: Boolean(derinSonuc) }));
    if (this.canHarcandi && acikMi(this.srv, 'enerji')) this.#canHarcandiAnim(k, w / 2, h * 0.14 + 112);
    if (kazandi && this.zaferKoz) this.#zaferEfekti(this.zaferKoz);
    if (hs) { this.#yildizlar(k, w / 2, h * 0.14 + 150, hs.yildiz); this.#kosulOzeti(k, w / 2, h * 0.14 + 192, hs.kosullar); }
    const kAd = tAd('char', kid, kid);
    k.add(UIManager.sigdir(UIManager.metin(this, w / 2, h * 0.32 + 134,
      t('run.charXp', { name: kAd, xp: kxp, lvl: kar.simdi }) + (kar.simdi > kar.once ? '  ↑' : '') + (parca ? `  ·  ${t('run.starPieces', { n: parca })}` : ''),
      { boyut: 22, kalin: true, renk: '#8be9ff' }), w - 120));
    k.add(UIManager.sigdir(UIManager.metin(this, w / 2, h * 0.32 + 160,
      tasinan.map((id) => `${tAd('weapon', id, SILAHLAR[id].ad)} ${t('hud.lvlShort', { n: this.m.silah.getWeapon(id).level })}`).join(' · ') + `  +${sxp} XP`
      + (sp ? `  ·  ${t('run.weaponPiecesFor', { n: sp.n, name: tAd('weapon', sp.id, SILAHLAR[sp.id]?.ad) })}` : ''), { boyut: 20, kalin: true, renk: '#ffb3cf' }), w - 120));
    const dusen = this.m.ekipman?.sonKazanilan ?? [];
    this.dusenEkipman = dusen.map((e) => e.id);
    if (dusen.length) k.add(UIManager.sigdir(UIManager.metin(this, w / 2, h * 0.32 + 186, t('run.equipment', { list: dusen.map((e) => tAd('equip', e.id, e.ad)).join(', ') }), { boyut: 20, kalin: true, renk: '#c77dff' }), w - 120));

    const satir = (y, tur, yazi) => {
      k.add(ikon(this, tur, w / 2 - 150, y, 26));
      const t = UIManager.metin(this, w / 2 - 105, y, yazi, { boyut: 44, kalin: true, hiza: 0 });
      k.add(t);
      return t;
    };
    const coinYazi = satir(h * 0.32, 'coin', `+${coin}`);
    if (coinCarpani > 1) k.add(UIManager.metin(this, w / 2, h * 0.32 + 46, t('starter.boostActive'), { boyut: 20, kalin: true, renk: '#ffc83d' }));
    // Oyuncunun henüz tanımadığı sistemler (gem, Battle Pass) sonuç ekranında görünmez — FTUE
    if (gem > 0 || acikMi(this.srv, 'koleksiyon')) satir(h * 0.32 + 90, 'gem', `+${gem}`);
    if (acikMi(this.srv, 'battlepass')) {
      k.add(UIManager.metin(this, w / 2, h * 0.32 + 216, t('run.bpXp', { xp: bp.xp }) + (bp.simdi > bp.once ? t('run.bpTier', { n: bp.simdi }) : ''), { boyut: 26, kalin: true, renk: '#ffe9a8' }));
    }

    // "2x coin" ilk iki run'da gösterilmez (ilk oturum sade kalsın); 3. run'dan itibaren
    if (coin > 0) {
      const iki = UIManager.buton(this, w / 2, h * 0.58, t('ad.coin2x'), async () => {
        if (iki.alindi || !this.m.odul.hazirMi()) return;
        const s = await this.m.odul.showRewarded(ODUL.IKI_KAT, { coin });
        if (!s.izlendi) return;
        iki.alindi = true;
        iki.etiket.setText(t('reward.doubled'));
        iki.setAlpha(0.6);
        coinYazi.setText(`+${coin * 2}`);
        this.tweens.add({ targets: coinYazi, scale: 1.3, duration: 140, yoyo: true });
      }, { gen: 520 });
      k.add(iki);
    }
    const yildiz = this.dirildi ? (this.st.can / this.st.maksCan > 0.5 ? 2 : 1) : this.st.can / this.st.maksCan > 0.6 ? 3 : this.st.can / this.st.maksCan > 0.3 ? 2 : 1;
    k.add(UIManager.buton(this, w / 2, h * 0.58 + 130, t('btn.continue'), async () => {
      // Harita seviyesi: geçiş reklamı kuralı korunur, sonra harita (bölüm tamamlandıysa kutlama orada)
      if (this.harita) {
        if (kazandi) await this.srv.ads.seviyeSonu();
        else this.srv.analytics.seviyeKaybedildi(this.index, 'oldu');
        if (acikMi(this.srv, 'harita')) this.srv.loop.sahneAc('meta:harita', { bolum: this.harita.no, sonuc: hs });
        else this.srv.loop.menuyeDon();
        return;
      }
      if (kazandi) this.srv.loop.kazan({ yildiz, skor: this.olduren });
      else { this.srv.analytics.seviyeKaybedildi(this.index, 'oldu'); this.srv.loop.menuyeDon(); }
    }, { birincil: !coin, gen: 360 }));
    if (derinSonuc) {
      k.add(UIManager.buton(this, w / 2, h * 0.58 + 250, t('deep.share'), () => this.#derinPaylas(derinSonuc, sn), { birincil: false, gen: 360 }));
      k.add(UIManager.buton(this, w / 2, h * 0.58 + 370, t('btn.mainMenu'), () => this.srv.loop.menuyeDon(), { birincil: false, gen: 360 }));
    } else k.add(UIManager.buton(this, w / 2, h * 0.58 + 250, t('btn.mainMenu'), () => this.srv.loop.menuyeDon(), { birincil: false, gen: 360 }));
    this.#sabitle(k);
  }

  // Derin Dalış skoru: süre + öldürme + boss + seviye. Günün en iyisi ve tüm zamanların en iyisi yerelde tutulur.
  #derinKaydet(sn) {
    const skor = sn * 10 + this.olduren * 5 + this.bossOlduren * 500 + this.lvl * 20;
    const gun = Math.floor(Date.now() / 86400000);
    let kayit = { gun, en: 0, tum: 0 };
    try { kayit = { ...kayit, ...JSON.parse(localStorage.getItem('dg-derin') ?? '{}') }; } catch { /* depolama yok */ }
    if (kayit.gun !== gun) kayit.en = 0;
    const yeniRekor = skor > kayit.en;
    kayit = { gun, en: Math.max(kayit.en, skor), tum: Math.max(kayit.tum, skor) };
    try { localStorage.setItem('dg-derin', JSON.stringify(kayit)); } catch { /* depolama yok */ }
    this.srv.analytics.olay('derin_dalis_bitti', { skor, sn, olduren: this.olduren, boss: this.bossOlduren });
    return { skor, en: kayit.en, tum: kayit.tum, yeniRekor };
  }

  // Skor kartı: tuvalde çizilen 1080x1350 görsel; paylaşım menüsünde dosya olarak, olmazsa metin olarak gider
  async #derinPaylas(d, sn) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 1350); g.addColorStop(0, '#06121f'); g.addColorStop(1, '#0c2a3d');
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    const isik = x.createRadialGradient(540, 560, 20, 540, 560, 520); isik.addColorStop(0, 'rgba(120,240,255,0.35)'); isik.addColorStop(1, 'rgba(120,240,255,0)');
    x.fillStyle = isik; x.fillRect(0, 0, 1080, 1350);
    x.textAlign = 'center'; x.fillStyle = '#ffffff';
    x.font = 'bold 84px sans-serif'; x.fillText('DEEP GLOW', 540, 200);
    x.font = 'bold 44px sans-serif'; x.fillStyle = '#4cc9f0'; x.fillText(t('deep.title'), 540, 270);
    x.fillStyle = '#ffc83d'; x.font = 'bold 220px sans-serif'; x.fillText(String(d.skor), 540, 640);
    x.fillStyle = '#ffffff'; x.font = 'bold 50px sans-serif'; x.fillText(t('deep.score'), 540, 710);
    x.font = '44px sans-serif'; x.fillStyle = '#bfe9f5';
    x.fillText(t('deep.stats', { time: sure(sn), kills: this.olduren, boss: this.bossOlduren }), 540, 850);
    x.fillText(t('deep.level', { lvl: this.lvl }), 540, 920);
    x.fillStyle = '#ffffff'; x.font = 'bold 54px sans-serif'; x.fillText(t('deep.challenge'), 540, 1120);
    x.fillStyle = '#4cc9f0'; x.font = '40px sans-serif'; x.fillText(t('deep.tag'), 540, 1200);
    const metin = t('deep.text', { score: d.skor, time: sure(sn), boss: this.bossOlduren });
    try {
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const dosya = new File([blob], 'deepglow-skor.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [dosya] })) { await navigator.share({ files: [dosya], text: metin }); return; }
      if (navigator.share) { await navigator.share({ text: metin }); return; }
      await navigator.clipboard?.writeText(metin);
      this.ipucu(t('deep.copied'), '#8be9ff', 1600);
    } catch { /* paylaşım iptal edildi */ }
  }

  // "Neden 2 yıldız?" — ✓ Tamamlandı · ✓ Süre 145 sn (hedef 155) · ✗ Hasar 45 (hedef 30)
  #kosulOzeti(k, x, y, kd) {
    const parcalar = [
      [kd.tamam, t(kd.tamam ? 'map.cond.done' : 'map.cond.notDone')],
      [kd.sure.ok, t('map.cond.time', { v: kd.sure.deger, h: kd.sure.hedef })],
      [kd.hasar.ok, t('map.cond.damage', { v: kd.hasar.deger, h: kd.hasar.hedef })],
    ].map(([ok, yazi]) => UIManager.metin(this, 0, y, `${ok ? '✓' : '✗'} ${yazi}`, { boyut: 17, kalin: true, renk: ok ? '#3bd16f' : '#ff6b6b', hiza: 0 }));
    const ara = 18, toplam = parcalar.reduce((s, p) => s + p.width, 0) + ara * 2;
    const olcek = Math.min(1, (this.scale.width - 110) / toplam);
    let px = x - (toplam * olcek) / 2;
    for (const p of parcalar) { p.setScale(olcek).setX(px); px += (p.width + ara) * olcek; k.add(p); }
    this.kosulYazilari = parcalar.map((p) => p.text);
  }

  // Zafer kozmetiği: konfeti · balon · yıldız yağmuru · tsunami (run sonu ekranının üstünde)
  #zaferEfekti(koz) {
    const { width: w, height: h } = this.scale;
    const k = this.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const renkler = [0xffc83d, 0xff6b9d, 0x4cc9f0, 0x3bd16f, 0xc77dff];
    if (koz.id === 'tsunami_zafer') {
      const dalga = this.add.rectangle(-w, h * 0.55, w * 1.2, h * 0.5, 0x00b4d8, 0.55).setOrigin(0, 0.5);
      k.add(dalga);
      this.tweens.add({ targets: dalga, x: w * 1.3, duration: 1400, ease: 'Sine.InOut' });
    } else {
      for (let i = 0; i < 46; i++) {
        const x = Phaser.Math.Between(0, w), renk = koz.id === 'yildiz_yagmuru' ? 0xffd166 : renkler[i % renkler.length];
        const o = koz.id === 'balon' ? this.add.ellipse(x, h + 40, 34, 42, renk, 0.85)
          : koz.id === 'yildiz_yagmuru' ? this.add.star(x, -30, 5, 6, 14, renk) : this.add.rectangle(x, -20, 10, 16, renk);
        k.add(o);
        this.tweens.add({ targets: o, y: koz.id === 'balon' ? -60 : h + 40, angle: Phaser.Math.Between(-360, 360), delay: Phaser.Math.Between(0, 700), duration: Phaser.Math.Between(1400, 2400) });
      }
    }
    this.time.delayedCall(3200, () => k.destroy());
    this.zaferEfektiOynadi = koz.id;
  }

  // Run sonu: haritada kazanılan yıldızlar sırayla parlar
  #yildizlar(k, x, y, n) {
    this.yildizSayisi = n;
    for (let i = 0; i < 3; i++) {
      const g = this.add.graphics({ x: x + (i - 1) * 64, y });
      const p = Array.from({ length: 10 }, (_, j) => { const a = -Math.PI / 2 + (j * Math.PI) / 5, r = j % 2 ? 11 : 26; return { x: Math.cos(a) * r, y: Math.sin(a) * r }; });
      g.fillStyle(0x2a2c55, 1).fillPoints(p, true);
      k.add(g);
      if (i < n) {
        const d = this.add.graphics({ x: x + (i - 1) * 64, y }).fillStyle(0xffc83d, 1).fillPoints(p, true).lineStyle(2, 0xffffff, 0.8).strokePoints(p, true);
        d.setScale(0);
        k.add(d);
        this.tweens.add({ targets: d, scale: 1, delay: 300 + i * 260, duration: 320, ease: 'Back.Out', onStart: () => this.srv.audio.olay('pickup_coin') });
      }
    }
  }

  // Run sonu: dolu mercan kalp sönüp boşalır, "-1" yukarı süzülür
  #canHarcandiAnim(k, x, y) {
    const yazi = UIManager.metin(this, x + 18, y, t('energy.runSpent'), { boyut: 24, kalin: true, renk: '#ffb3cf', hiza: 0 });
    const kx = x - yazi.width / 2 - 8;
    yazi.setX(kx + 26);
    const bos = ikon(this, 'can_bos', kx, y, 15);
    const dolu = ikon(this, 'can', kx, y, 15);
    const eksi = UIManager.metin(this, kx, y - 6, '-1', { boyut: 26, kalin: true, renk: '#ff6b9d' }).setAlpha(0);
    k.add([bos, dolu, yazi, eksi]);
    this.canHarcandiYazi = yazi;
    this.tweens.add({ targets: dolu, scale: 1.4, duration: 220, yoyo: true, delay: 300 });
    this.tweens.add({ targets: dolu, alpha: 0, scale: 0.6, duration: 380, delay: 760 });
    this.tweens.add({ targets: eksi, alpha: { from: 1, to: 0 }, y: y - 56, duration: 900, delay: 760 });
    this.time.delayedCall(800, () => { this.cameras.main.shake(80, 0.002); this.srv.audio.titret(20); });
  }

  // ------------------------------------------------------------ enerji yok
  #enerjiYok() {
    const { width: w, height: h } = this.scale;
    const k = this.add.container(0, 0).setScrollFactor(0).setDepth(5000);
    k.add(this.add.rectangle(0, 0, w, h, TEMA.zemin, 0.94).setOrigin(0).setInteractive());
    // 5 boş mercan kalp
    for (let i = 0; i < this.m.enerji.maks; i++) k.add(ikon(this, 'can_bos', w / 2 + (i - (this.m.enerji.maks - 1) / 2) * 92, h * 0.2, 30));
    k.add(UIManager.metin(this, w / 2, h * 0.29, t('energy.empty'), { boyut: 58, kalin: true }));
    k.add(UIManager.metin(this, w / 2, h * 0.29 + 66, t('energy.emptyHint'), { boyut: 26, renk: '#ffb3cf' }).setWordWrapWidth(w - 100));
    const kalanYazi = UIManager.metin(this, w / 2, h * 0.29 + 120, '', { boyut: 28, kalin: true, renk: TEMA.soluk });
    k.add(kalanYazi);
    const guncelle = () => {
      const ms = this.m.enerji.sonrakiMs();
      kalanYazi.setText(t('energy.next', { time: sure(ms / 1000) }));
      if (this.m.enerji.miktar() > 0) { olay.remove(); k.destroy(); this.m.enerji.harca(); this.#basla(); this.#enerjiHarcandi(); }
    };
    const olay = this.time.addEvent({ delay: 500, loop: true, callback: guncelle });
    guncelle();
    const hak = this.m.enerji.reklamKaldi();
    // büyük "Reklam İzle +1 can" butonu
    const b = UIManager.buton(this, w / 2, h * 0.53, hak ? t('ad.energyLeft', { n: hak }) : t('ad.noneLeftToday'), async () => {
      if (!hak) return;
      if (await this.m.enerji.reklamIzle()) guncelle();
    }, { gen: 640, yuk: 140, boyut: 38 });
    if (!hak) b.setAlpha(0.5);
    else this.tweens.add({ targets: b, scale: 1.05, duration: 480, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    k.add(b);
    k.add(UIManager.buton(this, w / 2, h * 0.53 + 160, t('btn.toMenu'), () => this.srv.loop.menuyeDon(), { birincil: false, gen: 360 }));
    this.#sabitle(k);
  }

  // Tema sprite'ı yüklendiyse onu, yüklenemediyse çizimle üretilen yedeği kullan
  #doku(temaKey, yedek) { return temaKey && AssetManager.var(this, temaKey) ? temaKey : yedek; }

  // Görseli en uzun kenarı "cap" olacak şekilde ölçekler (16 px piksel sprite da 72 px çizim de aynı boyda görünür)
  #boyutla(o, cap) { o.setScale(cap / Math.max(o.width, o.height)); return o.scaleX; }

  // Görsel boyutu + fizik çemberi: yarıçap dünya biriminde verilir, gövde kaynak pikseline çevrilir
  #govde(o, cap, yaricap) {
    const s = this.#boyutla(o, cap), r = yaricap / s;
    o.setCircle(r, o.width / 2 - r, o.height / 2 - r);
  }

  // Kısa ışık/duman efekti: tema parçacığı yoksa çizim yedeği
  #efekt(x, y, temaKey, renk, basCap, sonCap, sure) {
    const doku = this.#doku(temaKey, 'sl-patlama');
    const p = this.add.image(x, y, doku).setDepth(3600).setTint(renk).setAlpha(0.7);
    if (doku !== 'sl-patlama') p.setBlendMode(Phaser.BlendModes.ADD);
    const bas = basCap / p.width, son = sonCap / p.width;
    p.setScale(bas);
    this.tweens.add({ targets: p, scale: son, alpha: 0, duration: sure, onComplete: () => p.destroy() });
  }

  // Ekrana sabit pencereler: kamera karakteri takip ettiği için pencerenin ve içindeki her butonun
  // kaydırma çarpanı 0 olmalı; yoksa çizim ekranda durur ama dokunma alanları dünyayla birlikte kayar.
  #sabitle(k) {
    const yay = (o) => { o.setScrollFactor?.(0); o.list?.forEach(yay); };
    yay(k);
  }

  // ------------------------------------------------------------ HUD
  #hud() {
    const { width: w } = this.scale;
    this.xpCubuk.width = w * (this.xp / this.xpGerek);
    this.lvlYazi.setText(t('hud.lvl', { n: this.lvl }));
    this.olumYazi.setText(t('hud.kills', { n: this.olduren }));
    this.coinYazi.setText(String(this.toplananCoin));
    if (this.st.can > 0) this.hp.guncelle(this.st.can, this.st.maksCan);
    if (this.boss) {
      this.sayacYazi.setText(t('hud.boss')).setColor('#ff6b6b');
      this.bossCubuk.width = (w - 220) * Math.max(0, this.boss.can / this.boss.maksCan);
    } else {
      const hedef = this.bossZamanlari?.[this.bossNo] ?? this.seviye.sure;
      this.sayacYazi.setText(sure(Math.max(0, hedef - this.gecen))).setColor('#ffffff');
    }
  }

  // ------------------------------------------------------------ geliştirici kısayolları (yalnızca npm run dev)
  //   gf.survivor.zamanAtla(170)  → boss'a 10 sn kalsın     gf.survivor.xpVer(50) → seviye atla
  //   gf.survivor.olumsuz(true)   → hasar alma                gf.survivor.ol()      → hemen öl (diriliş testi)
  //   gf.survivor.bossOldur()     → aktif boss'u öldür          gf.survivor.hasarAl(30) → temas hasarı (HP barı testi)
  zamanAtla(sn) { this.gecen += sn; }
  xpVer(n) { this.#orbBirak(this.oyuncu.x, this.oyuncu.y, 'xp', n); }
  olumsuz(acik = true) { this.dokunulmazSon = acik ? Infinity : 0; }
  ol() { if (this.sen?.olumsuz) return; this.st.can = 0; this.hp?.guncelle(0, this.st.maksCan); this.#oldu(); } // tutorial'da ölüm yok
  suruEkle(n = 20, uzaklik = 260) { const t = ['zombi', 'yarasa', 'zombi', 'golem']; for (let i = 0; i < n; i++) this.#dusmanUret(t[i % 4], (i / n) * Math.PI * 2 + Math.random() * 0.3, uzaklik + (i % 3) * 70); } // gf.survivor.suruEkle(20): karışık sürü (mağaza görselleri)
  dusmanEkle(n = 6, uzaklik = 220) { for (let i = 0; i < n; i++) this.#dusmanUret('golem', (i / n) * Math.PI * 2, uzaklik); } // gf.survivor.dusmanEkle(6)
  silahHasari(i = 0) { return this.#hasar(this.silahlar[i]); }
  kartSecenekleri() { return this.#kartSecenekleri(); }                                                         // test: kart havuzu
  seviyeAtlat(n = 1) { this.lvl += n; this.#ikincilKontrol(); }                                                  // gf.survivor.seviyeAtlat(9)                                                   // aşırı yükleme testi
  hasarAl(n) { if (!this.bitti && !this.durdu) { this.dokunulmazSon = 0; this.#canKaybet(n); } }          // gf.survivor.hasarAl(30)
  bossDurumu() { const b = this.boss?.active ? this.boss.bm : null; return b ? { id: b.tanim.id, faz: b.faz + 1, fazSayisi: b.tanim.fazlar.length, kullanilan: { ...b.kullanilan }, gecisler: b.fazGecisleri.slice(), can: this.boss.can / this.boss.maksCan, isinlanma: b.isinlanma ?? 0, kol: b.kolVurus ?? 0 } : null; } // gf.survivor.bossDurumu()
  bossCanAyarla(oran) { if (this.boss?.active) this.boss.can = this.boss.maksCan * oran; } // gf.survivor.bossCanAyarla(0.4)
  olayVer(tur) { this.olaylar ??= new OlayYoneticisi(this, this.index); this.olaylar.baslat(tur); } // gf.survivor.olayVer('meteor')
  dropVer(tur = null) { const o = this.oyuncu; this.drops.dusur(tur, o.x + 120, o.y); }                  // gf.survivor.dropVer('bomba')
  arenaDurumu() { const a = this.arena; return a ? { r: Math.round(a.r), x: Math.round(a.x), y: Math.round(a.y), ic: Math.hypot(this.oyuncu.x - a.x, this.oyuncu.y - a.y) <= a.r } : null; }
  bossOldur() { if (this.boss?.active) this.#hasarVer(this.boss, this.boss.can + 1); } // gf.survivor.bossOldur()
}
