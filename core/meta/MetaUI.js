import Phaser from 'phaser';
import { UIManager, TEMA, SAHNE } from '../UIManager.js';
import { meta } from './index.js';
import { PARA } from './CurrencyManager.js';
import { ODUL } from './RewardManager.js';
import { odulMetni } from './varsayilan.js';
import { ftue as ftueAl } from '../FirstTimeUserExperience.js';
import { t, tAd, i18n } from '../i18n/I18nManager.js';
import { SLOTLAR as SLOTLAR_EQ, NADIRLIKLER as NADIRLIKLER_EQ } from './EquipmentManager.js';

// Meta ekranları ve core ana menüsüne eklenen parçalar (üst para çubuğu + alt sekmeler).
// Görünüm core UIManager temasıyla aynıdır; tüm template'lerde aynı görünür.
// Metinler core/i18n'den (t); veriden gelen adlar kimlikle çevrilir (tAd: görev, meydan okuma, kozmetik, silah…).

export const META_SAHNE = {
  YUKSELT: 'meta:yukselt',
  KOLEKSIYON: 'meta:koleksiyon',
  GUNLUK: 'meta:gunluk',
  BATTLEPASS: 'meta:battlepass',
  GOREVLER: 'meta:gorevler',
  HAFTALIK: 'meta:haftalik',
  GEMSHOP: 'meta:gemshop',
  HARITA: 'meta:harita',
  KARAKTER: 'meta:karakter',
  SILAH: 'meta:silah',
  SILAH_SECIMI: 'meta:silahSecimi',
  KOZMETIK: 'meta:kozmetik',
  EKIPMAN: 'meta:ekipman',
  SANDIK: 'meta:sandik',
};
const NADIRLIK_SIRA = Object.fromEntries(NADIRLIKLER_EQ.map((n, i) => [n, i]));

// ozellik: FTUE özelliği (core/FirstTimeUserExperience.js) — kilitliyse sekme soluk görünür.
// tanitim: bu özellik açılana kadar sekme hiç görünmez (ör. haftalık "Yakında").
const SEKMELER = [
  { id: 'oyna', ad: 'tab.play', sahne: SAHNE.MENU },
  { id: 'harita', ad: 'tab.map', sahne: META_SAHNE.HARITA, ozellik: 'harita' },
  { id: 'yukselt', ad: 'tab.upgrade', sahne: META_SAHNE.YUKSELT, ozellik: 'yukselt' },
  { id: 'koleksiyon', ad: 'tab.collection', sahne: META_SAHNE.KOLEKSIYON, ozellik: 'koleksiyon' },
  { id: 'gorevler', ad: 'tab.quests', sahne: META_SAHNE.GOREVLER, ozellik: 'gorevler' },
  { id: 'gunluk', ad: 'tab.daily', sahne: META_SAHNE.GUNLUK, ozellik: 'gunluk' },
  { id: 'battlepass', ad: 'tab.pass', sahne: META_SAHNE.BATTLEPASS, ozellik: 'battlepass' },
  { id: 'haftalik', ad: 'tab.challenge', sahne: META_SAHNE.HAFTALIK, ozellik: 'haftalik', tanitim: 'haftalik_tanitim', yakinda: true },
];
const SEKME_YUK = 120;
const UST_YUK = 96;

const m = (scene) => meta(scene.game.services);
// FTUE yoksa (template açmadıysa) her şey açık sayılır — eski davranış
const F = (scene) => ftueAl(scene.game.services);
const acik = (scene, ad) => { const f = F(scene); return !ad || !f || f.isFeatureUnlocked(ad); };
// Veri adları → çeviri (anahtar yoksa verideki Türkçe ad)
const silahAdi = (o) => tAd('weapon', o.silahId, o.silah);
const ogeAdi = (tur, x) => tAd(tur === 'karakter' ? 'char' : 'weapon', x.id, x.ad);
const kozmetikAdi = (kz) => tAd('cosmetic', kz.id, kz.ad);
const hex = (r) => (typeof r === 'string' ? Phaser.Display.Color.HexStringToColor(r).color : r);
const BUYUK = (metin) => metin.toLocaleUpperCase(i18n.dilBilgisi().yerel);
const sureMetniUzun = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const bekle = (scene, ms) => new Promise((coz) => scene.time.delayedCall(ms, coz));

// ---------------------------------------------------------------- küçük çizimler
// "Mercan kalp": kalp + üstte küçük mercan dalı + biyolüminesans noktalar. Boşken soluk gri, ince çerçeve.
const CAN_RENK = 0xff6b9d;
function kalpSekli(g, s, renk, alfa = 1) {
  g.fillStyle(renk, alfa);
  g.fillCircle(-s * 0.48, -s * 0.25, s * 0.55).fillCircle(s * 0.48, -s * 0.25, s * 0.55);
  g.fillTriangle(-s * 1.0, -s * 0.06, s * 1.0, -s * 0.06, 0, s * 1.02);
}
function mercanKalp(g, s, dolu) {
  if (dolu) {
    g.fillStyle(CAN_RENK, 0.18).fillCircle(0, 0, s * 1.35); // ışıma
    g.lineStyle(Math.max(2, s * 0.13), 0xffb3cf, 1);          // mercan dalı
    g.lineBetween(s * 0.42, -s * 0.6, s * 0.42, -s * 1.08).lineBetween(s * 0.42, -s * 0.82, s * 0.68, -s * 1.02).lineBetween(s * 0.42, -s * 0.74, s * 0.2, -s * 0.98);
    kalpSekli(g, s, CAN_RENK);
    g.fillStyle(0xffd1e3, 0.95).fillCircle(-s * 0.5, -s * 0.38, s * 0.17);
    g.fillStyle(0x9ff7ff, 0.9).fillCircle(s * 0.28, s * 0.12, s * 0.09).fillCircle(-s * 0.12, s * 0.42, s * 0.07);
  } else {
    kalpSekli(g, s, 0x5d6189, 0.9);
    kalpSekli(g, s * 0.8, 0x1c1e38, 1);
  }
}

export function ikon(scene, tur, x, y, s = 22) {
  const g = scene.add.graphics({ x, y });
  if (tur === 'coin') {
    g.fillStyle(0xb8860b, 1).fillCircle(0, 2, s);
    g.fillStyle(0xffc83d, 1).fillCircle(0, 0, s);
    g.lineStyle(Math.max(2, s * 0.14), 0xe0a400, 1).strokeCircle(0, 0, s * 0.62);
  } else if (tur === 'gem') {
    const p = [{ x: 0, y: -s }, { x: s * 0.85, y: -s * 0.25 }, { x: 0, y: s }, { x: -s * 0.85, y: -s * 0.25 }];
    g.fillStyle(0x23a6d5, 1).fillPoints(p, true);
    g.fillStyle(0x8be9ff, 1).fillPoints([p[0], p[1], { x: 0, y: -s * 0.1 }, p[3]], true);
  } else if (tur === 'enerji' || tur === 'can') {
    mercanKalp(g, s, true); // can (enerji): parlayan mercan kalp
  } else if (tur === 'can_bos') {
    mercanKalp(g, s, false);
  } else if (tur === 'oyna') {
    g.fillStyle(0x3bd16f, 1).fillTriangle(-s * 0.55, -s * 0.7, -s * 0.55, s * 0.7, s * 0.75, 0);
  } else if (tur === 'kilic') {
    g.lineStyle(s * 0.28, 0xd7dbe3, 1).lineBetween(-s * 0.7, s * 0.7, s * 0.6, -s * 0.6);
    g.lineStyle(s * 0.24, 0x9c6332, 1).lineBetween(-s * 0.75, s * 0.25, -s * 0.25, s * 0.75);
  } else if (tur === 'tac') {
    g.fillStyle(0xffc83d, 1).fillPoints([[-1, 0.6], [-1, -0.5], [-0.5, 0.05], [0, -0.75], [0.5, 0.05], [1, -0.5], [1, 0.6]].map(([a, b]) => ({ x: a * s, y: b * s })), true);
  } else if (tur === 'ok') {
    g.fillStyle(0x4cc9f0, 1).fillTriangle(0, -s, -s * 0.8, 0, s * 0.8, 0).fillRect(-s * 0.3, 0, s * 0.6, s * 0.9);
  } else if (tur === 'reklam') {
    g.fillStyle(0xe84855, 1).fillRoundedRect(-s, -s * 0.7, s * 2, s * 1.4, s * 0.3);
    g.fillStyle(0xffffff, 1).fillTriangle(-s * 0.3, -s * 0.4, -s * 0.3, s * 0.4, s * 0.45, 0);
  } else if (tur === 'saat') {
    g.fillStyle(0xffffff, 1).fillCircle(0, 0, s);
    g.lineStyle(s * 0.18, 0x141414, 1).strokeCircle(0, 0, s * 0.82).lineBetween(0, 0, 0, -s * 0.55).lineBetween(0, 0, s * 0.4, 0);
  } else if (tur === 'sandik') {
    g.fillStyle(0x9c6332, 1).fillRoundedRect(-s, -s * 0.6, s * 2, s * 1.4, s * 0.2);
    g.fillStyle(0xffc83d, 1).fillRect(-s, -s * 0.15, s * 2, s * 0.25).fillRect(-s * 0.18, -s * 0.3, s * 0.36, s * 0.5);
  } else if (tur === 'kart') {
    g.fillStyle(0x9b5de5, 1).fillRoundedRect(-s * 0.9, -s * 0.6, s * 1.2, s * 1.6, s * 0.2);
    g.fillStyle(0xffc83d, 1).fillRoundedRect(-s * 0.3, -s, s * 1.2, s * 1.6, s * 0.2);
  } else if (tur === 'karakter') {
    g.fillStyle(0x4cc9f0, 1).fillCircle(0, -s * 0.35, s * 0.5).fillRoundedRect(-s * 0.8, s * 0.2, s * 1.6, s * 0.8, s * 0.35);
  } else if (tur === 'parca') {
    g.fillStyle(0x9b5de5, 1).fillRoundedRect(-s * 0.75, -s * 0.75, s * 1.5, s * 1.5, s * 0.3);
    g.fillStyle(0xd7b8ff, 1).fillCircle(s * 0.75, 0, s * 0.32).fillCircle(0, -s * 0.75, s * 0.32);
  }
  return g;
}

// Aynı anda tek bildirim: yenisi gelince eskisi hemen silinir (yazılar üst üste binmesin)
export function bildirim(scene, yazi) {
  const { width: w, height: h } = scene.scale;
  const eski = scene.bildirimAktif;
  if (eski) { scene.tweens.killTweensOf(eski); eski.forEach((o) => o.destroy()); }
  const tur = UIManager.metin(scene, w / 2, h - SEKME_YUK - 70, yazi, { boyut: 26 }).setDepth(5000);
  const bg = scene.add.rectangle(w / 2, tur.y, tur.width + 48, 60, 0x000000, 0.75).setDepth(4999);
  const ikili = [tur, bg];
  scene.bildirimAktif = ikili;
  scene.tweens.add({
    targets: ikili, alpha: 0, delay: 1400, duration: 300,
    onComplete: () => { ikili.forEach((o) => o.destroy()); if (scene.bildirimAktif === ikili) scene.bildirimAktif = null; },
  });
}

// Ödül kutlaması: renkli parçacık patlaması + ses (her ödül verildiğinde)
export function kutlamaPatlat(scene, x, y, { adet = 60, derinlik = 6500 } = {}) {
  if (!scene.textures.exists('meta-parca')) {
    const g = scene.make.graphics({ add: false });
    g.fillStyle(0xffffff, 1).fillCircle(6, 6, 6);
    g.generateTexture('meta-parca', 12, 12);
    g.destroy();
  }
  const p = scene.add.particles(x, y, 'meta-parca', {
    speed: { min: 220, max: 620 }, angle: { min: 0, max: 360 }, scale: { start: 1.3, end: 0 },
    lifespan: { min: 600, max: 1100 }, gravityY: 700, tint: [0xffc83d, 0x4cc9f0, 0xf72585, 0x3bd16f, 0xffffff],
    emitting: false,
  }).setDepth(derinlik);
  p.explode(adet);
  scene.time.delayedCall(1300, () => p.destroy());
  scene.game.services.audio.olay('pickup_coin');
  scene.game.services.audio.olay('level_up');
  scene.game.services.audio.titret(40);
}

// Ödül penceresi: "Tebrikler" + ödül satırları + kapat
export function odulGoster(scene, odul, baslik = t('reward.title')) {
  return new Promise((coz) => {
    const { width: w, height: h } = scene.scale;
    kutlamaPatlat(scene, w / 2, h / 2 - 140, { derinlik: 6100 });
    const k = scene.add.container(0, 0).setDepth(6000);
    k.add(scene.add.rectangle(0, 0, w, h, TEMA.zemin, 0.88).setOrigin(0).setInteractive());
    k.add(UIManager.panel(scene, w / 2 - 280, h / 2 - 220, 560, 440, { kenar: TEMA.vurgu, kalinlik: 4, yaricap: 32 }));
    k.add(UIManager.metin(scene, w / 2, h / 2 - 150, baslik, { boyut: 48, kalin: true }));
    const satirlar = ['coin', 'gem', 'enerji', 'parca'].filter((tur) => odul[tur]);
    satirlar.forEach((tur, i) => {
      const y = h / 2 - 50 + i * 64;
      k.add(ikon(scene, tur, w / 2 - 90, y, 22));
      k.add(UIManager.metin(scene, w / 2 - 55, y, `+${odul[tur]} ${t(tur === 'parca' ? 'cur.charShard' : tur === 'enerji' ? 'cur.energy' : `cur.${tur}`)}`, { boyut: 34, kalin: true, hiza: 0 }));
    });
    let ekY = h / 2 - 50 + satirlar.length * 64;
    if (odul.silahParca) {
      k.add(ikon(scene, 'kilic', w / 2 - 90, ekY, 18));
      k.add(UIManager.metin(scene, w / 2 - 55, ekY, `+${odul.silahParca} ${t('cur.weaponPiece')}`, { boyut: 30, kalin: true, hiza: 0, renk: '#ffb3cf' }));
      ekY += 56;
    }
    if (odul.yildizParca) {
      k.add(ikon(scene, 'parca', w / 2 - 90, ekY, 20));
      k.add(UIManager.metin(scene, w / 2 - 55, ekY, `+${odul.yildizParca} ${t('cur.starPiece')}`, { boyut: 30, kalin: true, hiza: 0, renk: '#d7b8ff' }));
      ekY += 56;
    }
    if (typeof odul.silah === 'string') { k.add(UIManager.metin(scene, w / 2, ekY, t('reward.newWeapon', { name: silahAdi(odul) }), { boyut: 34, kalin: true, renk: '#ffc83d' })); ekY += 56; }
    if (odul.ekipmanId) {
      const eq = m(scene).ekipman.tanimlar[odul.ekipmanId];
      if (eq) k.add(UIManager.sigdir(UIManager.metin(scene, w / 2, ekY + (odul.kozmetik ? 40 : 0), t('reward.equipment', { name: tAd('equip', eq.id, eq.ad) }), { boyut: 28, kalin: true, renk: '#' + NADIRLIK_RENK[eq.rarity].toString(16).padStart(6, '0') }), 520));
    }
    if (odul.kozmetik) {
      const kz = m(scene).kozmetik.tanimlar[odul.kozmetik] ?? {};
      k.add(UIManager.sigdir(UIManager.metin(scene, w / 2, ekY, `${t('bp.cosmetic')}: ${kozmetikAdi({ id: odul.kozmetik, ...kz })}`, { boyut: 30, kalin: true, renk: kz.efsanevi ? '#ffc83d' : '#d7b8ff' }), 520));
    }
    const b = UIManager.buton(scene, w / 2, h / 2 + 150, t('btn.great'), () => { k.destroy(); coz(); }, { gen: 320 });
    k.add(b);
    k.setScale(0.9).setAlpha(0);
    scene.tweens.add({ targets: k, scale: 1, alpha: 1, duration: 180, ease: 'Back.Out' });
  });
}

const sureMetni = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

// ---------------------------------------------------------------- üst para çubuğu
function ustCubuk(scene) {
  const { width: w } = scene.scale;
  const mm = m(scene);
  if (F(scene) && F(scene).runCount() < 1) return () => {};
  scene.add.rectangle(0, 0, w, UST_YUK, 0x000000, 0.35).setOrigin(0).setDepth(900);
  const kutu = (x, tur) => {
    scene.add.graphics().setDepth(900).fillStyle(TEMA.panel, 1).fillRoundedRect(x - 10, 24, 200, 52, 26);
    ikon(scene, tur, x + 18, 50, 18).setDepth(901);
    return UIManager.metin(scene, x + 46, 50, '', { boyut: 26, kalin: true, hiza: 0 }).setDepth(901);
  };
  // FTUE: para birimleri ilgili sistem açılınca görünür (ilk run'da hiçbiri)
  const f = F(scene);
  const gorunen = [
    ['coin', !f || f.runCount() >= 1],
    ['gem', acik(scene, 'koleksiyon') || acik(scene, 'gorevler') || acik(scene, 'karakter')],
  ].filter(([, g]) => g).map(([tur]) => tur);
  const canGuncelle = acik(scene, 'enerji') ? canGostergesi(scene) : null;
  const yazi = {};
  gorunen.forEach((tur, i) => {
    const x = i18n.isRTL() ? w - 224 - i * 230 : 24 + i * 230;
    yazi[tur] = kutu(x, tur);
    if (tur === 'gem' && scene.scene.key !== META_SAHNE.GEMSHOP && !scene.game.services.iap.kapali) {
      scene.add.zone(x + 90, 50, 200, 56).setDepth(902).setInteractive({ useHandCursor: true })
        .on('pointerup', () => scene.scene.start(META_SAHNE.GEMSHOP, { geri: scene.scene.key }));
    }
  });
  const guncelle = () => {
    yazi.coin?.setText(String(mm.para.get(PARA.COIN)));
    yazi.gem?.setText(String(mm.para.get(PARA.GEM)));
    canGuncelle?.();
  };
  guncelle();
  scene.time.addEvent({ delay: 500, loop: true, callback: () => { guncelle(); if (scene.scene.key === SAHNE.MENU) canDolduKontrol(scene); } });
  const birak = mm.para.dinle(guncelle);
  scene.events.once('shutdown', birak);
  return guncelle;
}

// Can göstergesi (üst sağ): 5 mercan kalp, altında sonraki cana kalan süre, doluyken "MAX", 1-2 kalınca titrer
function canGostergesi(scene) {
  const { width: w } = scene.scale;
  const mm = m(scene);
  const gen = 214, x0 = i18n.isRTL() ? 18 : w - gen - 18, kx = x0 + 26, aralik = 40;
  scene.add.graphics().setDepth(900).fillStyle(TEMA.panel, 1).fillRoundedRect(x0, 12, gen, 72, 22);
  const kalpler = scene.add.container(0, 0).setDepth(901);
  const sayac = UIManager.metin(scene, x0 + gen / 2, 72, '', { boyut: 17, kalin: true, renk: '#ffb3cf' }).setDepth(902);
  const maxRozet = scene.add.container(x0 + gen - 22, 14).setDepth(903);
  maxRozet.add(scene.add.rectangle(0, 0, 54, 22, CAN_RENK).setStrokeStyle(2, 0xffffff, 0.8));
  maxRozet.add(UIManager.metin(scene, 0, 0, t('energy.max'), { boyut: 14, kalin: true, renk: '#1a0010' }));
  let son = -1, titreme = null;
  const durum = scene.canGostergesi = { dolu: 0, maks: mm.enerji.maks, sayac, maxRozet, kalpler };
  return () => {
    const e = mm.enerji.miktar(), kalan = mm.enerji.sonrakiMs();
    sayac.setText(kalan ? sureMetni(kalan) : '');
    if (e === son) return;
    son = e;
    kalpler.removeAll(true);
    for (let i = 0; i < mm.enerji.maks; i++) {
      const g = ikon(scene, i < e ? 'can' : 'can_bos', kx + i * aralik, 40, 13);
      kalpler.add(g);
      if (i < e) scene.tweens.add({ targets: g, scale: 1.12, duration: 700 + i * 60, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); // parlama
    }
    maxRozet.setVisible(e >= mm.enerji.maks);
    titreme?.remove(); kalpler.x = 0;
    titreme = e > 0 && e <= 2 ? scene.time.addEvent({ delay: 1300, loop: true, callback: () => scene.tweens.add({
      targets: kalpler, x: { from: -3, to: 3 }, duration: 50, yoyo: true, repeat: 4, onComplete: () => { kalpler.x = 0; } }) }) : null;
    Object.assign(durum, { dolu: e, titriyor: Boolean(titreme) });
  };
}

// Can bittiyse menüde büyük "Canın bitti! Reklam izle +1 veya bekle" butonu
function canBittiButonu(scene) {
  const mm = m(scene);
  if (!acik(scene, 'enerji') || mm.enerji.miktar() > 0) return;
  const { width: w, height: h } = scene.scale;
  const b = UIManager.buton(scene, w / 2, h * 0.45, t('energy.emptyCta'), async () => {
    if (mm.enerji.reklamKaldi() <= 0) return bildirim(scene, t('ad.noneLeftToday'));
    if (!mm.odul.hazirMi()) return bildirim(scene, t('ad.preparing'));
    if (await mm.enerji.reklamIzle()) { bildirim(scene, t('reward.energyPlus')); scene.scene.restart(); }
  }, { gen: 660, yuk: 112, boyut: 26 });
  b.setDepth(800);
  b.add(ikon(scene, 'can_bos', -290, 0, 16));
  scene.tweens.add({ targets: b, scale: 1.04, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  scene.canBittiButonu = b;
}

// Can tam doldu (harcandıktan sonra): "Canın doldu!" penceresi — başka pencere açıkken beklenir
function canDolduKontrol(scene) {
  const mm = m(scene);
  if (!acik(scene, 'enerji') || !scene.sys.isActive() || scene.children.list.some((o) => o.depth >= 6000)) return;
  if (!mm.enerji.doluBildirimiAl()) return;
  bildirim(scene, t('energy.filled'));
  const { k, ust, alt, w } = pencere(scene, { kenar: CAN_RENK, yuk: 440 });
  k.add(UIManager.metin(scene, w / 2, ust + 76, t('energy.filled'), { boyut: 46, kalin: true }));
  for (let i = 0; i < mm.enerji.maks; i++) {
    const g = ikon(scene, 'can', w / 2 + (i - (mm.enerji.maks - 1) / 2) * 76, ust + 180, 24);
    k.add(g);
    g.setScale(0);
    scene.tweens.add({ targets: g, scale: 1, delay: 120 + i * 90, duration: 260, ease: 'Back.Out' });
  }
  k.add(UIManager.metin(scene, w / 2, ust + 262, t('energy.filledBody', { max: mm.enerji.maks }), { boyut: 26, renk: '#ffb3cf' }));
  kutlamaPatlat(scene, w / 2, ust + 180, { derinlik: 7100, adet: 40 });
  k.add(UIManager.buton(scene, w / 2, alt - 80, t('btn.great'), () => k.destroy(), { gen: 320 }));
}

// ---------------------------------------------------------------- alt sekme çubuğu
function rozetSayisi(scene, id) {
  const mm = m(scene);
  if (id === 'gunluk') return (mm.gunluk.durum().alinabilir ? 1 : 0) + Math.min(mm.odul.kalan(ODUL.SANDIK), 1);
  if (id === 'battlepass') return mm.battlePass.alinabilirSayisi();
  if (id === 'yukselt') return Object.keys(mm.yukseltme.tanimlar).filter((u) => yukseltmeAcik(scene, u) && mm.yukseltme.alinabilirMi(u)).length;
  if (id === 'gorevler') return mm.gunlukGorev.alinabilirSayisi();
  if (id === 'haftalik') return mm.meydan.alinabilirMi() ? 1 : 0;
  return 0;
}

function sekmeCubugu(scene, aktif) {
  const f = F(scene);
  if (f && f.runCount() < 1) return; // ilk run öncesi: yalnızca "Oyna" butonu
  const { width: w, height: h } = scene.scale;
  const y = h - SEKME_YUK / 2;
  scene.add.rectangle(0, h - SEKME_YUK, w, SEKME_YUK, 0x0a0b18, 1).setOrigin(0).setDepth(900);
  scene.add.rectangle(0, h - SEKME_YUK, w, 3, TEMA.panelKenar, 1).setOrigin(0).setDepth(900);
  const gorunen = SEKMELER.filter((s) => !s.tanitim || acik(scene, s.tanitim) || acik(scene, s.ozellik));
  const gen = w / gorunen.length;
  const boyut = gorunen.length > 6 ? 21 : 24;
  gorunen.forEach((s, i) => {
    const x = UIManager.ayna(scene, gen * i + gen / 2); // RTL'de sağdan sola
    const ad = t(s.ad);
    const secili = s.id === aktif;
    const kilitli = !acik(scene, s.ozellik);
    const yeni = !kilitli && !secili && f && s.ozellik && f.yeniMi(s.ozellik);
    if (secili) scene.add.rectangle(x, y, gen - 10, SEKME_YUK - 22, TEMA.panel, 1).setDepth(900);
    scene.add.rectangle(x, h - SEKME_YUK + 2, gen - 20, 5, secili ? TEMA.vurgu : 0x000000, secili ? 1 : 0).setDepth(901);
    if (kilitli) {
      // soluk sekme + küçük kilit
      const g = scene.add.graphics().setDepth(901);
      g.lineStyle(4, 0x6b6f9a, 1).beginPath().arc(x, y - 26, 8, Math.PI, 0).strokePath();
      g.fillStyle(0x6b6f9a, 1).fillRoundedRect(x - 11, y - 26, 22, 17, 4);
      UIManager.sigdir(UIManager.metin(scene, x, y + 22, ad, { boyut: ad.includes('\n') ? 15 : boyut, renk: '#5d6189' }).setDepth(901), gen - 10);
    } else {
      UIManager.sigdir(UIManager.metin(scene, x, y, ad, { boyut: ad.includes('\n') ? 18 : boyut, kalin: secili || yeni, renk: secili || yeni ? '#ffc83d' : TEMA.soluk }).setDepth(901), gen - 10);
    }
    if (yeni) {
      // yeni açılan sekme: parlayan zemin + "YENİ" rozeti (oyuncu girene kadar)
      const isik = scene.add.rectangle(x, y, gen - 10, SEKME_YUK - 22, TEMA.vurgu, 0.18).setDepth(900);
      scene.tweens.add({ targets: isik, alpha: 0.05, duration: 650, yoyo: true, repeat: -1 });
      const rozet = scene.add.container(x, y - 42).setDepth(905);
      rozet.add(scene.add.rectangle(0, 0, 66, 28, TEMA.vurgu).setStrokeStyle(2, 0xffffff, 0.8));
      rozet.add(UIManager.sigdir(UIManager.metin(scene, 0, 0, t('tab.new'), { boyut: 18, kalin: true, renk: TEMA.vurguMetin }), 60));
      scene.tweens.add({ targets: rozet, scale: 1.15, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    } else if (!kilitli) {
      const n = rozetSayisi(scene, s.id);
      if (n > 0) {
        scene.add.circle(x + gen / 2 - 22, y - 30, 15, 0xe84855).setDepth(902);
        UIManager.metin(scene, x + gen / 2 - 22, y - 30, String(Math.min(n, 9)), { boyut: 18, kalin: true }).setDepth(903);
      } else if (s.id === 'gorevler' && m(scene).gunlukGorev.tamamlanmamisVar()) {
        scene.add.circle(x + gen / 2 - 24, y - 32, 9, 0xe84855).setDepth(902); // tamamlanmamış görev var
      }
    }
    scene.add.zone(x, y, gen, SEKME_YUK).setDepth(904).setInteractive({ useHandCursor: true }).on('pointerup', () => {
      if (kilitli) {
        scene.game.services.audio.titret(20);
        bildirim(scene, t('ftue.lockedMsg', { name: ad.replace(/-?\n/, ' '), when: s.yakinda ? t('tab.soon') : f.kalanMetni(s.ozellik) || t('tab.soon') }));
      } else if (!secili) scene.scene.start(s.sahne);
    });
  });
}

const YUKSELTME_OZELLIK = { damage: 'yukselt', max_hp: 'yukseltme_max_hp', start_bonus: 'yukseltme_start_bonus' };
const yukseltmeAcik = (scene, id) => acik(scene, YUKSELTME_OZELLIK[id] ?? 'yukselt'); // yeni yükseltmeler Yükselt sekmesiyle açılır

// ---------------------------------------------------------------- "Yeni özellik açıldı" kutlaması
// ekler: aynı run'da açılan diğer özellikler (ör. Enerji + Günlük) — hepsi TEK pencerede gösterilir
export function ozellikKutla(scene, o, ekler = []) {
  if (o.anahtar === 'haftalik') return meydanTanit(scene, o);
  if (ekler.length) return ortakKutlama(scene, [o, ...ekler]);
  return new Promise((coz) => {
    const { width: w, height: h } = scene.scale;
    const srv = scene.game.services;
    const k = scene.add.container(0, 0).setDepth(7000);
    k.add(scene.add.rectangle(0, 0, w, h, 0x000000, 0.82).setOrigin(0).setInteractive());
    // parlak ışık geçişi
    const isik = scene.add.rectangle(-w, h / 2, w * 0.5, h * 1.6, 0xffffff, 0.35).setAngle(18).setBlendMode('ADD');
    k.add(isik);
    scene.tweens.add({ targets: isik, x: w * 2, duration: 700, ease: 'Cubic.InOut' });
    scene.cameras.main.flash(260, 255, 240, 200);
    srv.audio.titret(80);
    srv.audio.olay('level_up');

    const ph = o.hediye || o.anahtar === 'enerji' ? 560 : 470;
    k.add(UIManager.panel(scene, w / 2 - 300, h / 2 - ph / 2, 600, ph, { kenar: TEMA.vurgu, kalinlik: 5, yaricap: 34 }));
    let y = h / 2 - ph / 2 + 60;
    k.add(UIManager.metin(scene, w / 2, y, t('reward.newFeature'), { boyut: 26, kalin: true, renk: '#ffc83d' }));
    const baslik = UIManager.sigdir(UIManager.metin(scene, w / 2, (y += 76), tAd('feature', `${o.anahtar}.name`, o.ad), { boyut: 58, kalin: true }), 540);
    k.add(baslik);
    scene.tweens.add({ targets: baslik, scale: 1.08, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    if (o.aciklama) k.add(UIManager.metin(scene, w / 2, (y += 84), tAd('feature', `${o.anahtar}.desc`, o.aciklama), { boyut: 26, renk: TEMA.soluk }).setWordWrapWidth(520));
    if (o.hediye) k.add(UIManager.metin(scene, w / 2, (y += 74), t('reward.gift', { reward: odulMetni(o.hediye) }), { boyut: 30, kalin: true, renk: '#3bd16f' }));
    const kapat = () => { k.destroy(); coz(); };
    let by = h / 2 + ph / 2 - 70;
    if (o.anahtar === 'enerji') {
      const mm = m(scene);
      k.add(UIManager.buton(scene, w / 2, by - 110, t('ad.energy'), async () => {
        if (await mm.enerji.reklamIzle()) bildirim(scene, t('reward.energyPlus'));
      }, { birincil: false, gen: 480, boyut: 28 }));
    }
    k.add(UIManager.buton(scene, w / 2, by, t('btn.great'), kapat, { gen: 320 }));
    k.setAlpha(0);
    scene.tweens.add({ targets: k, alpha: 1, duration: 200 });
  });
}

// Aynı run'da birden çok özellik açıldı: tek pencere, her biri ad + açıklama, hediyeler toplanmış
function ortakKutlama(scene, liste) {
  return new Promise((coz) => {
    const srv = scene.game.services;
    const enerjiVar = liste.some((x) => x.anahtar === 'enerji');
    const hediye = liste.reduce((t, x) => { for (const [k, v] of Object.entries(x.hediye ?? {})) t[k] = (t[k] ?? 0) + v; return t; }, {});
    const yuk = 230 + liste.length * 150 + (Object.keys(hediye).length ? 60 : 0) + (enerjiVar ? 110 : 0);
    const { k, ust, alt, w } = pencere(scene, { yuk });
    scene.cameras.main.flash(260, 255, 240, 200);
    srv.audio.titret(80);
    srv.audio.olay('level_up');
    k.add(UIManager.metin(scene, w / 2, ust + 58, t('reward.newFeatures'), { boyut: 26, kalin: true, renk: '#ffc83d' }));
    liste.forEach((o, i) => {
      const y = ust + 130 + i * 150;
      const ad = UIManager.sigdir(UIManager.metin(scene, w / 2, y, tAd('feature', `${o.anahtar}.name`, o.ad), { boyut: 44, kalin: true }), 540);
      k.add(ad);
      scene.tweens.add({ targets: ad, scale: 1.06, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.InOut', delay: i * 250 });
      if (o.aciklama) k.add(UIManager.metin(scene, w / 2, y + 56, tAd('feature', `${o.anahtar}.desc`, o.aciklama), { boyut: 23, renk: TEMA.soluk }).setWordWrapWidth(520));
    });
    let y = ust + 130 + liste.length * 150;
    if (Object.keys(hediye).length) k.add(UIManager.metin(scene, w / 2, (y += 10), t('reward.gift', { reward: odulMetni(hediye) }), { boyut: 28, kalin: true, renk: '#3bd16f' }));
    if (enerjiVar) {
      const mm = m(scene);
      k.add(UIManager.buton(scene, w / 2, alt - 180, t('ad.energy'), async () => {
        if (await mm.enerji.reklamIzle()) bildirim(scene, t('reward.energyPlus'));
      }, { birincil: false, gen: 480, boyut: 28 }));
    }
    k.add(UIManager.buton(scene, w / 2, alt - 70, t('btn.great'), () => { k.destroy(); coz(); }, { gen: 320 }));
    scene.ortakKutlama = liste.map((x) => x.anahtar);
  });
}

// Meydan okuma ilk açıldığında özel tanıtım: hedef + kozmetik önizleme (oyuncu ilk gördüğü şeyin önemini anlasın)
function meydanTanit(scene, o) {
  return new Promise((coz) => {
    const mm = m(scene), srv = scene.game.services;
    const d = mm.meydan.durum();
    const { k, ust, alt, w } = pencere(scene, { kenar: 0xc77dff, yuk: 860 });
    scene.cameras.main.flash(260, 230, 200, 255);
    srv.audio.titret(80);
    k.add(UIManager.metin(scene, w / 2, ust + 64, t('reward.newFeature'), { boyut: 24, kalin: true, renk: '#ffc83d' }));
    k.add(UIManager.metin(scene, w / 2, ust + 132, t('challenge.intro'), { boyut: 46, kalin: true }));
    k.add(UIManager.metin(scene, w / 2, ust + 240, tAd('weekly', d.id, d.ad), { boyut: 32, kalin: true, renk: '#8be9ff' }).setWordWrapWidth(540));
    k.add(UIManager.metin(scene, w / 2, ust + 300, t('challenge.win'), { boyut: 26, renk: TEMA.soluk }));
    // kozmetik önizleme: seçili karakter + kozmetiğin rengi/aurası
    const py = ust + 440;
    k.add(UIManager.panel(scene, w / 2 - 250, py - 100, 500, 200, { dolgu: 0x221a3d, kenar: 0xc77dff, kalinlik: 3, yaricap: 24 }));
    if (d.kozmetik?.aura) {
      const a = scene.add.circle(w / 2 - 120, py + 10, 62, d.kozmetik.aura, 0.35).setBlendMode('ADD');
      scene.tweens.add({ targets: a, scale: 1.15, alpha: 0.2, duration: 700, yoyo: true, repeat: -1 });
      k.add(a);
    }
    const ciz = srv.template.meta?.ikonCiz;
    const img = ciz ? ciz(scene, mm.koleksiyon.secili().karakter, w / 2 - 120, py, 60, true) : null;
    if (img) { if (d.kozmetik?.renk) img.setTint(d.kozmetik.renk); k.add(img); scene.tweens.add({ targets: img, y: py - 8, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); }
    if (d.kozmetik) {
      k.add(UIManager.metin(scene, w / 2 + 30, py - 30, kozmetikAdi(d.kozmetik), { boyut: 30, kalin: true, hiza: 0, renk: '#d7b8ff' }));
      k.add(UIManager.metin(scene, w / 2 + 30, py + 8, t('challenge.specialCosmetic'), { boyut: 20, hiza: 0, renk: TEMA.soluk }));
    }
    k.add(ikon(scene, 'gem', w / 2 + 44, py + 52, 14));
    k.add(UIManager.metin(scene, w / 2 + 66, py + 52, `+${d.odul.gem}`, { boyut: 26, kalin: true, hiza: 0 }));
    k.add(UIManager.metin(scene, w / 2, ust + 590, t('challenge.deadline', { n: d.kalanGun }), { boyut: 24, kalin: true, renk: '#ff9aa2' }));
    if (o.hediye) k.add(UIManager.metin(scene, w / 2, ust + 640, t('reward.gift', { reward: odulMetni(o.hediye) }), { boyut: 26, kalin: true, renk: '#3bd16f' }));
    kutlamaPatlat(scene, w / 2, ust + 160, { derinlik: 7100 });
    k.add(UIManager.buton(scene, w / 2, alt - 85, t('btn.letsGo'), () => { k.destroy(); coz(); }, { gen: 420 }));
  });
}

// Başlangıç paketi (StarterPackManager): parlayan sandık, içerik listesi, gerçek değere göre indirim, 72 saat sayacı
export function starterPaketPenceresi(scene) {
  return new Promise((coz) => {
    const { width: w, height: h } = scene.scale;
    const srv = scene.game.services, mm = m(scene), sp = mm.starter;
    const k = scene.add.container(0, 0).setDepth(7000);
    k.add(scene.add.rectangle(0, 0, w, h, 0x000000, 0.86).setOrigin(0).setInteractive());
    const ust = h / 2 - 470;
    k.add(UIManager.panel(scene, w / 2 - 310, ust, 620, 940, { kenar: 0xf72585, kalinlik: 5, yaricap: 34 }));
    k.add(UIManager.metin(scene, w / 2, ust + 56, BUYUK(t('starter.title')), { boyut: 24, kalin: true, renk: '#ffc83d' }));
    k.add(UIManager.metin(scene, w / 2, ust + 104, t('iap.starterPack'), { boyut: 40, kalin: true }));
    // "Bu paketin değeri ₺178,45!" — içeriğin gem karşılığı, mağaza birim fiyatıyla (StarterPackManager.degerBilgisi)
    const degerYazi = UIManager.metin(scene, w / 2, ust + 152, '', { boyut: 26, kalin: true, renk: '#ffc83d' });
    k.add(UIManager.sigdir(degerYazi, 560));
    // sandık + dönen ışık huzmeleri
    const sy = ust + 270;
    const isik = scene.add.graphics({ x: w / 2, y: sy }).setBlendMode('ADD');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      isik.fillStyle(i % 2 ? 0xffc83d : 0xff7bd5, 0.22).fillTriangle(0, 0, Math.cos(a - 0.12) * 230, Math.sin(a - 0.12) * 230, Math.cos(a + 0.12) * 230, Math.sin(a + 0.12) * 230);
    }
    k.addAt(isik, 2); // yazıların arkasında
    scene.tweens.add({ targets: isik, angle: 360, duration: 9000, repeat: -1 });
    const hale = scene.add.circle(w / 2, sy, 95, 0xffd166, 0.25).setBlendMode('ADD');
    k.addAt(hale, 3);
    scene.tweens.add({ targets: hale, scale: 1.25, alpha: 0.08, duration: 700, yoyo: true, repeat: -1 });
    const sandik = ikon(scene, 'sandik', w / 2, sy, 72);
    k.add(sandik);
    scene.tweens.add({ targets: sandik, y: sy - 10, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    scene.time.addEvent({ delay: 900, repeat: 6, callback: () => { if (k.active) kutlamaPatlat(scene, w / 2 + Phaser.Math.Between(-90, 90), sy - 40, { adet: 14, derinlik: 7100 }); } });
    // içerik
    const ic = sp.icerik();
    const satirlar = [
      ['coin', `${ic.coin} ${t('cur.coin')}`],
      ['gem', `${(ic.gem ?? 0) + ic.silahYerineGem} ${t('cur.gem')}`],
      ...(ic.silah ? [['kilic', `${t('starter.rareWeapon')}: ${tAd('weapon', ic.silahId, ic.silah)}`]] : []),
      ['coin', t('starter.coin2x'), '2x'],
    ];
    satirlar.forEach(([tur, yazi, rozet], i) => {
      const y = ust + 440 + i * 62;
      k.add(ikon(scene, tur, w / 2 - 200, y, 22));
      if (rozet) k.add(UIManager.metin(scene, w / 2 - 200, y, rozet, { boyut: 18, kalin: true, renk: '#1a1400' }));
      k.add(UIManager.sigdir(UIManager.metin(scene, w / 2 - 160, y, yazi, { boyut: 30, kalin: true, hiza: 0 }), 420));
    });
    const sayac = UIManager.metin(scene, w / 2, ust + 700, '', { boyut: 24, kalin: true, renk: '#ff9aa2' });
    k.add(sayac);
    const guncelle = () => sayac.setText(t('starter.oneTime', { time: sureMetniUzun(sp.kalanMs()) }));
    guncelle();
    const olay = scene.time.addEvent({ delay: 1000, loop: true, callback: guncelle });
    const kapat = () => { olay.remove(); k.destroy(); coz(); };
    let mesgul = false, fiyat = null;
    const etiket = () => (fiyat ? t('starter.onlyNow', { price: fiyat }) : t('starter.buyNow'));
    const al = UIManager.buton(scene, w / 2, ust + 790, etiket(), async () => {
      if (mesgul) return;
      mesgul = true;
      al.etiket.setText(t('settings.processing'));
      const ok = await sp.purchaseStarterPack();
      mesgul = false;
      if (!k.active) return;
      if (!ok) { al.etiket.setText(etiket()); bildirim(scene, t('shop.failed')); return; }
      kapat();
      await odulGoster(scene, sp.sonOdul ?? ic, t('reward.packBought'));
    }, { gen: 500, yuk: 96 });
    k.add(al);
    srv.iap.getLocalizedPrice('starter_pack').then((f) => { fiyat = f; if (al.active && !mesgul) al.etiket.setText(etiket()); }).catch(() => {});
    sp.degerBilgisi(mm.gemShop).then((d) => { if (d && degerYazi.active) degerYazi.setText(t('starter.valueLine', { value: d.deger })); }).catch(() => {});
    k.add(UIManager.buton(scene, w / 2, ust + 885, t('starter.later'), kapat, { birincil: false, gen: 300, yuk: 64, boyut: 26 }));
    k.setAlpha(0).setScale(0.92);
    scene.tweens.add({ targets: k, alpha: 1, scale: 1, duration: 260, ease: 'Back.Out' });
  });
}

// Battle Pass: sezonun son 3 günü uyarısı (sezon başına bir kez)
function sezonUyariPenceresi(scene) {
  return new Promise((coz) => {
    const d = m(scene).battlePass.durum();
    const { k, ust, alt, w } = pencere(scene, { kenar: 0xff9f1c, yuk: 460 });
    k.add(UIManager.metin(scene, w / 2, ust + 80, t('bp.endingTitle'), { boyut: 46, kalin: true }));
    k.add(UIManager.metin(scene, w / 2, ust + 165, t('bp.endingBody', { n: d.kalanGun }), { boyut: 26, renk: '#ffe9a8' }).setWordWrapWidth(540));
    k.add(UIManager.buton(scene, w / 2, alt - 175, t('bp.goTo'), () => { k.destroy(); coz(true); }, { gen: 420 }));
    k.add(UIManager.buton(scene, w / 2, alt - 70, t('btn.later'), () => { k.destroy(); coz(false); }, { birincil: false, gen: 280, yuk: 70, boyut: 26 }));
  });
}

// Sezon bitti: alınmamış ödüller verildi, yeni sezon başladı
function sezonBittiPenceresi(scene, p) {
  return new Promise((coz) => {
    const { k, ust, alt, w } = pencere(scene, { kenar: TEMA.vurgu, yuk: 600 });
    k.add(UIManager.metin(scene, w / 2, ust + 80, t('reward.seasonEnd', { n: p.bitti.sezon }), { boyut: 44, kalin: true }));
    k.add(UIManager.metin(scene, w / 2, ust + 160, t('bp.seasonEndedBody'), { boyut: 24, renk: TEMA.soluk }).setWordWrapWidth(540));
    if (Object.keys(p.bitti.odul).length) odulSatiri(scene, k, p.bitti.odul, ust + 260, 36);
    k.add(UIManager.metin(scene, w / 2, ust + 350, t('bp.newSeason', { n: p.yeni }), { boyut: 32, kalin: true, renk: '#ffc83d' }));
    kutlamaPatlat(scene, w / 2, ust + 100, { derinlik: 7100 });
    k.add(UIManager.buton(scene, w / 2, alt - 85, t('btn.great'), () => { k.destroy(); coz(); }, { gen: 320 }));
  });
}

// Core ana menüsüne eklenir (template index.js → menuEk: metaMenuEkle)
let teklifGosterildi = false;
let sonKutlamaRun = -1; // her run sonrası en çok 1 kutlama penceresi (menü yeniden çizilince sıradaki hemen çıkmasın)
let ertelenenRun = -1;  // kutlama gösterilen run'da diğer pencereler (giriş serisi, teklif…) bir sonraki run'a kalır
export function metaMenuEkle(scene, { sandikYarim = false } = {}) {
  ustCubuk(scene);
  canBittiButonu(scene);
  sekmeCubugu(scene, 'oyna');
  ekipmanButonu(scene);
  sandikButonu(scene, sandikYarim);
  menuAkisi(scene);
}

// Ana menü > Sandık (sandık özelliği FTUE ile açılınca)
function sandikButonu(scene, yarim = false) {
  if (!acik(scene, 'gacha')) return;
  const { width: w, height: h } = scene.scale;
  // yarim: template aynı satıra kendi butonunu koyar (ör. Derin Dalış), sandık sol yarıya geçer
  const b = UIManager.buton(scene, yarim ? w * 0.29 : w / 2, h * 0.797, t('gacha.menu'), () => scene.scene.start(META_SAHNE.SANDIK), { gen: yarim ? w * 0.4 : w * 0.58, birincil: false });
  b.sandikButonu = true;
}

// Ana menü > Ekipman (5. run'dan sonra görünür)
function ekipmanButonu(scene) {
  const f = F(scene);
  if (f && f.runCount() < 5) return;
  const { width: w, height: h } = scene.scale, em = m(scene).ekipman;
  const b = UIManager.buton(scene, w / 2, h * 0.717, t('eq.menu'), () => scene.scene.start(META_SAHNE.EKIPMAN), { gen: w * 0.58, birincil: false });
  b.ekipmanButonu = true;
  if (em.envanter().some((e) => e.birlestirilebilir)) { b.add(scene.add.circle(w * 0.29 - 14, -26, 14, 0x3bd16f)); b.add(UIManager.metin(scene, w * 0.29 - 14, -27, '↑', { boyut: 18, kalin: true })); }
}

// Menüye her girişte sırayla: geri dönüş/seri/sezon sonu → yeni özellik kutlamaları → sezon uyarısı → başlangıç paketi
async function menuAkisi(scene) {
  const f = F(scene), mm = m(scene);
  mm.gunKontrol(); // uygulama açıkken gün değişmiş olabilir
  await bekle(scene, 350);
  // 0) Bu run'da yeni özellik açıldıysa YALNIZCA kutlama gösterilir (tek pencere); diğer pencereler sonraki run'a kalır.
  //    Aynı run eşiğinde açılanlar (ör. Enerji + Günlük) tek ortak pencerede.
  if (f && sonKutlamaRun !== f.runCount() && f.bekleyenKutlamalar().length && scene.sys.isActive()) {
    sonKutlamaRun = ertelenenRun = f.runCount();
    // run'a bağlı kutlamalar önce (gün bazlılar run sırasını kaydırmasın; boş bir menü ziyaretinde gösterilir)
    const bekleyen = f.bekleyenKutlamalar().sort((a, b) => (a.run ?? 999) - (b.run ?? 999)), o = bekleyen[0];
    const birlikte = o.run !== undefined && o.anahtar !== 'haftalik' ? bekleyen.filter((x) => x !== o && x.run === o.run && x.anahtar !== 'haftalik') : [];
    scene.sonKutlama = [o, ...birlikte].map((x) => x.anahtar).join('+');
    await ozellikKutla(scene, o, birlikte);
    [o, ...birlikte].forEach((x) => f.kutlandi(x.anahtar));
    if (scene.sys.isActive()) scene.scene.restart(); // sekmeler ve para çubuğu tazelensin
    return;
  }
  if (import.meta.env.DEV) window.__kutlama = { son: sonKutlamaRun, ertelenen: ertelenenRun, rc: f?.runCount() };
  if (f && ertelenenRun === f.runCount()) return;
  // 1) Geri dönüş döngüsü: "Seni özledik" → seri koruma → giriş serisi ödülü (satış tekliflerinden önce)
  const pencereler = mm.bekleyenAl();
  for (const p of pencereler) {
    if (!scene.sys.isActive()) { mm.bekleyen.push(p); continue; }
    if (p.tur === 'geriDonus') await geriDonusPenceresi(scene, p);
    else if (p.tur === 'koruma') { await korumaPenceresi(scene, p); await seriPenceresi(scene); }
    else if (p.tur === 'seri') await seriPenceresi(scene);
    else if (p.tur === 'sezonBitti') await sezonBittiPenceresi(scene, p);
  }
  // 2) Yeni özellik kutlamaları, sezon sonu, süreli teklif
  if (f) {
    let degisti = false;
    if (scene.sys.isActive() && mm.battlePass.uyariGerekli()) {
      mm.battlePass.uyariGosterildi();
      if (await sezonUyariPenceresi(scene)) { scene.scene.start(META_SAHNE.BATTLEPASS); return; }
    }
    if (scene.sys.isActive() && !teklifGosterildi && mm.starter.popupGerekli(f.runCount())) {
      teklifGosterildi = true;
      mm.starter.gosterildi();
      await starterPaketPenceresi(scene);
      degisti = true;
    }
    if (degisti && scene.sys.isActive()) { scene.scene.restart(); return; } // sekmeler ve para çubuğu tazelensin
  }
  if (pencereler.length && scene.sys.isActive()) scene.scene.restart();
}

// ---------------------------------------------------------------- geri dönüş pencereleri
function pencere(scene, { kenar = TEMA.vurgu, yuk = 620 } = {}) {
  const { width: w, height: h } = scene.scale;
  const k = scene.add.container(0, 0).setDepth(7000);
  k.add(scene.add.rectangle(0, 0, w, h, 0x000000, 0.84).setOrigin(0).setInteractive());
  k.add(UIManager.panel(scene, w / 2 - 310, h / 2 - yuk / 2, 620, yuk, { kenar, kalinlik: 5, yaricap: 34 }));
  k.setAlpha(0);
  scene.tweens.add({ targets: k, alpha: 1, duration: 200 });
  return { k, ust: h / 2 - yuk / 2, alt: h / 2 + yuk / 2, w, h };
}

function odulSatiri(scene, k, odul, y, boyut = 34) {
  const turler = ['coin', 'gem', 'enerji', 'parca'].filter((tur) => odul[tur]);
  const { width: w } = scene.scale;
  turler.forEach((tur, i) => {
    const x = w / 2 + (i - (turler.length - 1) / 2) * 170 - 40;
    k.add(ikon(scene, tur, x, y, boyut * 0.6));
    k.add(UIManager.metin(scene, x + boyut * 0.8, y, `+${odul[tur]}`, { boyut, kalin: true, hiza: 0 }));
  });
  if (typeof odul.silah === 'string') k.add(UIManager.metin(scene, w / 2, y + 56, t('reward.newWeapon', { name: silahAdi(odul) }), { boyut: 28, kalin: true, renk: '#ffc83d' }));
}

// 2+ gün gelmeyen oyuncu: "Seni özledik!" (hediye gün kontrolünde verildi)
function geriDonusPenceresi(scene, p) {
  return new Promise((coz) => {
    scene.game.services.analytics.welcomeBackShown(p.gun);
    const { k, ust, alt, w } = pencere(scene, { kenar: 0xf72585, yuk: 520 });
    k.add(UIManager.metin(scene, w / 2, ust + 80, t('welcome.title'), { boyut: 56, kalin: true }));
    k.add(UIManager.metin(scene, w / 2, ust + 150, t('welcome.body', { n: p.gun }), { boyut: 26, renk: TEMA.soluk }));
    odulSatiri(scene, k, p.odul, ust + 250, 42);
    kutlamaPatlat(scene, w / 2, ust + 250, { derinlik: 7100 });
    k.add(UIManager.buton(scene, w / 2, alt - 90, t('btn.continueOn'), () => { k.destroy(); coz(); }, { gen: 360 }));
  });
}

// 1 gün kaçırdı: reklamla seriyi kurtarma teklifi (günde 1 kez)
function korumaPenceresi(scene, p) {
  return new Promise((coz) => {
    const mm = m(scene);
    const { k, ust, alt, w } = pencere(scene, { kenar: 0xff9f1c, yuk: 560 });
    k.add(UIManager.metin(scene, w / 2, ust + 80, t('streak.missed'), { boyut: 48, kalin: true }));
    k.add(UIManager.metin(scene, w / 2, ust + 160, t('streak.aboutToBreak', { n: p.seri }), { boyut: 28, renk: '#ffe9a8' }));
    const bitir = () => { k.destroy(); coz(); };
    k.add(UIManager.buton(scene, w / 2, alt - 200, t('ad.saveStreak'), async () => {
      const s = await mm.odul.showRewarded(ODUL.SERI_KORUMA);
      if (s.izlendi) { mm.gunluk.korumaUygula(); bildirim(scene, t('streak.saved')); } else { mm.gunluk.korumaReddet(); bildirim(scene, t('reward.streakBroken')); }
      bitir();
    }, { gen: 520, boyut: 30 }));
    k.add(UIManager.buton(scene, w / 2, alt - 85, t('btn.resetStreak'), () => { mm.gunluk.korumaReddet(); bildirim(scene, t('reward.streakBroken')); bitir(); }, { birincil: false, gen: 340, boyut: 26 }));
  });
}

// Giriş serisi: bugünün ödülü otomatik alınır; 7 kutulu takvim, bugünün kutusu parlar
function seriPenceresi(scene) {
  return new Promise((coz) => {
    const mm = m(scene);
    const sonuc = mm.gunluk.al();
    if (!sonuc) { coz(); return; }
    const { k, ust, alt, w } = pencere(scene, { yuk: 960 });
    k.add(UIManager.metin(scene, w / 2, ust + 64, t('streak.title'), { boyut: 30, kalin: true, renk: '#ffc83d' }));
    k.add(UIManager.metin(scene, w / 2, ust + 124, t('streak.day', { n: sonuc.gun }), { boyut: 60, kalin: true }));
    const liste = mm.gunluk.oduller, hucre = 124;
    liste.forEach((o, i) => {
      const satir = i < 4 ? 0 : 1, sira = satir ? i - 4 : i, adet = satir ? 3 : 4;
      const genis = i === 6 ? hucre * 2 + 10 : hucre;
      const toplam = satir ? hucre * 4 + 30 : hucre * 4 + 30;
      const x = w / 2 - toplam / 2 + sira * (hucre + 10) + genis / 2;
      const y = ust + 250 + satir * 160;
      const bugun = i + 1 === sonuc.gun, gecti = i + 1 < sonuc.gun;
      const kutu = UIManager.panel(scene, x - genis / 2, y - 66, genis, 132, {
        dolgu: bugun ? 0x3a2f12 : gecti ? 0x1f3a2c : null, kenar: bugun ? TEMA.vurgu : gecti ? 0x3bd16f : null, kalinlik: bugun ? 6 : 2, yaricap: 18 });
      k.add(kutu);
      if (bugun) scene.tweens.add({ targets: kutu, alpha: 0.6, duration: 450, yoyo: true, repeat: -1 });
      k.add(UIManager.metin(scene, x, y - 44, `${i + 1}`, { boyut: 20, kalin: true, renk: bugun ? '#ffc83d' : TEMA.soluk }));
      const turler = ['coin', 'gem'].filter((tur) => o[tur]);
      turler.forEach((tur, j) => {
        const ox = x - 18 + (i === 6 ? (j - 0.5) * 100 : 0), oy = y + (i === 6 ? 2 : (j - (turler.length - 1) / 2) * 34 + 4);
        k.add(ikon(scene, tur, ox, oy, 12));
        k.add(UIManager.metin(scene, ox + 16, oy, String(o[tur]), { boyut: 20, kalin: true, hiza: 0 }));
      });
      if (o.silah) k.add(UIManager.metin(scene, x, y + 40, t('streak.rareWeapon'), { boyut: 16, kalin: true, renk: '#c77dff' }));
      if (gecti) k.add(UIManager.metin(scene, x, y + 46, '✓', { boyut: 24, kalin: true, renk: '#3bd16f' }));
    });
    k.add(UIManager.metin(scene, w / 2, ust + 520, t('streak.today'), { boyut: 24, renk: TEMA.soluk }));
    odulSatiri(scene, k, sonuc.odul, ust + 580, 40);
    kutlamaPatlat(scene, w / 2, ust + 580, { derinlik: 7100 });
    const yarin = mm.gunluk.getStreakInfo().nextReward;
    k.add(UIManager.metin(scene, w / 2, ust + 700, t('streak.tomorrow', { reward: odulMetni(yarin) }), { boyut: 28, kalin: true, renk: '#3bd16f' }));
    let ikiKat = false;
    const b = UIManager.buton(scene, w / 2, alt - 190, t('ad.doubleReward'), async () => {
      if (ikiKat) return;
      const s = await mm.odul.showRewarded(ODUL.GIRIS_2X, { odul: sonuc.odul });
      if (s.izlendi) { ikiKat = true; b.etiket.setText(t('reward.doubled')); b.setAlpha(0.6); kutlamaPatlat(scene, w / 2, ust + 580, { derinlik: 7100 }); }
    }, { birincil: false, gen: 480, boyut: 28 });
    k.add(b);
    k.add(UIManager.buton(scene, w / 2, alt - 80, t('btn.continue'), () => { k.destroy(); coz(); }, { gen: 320 }));
  });
}

// ---------------------------------------------------------------- ortak sahne iskeleti
class MetaSahne extends Phaser.Scene {
  kur(baslik, sekme) {
    UIManager.zemin(this);
    this.ustYenile = ustCubuk(this);
    UIManager.sigdir(UIManager.metin(this, this.scale.width / 2, UST_YUK + 70, t(baslik), { boyut: 54, kalin: true }), this.scale.width - 60);
    sekmeCubugu(this, sekme);
    this.mm = m(this);
    const oz = SEKMELER.find((s) => s.id === sekme)?.ozellik;
    if (oz) F(this)?.goruldu(oz);
  }
  yenidenCiz() { this.scene.restart(this.sys.settings.data); }
}

// ---------------------------------------------------------------- Yükselt
class YukseltScene extends MetaSahne {
  constructor() { super(META_SAHNE.YUKSELT); }

  // 15 yükseltme: 3 sütunlu ızgara. Kart: ad · etki · 10 seviye çubuğu · fiyat butonu
  create() {
    this.kur('tab.upgrade', 'yukselt');
    const { width: w, height: h } = this.scale;
    const liste = Object.values(this.mm.yukseltme.getUpgrades()).filter((u) => yukseltmeAcik(this, u.id));
    this.gosterilenYukseltmeler = liste.map((u) => u.id);
    const SUT = 3, ARA = 12, ust = UST_YUK + 130, alt = h - SEKME_YUK - 16;
    const kg = (w - 40 - (SUT - 1) * ARA) / SUT, satir = Math.ceil(liste.length / SUT);
    const kh = Math.min(230, (alt - ust) / satir - ARA);
    liste.forEach((u, i) => {
      const x = 20 + (i % SUT) * (kg + ARA), y = ust + Math.floor(i / SUT) * (kh + ARA), cx = x + kg / 2;
      const alinir = !u.maksta && this.mm.yukseltme.alinabilirMi(u.id);
      UIManager.panel(this, x, y, kg, kh, { kenar: u.maksta ? 0x3bd16f : alinir ? TEMA.vurgu : null, kalinlik: alinir || u.maksta ? 4 : 2, yaricap: 18 });
      UIManager.sigdir(UIManager.metin(this, cx, y + kh * 0.14, tAd('upgrade', `${u.id}.name`, u.ad), { boyut: 18, kalin: true }), kg - 12);
      UIManager.metin(this, cx, y + kh * 0.31, tAd('upgrade', `${u.id}.desc`, u.aciklama), { boyut: 12, renk: TEMA.soluk }).setWordWrapWidth(kg - 14).setAlign('center');
      const deger = u.yuzde ? `+%${u.deger}` : `+${u.deger}`;
      UIManager.metin(this, cx, y + kh * 0.5, t('upgrade.short', { n: u.seviye, max: u.maks, v: deger }), { boyut: 14, kalin: true, renk: '#ffe9a8' });
      const cg = (kg - 24) / u.maks;
      for (let s = 0; s < u.maks; s++) this.add.rectangle(x + 12 + s * cg, y + kh * 0.62, cg - 3, 8, s < u.seviye ? TEMA.vurgu : 0x34365c).setOrigin(0, 0.5);
      const b = UIManager.buton(this, cx, y + kh * 0.82, u.maksta ? t('upgrade.max') : `${u.maliyet}`, () => {
        if (this.mm.yukseltme.purchaseUpgrade(u.id)) { this.cameras.main.flash(120, 255, 220, 120); this.yenidenCiz(); }
        else if (!u.maksta) bildirim(this, t('upgrade.noCoins'));
      }, { gen: kg - 24, yuk: Math.min(54, kh * 0.26), birincil: alinir, boyut: 18 });
      b.yukseltme = u.id;
      if (!u.maksta) { b.etiket.setX(12); b.add(ikon(this, 'coin', -(kg - 24) / 2 + 26, 0, 10)); }
    });
  }
}

// ---------------------------------------------------------------- Koleksiyon
class KoleksiyonScene extends MetaSahne {
  constructor() { super(META_SAHNE.KOLEKSIYON); }

  create() {
    this.kur('tab.collection', 'koleksiyon');
    if (!this.game.services.iap.kapali) {
      const gemAl = UIManager.buton(this, this.scale.width - 104, UST_YUK + 70, t('gem_shop_title'), () => this.scene.start(META_SAHNE.GEMSHOP, { geri: META_SAHNE.KOLEKSIYON }),
        { gen: 176, yuk: 62, boyut: 22 });
      gemAl.etiket.setX(14); gemAl.add(ikon(this, 'gem', -64, 0, 13));
    }
    const k = this.mm.koleksiyon;
    const secili = k.secili();
    const don = this.mm.silah.donanim();
    // 6 sütunlu ızgara (12 karakter · 19 silah)
    const SUTUN = 6, ARA = 12;
    const bolum = (liste, y0, tur) => {
      if (tur === 'silah') this.gosterilenSilahlar = liste.map((x) => x.id);
      if (tur === 'karakter') this.gosterilenKarakterler = liste.map((x) => x.id);
      const { width: w } = this.scale;
      const hucre = (w - 100 - (SUTUN - 1) * ARA) / SUTUN;
      liste.forEach((x, i) => {
        const cx = 50 + hucre / 2 + (i % SUTUN) * (hucre + ARA), cy = y0 + hucre * 0.7 + Math.floor(i / SUTUN) * (hucre * 1.4 + ARA);
        const acik = k.acikMi(x.id), sec = tur === 'silah' ? [don.ana, don.ikincil].includes(x.id) : secili[tur] === x.id;
        UIManager.panel(this, cx - hucre / 2, cy - hucre * 0.7, hucre, hucre * 1.4, {
          dolgu: acik ? null : 0x1a1b30, kenar: sec ? TEMA.vurgu : acik ? NADIRLIK_RENK[x.nadirlik] ?? null : TEMA.panelKenar, kalinlik: sec ? 5 : 2, yaricap: 16 });
        const ciz = this.game.services.template.meta?.ikonCiz;
        const sw = tur === 'silah' && acik ? this.mm.silah.getStats(x.id) : null;
        if (ciz) ciz(this, x.id, cx, cy - 20, hucre * 0.3, acik, sw?.gorsel);
        else UIManager.metin(this, cx, cy - 20, ogeAdi(tur, x)[0], { boyut: 40, kalin: true, renk: acik ? TEMA.metin : TEMA.soluk });
        UIManager.sigdir(UIManager.metin(this, cx, cy + 22, ogeAdi(tur, x), { boyut: 15, kalin: true, renk: acik ? TEMA.metin : TEMA.soluk }), hucre - 6);
        if (sec) UIManager.metin(this, cx, cy + 44, t('col.selected'), { boyut: 13, kalin: true, renk: '#ffc83d' });
        else if (acik) UIManager.metin(this, cx, cy + 44, t('char.details'), { boyut: 14, renk: TEMA.soluk });
        if (sw) UIManager.metin(this, cx, cy - hucre * 0.7 + 12, `${t('hud.lvlShort', { n: sw.seviye })}${sw.evrim ? ` ${'◆'.repeat(sw.evrim)}` : ''}`, { boyut: 12, kalin: true, renk: '#ffc83d' });
        if (acik && tur === 'karakter') {
          const kd = this.mm.karakter.getCharacter(x.id);
          UIManager.metin(this, cx, cy - hucre * 0.7 + 12, `${t('hud.lvlShort', { n: kd.level })} ${'★'.repeat(kd.stars)}`, { boyut: 12, kalin: true, renk: '#ffc83d' });
        }
        if (acik) { /* açık öğede fiyat gösterilmez */ }
        else if (x.fuzyon) UIManager.metin(this, cx, cy + 44, t('wpn.fusion'), { boyut: 13, kalin: true, renk: '#c77dff' });
        else {
          ikon(this, 'gem', cx - 22, cy + 42, 9);
          UIManager.metin(this, cx + 6, cy + 42, String(x.bedel), { boyut: 14, kalin: true });
          if (x.reklamAdet) UIManager.metin(this, cx, cy + 58, t('col.orAds', { n: k.reklamIlerleme(x.id), max: x.reklamAdet }), { boyut: 11, renk: '#8be9ff' });
          if (tur === 'karakter' && k.parca(x.id)) UIManager.metin(this, cx, cy + 58, t('col.shards', { n: k.parca(x.id), max: k.parcaGerekli }), { boyut: 11, renk: '#d7b8ff' });
        }
        const zon = this.add.zone(cx, cy, hucre, hucre * 1.4).setInteractive({ useHandCursor: true });
        zon.ogeId = x.id;
        zon.on('pointerup', () => {
          if (acik && tur === 'karakter') this.scene.start(META_SAHNE.KARAKTER, { id: x.id });
          else if (acik) this.scene.start(META_SAHNE.SILAH, { id: x.id });
          else if (x.fuzyon) bildirim(this, t('wpn.fusionOnly'));
          else if (x.reklamAdet) this.#acmaSecimi(x);
          else if (k.unlock(x.id)) { this.cameras.main.flash(160, 255, 220, 120); this.yenidenCiz(); }
          else bildirim(this, t('col.gemsNeeded', { n: x.bedel }));
        });
      });
    };
    const { width: w } = this.scale;
    // Sekmeler: Karakterler | Silahlar | Füzyon | Kozmetik (envanter ayrı ekranda)
    const veri = this.sys.settings.data ?? {};
    const sekme = veri.sekme ?? (veri.silahSekme === 'fuzyon' ? 'fuzyon' : 'silah');
    const sekmeler = [['karakter', 'col.characters'], ['silah', 'col.tabWeapons'], ['fuzyon', 'col.tabFusion'], ['kozmetik', 'col.tabCosmetics']];
    const sg = (w - 60) / sekmeler.length;
    sekmeler.forEach(([id, ad], i) => {
      const b = UIManager.buton(this, 30 + sg * i + sg / 2, UST_YUK + 140, t(ad), () => (id === 'kozmetik' ? this.scene.start(META_SAHNE.KOZMETIK) : this.scene.restart({ sekme: id })),
        { birincil: sekme === id, gen: sg - 8, yuk: 54, boyut: 19 });
      b.kolSekme = id;
    });
    this.sekme = sekme;
    this.silahSekme = sekme === 'fuzyon' ? 'fuzyon' : 'silahlar';
    const y0 = UST_YUK + 196;
    if (sekme === 'karakter') {
      if (acik(this, 'karakter')) bolum(k.karakterler, y0, 'karakter');
      else {
        // karakter değiştirme FTUE ile sonra açılır: kilitli tanıtım
        UIManager.panel(this, 50, y0, w - 100, 160, { dolgu: 0x1a1b30, kenar: TEMA.panelKenar, yaricap: 22 });
        UIManager.kilit(this, w / 2, y0 + 60);
        UIManager.metin(this, w / 2, y0 + 125, t('col.newCharsIn', { when: F(this).kalanMetni('karakter') }), { boyut: 26, renk: TEMA.soluk });
      }
      return;
    }
    if (sekme === 'fuzyon') { this.#fuzyonKartlari(y0); return; }
    bolum(k.silahlar.filter((x) => !x.fuzyon), y0, 'silah');
    if (acik(this, 'gacha')) {
      const g = this.mm.gacha;
      const ucretsiz = g.ucretsizVar();
      const b = UIManager.buton(this, w / 2, UST_YUK + 870, t('col.openChest', { cost: ucretsiz ? t('col.free') : g.bedel }), async () => {
        const s = g.ac();
        if (!s) return bildirim(this, t('col.gemsNeeded', { n: g.bedel }));
        this.cameras.main.flash(200, 255, 220, 140);
        await odulGoster(this, s.odul, t(s.ucretsiz ? 'reward.firstChestFree' : 'reward.chestOpened'));
        this.yenidenCiz();
      }, { gen: 460 });
      if (!ucretsiz) { b.etiket.setX(18); b.add(ikon(this, 'gem', 80, 0, 16)); }
      UIManager.metin(this, w / 2, UST_YUK + 938, t('col.odds', { list: g.olasiliklar().map((o) => `%${o.yuzde} ${odulMetni(o.odul)}`).join(' · ') }), { boyut: 18, renk: TEMA.soluk })
        .setWordWrapWidth(w - 100);
    } else {
      UIManager.metin(this, w / 2, UST_YUK + 880, t('col.hint'), { boyut: 22, renk: TEMA.soluk })
        .setWordWrapWidth(w - 120);
    }
  }

  // Füzyon tarifleri: kilitli (gri) · açılabilir (turkuaz, Birleştir) · açık (altın)
  #fuzyonKartlari(y0) {
    const { width: w } = this.scale;
    const wm = this.mm.silah, ciz = this.game.services.template.meta?.ikonCiz;
    this.fuzyonDurumlari = [];
    wm.fuzyonTarifleri().forEach((f, i) => {
      const y = y0 + i * 150, hazir = f.durum.olur, renk = f.acik ? 0xffc83d : hazir ? 0x00e5cc : 0x4a4d7a;
      UIManager.panel(this, 40, y, w - 80, 136, { dolgu: f.acik ? 0x3a2f12 : hazir ? 0x0a2a2a : 0x1a1b30, kenar: renk, kalinlik: f.acik || hazir ? 4 : 2, yaricap: 20 });
      if (ciz) {
        ciz(this, f.a, 92, y + 50, 22, wm.acikMi(f.a), wm.acikMi(f.a) ? wm.getStats(f.a).gorsel : null);
        UIManager.metin(this, 132, y + 50, '+', { boyut: 30, kalin: true, renk: TEMA.soluk });
        ciz(this, f.b, 172, y + 50, 22, wm.acikMi(f.b), wm.acikMi(f.b) ? wm.getStats(f.b).gorsel : null);
        UIManager.metin(this, 214, y + 50, '=', { boyut: 30, kalin: true, renk: TEMA.soluk });
        const sonuc = ciz(this, f.sonuc, 262, y + 50, 28, f.acik || hazir, f.acik ? wm.getStats(f.sonuc).gorsel : null);
        if (f.acik) this.tweens.add({ targets: sonuc, scale: sonuc.scale * 1.12, duration: 600, yoyo: true, repeat: -1 });
      }
      UIManager.sigdir(UIManager.metin(this, 310, y + 36, tAd('weapon', f.sonuc, f.sonuc), { boyut: 26, kalin: true, hiza: 0, renk: f.acik ? '#ffc83d' : hazir ? '#5ef2df' : TEMA.metin }), w - 360);
      UIManager.sigdir(UIManager.metin(this, 310, y + 66, t(`wdesc.${f.sonuc}`), { boyut: 17, hiza: 0, renk: TEMA.soluk }), w - 360);
      if (f.acik) {
        UIManager.metin(this, 310, y + 100, t('fusion.owned'), { boyut: 20, kalin: true, hiza: 0, renk: '#ffc83d' });
        this.add.zone(w / 2, y + 68, w - 80, 136).setInteractive({ useHandCursor: true }).on('pointerup', () => this.scene.start(META_SAHNE.SILAH, { id: f.sonuc }));
      } else {
        UIManager.sigdir(UIManager.metin(this, 64, y + 112, t('fusion.req', { a: tAd('weapon', f.a, f.a), b: tAd('weapon', f.b, f.b), lvl: f.maliyet.seviye, evo: f.maliyet.evrim, parca: f.maliyet.parca, gem: f.maliyet.gem }),
          { boyut: 15, hiza: 0, renk: hazir ? '#5ef2df' : TEMA.soluk }), hazir ? w - 280 : w - 120);
        if (hazir) {
          const b = UIManager.buton(this, w - 130, y + 98, t('wpn.fuse'), async () => {
            const sonuc = wm.fuse(f.a, f.b);
            if (!sonuc) return bildirim(this, t('char.notEnough'));
            this.cameras.main.flash(400, 200, 140, 255);
            kutlamaPatlat(this, w / 2, y + 60, { adet: 90 });
            await odulGoster(this, { silah: tAd('weapon', sonuc, sonuc), silahId: sonuc }, t('wpn.fusion'));
            this.yenidenCiz();
          }, { gen: 150, yuk: 52, boyut: 20 });
          b.fuzyon = f.sonuc;
          this.tweens.add({ targets: b, scale: 1.06, duration: 500, yoyo: true, repeat: -1 });
        }
      }
      this.fuzyonDurumlari.push({ sonuc: f.sonuc, acik: f.acik, hazir });
    });
  }

  #acmaSecimi(x) {
    const { width: w, height: h } = this.scale;
    const k = this.mm.koleksiyon;
    const p = this.add.container(0, 0).setDepth(6000);
    const kapat = () => p.destroy();
    p.add(this.add.rectangle(0, 0, w, h, TEMA.zemin, 0.88).setOrigin(0).setInteractive().on('pointerup', kapat));
    p.add(UIManager.panel(this, w / 2 - 290, h / 2 - 250, 580, 500, { kenar: TEMA.vurgu, kalinlik: 4, yaricap: 30 }));
    p.add(UIManager.metin(this, w / 2, h / 2 - 180, tAd('weapon', x.id, x.ad), { boyut: 50, kalin: true }));
    p.add(UIManager.metin(this, w / 2, h / 2 - 115, t('col.howUnlock'), { boyut: 26, renk: TEMA.soluk }));
    const gemB = UIManager.buton(this, w / 2, h / 2 - 20, `${x.bedel}`, () => {
      if (k.unlock(x.id)) { kapat(); this.cameras.main.flash(160, 255, 220, 120); this.yenidenCiz(); }
      else bildirim(this, t('col.gemsNeeded', { n: x.bedel }));
    }, { gen: 440 });
    gemB.etiket.setX(18); gemB.add(ikon(this, 'gem', -50, 0, 18));
    p.add(gemB);
    p.add(UIManager.buton(this, w / 2, h / 2 + 100, t('ad.progress', { n: k.reklamIlerleme(x.id), max: x.reklamAdet }), async () => {
      if (!this.mm.odul.hazirMi()) return bildirim(this, t('ad.preparing'));
      const s = await this.mm.odul.showRewarded(ODUL.ESYA, { id: x.id });
      const acildi = Boolean(s.acildi);
      kapat();
      if (acildi) this.cameras.main.flash(200, 255, 220, 120);
      this.yenidenCiz();
    }, { birincil: false, gen: 440, boyut: 30 }));
    p.add(UIManager.buton(this, w / 2, h / 2 + 200, t('btn.cancel'), kapat, { birincil: false, gen: 260, boyut: 26 }));
  }
}

// ---------------------------------------------------------------- Günlük (giriş ödülü + reklam teklifleri)
class GunlukScene extends MetaSahne {
  constructor() { super(META_SAHNE.GUNLUK); }

  create() {
    this.kur('tab.daily', 'gunluk');
    const { width: w } = this.scale;
    const g = this.mm.gunluk;
    const d = g.durum();
    if (d.seriBozuldu) UIManager.metin(this, w / 2, UST_YUK + 125, t('streak.restarted'), { boyut: 22, renk: '#ff9aa2' });

    // 7 gün: 4 + 3
    const hucre = 150, aralik = 14;
    d.liste.forEach((odul, i) => {
      const satir = i < 4 ? 0 : 1;
      const sutunSayisi = satir === 0 ? 4 : 3;
      const sira = satir === 0 ? i : i - 4;
      const genislik = i === 6 ? hucre * 2 + aralik : hucre;
      const toplam = satir === 0 ? 4 * hucre + 3 * aralik : 2 * hucre + 2 * hucre + 2 * aralik;
      const x0 = w / 2 - toplam / 2 + sira * (hucre + aralik) + genislik / 2;
      const y = UST_YUK + 250 + satir * 200;
      const gecti = d.alinabilir ? i < d.gun : i <= d.gun;
      const bugun = d.alinabilir && i === d.gun;
      UIManager.panel(this, x0 - genislik / 2, y - 85, genislik, 170, {
        dolgu: gecti ? 0x1f3a2c : bugun ? 0x3a2f12 : null, kenar: bugun ? TEMA.vurgu : gecti ? 0x3bd16f : null, kalinlik: bugun ? 6 : 3, yaricap: 22 });
      UIManager.metin(this, x0, y - 58, t('streak.dayShort', { n: i + 1 }), { boyut: 22, kalin: true, renk: bugun ? '#ffc83d' : TEMA.soluk });
      const turler = ['coin', 'gem', 'parca'].filter((tur) => odul[tur]);
      // dar kutuda alt alta, geniş (7. gün) kutuda yan yana
      const yanYana = genislik > hucre;
      turler.forEach((tur, j) => {
        const fark = j - (turler.length - 1) / 2;
        const xx = yanYana ? x0 + fark * 96 - 22 : x0 - 28;
        const yy = yanYana ? y + 4 : y - 8 + fark * 44;
        ikon(this, tur, xx, yy, 15);
        UIManager.metin(this, xx + 22, yy, String(odul[tur]), { boyut: 24, kalin: true, hiza: 0 });
      });
      if (gecti) UIManager.metin(this, x0, y + 62, t('streak.claimedTag'), { boyut: 18, kalin: true, renk: '#3bd16f' });
    });

    const by = UST_YUK + 590;
    if (d.alinabilir) {
      UIManager.buton(this, w / 2, by, t('btn.claimReward'), async () => {
        const sonuc = g.al();
        if (sonuc) { await odulGoster(this, sonuc.odul, t('reward.dayReward', { n: sonuc.gun + 1 })); this.yenidenCiz(); }
      });
    } else {
      UIManager.metin(this, w / 2, by, t('streak.comeTomorrow'), { boyut: 26, renk: TEMA.soluk });
    }

    // reklam teklifleri
    const teklif = (y, baslik, kalan, f, kapaliYazi = null) => {
      const etiket = kapaliYazi ?? t('offer.uses', { name: baslik, n: kalan });
      const b = UIManager.buton(this, w / 2, y, etiket, async () => {
        if (kapaliYazi) return;
        if (kalan <= 0) return bildirim(this, t('ad.limitToday'));
        if (!this.mm.odul.hazirMi()) return bildirim(this, t('ad.preparing'));
        await f();
      }, { birincil: false, gen: 560, boyut: 28 });
      if (kalan <= 0 || kapaliYazi) b.setAlpha(0.45);
    };
    teklif(by + 150, t('offer.chest'), this.mm.odul.kalan(ODUL.SANDIK), async () => {
      const s = await this.mm.odul.showRewarded(ODUL.SANDIK);
      if (s.izlendi) { await odulGoster(this, s.odul, t('reward.chestOpened')); this.yenidenCiz(); }
    });
    teklif(by + 270, t('offer.wheel'), this.mm.odul.kalan(ODUL.CARK), async () => {
      const s = await this.mm.odul.showRewarded(ODUL.CARK);
      if (s.izlendi) { await this.#cevir(s.dilim); await odulGoster(this, s.odul, t('reward.wheel')); this.yenidenCiz(); }
    });
    const enerjiDolu = this.mm.enerji.miktar() >= this.mm.enerji.maks;
    teklif(by + 390, t('offer.energy'), this.mm.enerji.reklamKaldi(), async () => {
      if (await this.mm.enerji.reklamIzle()) { bildirim(this, t('reward.energyPlus')); this.yenidenCiz(); }
    }, enerjiDolu ? t('energy.full') : null);
  }

  // Çarkı çizip verilen dilimde durdurur
  #cevir(dilimIndex) {
    return new Promise((coz) => {
      const { width: w, height: h } = this.scale;
      const dilimler = this.mm.icerik.cark;
      const r = 250, n = dilimler.length, aci = (Math.PI * 2) / n;
      const perde = this.add.rectangle(0, 0, w, h, TEMA.zemin, 0.9).setOrigin(0).setInteractive().setDepth(5000);
      const cark = this.add.container(w / 2, h / 2).setDepth(5001);
      const renkler = [0xe84855, 0x3d8bfd, 0xffc83d, 0x3bb273, 0x9b5de5, 0xff8c42, 0x23a6d5, 0xf72585];
      const g = this.add.graphics();
      dilimler.forEach((d, i) => {
        g.fillStyle(renkler[i % renkler.length], 1).slice(0, 0, r, i * aci - Math.PI / 2, (i + 1) * aci - Math.PI / 2, false).fillPath();
      });
      g.lineStyle(8, 0xffffff, 1).strokeCircle(0, 0, r);
      cark.add(g);
      dilimler.forEach((d, i) => {
        const a = i * aci + aci / 2 - Math.PI / 2;
        const tur = UIManager.metin(this, Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64, odulMetni(d.odul), { boyut: 22, kalin: true });
        tur.setRotation(a + Math.PI / 2);
        cark.add(tur);
      });
      cark.add(this.add.circle(0, 0, 34, 0xffffff));
      const ok = this.add.triangle(w / 2, h / 2 - r - 10, -24, -30, 24, -30, 0, 16, 0xffffff).setDepth(5002);
      // Dilim i'nin ortası tepeye (ok) gelecek şekilde döndür
      const hedef = -(dilimIndex * aci + aci / 2) + Math.PI * 2 * 6;
      this.tweens.add({
        targets: cark, rotation: hedef, duration: 3200, ease: 'Cubic.Out',
        onComplete: () => this.time.delayedCall(450, () => { perde.destroy(); cark.destroy(); ok.destroy(); coz(); }),
      });
    });
  }
}

// ---------------------------------------------------------------- Battle Pass (kaydırılabilir liste)
class BattlePassScene extends MetaSahne {
  constructor() { super(META_SAHNE.BATTLEPASS); }

  create() {
    this.kur('tab.battlePass', 'battlepass');
    const { width: w, height: h } = this.scale;
    const bp = this.mm.battlePass;
    bp.sezonKontrol();
    const d = bp.durum();
    UIManager.metin(this, w / 2, UST_YUK + 128, `${t('bp.seasonName', { n: d.sezon })}  ·  ${t('bp.daysLeft', { n: d.kalanGun })}`,
      { boyut: 28, kalin: true, renk: d.kalanGun <= 3 ? '#ff6b6b' : '#ffe9a8' });
    UIManager.metin(this, w / 2, UST_YUK + 176, d.maks ? t('bp.maxLevel') : t('bp.levelXp', { n: d.seviye, xp: d.seviyeXp, need: d.gerekli }), { boyut: 22, renk: TEMA.soluk });
    this.add.rectangle(w / 2, UST_YUK + 210, w - 120, 16, 0x34365c);
    this.add.rectangle(60, UST_YUK + 210, (w - 120) * d.ilerleme, 16, TEMA.vurgu).setOrigin(0, 0.5);

    // yatay kaydırılabilir yol: her seviyede üstte premium, altta ücretsiz kutu
    const ust = UST_YUK + 250, alt = ust + 500;
    const pY = ust + 130, cY = ust + 255, fY = ust + 380, kol = 156, kutu = 138, x0 = 100;
    UIManager.metin(this, 24, ust + 30, BUYUK(t('bp.premium')), { boyut: 20, kalin: true, renk: '#ffc83d', hiza: 0 });
    UIManager.metin(this, 24, alt - 22, BUYUK(t('bp.free')), { boyut: 20, kalin: true, renk: TEMA.soluk, hiza: 0 });
    const yol = this.add.container(0, 0);
    const maske = this.make.graphics({ add: false }).fillRect(0, ust + 52, w, alt - ust - 96);
    yol.setMask(maske.createGeometryMask());
    const sonX = x0 + (d.yol.length - 1) * kol;
    const cizgi = this.add.graphics();
    cizgi.fillStyle(0x34365c, 1).fillRect(x0, cY - 5, sonX - x0, 10);
    if (d.seviye > 1) cizgi.fillStyle(TEMA.vurgu, 1).fillRect(x0, cY - 5, (Math.min(d.seviye, d.yol.length) - 1) * kol, 10);
    yol.add(cizgi);

    d.yol.forEach((y, i) => {
      const x = x0 + i * kol;
      const ulasti = y.seviye <= d.seviye;
      yol.add(this.add.circle(x, cY, 28, ulasti ? TEMA.vurgu : 0x2a2c55).setStrokeStyle(3, ulasti ? 0xffffff : TEMA.panelKenar, ulasti ? 0.5 : 1));
      yol.add(UIManager.metin(this, x, cY, String(y.seviye), { boyut: 24, kalin: true, renk: ulasti ? TEMA.vurguMetin : TEMA.metin }));
      this.#kutu(yol, x, pY, kutu, y, 'premium', d, bp);
      this.#kutu(yol, x, fY, kutu, y, 'ucretsiz', d, bp);
    });

    // sürükleyerek yatay kaydırma; açılışta mevcut seviye ortada
    const sinir = (v) => Phaser.Math.Clamp(v, Math.min(0, w - sonX - x0), 0);
    yol.x = sinir(w / 2 - (x0 + Math.max(0, d.seviye - 1) * kol));
    this.yol = yol;
    let basX = null, basYol = 0;
    this.input.on('pointerdown', (p) => { if (p.worldY > ust && p.worldY < alt) { basX = p.worldX; basYol = yol.x; this.surukledi = false; } });
    this.input.on('pointermove', (p) => {
      if (basX === null || !p.isDown) return;
      if (Math.abs(p.worldX - basX) > 12) this.surukledi = true;
      if (this.surukledi) yol.x = sinir(basYol + p.worldX - basX);
    });
    this.input.on('pointerup', () => { basX = null; this.time.delayedCall(0, () => { this.surukledi = false; }); });

    // alt buton: Premium'u Aç — fiyat (IAPManager)
    const by = h - SEKME_YUK - 80;
    if (!d.premium && this.game.services.iap.kapali) {
      UIManager.metin(this, w / 2, by, t('iap.premiumSoon'), { boyut: 26, kalin: true, renk: '#d7b8ff' });
      return;
    }
    if (!d.premium) {
      const top = d.yol.reduce((a, y) => ({ coin: a.coin + (y.premium.coin ?? 0), gem: a.gem + (y.premium.gem ?? 0), parca: a.parca + (y.premium.parca ?? 0), kz: a.kz + (y.premium.kozmetik ? 1 : 0) }), { coin: 0, gem: 0, parca: 0, kz: 0 });
      UIManager.metin(this, w / 2, (alt + by) / 2 - 10, t('bp.premiumPitch', { kz: top.kz, coin: top.coin, gem: top.gem, shard: top.parca }), { boyut: 22, renk: '#d7b8ff' }).setWordWrapWidth(w - 100);
    }
    if (d.premium) {
      UIManager.metin(this, w / 2, by, t('iap.premiumOn'), { boyut: 30, kalin: true, renk: '#ffc83d' });
    } else {
      const iap = this.game.services.iap;
      let fiyat = null, mesgul = false;
      const etiket = () => (fiyat ? t('iap.withPrice', { label: t('iap.premium'), price: fiyat }) : t('iap.premium'));
      const pb = UIManager.buton(this, w / 2, by, etiket(), async () => {
        if (mesgul) return;
        mesgul = true;
        pb.etiket.setText(t('settings.processing'));
        const ok = await bp.purchasePremium();
        mesgul = false;
        if (!this.sys.isActive()) return;
        if (!ok) { pb.etiket.setText(etiket()); return bildirim(this, t('shop.failed')); }
        this.cameras.main.flash(300, 255, 220, 120);
        kutlamaPatlat(this, w / 2, by - 200, { adet: 90 });
        this.time.delayedCall(700, () => this.yenidenCiz());
      }, { gen: 600, yuk: 100, boyut: 32 });
      this.tweens.add({ targets: pb, scale: 1.04, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      iap.getLocalizedPrice('battle_pass_premium').then((f) => { fiyat = f; if (pb.active && !mesgul) pb.etiket.setText(etiket()); }).catch(() => {});
    }
  }

  #kutu(yol, x, y, boyut, sev, serit, d, bp) {
    const odul = sev[serit];
    const alindi = d.alinan.includes(`${serit}:${sev.seviye}`);
    const alinabilir = bp.alinabilirMi(sev.seviye, serit);
    const kilitli = serit === 'premium' && !d.premium;
    const ulasti = sev.seviye <= d.seviye;
    const kz = odul.kozmetik ? { id: odul.kozmetik, ...this.mm.kozmetik.tanimlar[odul.kozmetik] } : null;
    const k = this.add.container(0, 0);
    k.add(UIManager.panel(this, x - boyut / 2, y - boyut / 2, boyut, boyut, {
      dolgu: alinabilir ? 0x3a2f12 : serit === 'premium' ? 0x2a1f45 : null,
      kenar: alinabilir ? TEMA.vurgu : alindi ? 0x3bd16f : serit === 'premium' ? 0xc77dff : null,
      kalinlik: alinabilir ? 5 : 2, yaricap: 18 }));
    const satirlar = [];
    if (odul.coin) satirlar.push(['coin', String(odul.coin)]);
    if (odul.gem) satirlar.push(['gem', String(odul.gem)]);
    if (odul.parca) satirlar.push(['parca', String(odul.parca)]);
    if (odul.silahParca) satirlar.push(['kilic', String(odul.silahParca)]);
    if (kz && kz.efsanevi) satirlar.push(['tac', t('bp.legendary')]);
    if (kz && !kz.efsanevi) {
      k.add(this.add.circle(x, y - 18, 30, kz.renk ?? kz.aura, 0.9).setStrokeStyle(3, kz.aura ?? 0xffffff, 0.8));
      k.add(UIManager.sigdir(UIManager.metin(this, x, y + 34, kozmetikAdi(kz), { boyut: 17, kalin: true, renk: '#d7b8ff' }), boyut - 12));
    }
    satirlar.forEach(([tur, yazi], j) => {
      const yy = y + (j - (satirlar.length - 1) / 2) * 36;
      k.add(ikon(this, tur, x - 34, yy, 14));
      k.add(UIManager.sigdir(UIManager.metin(this, x - 14, yy, yazi, { boyut: 22, kalin: true, hiza: 0, renk: tur === 'tac' ? '#ffc83d' : TEMA.metin }), boyut - 60));
    });
    if (alindi) { k.setAlpha(0.55); k.add(UIManager.metin(this, x + boyut / 2 - 18, y - boyut / 2 + 18, '✓', { boyut: 26, kalin: true, renk: '#3bd16f' })); }
    else if (kilitli) { k.setAlpha(0.6); const g = UIManager.kilit(this, 0, 0).setScale(0.45).setPosition(x + boyut / 2 - 20, y - boyut / 2 + 22); k.add(g); }
    else if (!ulasti) k.setAlpha(0.65);
    if (alinabilir) {
      const cip = this.add.container(x, y + boyut / 2 - 4);
      cip.add(this.add.rectangle(0, 0, 76, 28, TEMA.vurgu).setStrokeStyle(2, 0xffffff, 0.8));
      cip.add(UIManager.sigdir(UIManager.metin(this, 0, 0, t('btn.claim'), { boyut: 18, kalin: true, renk: TEMA.vurguMetin }), 70));
      k.add(cip);
      this.tweens.add({ targets: cip, scale: 1.12, duration: 420, yoyo: true, repeat: -1 });
      const z = this.add.zone(x, y, boyut, boyut).setInteractive({ useHandCursor: true });
      z.seviye = sev.seviye; z.serit = serit;
      z.on('pointerup', async () => {
        if (this.surukledi) return;
        const o = bp.claimReward(sev.seviye, serit === 'ucretsiz' ? 'free' : 'premium');
        if (o) { await odulGoster(this, o, t('reward.tierReward', { n: sev.seviye })); this.yenidenCiz(); }
      });
      k.add(z);
    }
    yol.add(k);
  }
}

// ---------------------------------------------------------------- Harita (bölümler + seviye yolu)
const ZORLUK_ANAHTAR = { kolay: 'kolay', orta: 'orta', zor: 'zor', 'çok zor': 'cok_zor', efsanevi: 'efsanevi', kabus: 'kabus', imkansiz: 'imkansiz', final: 'final' };
const bolumAdi = (b) => tAd('chapter', b.no, b.ad);
function yildizSekli(scene, x, y, r, dolu, renk = 0xffc83d) {
  const p = Array.from({ length: 10 }, (_, j) => { const a = -Math.PI / 2 + (j * Math.PI) / 5, rr = j % 2 ? r * 0.42 : r; return { x: Math.cos(a) * rr, y: Math.sin(a) * rr }; });
  return scene.add.graphics({ x, y }).fillStyle(dolu ? renk : 0x2a2c55, 1).fillPoints(p, true).lineStyle(1.5, dolu ? 0xffffff : 0x4a4d7a, dolu ? 0.7 : 1).strokePoints(p, true);
}

class HaritaScene extends MetaSahne {
  constructor() { super(META_SAHNE.HARITA); }

  init(data) { this.veri = data ?? {}; }

  create() {
    this.kur('tab.map', 'harita');
    const { width: w, height: h } = this.scale;
    const hm = this.mm.harita;
    const sira = hm.siradaki();
    const no = this.bolumNo = this.veri.bolum ?? sira?.no ?? 1;
    const bolum = hm.bolum(no);
    this.#bolumKartlari(no);

    // bölüm yıldız ilerlemesi + eşik ödülleri (10 / 30 / 50 / 60)
    const by = UST_YUK + 340, bx = 60, bgen = w - 120;
    const yildiz = hm.bolumYildizi(no), maks = bolum.seviyeler.length * 3;
    yildizSekli(this, bx + 4, by - 30, 13, true);
    UIManager.metin(this, bx + 24, by - 30, `${yildiz}/${maks}`, { boyut: 22, kalin: true, hiza: 0 });
    this.add.rectangle(bx, by, bgen, 12, 0x2a2c55).setOrigin(0, 0.5);
    this.add.rectangle(bx, by, bgen * Math.min(1, yildiz / maks), 12, 0xffc83d).setOrigin(0, 0.5);
    hm.yildizOdulleriDurumu(no).forEach((o) => {
      const x = bx + bgen * (o.esik / maks);
      this.add.circle(x, by, 15, o.ulasildi ? 0xffc83d : 0x34365c).setStrokeStyle(2, 0xffffff, o.ulasildi ? 0.9 : 0.3);
      ikon(this, { kozmetik: 'karakter', silah: 'kilic', parca: 'parca', bolumSonu: 'sandik' }[o.tur], x, by, 8);
      UIManager.metin(this, x, by + 26, String(o.esik), { boyut: 14, kalin: true, renk: o.ulasildi ? '#ffc83d' : TEMA.soluk });
    });

    // 20 seviyelik yol (yılan biçimi: 4 sütun × 5 satır)
    const ust = by + 70, alt = h - SEKME_YUK - 40, satirSay = Math.ceil(bolum.seviyeler.length / 4);
    const satirYuk = Math.min(140, (alt - ust) / satirSay), sx = (w - 200) / 3;
    const tema = hex(bolum.tema?.renk ?? '#4cc9f0');
    const konum = (i) => { const r = Math.floor(i / 4), c = r % 2 ? 3 - (i % 4) : i % 4; return { x: 100 + c * sx, y: ust + satirYuk / 2 + r * satirYuk }; };
    const seviyeler = hm.seviyeler(no);
    const cizgi = this.add.graphics();
    seviyeler.forEach((sv, i) => {
      if (i === 0) return;
      const a = konum(i - 1), b = konum(i);
      cizgi.lineStyle(10, sv.acik ? tema : 0x2a2c55, sv.acik ? 0.8 : 1).lineBetween(a.x, a.y, b.x, b.y);
    });
    this.dugumler = [];
    seviyeler.forEach((sv, i) => {
      const { x, y } = konum(i);
      const boss = sv.boss?.tip === 'final', elit = sv.boss?.tip === 'elit', r = boss ? 44 : elit ? 40 : 34;
      const siradaki = sira && sira.no === no && sira.index === sv.index;
      const k = this.add.container(x, y);
      if (siradaki) {
        const isik = this.add.circle(0, 0, r + 12, 0xffc83d, 0.35).setBlendMode('ADD');
        k.add(isik);
        this.tweens.add({ targets: isik, scale: 1.25, alpha: 0.1, duration: 650, yoyo: true, repeat: -1 });
      }
      k.add(this.add.circle(0, 0, r, sv.yildizSayisi ? tema : sv.acik ? 0x3a2f12 : 0x1c1e38).setStrokeStyle(4, siradaki ? 0xffc83d : sv.acik ? 0xffffff : 0x34365c, sv.acik ? 0.9 : 1));
      if (boss) k.add(ikon(this, 'tac', 0, -6, 18));
      else if (elit) { const ti = ikon(this, 'tac', 0, -6, 14); ti.setTint?.(0xc77dff); k.add(ti); }
      if (sv.acik) k.add(UIManager.metin(this, 0, boss ? 18 : 0, String(sv.index), { boyut: boss ? 20 : 26, kalin: true, renk: sv.yildizSayisi ? '#0a0b18' : TEMA.metin }));
      else k.add(UIManager.kilit(this, 0, 2).setScale(0.55));
      if (sv.acik) for (let j = 0; j < 3; j++) k.add(yildizSekli(this, (j - 1) * 24, r + 16, 10, j < sv.yildizSayisi));
      const z = this.add.zone(0, 0, r * 2 + 16, r * 2 + 16).setInteractive({ useHandCursor: true });
      z.seviye = sv.index;
      z.on('pointerup', () => (sv.acik ? this.#seviyePenceresi(no, sv.index) : bildirim(this, t('map.locked'))));
      k.add(z);
      this.dugumler.push({ index: sv.index, acik: sv.acik, yildiz: sv.yildizSayisi });
    });

    // run sonucu: yıldız ödülleri ve bölüm tamamlandı kutlaması (bir kez)
    const sonuc = this.veri.sonuc;
    if (sonuc) {
      this.sys.settings.data = { bolum: no };
      this.time.delayedCall(450, () => this.#sonucGoster(sonuc));
    }
  }

  #bolumKartlari(secili) {
    const { width: w } = this.scale;
    const hm = this.mm.harita;
    const ust = UST_YUK + 120, gen = 236, yuk = 150, ara = 16;
    const serit = this.add.container(0, 0);
    const maske = this.make.graphics({ add: false }).fillRect(0, ust - 10, w, yuk + 20);
    serit.setMask(maske.createGeometryMask());
    this.bolumKartlari = [];
    hm.bolumler().forEach((b, i) => {
      const x = 30 + i * (gen + ara), sec = b.no === secili;
      const k = this.add.container(x, ust);
      const zemin = this.add.graphics();
      zemin.fillStyle(hex(b.tema.zemin[0]), 1).fillRoundedRect(0, 0, gen, yuk, 20);
      zemin.fillStyle(hex(b.tema.zemin[1]), 1).fillRoundedRect(0, yuk * 0.45, gen, yuk * 0.55, { tl: 0, tr: 0, bl: 20, br: 20 });
      for (let j = 0; j < 6; j++) zemin.fillStyle(hex(b.tema.renk), 0.12 + (j % 3) * 0.05).fillCircle(20 + ((j * 53) % (gen - 30)), 20 + ((j * 37) % (yuk - 30)), 6 + (j % 3) * 5); // tema kabarcıkları
      zemin.lineStyle(sec ? 5 : 2, sec ? 0xffc83d : hex(b.tema.renk), sec ? 1 : 0.6).strokeRoundedRect(0, 0, gen, yuk, 20);
      k.add(zemin);
      k.add(UIManager.metin(this, 16, 24, t('map.chapter', { n: b.no }), { boyut: 18, kalin: true, hiza: 0, renk: '#ffe9a8' }));
      k.add(UIManager.sigdir(UIManager.metin(this, 16, 58, bolumAdi(b), { boyut: 26, kalin: true, hiza: 0 }), gen - 30));
      k.add(UIManager.metin(this, 16, 90, t(`map.diff.${ZORLUK_ANAHTAR[b.zorluk] ?? 'orta'}`), { boyut: 16, hiza: 0, renk: TEMA.soluk }));
      k.add(yildizSekli(this, 26, yuk - 26, 11, true));
      k.add(UIManager.metin(this, 44, yuk - 26, `${b.yildiz}/${b.maksYildiz}`, { boyut: 18, kalin: true, hiza: 0 }));
      if (!b.acik) { k.add(this.add.rectangle(0, 0, gen, yuk, 0x000000, 0.55).setOrigin(0)); k.add(UIManager.kilit(this, 0, 0).setScale(0.7).setPosition(gen - 40, 40)); }
      else if (b.tamam) k.add(UIManager.metin(this, gen - 30, yuk - 26, '✓', { boyut: 28, kalin: true, renk: '#3bd16f' }));
      const z = this.add.zone(gen / 2, yuk / 2, gen, yuk).setInteractive({ useHandCursor: true });
      z.bolum = b.no;
      z.on('pointerup', () => {
        if (this.suruklendi) return;
        if (!b.acik) return bildirim(this, t('map.chapterLocked', { n: b.no - 1 }));
        this.scene.restart({ bolum: b.no });
      });
      k.add(z);
      serit.add(k);
      this.bolumKartlari.push({ no: b.no, acik: b.acik, ad: bolumAdi(b) });
    });
    const toplam = 30 + hm.bolumSayisi() * (gen + ara);
    const sinir = (v) => Phaser.Math.Clamp(v, Math.min(0, w - toplam - 14), 0);
    serit.x = sinir(-(secili - 1) * (gen + ara) + (w - gen) / 2 - 30);
    let basX = null, bas = 0;
    this.input.on('pointerdown', (p) => { if (p.worldY > ust && p.worldY < ust + yuk) { basX = p.worldX; bas = serit.x; this.suruklendi = false; } });
    this.input.on('pointermove', (p) => { if (basX === null || !p.isDown) return; if (Math.abs(p.worldX - basX) > 12) this.suruklendi = true; if (this.suruklendi) serit.x = sinir(bas + p.worldX - basX); });
    this.input.on('pointerup', () => { basX = null; this.time.delayedCall(0, () => { this.suruklendi = false; }); });
  }

  #seviyePenceresi(no, index) {
    const hm = this.mm.harita, sv = hm.seviye(no, index), b = hm.bolum(no), en = hm.yildiz(no, index);
    const { k, ust, alt, w } = pencere(this, { kenar: hex(b.tema.renk), yuk: 640 });
    k.add(UIManager.metin(this, w / 2, ust + 60, t('map.levelTitle', { ch: no, n: index }), { boyut: 40, kalin: true }));
    k.add(UIManager.metin(this, w / 2, ust + 108, bolumAdi(b), { boyut: 24, renk: '#ffe9a8' }));
    const bt = sv.boss;
    k.add(UIManager.sigdir(UIManager.metin(this, w / 2, ust + 150, t(bt?.tip === 'final' ? 'map.bossLevel' : bt?.tip === 'elit' ? 'map.eliteBoss' : 'map.boss', { name: tAd('boss', bt?.id, bt?.ad ?? 'BOSS') }), { boyut: 22, kalin: true, renk: bt?.tip === 'final' ? '#ff9aa2' : bt?.tip === 'elit' ? '#d0a2f7' : TEMA.soluk }), 560));
    const kosullar = [t('map.star1'), t('map.star2', { sn: sv.yildiz.sureSn }), t('map.star3', { n: sv.yildiz.hasar })];
    kosullar.forEach((yazi, i) => {
      const y = ust + 220 + i * 62;
      k.add(yildizSekli(this, w / 2 - 230, y, 18, i < en));
      k.add(UIManager.sigdir(UIManager.metin(this, w / 2 - 200, y, yazi, { boyut: 24, hiza: 0, renk: i < en ? '#ffe9a8' : TEMA.metin }), 440));
    });
    k.add(UIManager.metin(this, w / 2 - 70, ust + 420, t('map.best'), { boyut: 26, kalin: true, renk: '#ffc83d', hiza: 1 }));
    for (let i = 0; i < 3; i++) k.add(yildizSekli(this, w / 2 - 36 + i * 44, ust + 420, 17, i < en));
    k.add(UIManager.buton(this, w / 2, alt - 150, t('btn.play'), () => {
      if (this.mm.silah.sahipOlunanlar().length >= 2) this.scene.start(META_SAHNE.SILAH_SECIMI, { no, index });
      else this.game.services.loop.seviyeVerisiyleBaslat(hm.seviyeVerisi(no, index), { index: no - 1, harita: { no, index } });
    }, { gen: 380, yuk: 96 }));
    k.add(UIManager.buton(this, w / 2, alt - 55, t('btn.back'), () => k.destroy(), { birincil: false, gen: 260, yuk: 64, boyut: 26 }));
    this.seviyePenceresiAcik = { no, index };
  }

  async #sonucGoster(sonuc) {
    for (const o of sonuc.oduller ?? []) {
      if (!this.sys.isActive()) return;
      await odulGoster(this, o.odul, t(o.toplam ? 'map.totalStarReward' : 'map.starReward', { n: o.esik }));
    }
    if (!sonuc.bolumTamamlandi || !this.sys.isActive()) return;
    const hm = this.mm.harita, b = hm.bolum(sonuc.bolum), sonraki = sonuc.sonrakiBolum ? hm.bolum(sonuc.sonrakiBolum) : null;
    await new Promise((coz) => {
      const { k, ust, alt, w } = pencere(this, { kenar: 0xffc83d, yuk: 560 });
      this.cameras.main.flash(400, 255, 230, 160);
      kutlamaPatlat(this, w / 2 - 150, ust + 120, { derinlik: 7100, adet: 80 });
      kutlamaPatlat(this, w / 2 + 150, ust + 120, { derinlik: 7100, adet: 80 });
      this.game.services.audio.olay('level_up');
      const baslik = UIManager.metin(this, w / 2, ust + 90, t('map.chapterDone'), { boyut: 48, kalin: true, renk: '#ffc83d' });
      k.add(baslik);
      this.tweens.add({ targets: baslik, scale: 1.08, duration: 500, yoyo: true, repeat: -1 });
      k.add(UIManager.metin(this, w / 2, ust + 160, `${t('map.chapter', { n: b.no })}: ${bolumAdi(b)}`, { boyut: 28, kalin: true }));
      if (sonraki) k.add(UIManager.sigdir(UIManager.metin(this, w / 2, ust + 260, t('map.nextUnlocked', { name: bolumAdi(sonraki) }), { boyut: 28, kalin: true, renk: hex(sonraki.tema.renk) ? sonraki.tema.renk : '#8be9ff' }), 560));
      k.add(UIManager.buton(this, w / 2, alt - 90, sonraki ? t('map.goNext', { n: sonraki.no }) : t('btn.great'), () => { k.destroy(); coz(); if (sonraki) this.scene.restart({ bolum: sonraki.no }); }, { gen: 420 }));
      this.bolumKutlamasi = true;
    });
  }
}

// ---------------------------------------------------------------- Karakter detay (seviye / yıldız / yetenek ağacı)
const NADIRLIK_RENK = { common: 0x9aa0c8, rare: 0x4cc9f0, epic: 0xc77dff, legendary: 0xffc83d };
const DAL_RENK = { attack: 0xff6b6b, defense: 0x4cc9f0, utility: 0x3bd16f };
const DAL_IKON = { attack: 'kilic', defense: 'ok', utility: 'saat' };

class KarakterScene extends MetaSahne {
  constructor() { super(META_SAHNE.KARAKTER); }

  init(data) { this.kid = data?.id ?? 'savasci'; this.sekme = data?.sekme ?? 'seviye'; }

  create() {
    const cm = this.mm?.karakter ?? m(this).karakter;
    const c = cm.getCharacter(this.kid);
    this.kur(tAd('char', c.id, c.name), 'koleksiyon');
    const { width: w } = this.scale;
    UIManager.buton(this, 84, UST_YUK + 70, '‹', () => this.scene.start(META_SAHNE.KOLEKSIYON), { birincil: false, gen: 84, yuk: 70, boyut: 44 });
    const k = this.mm.koleksiyon, secili = k.secili().karakter === c.id;
    if (secili) UIManager.metin(this, w - 100, UST_YUK + 70, t('col.selected'), { boyut: 22, kalin: true, renk: '#ffc83d' });
    else UIManager.buton(this, w - 104, UST_YUK + 70, t('btn.select'), () => { k.sec(c.id); this.yenidenCiz(); }, { gen: 160, yuk: 62, boyut: 24 });

    // portre + nadirlik + seviye + yıldızlar
    const py = UST_YUK + 225, renk = NADIRLIK_RENK[c.rarity];
    const hale = this.add.circle(w / 2, py, 92, c.stars >= 5 ? 0xffd166 : renk, 0.28).setBlendMode('ADD');
    this.tweens.add({ targets: hale, scale: 1.12, alpha: 0.12, duration: 900, yoyo: true, repeat: -1 });
    this.add.circle(w / 2, py, 78, 0x1c1e38).setStrokeStyle(4, renk, 1);
    const ciz = this.game.services.template.meta?.ikonCiz;
    const img = ciz ? ciz(this, c.id, w / 2, py, 62, true) : UIManager.metin(this, w / 2, py, c.name[0], { boyut: 80, kalin: true });
    if (c.stars >= 5 && img?.setTint) img.setTint(0xffe8a3); // 5. yıldız: özel altın görünüm
    const cip = this.add.container(w / 2, py + 96);
    const cy = UIManager.metin(this, 0, 0, BUYUK(t(`rarity.${c.rarity}`)), { boyut: 16, kalin: true, renk: '#0a0b18' });
    cip.add([this.add.rectangle(0, 0, cy.width + 26, 26, renk), cy]);
    UIManager.metin(this, w / 2 - 130, py + 136, t('char.level', { n: c.level }), { boyut: 26, kalin: true });
    for (let i = 0; i < 5; i++) {
      const s = yildizSekli(this, w / 2 + 20 + i * 40, py + 136, 15, i < c.stars);
      if (i < c.stars) this.tweens.add({ targets: s, scale: 1.15, duration: 700 + i * 80, yoyo: true, repeat: -1 });
    }

    // statlar
    const st = cm.getStats(c.id), MAKS = { can: 450, hasar: 90, hiz: 420 };
    [['char.hp', st.can, MAKS.can, 0x3bd16f], ['char.damage', st.hasar, MAKS.hasar, 0xff6b6b], ['char.speed', st.hiz, MAKS.hiz, 0x4cc9f0]].forEach(([ad, deger, maks, r], i) => {
      const y = py + 190 + i * 40;
      UIManager.metin(this, 60, y, t(ad), { boyut: 22, kalin: true, hiza: 0 });
      this.add.rectangle(210, y, w - 380, 16, 0x2a2c55).setOrigin(0, 0.5);
      this.add.rectangle(210, y, (w - 380) * Math.min(1, deger / maks), 16, r).setOrigin(0, 0.5);
      UIManager.metin(this, w - 60, y, `${ad === 'char.damage' ? '+' : ''}${Math.round(deger * 10) / 10}`, { boyut: 22, kalin: true, hiza: 1 }); // hasar: silaha eklenen düz bonus
    });

    // sekmeler
    const ty = py + 330;
    const sekmeler = [['seviye', 'char.tabLevel'], ['yildiz', 'char.tabStars'], ['yetenek', 'char.tabSkills']];
    if (cm.imza(c.id)) sekmeler.push(['imza', 'char.tabSignature']);
    const sg = (w - 40) / sekmeler.length;
    sekmeler.forEach(([id, ad], i) => {
      UIManager.buton(this, 20 + sg * i + sg / 2, ty, t(ad), () => this.scene.restart({ id: c.id, sekme: id }),
        { birincil: this.sekme === id, gen: sg - 10, yuk: 62, boyut: 22 });
    });
    const icerikY = ty + 60;
    if (this.sekme === 'seviye') this.#seviyeSekmesi(cm, c, icerikY);
    else if (this.sekme === 'yildiz') this.#yildizSekmesi(cm, c, icerikY);
    else if (this.sekme === 'imza') this.#imzaSekmesi(cm, c, icerikY);
    else this.#yetenekSekmesi(cm, c, icerikY);
    this.durum = { id: c.id, sekme: this.sekme, seviye: c.level, yildiz: c.stars, parca: c.starPieces };
  }

  #seviyeSekmesi(cm, c, y0) {
    const { width: w } = this.scale;
    const maks = c.level >= c.maxLevel;
    UIManager.metin(this, w / 2, y0 + 30, maks ? t('char.maxLevel') : t('char.xp', { xp: c.xp, need: c.xpNeeded }), { boyut: 24, kalin: true });
    this.add.rectangle(w / 2, y0 + 66, w - 140, 20, 0x2a2c55);
    this.add.rectangle(70, y0 + 66, (w - 140) * (maks ? 1 : c.xp / c.xpNeeded), 20, 0x8be9ff).setOrigin(0, 0.5);
    [[10, 'char.m10'], [20, 'char.m20'], [30, 'char.m30']].forEach(([sv, ad], i) => {
      const yy = y0 + 125 + i * 46, ok = c.level >= sv;
      UIManager.metin(this, 80, yy, ok ? '✓' : '○', { boyut: 26, kalin: true, renk: ok ? '#3bd16f' : TEMA.soluk });
      UIManager.metin(this, 112, yy, t(ad), { boyut: 22, hiza: 0, renk: ok ? '#ffe9a8' : TEMA.soluk });
    });
    UIManager.metin(this, w / 2, y0 + 285, t('char.pieces', { n: c.starPieces }), { boyut: 22, renk: '#d7b8ff' });
    const bedel = cm.seviyeAtlaMaliyeti(c.id);
    if (bedel !== null) {
      const b = UIManager.buton(this, w / 2, y0 + 360, t('char.levelUpPieces', { n: bedel }), () => {
        const r = cm.levelUpWithPieces(c.id);
        if (!r) return bildirim(this, t('char.notEnough'));
        this.cameras.main.flash(200, 140, 230, 255);
        bildirim(this, t('char.levelUp', { name: tAd('char', c.id, c.name), n: r.simdi }));
        this.yenidenCiz();
      }, { gen: 440, yuk: 84, boyut: 26 });
      b.etiket.setX(16); b.add(ikon(this, 'parca', -190, 0, 14));
      if (c.starPieces < bedel) b.setAlpha(0.5);
    }
  }

  #yildizSekmesi(cm, c, y0) {
    const { width: w } = this.scale;
    for (let i = 0; i < 5; i++) {
      const s = yildizSekli(this, w / 2 + (i - 2) * 96, y0 + 50, 34, i < c.stars);
      if (i < c.stars) this.tweens.add({ targets: s, scale: 1.1, duration: 600 + i * 90, yoyo: true, repeat: -1 });
    }
    UIManager.metin(this, w / 2, y0 + 118, t('char.starBonus'), { boyut: 22, renk: '#ffe9a8' });
    if (c.stars >= 5) { UIManager.metin(this, w / 2, y0 + 210, t('char.maxStars'), { boyut: 32, kalin: true, renk: '#ffc83d' }); return; }
    UIManager.metin(this, w / 2, y0 + 180, t('char.starNeed', { n: c.starPieces, need: c.starPiecesNeeded }), { boyut: 26, kalin: true, renk: '#d7b8ff' });
    this.add.rectangle(w / 2, y0 + 220, w - 160, 20, 0x2a2c55);
    this.add.rectangle(80, y0 + 220, (w - 160) * Math.min(1, c.starPieces / c.starPiecesNeeded), 20, 0xc77dff).setOrigin(0, 0.5);
    const b = UIManager.buton(this, w / 2, y0 + 300, t('char.starUp'), () => {
      const yeni = cm.starUp(c.id);
      if (!yeni) return bildirim(this, t('char.notEnough'));
      this.cameras.main.flash(300, 255, 220, 120);
      kutlamaPatlat(this, w / 2, y0 + 50, { adet: 70 });
      bildirim(this, t('char.starUpDone', { n: yeni }));
      this.time.delayedCall(500, () => this.yenidenCiz());
    }, { gen: 420, yuk: 90 });
    if (c.starPieces < c.starPiecesNeeded) b.setAlpha(0.5);
    else this.tweens.add({ targets: b, scale: 1.05, duration: 500, yoyo: true, repeat: -1 });
    UIManager.metin(this, w / 2, y0 + 380, t('char.star5'), { boyut: 20, renk: TEMA.soluk });
  }

  #yetenekSekmesi(cm, c, y0) {
    const { width: w } = this.scale;
    c.skillTree.forEach((dal, di) => {
      const x = w * (0.2 + di * 0.3), r = DAL_RENK[dal.id];
      UIManager.metin(this, x, y0 + 22, t(`char.branch.${dal.id}`), { boyut: 22, kalin: true, renk: '#' + r.toString(16).padStart(6, '0') });
      const g = this.add.graphics();
      dal.skills.forEach((y, i) => {
        const ara = dal.skills.length > 5 ? 70 : 78, yy = y0 + 82 + i * ara;
        if (i > 0) g.lineStyle(6, y.unlocked ? r : 0x2a2c55, 1).lineBetween(x, yy - ara + 30, x, yy - 30);
        this.gosterilenYetenekler = [...(this.gosterilenYetenekler ?? []), y.id];
        const acilabilir = !y.kilit;
        const kd = this.add.container(x, yy);
        if (acilabilir && !y.unlocked) {
          const isik = this.add.circle(0, 0, 36, r, 0.3).setBlendMode('ADD');
          kd.add(isik);
          this.tweens.add({ targets: isik, scale: 1.2, alpha: 0.08, duration: 700, yoyo: true, repeat: -1 });
        }
        kd.add(this.add.circle(0, 0, 30, y.unlocked ? r : 0x1c1e38).setStrokeStyle(y.ultimate ? 5 : 3, y.ultimate ? 0xffc83d : y.unlocked || acilabilir ? r : 0x34365c, 1));
        if (y.kilit && y.kilit !== 'maks' && !y.unlocked) kd.add(UIManager.kilit(this, 0, 2).setScale(0.45));
        else kd.add(ikon(this, y.ultimate ? 'tac' : DAL_IKON[dal.id], 0, -2, 13));
        kd.add(UIManager.metin(this, 0, 42, `${y.level}/3`, { boyut: 15, kalin: true, renk: y.unlocked ? '#ffe9a8' : TEMA.soluk }));
        const z = this.add.zone(0, 0, 76, 76).setInteractive({ useHandCursor: true });
        z.yetenek = y.id;
        z.on('pointerup', () => this.#yetenekPenceresi(cm, c, y, r));
        kd.add(z);
      });
    });
  }

  // İmza yeteneği: karaktere özel aktif yetenek (15. seviyede açılır, seviye 1-3 bekleme süresini kısaltır)
  #imzaSekmesi(cm, c, y0) {
    const { width: w } = this.scale;
    const im = cm.imza(c.id), renk = hex(im.renk);
    const isik = this.add.circle(w / 2, y0 + 70, 64, renk, im.acik ? 0.3 : 0.08).setBlendMode('ADD');
    if (im.acik) this.tweens.add({ targets: isik, scale: 1.18, alpha: 0.12, duration: 800, yoyo: true, repeat: -1 });
    this.add.circle(w / 2, y0 + 70, 52, 0x0a0b18).setStrokeStyle(5, im.acik ? renk : 0x34365c, 1);
    if (im.acik) UIManager.metin(this, w / 2, y0 + 66, t(`sig.${im.id}.name`).slice(0, 1), { boyut: 52, kalin: true, renk: im.renk });
    else UIManager.kilit(this, w / 2, y0 + 72);
    UIManager.metin(this, w / 2, y0 + 150, t(`sig.${im.id}.name`), { boyut: 34, kalin: true, renk: im.acik ? im.renk : TEMA.metin });
    UIManager.metin(this, w / 2, y0 + 194, t(`sig.${im.id}.desc`, { sure: im.sure }), { boyut: 24, renk: '#ffe9a8' }).setWordWrapWidth(w - 100);
    UIManager.metin(this, w / 2, y0 + 236, t('sig.levels', { a: im.cd[0], b: im.cd[1], c: im.cd[2] }), { boyut: 20, renk: TEMA.soluk });
    for (let i = 0; i < 3; i++) this.add.circle(w / 2 + (i - 1) * 44, y0 + 276, 13, i < im.seviye ? renk : 0x2a2c55).setStrokeStyle(2, 0xffffff, 0.5);
    if (!im.acik) {
      UIManager.metin(this, w / 2, y0 + 330, t('sig.locked'), { boyut: 26, kalin: true, renk: '#ff9aa2' });
      UIManager.metin(this, w / 2, y0 + 368, t('char.level', { n: c.level }) + ` / ${im.gerekliSeviye}`, { boyut: 20, renk: TEMA.soluk });
      return;
    }
    UIManager.metin(this, w / 2, y0 + 316, `${t('char.skillLevel', { n: im.seviye })}  ·  ${t('sig.cooldown', { n: im.bekleme })}`, { boyut: 22, kalin: true });
    if (im.maliyet) {
      const ode = (tur) => {
        if (!cm.imzaYukselt(c.id, tur)) return bildirim(this, t('char.notEnough'));
        this.cameras.main.flash(200, 255, 230, 160);
        kutlamaPatlat(this, w / 2, y0 + 70, { adet: 50 });
        this.yenidenCiz();
      };
      const gb = UIManager.buton(this, w / 2 - 135, y0 + 384, t('char.payGem', { n: im.maliyet.gem }), () => ode('gem'), { gen: 250, yuk: 78, boyut: 24 });
      gb.etiket.setX(16); gb.add(ikon(this, 'gem', -90, 0, 14));
      const pb = UIManager.buton(this, w / 2 + 135, y0 + 384, t('char.payPieces', { n: im.maliyet.parca }), () => ode('parca'), { birincil: false, gen: 250, yuk: 78, boyut: 24 });
      pb.etiket.setX(16); pb.add(ikon(this, 'parca', -96, 0, 13));
      if (this.mm.para.get('gem') < im.maliyet.gem) gb.setAlpha(0.5);
      if (c.starPieces < im.maliyet.parca) pb.setAlpha(0.5);
    } else UIManager.metin(this, w / 2, y0 + 380, t('char.lock.maks'), { boyut: 24, kalin: true, renk: '#3bd16f' });
    UIManager.metin(this, w / 2, y0 + 440, t('sig.howTo'), { boyut: 18, renk: TEMA.soluk });
  }

  #yetenekPenceresi(cm, c, y, renk) {
    const { k, ust, alt, w } = pencere(this, { kenar: renk, yuk: 560 });
    k.add(UIManager.sigdir(UIManager.metin(this, w / 2, ust + 64, t(`skill.${y.id}.name`), { boyut: 38, kalin: true }), 560));
    k.add(UIManager.metin(this, w / 2, ust + 130, t(`skill.${y.id}.desc`), { boyut: 24, renk: '#ffe9a8' }).setWordWrapWidth(540));
    k.add(UIManager.metin(this, w / 2, ust + 200, t('char.skillLevel', { n: y.level }), { boyut: 26, kalin: true }));
    for (let i = 0; i < 3; i++) k.add(this.add.circle(w / 2 + (i - 1) * 40, ust + 244, 12, i < y.level ? renk : 0x2a2c55).setStrokeStyle(2, 0xffffff, 0.5));
    if (y.kilit) {
      k.add(UIManager.metin(this, w / 2, ust + 320, t(`char.lock.${y.kilit}`), { boyut: 24, kalin: true, renk: y.kilit === 'maks' ? '#3bd16f' : '#ff9aa2' }).setWordWrapWidth(540));
    } else {
      const ode = (tur) => {
        const sonuc = cm.unlockSkill(c.id, y.id, tur);
        if (!sonuc) return bildirim(this, t('char.notEnough'));
        k.destroy();
        this.cameras.main.flash(200, 255, 230, 160);
        kutlamaPatlat(this, w / 2, this.scale.height / 2, { adet: 50 });
        this.yenidenCiz();
      };
      const gb = UIManager.buton(this, w / 2 - 135, ust + 340, t('char.payGem', { n: y.maliyet.gem }), () => ode('gem'), { gen: 250, yuk: 84, boyut: 26 });
      gb.etiket.setX(16); gb.add(ikon(this, 'gem', -90, 0, 14));
      const pb = UIManager.buton(this, w / 2 + 135, ust + 340, t('char.payPieces', { n: y.maliyet.parca }), () => ode('parca'), { birincil: false, gen: 250, yuk: 84, boyut: 24 });
      pb.etiket.setX(16); pb.add(ikon(this, 'parca', -96, 0, 13));
      if (this.mm.para.get('gem') < y.maliyet.gem) gb.setAlpha(0.5);
      if (c.starPieces < y.maliyet.parca) pb.setAlpha(0.5);
      k.add([gb, pb]);
    }
    k.add(UIManager.buton(this, w / 2, alt - 70, t('btn.back'), () => k.destroy(), { birincil: false, gen: 260, yuk: 64, boyut: 26 }));
  }
}

// ---------------------------------------------------------------- Silah detay (seviye / evrim / füzyon)
const silahAdi2 = (id, wm) => tAd('weapon', id, wm.tanim(id)?.ad ?? id);
const elmas = (scene, x, y, r, dolu, renk = 0xffc83d) => scene.add.graphics({ x, y }).fillStyle(dolu ? renk : 0x2a2c55, 1)
  .fillPoints([{ x: 0, y: -r }, { x: r * 0.8, y: 0 }, { x: 0, y: r }, { x: -r * 0.8, y: 0 }], true).lineStyle(2, dolu ? 0xffffff : 0x4a4d7a, dolu ? 0.8 : 1)
  .strokePoints([{ x: 0, y: -r }, { x: r * 0.8, y: 0 }, { x: 0, y: r }, { x: -r * 0.8, y: 0 }], true);

class SilahScene extends MetaSahne {
  constructor() { super(META_SAHNE.SILAH); }

  init(data) { this.sid = data?.id ?? 'tabanca'; }

  create() {
    const wm = m(this).silah, w0 = wm.getWeapon(this.sid);
    this.kur(silahAdi2(w0.id, wm), 'koleksiyon');
    const { width: w } = this.scale;
    UIManager.buton(this, 84, UST_YUK + 70, '‹', () => this.scene.start(META_SAHNE.KOLEKSIYON), { birincil: false, gen: 84, yuk: 70, boyut: 44 });
    const st = wm.getStats(w0.id), renk = NADIRLIK_RENK[w0.rarity];
    // görsel: evrime göre renk/ölçek; evrim arttıkça hale güçlenir
    const py = UST_YUK + 200;
    const hale = this.add.circle(w / 2, py, 92, st.gorsel?.renk ?? renk, 0.18 + 0.08 * w0.evolution).setBlendMode('ADD');
    this.tweens.add({ targets: hale, scale: 1.12, alpha: 0.1, duration: 850, yoyo: true, repeat: -1 });
    this.add.circle(w / 2, py, 76, 0x1c1e38).setStrokeStyle(4, renk, 1);
    const ciz = this.game.services.template.meta?.ikonCiz;
    this.gorsel = ciz ? ciz(this, w0.id, w / 2, py, 46, true, st.gorsel) : null;
    const cip = this.add.container(w / 2, py + 94);
    const cy = UIManager.metin(this, 0, 0, BUYUK(t(`rarity.${w0.rarity}`)), { boyut: 16, kalin: true, renk: '#0a0b18' });
    cip.add([this.add.rectangle(0, 0, cy.width + 26, 26, renk), cy]);
    UIManager.metin(this, w / 2, py + 126, t('wpn.levelOf', { n: w0.level }), { boyut: 26, kalin: true });
    this.add.rectangle(w / 2, py + 152, 300, 10, 0x2a2c55);
    this.add.rectangle(w / 2 - 150, py + 152, 300 * (w0.level / 20), 10, 0x8be9ff).setOrigin(0, 0.5);
    UIManager.metin(this, w / 2, py + 176, t(`wdesc.${w0.id}`), { boyut: 19, renk: TEMA.soluk }).setWordWrapWidth(w - 100);
    // evrim göstergesi: 4 yuva (sv 5 / 10 / 15 / 20)
    const ey = py + 222;
    for (let i = 0; i < 4; i++) {
      const x = w / 2 + (i - 1.5) * 96;
      const e = elmas(this, x, ey, 17, i < w0.evolution, st.gorsel?.renk ?? 0xffc83d);
      if (i < w0.evolution) this.tweens.add({ targets: e, scale: 1.15, duration: 600 + i * 90, yoyo: true, repeat: -1 });
      UIManager.metin(this, x, ey + 30, t('hud.lvlShort', { n: (i + 1) * 5 }), { boyut: 14, kalin: true, renk: i < w0.evolution ? '#ffc83d' : TEMA.soluk });
    }
    // statlar
    const MAKS = { hasar: 200, atis: 6, menzil: 800 };
    const atis = st.atisHizi ? Math.round(st.atisHizi * 10) / 10 : null;
    [['wpn.damage', Math.round(st.hasar * 10) / 10, MAKS.hasar, 0xff6b6b, ''], ['wpn.fireRate', atis, MAKS.atis, 0xffc83d, atis ? '/sn' : ''], ['wpn.range', Math.round(st.menzil ?? 0), MAKS.menzil, 0x4cc9f0, '']]
      .forEach(([ad, deger, maks, r, ek], i) => {
        const y = ey + 76 + i * 38;
        UIManager.metin(this, 60, y, t(ad), { boyut: 21, kalin: true, hiza: 0 });
        this.add.rectangle(230, y, w - 400, 14, 0x2a2c55).setOrigin(0, 0.5);
        this.add.rectangle(230, y, (w - 400) * Math.min(1, (deger ?? maks) / maks), 14, r).setOrigin(0, 0.5);
        UIManager.metin(this, w - 60, y, deger === null ? '∞' : `${deger}${ek === '/sn' ? t('wpn.perSec') : ''}`, { boyut: 21, kalin: true, hiza: 1 });
      });
    // özel efekt (açılmış evrimler)
    const efekt = w0.fusion ? t(`wdesc.${w0.id}`) : w0.effects.length ? w0.effects.map((n) => t(`evo.${w0.id}.${n}`)).join(' · ') : t('wpn.noEffect');
    UIManager.sigdir(UIManager.metin(this, w / 2, ey + 192, `${t('wpn.effect')}: ${efekt}`, { boyut: 18, kalin: true, renk: '#d7b8ff' }), w - 80);
    // parça + butonlar
    const by = ey + 232;
    const hedef = w0.canEvolve ? w0.evolveCost : w0.levelUpCost;
    UIManager.metin(this, w / 2, by, t(w0.canEvolve ? 'wpn.piecesEvo' : 'wpn.piecesLevel', { n: w0.pieces, need: hedef }) + (w0.levelUpsAvailable > 1 ? `  ·  ${t('wpn.levelsAvailable', { n: w0.levelUpsAvailable })}` : ''), { boyut: 22, kalin: true, renk: '#ffb3cf' });
    this.add.rectangle(w / 2, by + 32, w - 160, 16, 0x2a2c55);
    this.add.rectangle(80, by + 32, (w - 160) * Math.min(1, w0.pieces / hedef), 16, 0xff6b9d).setOrigin(0, 0.5);
    if (w0.canEvolve) {
      const b = UIManager.buton(this, w / 2, by + 100, t('wpn.evolve', { n: w0.evolveCost }), () => {
        const e = wm.evolve(w0.id);
        if (!e) return bildirim(this, t('char.notEnough'));
        this.#evrimAnimasyonu(w0.id, e);
      }, { gen: 460, yuk: 86 });
      if (w0.pieces < w0.evolveCost) b.setAlpha(0.5); else this.tweens.add({ targets: b, scale: 1.05, duration: 500, yoyo: true, repeat: -1 });
    } else if (w0.canLevelUp) {
      const b = UIManager.buton(this, w / 2, by + 100, t('wpn.levelUp', { n: w0.levelUpCost }), () => {
        if (!wm.levelUp(w0.id)) return bildirim(this, t('char.notEnough'));
        this.cameras.main.flash(180, 140, 230, 255);
        this.yenidenCiz();
      }, { gen: 460, yuk: 86 });
      if (w0.pieces < w0.levelUpCost) b.setAlpha(0.5);
    } else UIManager.metin(this, w / 2, by + 100, t('wpn.maxEvo'), { boyut: 30, kalin: true, renk: '#ffc83d' });
    // evrim önizleme
    if (w0.evolution < 4 && !w0.fusion) {
      const n = w0.evolution + 1;
      UIManager.metin(this, w / 2, by + 166, `${t(`wpn.at${n * 5}`)}: ${t(`evo.${w0.id}.${n}`)}`, { boyut: 22, kalin: true, renk: '#8be9ff' }).setWordWrapWidth(w - 80);
      if (!w0.canEvolve) UIManager.metin(this, w / 2, by + 196, t('wpn.capReached', { n: w0.levelCap }), { boyut: 16, renk: TEMA.soluk });
    }
    // füzyon
    w0.fusions.forEach((f, i) => {
      const fy = by + 246 + i * 90;
      UIManager.panel(this, 40, fy - 36, w - 80, 76, { dolgu: 0x221a3d, kenar: 0xc77dff, kalinlik: 2, yaricap: 18 });
      UIManager.sigdir(UIManager.metin(this, 64, fy - 12, `${t('wpn.fusion')}: ${silahAdi2(f.a, wm)} + ${silahAdi2(f.b, wm)} = ${silahAdi2(f.sonuc, wm)}`, { boyut: 18, kalin: true, hiza: 0, renk: '#d7b8ff' }), w - 330);
      UIManager.sigdir(UIManager.metin(this, 64, fy + 16, f.owned ? t('wpn.owned') : t('fusion.req', { a: silahAdi2(f.a, wm), b: silahAdi2(f.b, wm), lvl: 10, evo: 2, parca: 50, gem: 20 }), { boyut: 15, hiza: 0, renk: f.owned ? '#3bd16f' : TEMA.soluk }), w - 330);
      if (!f.owned) {
        const d = wm.fuzyonDurumu(f.a, f.b);
        const b = UIManager.buton(this, w - 140, fy, t('wpn.fuse'), async () => {
          const sonuc = wm.fuse(f.a, f.b);
          if (!sonuc) return bildirim(this, t('char.notEnough'));
          this.cameras.main.flash(400, 200, 140, 255);
          kutlamaPatlat(this, w / 2, fy, { adet: 90 });
          await odulGoster(this, { silah: silahAdi2(sonuc, wm), silahId: sonuc }, t('wpn.fusion'));
          this.yenidenCiz();
        }, { gen: 170, yuk: 58, boyut: 22 });
        if (!d.olur) b.setAlpha(0.45);
      }
    });
    this.durum = { id: w0.id, seviye: w0.level, evrim: w0.evolution, parca: w0.pieces, gorselRenk: st.gorsel?.renk ?? null, gorselOlcek: st.gorsel?.olcek ?? 1, hasar: st.hasar, efekt };
  }

  // Evrim animasyonu: beyaz parlama + partikül + "YENİ EVRİM" penceresi; yeni görsel 1 sn büyük, sonra normale döner
  #evrimAnimasyonu(id, evrim) {
    const { width: w, height: h } = this.scale;
    const wm = this.mm.silah, st = wm.getStats(id), ciz = this.game.services.template.meta?.ikonCiz;
    const k = this.add.container(0, 0).setDepth(7000);
    k.add(this.add.rectangle(0, 0, w, h, 0x000000, 0.85).setOrigin(0).setInteractive());
    const isik = this.add.circle(w / 2, h / 2 - 60, 150, st.gorsel?.renk ?? 0xffffff, 0.5).setBlendMode('ADD');
    k.add(isik);
    this.tweens.add({ targets: isik, scale: 1.4, alpha: 0.15, duration: 700, yoyo: true, repeat: -1 });
    const img = ciz ? ciz(this, id, w / 2, h / 2 - 60, 60, true, st.gorsel) : null;
    if (img) {
      k.add(img);
      const normal = img.scale;
      img.setTintFill(0xffffff).setScale(normal * 2.2);                       // beyaz parlama, büyük
      this.time.delayedCall(220, () => (st.gorsel?.renk ? img.setTint(st.gorsel.renk) : img.clearTint()));
      this.tweens.add({ targets: img, scale: normal * 1.2, delay: 1000, duration: 350, ease: 'Back.In' }); // 1 sn sonra normale
    }
    this.cameras.main.flash(400, 255, 255, 255);
    kutlamaPatlat(this, w / 2, h / 2 - 60, { derinlik: 7100, adet: 110 });
    this.game.services.audio.olay('level_up');
    k.add(UIManager.metin(this, w / 2, h / 2 + 110, t('wpn.newEvo', { name: t(`evo.${id}.${evrim}`) }), { boyut: 32, kalin: true, renk: '#ffc83d' }).setWordWrapWidth(w - 80));
    k.add(UIManager.metin(this, w / 2, h / 2 + 160, `${silahAdi2(id, wm)} · ${t('wpn.evolved', { n: evrim })}`, { boyut: 22, renk: TEMA.soluk }));
    k.add(UIManager.buton(this, w / 2, h / 2 + 250, t('btn.great'), () => { k.destroy(); this.yenidenCiz(); }, { gen: 320 }));
    this.evrimAnim = { id, evrim, metin: t('wpn.newEvo', { name: t(`evo.${id}.${evrim}`) }) };
  }
}

// ---------------------------------------------------------------- Silah seçimi (run öncesi: ana + ikincil)
class SilahSecimiScene extends MetaSahne {
  constructor() { super(META_SAHNE.SILAH_SECIMI); }

  init(data) { this.hedef = data ?? {}; this.secim = null; this.slot = data?.slot ?? 'ana'; }

  create() {
    const wm = m(this).silah;
    this.kur('wpn.select.title', 'harita');
    const { width: w, height: h } = this.scale;
    this.secim ??= { ...wm.donanim(), ...(this.hedef.secim ?? {}) };
    if (this.mm.karakter.getCharacter(this.mm.karakter.seciliId()).level < 10) this.secim.ikincil = null; // ikincil slot Sv 10'da
    const { no, index } = this.hedef;
    if (no) UIManager.metin(this, w / 2, UST_YUK + 126, t('map.levelTitle', { ch: no, n: index }), { boyut: 24, renk: '#ffe9a8' });
    UIManager.buton(this, 84, UST_YUK + 70, '‹', () => this.scene.start(META_SAHNE.HARITA, { bolum: no }), { birincil: false, gen: 84, yuk: 70, boyut: 44 });
    const karSv = this.mm.karakter.getCharacter(this.mm.karakter.seciliId()).level;
    // iki slot
    const sy = UST_YUK + 250, sg = (w - 100) / 2;
    [['ana', 'wpn.select.main'], ['ikincil', 'wpn.select.secondary']].forEach(([slot, ad], i) => {
      const x = 40 + i * (sg + 20), id = this.secim[slot], aktif = this.slot === slot;
      UIManager.panel(this, x, sy - 80, sg, 160, { kenar: aktif ? TEMA.vurgu : TEMA.panelKenar, kalinlik: aktif ? 5 : 2, yaricap: 22 });
      UIManager.metin(this, x + sg / 2, sy - 56, t(ad), { boyut: 20, kalin: true, renk: aktif ? '#ffc83d' : TEMA.soluk });
      if (id) {
        const ciz = this.game.services.template.meta?.ikonCiz;
        if (ciz) ciz(this, id, x + 56, sy + 10, 30, true, wm.getStats(id).gorsel);
        UIManager.sigdir(UIManager.metin(this, x + 100, sy, silahAdi2(id, wm), { boyut: 22, kalin: true, hiza: 0 }), sg - 116);
        const ww = wm.getWeapon(id);
        UIManager.metin(this, x + 100, sy + 30, `${t('hud.lvlShort', { n: ww.level })}${ww.evolution ? ' · ' + '◆'.repeat(ww.evolution) : ''}`, { boyut: 18, hiza: 0, renk: '#ffc83d' });
      } else UIManager.metin(this, x + sg / 2, sy + 12, t('wpn.select.none'), { boyut: 22, renk: TEMA.soluk });
      const kilitli = slot === 'ikincil' && karSv < 10;
      if (kilitli) { this.add.rectangle(x + sg / 2, sy, sg, 160, 0x000000, 0.55); UIManager.kilit(this, 0, 0).setScale(0.6).setPosition(x + sg / 2, sy + 4); }
      if (slot === 'ikincil') UIManager.sigdir(UIManager.metin(this, x + sg / 2, sy + 62, t(kilitli ? 'wpn.select.locked' : 'wpn.select.secondaryReady'), { boyut: 15, kalin: kilitli, renk: kilitli ? '#ff9aa2' : '#3bd16f' }), sg - 20);
      const z = this.add.zone(x + sg / 2, sy, sg, 160).setInteractive({ useHandCursor: true });
      z.slot = slot;
      z.on('pointerup', () => {
        if (kilitli) return bildirim(this, t('wpn.select.locked'));
        if (slot === 'ikincil' && this.slot === 'ikincil' && this.secim.ikincil) this.secim.ikincil = null; // ikinci dokunuş boşaltır
        this.slot = slot;
        this.scene.restart({ ...this.hedef, secim: this.secim, slot });
      });
    });
    UIManager.metin(this, w / 2, sy + 112, t('wpn.select.hint'), { boyut: 18, renk: TEMA.soluk });
    // sahip olunan silahlar
    const liste = wm.sahipOlunanlar(), SUT = liste.length > 9 ? 5 : 3, kg = (w - 80 - (SUT - 1) * 12) / SUT, kh = SUT > 3 ? 124 : 146, kucuk = SUT > 3;
    this.kartlar = [];
    liste.forEach((id, i) => {
      const x = 40 + (i % SUT) * (kg + 12), y = sy + 150 + Math.floor(i / SUT) * (kh + 10);
      const ww = wm.getWeapon(id), secili = [this.secim.ana, this.secim.ikincil].includes(id);
      UIManager.panel(this, x, y, kg, kh, { kenar: secili ? TEMA.vurgu : NADIRLIK_RENK[ww.rarity], kalinlik: secili ? 5 : 2, yaricap: 18 });
      const ciz = this.game.services.template.meta?.ikonCiz;
      if (ciz) ciz(this, id, x + kg / 2, y + (kucuk ? 36 : 44), kucuk ? 22 : 28, true, wm.getStats(id).gorsel);
      UIManager.sigdir(UIManager.metin(this, x + kg / 2, y + (kucuk ? 74 : 90), silahAdi2(id, wm), { boyut: kucuk ? 14 : 18, kalin: true }), kg - 12);
      const sst = wm.getStats(id, { karakterBonus: 0 });
      UIManager.metin(this, x + kg / 2, y + (kucuk ? 92 : 110), `${t('hud.lvlShort', { n: ww.level })}${ww.evolution ? ' · ' + '◆'.repeat(ww.evolution) : ''}`, { boyut: kucuk ? 12 : 15, renk: '#ffc83d' });
      UIManager.sigdir(UIManager.metin(this, x + kg / 2, y + (kucuk ? 109 : 128), `${t('wpn.damage')} ${Math.round(sst.hasar)}${sst.atisHizi ? ` · ${Math.round(sst.atisHizi * 10) / 10}${t('wpn.perSec')}` : ''}`, { boyut: kucuk ? 11 : 13, renk: TEMA.soluk }), kg - 10);
      const z = this.add.zone(x + kg / 2, y + kh / 2, kg, kh).setInteractive({ useHandCursor: true });
      z.silahId = id;
      z.on('pointerup', () => {
        const diger = this.slot === 'ana' ? 'ikincil' : 'ana';
        if (this.secim[diger] === id) this.secim[diger] = this.secim[this.slot]; // yer değiştir
        this.secim[this.slot] = id;
        if (!this.secim.ana) this.secim.ana = id;
        const sonraki = this.slot === 'ana' && karSv >= 10 ? 'ikincil' : this.slot;
        this.scene.restart({ ...this.hedef, secim: this.secim, slot: sonraki });
      });
      this.kartlar.push(id);
    });
    // başla
    UIManager.buton(this, w / 2, h - SEKME_YUK - 80, t('wpn.select.start'), () => {
      wm.donanimAyarla(this.secim.ana, karSv >= 10 ? this.secim.ikincil : null);
      const rc = ftueAl(this.game.services)?.runCount() ?? 0;
      [['ana', this.secim.ana], ['ikincil', karSv >= 10 ? this.secim.ikincil : null]].forEach(([slot, id]) => {
        if (id) this.game.services.analytics.olay('weapon_selected', { weapon_id: id, slot, run_count: rc });
      });
      const hm = this.mm.harita, hedef = no ? { no, index } : hm.siradaki(); // menüden geldiyse sıradaki seviye
      this.game.services.loop.seviyeVerisiyleBaslat(hm.seviyeVerisi(hedef.no, hedef.index), { index: hedef.no - 1, harita: hedef });
    }, { gen: 420, yuk: 96 });
    this.durum = { ...this.secim, slot: this.slot, kartlar: this.kartlar, karSv };
  }
}

// ---------------------------------------------------------------- Gem Al (mağaza)
class GemShopScene extends MetaSahne {
  constructor() { super(META_SAHNE.GEMSHOP); }

  init(data) { this.geri = data?.geri ?? META_SAHNE.KOLEKSIYON; }

  create() {
    this.kur('gem_shop_title', 'gemshop');
    const R = { ...this.mm.icerik.magazaRenk };
    this.cameras.main.setBackgroundColor(R.zemin);
    const { width: w } = this.scale;
    const srv = this.game.services, gs = this.mm.gemShop;
    UIManager.buton(this, 84, UST_YUK + 70, '‹', () => this.scene.start(this.geri, this.geri === SAHNE.AYARLAR ? { geri: SAHNE.MENU } : undefined),
      { birincil: false, gen: 84, yuk: 70, boyut: 44 });

    // bakiye: büyük, parlayan
    UIManager.metin(this, w / 2, UST_YUK + 136, t('shop.balance'), { boyut: 22, renk: TEMA.soluk });
    const parilti = this.add.circle(w / 2 - 70, UST_YUK + 196, 44, hex(R.kenar), 0.25).setBlendMode('ADD');
    this.tweens.add({ targets: parilti, scale: 1.35, alpha: 0.05, duration: 900, yoyo: true, repeat: -1 });
    ikon(this, 'gem', w / 2 - 70, UST_YUK + 196, 30);
    const bakiye = UIManager.metin(this, w / 2 - 30, UST_YUK + 196, String(this.mm.para.get('gem')), { boyut: 58, kalin: true, hiza: 0, renk: R.fiyat });
    this.bakiye = bakiye;
    const birak = this.mm.para.dinle(() => bakiye.setText(String(this.mm.para.get('gem'))));
    this.events.once('shutdown', birak);

    // 2x3 ızgara: 5 gem paketi + (72 saat içindeyse) başlangıç paketi ya da geri yükleme
    const bosluk = 20, gen = (w - 80 - bosluk) / 2, yuk = 226, ust = UST_YUK + 262;
    const hucre = (i) => ({ x: 40 + gen / 2 + (i % 2) * (gen + bosluk), y: ust + yuk / 2 + Math.floor(i / 2) * (yuk + bosluk) });
    gs.paketler().forEach((p, i) => this.#paketKarti(p, i, hucre(i), gen, yuk, R));
    const { x, y } = hucre(5);
    if (this.mm.starter.gorunurMu()) this.#starterKarti(x, y, gen, yuk, R);
    else this.#geriYukleKarti(x, y, gen, yuk, R);
    srv.analytics.olay('gem_shop_opened', { kaynak: this.geri });
  }

  #cam(x, y, gen, yuk, kenar, kalinlik = 3) {
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 0.06).fillRoundedRect(x - gen / 2, y - yuk / 2, gen, yuk, 22);
    g.fillStyle(0xffffff, 0.05).fillRoundedRect(x - gen / 2 + 6, y - yuk / 2 + 6, gen - 12, yuk * 0.42, 18); // cam parıltısı
    g.lineStyle(kalinlik + 6, kenar, 0.15).strokeRoundedRect(x - gen / 2, y - yuk / 2, gen, yuk, 22);
    g.lineStyle(kalinlik, kenar, 1).strokeRoundedRect(x - gen / 2, y - yuk / 2, gen, yuk, 22);
    return g;
  }

  #rozet(x, y, yazi, renk, metinRenk = '#0A1929') {
    const k = this.add.container(x, y);
    const yz = UIManager.metin(this, 0, 0, yazi, { boyut: 18, kalin: true, renk: metinRenk });
    k.add(this.add.rectangle(0, 0, Math.min(yz.width + 28, 240), 32, renk).setStrokeStyle(2, 0xffffff, 0.7));
    k.add(UIManager.sigdir(yz, 220));
    return k;
  }

  #paketKarti(p, i, { x, y }, gen, yuk, R) {
    const srv = this.game.services;
    const kenar = p.rozet === 'bestValue' ? hex(R.altin) : hex(R.kenar);
    const kart = this.add.container(0, 0);
    kart.add(this.#cam(x, y, gen, yuk, kenar, p.rozet ? 5 : 3));
    // paket büyüdükçe daha çok gem
    const adet = i + 1;
    for (let j = 0; j < adet; j++) kart.add(ikon(this, 'gem', x + (j - (adet - 1) / 2) * 30, y - 72 + (j % 2) * 8, 18));
    kart.add(UIManager.metin(this, x, y - 24, String(p.toplam), { boyut: 42, kalin: true, renk: R.fiyat }));
    if (p.bonus) kart.add(this.#rozet(x, y + 14, t('shop.bonus', { n: p.bonus }), hex(R.bonus), '#ffffff'));
    const fiyatYazi = UIManager.metin(this, x, y + yuk / 2 - 26, '…', { boyut: 26, kalin: true, renk: R.fiyat });
    kart.add(UIManager.sigdir(fiyatYazi, gen - 20));
    srv.iap.getLocalizedPrice(p.id).then((f) => { if (fiyatYazi.active && fiyatYazi.text === '…') fiyatYazi.setText(f); }).catch(() => {});
    // değer karşılaştırması: 100'lük paketin birim fiyatıyla "ayrı ayrı" tutar (üstü çizili) → "Şimdi: fiyat"
    this.mm.gemShop.degerKarsilastirma(p.id).then((dk) => {
      if (!dk || !fiyatYazi.active) return;
      fiyatYazi.setText(t('shop.now', { price: dk.simdi }));
      const etiket = UIManager.metin(this, 0, y + 50, t('shop.separately'), { boyut: 18, renk: '#9fb3c8' });
      const tutar = UIManager.metin(this, 0, y + 50, dk.ayriAyri, { boyut: 18, kalin: true, renk: '#9fb3c8' });
      const top = etiket.width + 6 + tutar.width;
      etiket.setOrigin(0, 0.5).setX(x - top / 2);
      tutar.setOrigin(0, 0.5).setX(x - top / 2 + etiket.width + 6);
      const cizgi = this.add.rectangle(tutar.x - 2, y + 50, tutar.width + 4, 2, hex(R.bonus)).setOrigin(0, 0.5); // üstü çizili
      kart.add([etiket, tutar, cizgi]);
      kart.ayriAyri = dk.ayriAyri;
    }).catch(() => {});
    if (p.rozet) {
      const r = this.#rozet(x, y - yuk / 2, t(p.rozet === 'popular' ? 'shop.popular' : 'shop.bestValue'), p.rozet === 'popular' ? hex(R.kenar) : hex(R.altin));
      kart.add(r);
      this.tweens.add({ targets: r, scale: 1.08, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      if (p.rozet === 'popular') {
        const isik = this.add.rectangle(x, y, gen, yuk, hex(R.kenar), 0.07).setBlendMode('ADD');
        kart.add(isik);
        this.tweens.add({ targets: isik, alpha: 0.01, duration: 800, yoyo: true, repeat: -1 });
      }
    }
    const z = this.add.zone(x, y, gen, yuk).setInteractive({ useHandCursor: true });
    z.paket = p.id;
    z.on('pointerdown', () => { kart.setScale(0.98); srv.audio.olay('button_click'); });
    z.on('pointerout', () => kart.setScale(1));
    z.on('pointerup', () => { kart.setScale(1); this.#satinAl(p, x, y); });
    kart.add(z);
  }

  async #satinAl(p, x, y) {
    if (this.mesgul) return;
    this.mesgul = true;
    const bitir = this.#isleniyor();
    const s = await this.mm.gemShop.purchaseGems(p.id);
    bitir();
    this.mesgul = false;
    if (!this.sys.isActive()) return;
    if (s.basarili) {
      kutlamaPatlat(this, x, y, { adet: 80 });
      this.cameras.main.flash(200, 0, 229, 204);
      await odulGoster(this, { gem: s.gem }, t('shop.added', { n: s.gem }));
    } else {
      bildirim(this, `${t('shop.failed')}${s.sebep ? ` · ${t(`shop.reason.${s.sebep}`)}` : ''}`);
    }
  }

  #isleniyor() {
    const { width: w, height: h } = this.scale;
    const k = this.add.container(0, 0).setDepth(6500);
    k.add(this.add.rectangle(0, 0, w, h, 0x000000, 0.6).setOrigin(0).setInteractive());
    const halka = this.add.arc(w / 2, h / 2 - 30, 40, 0, 270, false).setStrokeStyle(8, 0x00e5cc).setFillStyle();
    k.add(halka);
    this.tweens.add({ targets: halka, angle: 360, duration: 800, repeat: -1 });
    k.add(UIManager.metin(this, w / 2, h / 2 + 50, t('settings.processing'), { boyut: 30, kalin: true }));
    return () => k.destroy();
  }

  #starterKarti(x, y, gen, yuk, R) {
    const sp = this.mm.starter, srv = this.game.services;
    const kart = this.add.container(0, 0);
    kart.add(this.#cam(x, y, gen, yuk, 0xf72585, 4));
    kart.add(ikon(this, 'sandik', x, y - 52, 34));
    kart.add(UIManager.sigdir(UIManager.metin(this, x, y + 4, t('iap.starterPack'), { boyut: 26, kalin: true, renk: R.fiyat }), gen - 24));
    const sayac = UIManager.metin(this, x, y + 38, '', { boyut: 17, kalin: true, renk: '#ff9aa2' });
    kart.add(UIManager.sigdir(sayac, gen - 20));
    const guncelle = () => sayac.setText(t('starter.oneTime', { time: sureMetniUzun(sp.kalanMs()) }));
    guncelle();
    this.time.addEvent({ delay: 1000, loop: true, callback: guncelle });
    const fiyatYazi = UIManager.metin(this, x, y + yuk / 2 - 30, '…', { boyut: 28, kalin: true, renk: R.fiyat });
    kart.add(fiyatYazi);
    srv.iap.getLocalizedPrice('starter_pack').then((f) => { if (fiyatYazi.active) fiyatYazi.setText(f); }).catch(() => {});
    const z = this.add.zone(x, y, gen, yuk).setInteractive({ useHandCursor: true });
    z.on('pointerup', async () => { await starterPaketPenceresi(this); if (this.sys.isActive()) this.yenidenCiz(); });
    kart.add(z);
  }

  #geriYukleKarti(x, y, gen, yuk, R) {
    const iap = this.game.services.iap;
    this.#cam(x, y, gen, yuk, hex(R.kenar), 2).setAlpha(0.7);
    ikon(this, 'ok', x, y - 40, 26);
    UIManager.sigdir(UIManager.metin(this, x, y + 30, t('settings.restore'), { boyut: 22, kalin: true, renk: R.fiyat }).setWordWrapWidth(gen - 30), gen - 20);
    this.add.zone(x, y, gen, yuk).setInteractive({ useHandCursor: true }).on('pointerup', async () => {
      const bitir = this.#isleniyor();
      const sahip = await iap.restore();
      bitir();
      if (this.sys.isActive()) bildirim(this, t(sahip.length ? 'settings.restored' : 'settings.nothingToRestore'));
    });
  }
}

// ---------------------------------------------------------------- Görevler (günlük) ve Haftalık meydan okuma
function gorevCiz(scene, periyot) {
  const { width: w } = scene.scale;
  const mm = m(scene);
  const d = mm.gorev.durum(periyot);
  const saat = Math.floor(d.sifirlanmaMs / 3600000), dk = Math.floor((d.sifirlanmaMs % 3600000) / 60000);
  UIManager.metin(scene, w / 2, UST_YUK + 128, t('quests.resetIn', { time: saat > 24 ? t('time.dhm', { d: Math.floor(saat / 24), h: saat % 24, m: dk }) : t('time.hm', { h: saat % 24, m: dk }) }), { boyut: 24, renk: TEMA.soluk });
  d.liste.forEach((g, i) => {
    const y = UST_YUK + 250 + i * 200;
    UIManager.panel(scene, 40, y - 80, w - 80, 160, { kenar: g.tamam && !g.alindi ? TEMA.vurgu : g.alindi ? 0x3bd16f : null, kalinlik: g.tamam && !g.alindi ? 5 : 3, yaricap: 26 });
    UIManager.metin(scene, 76, y - 38, tAd('quest', g.id, g.ad), { boyut: 32, kalin: true, hiza: 0 });
    scene.add.rectangle(76, y + 14, 330, 20, 0x34365c).setOrigin(0, 0.5);
    scene.add.rectangle(76, y + 14, 330 * (g.ilerleme / g.hedef), 20, g.tamam ? 0x3bd16f : TEMA.vurgu).setOrigin(0, 0.5);
    UIManager.metin(scene, 76 + 345, y + 14, `${g.ilerleme}/${g.hedef}`, { boyut: 22, hiza: 0 });
    UIManager.metin(scene, 76, y + 52, odulMetni(g.odul), { boyut: 22, renk: '#ffe9a8', hiza: 0 });
    if (g.alindi) UIManager.metin(scene, w - 130, y, t('streak.claimedTag'), { boyut: 24, kalin: true, renk: '#3bd16f' });
    else if (g.tamam) {
      UIManager.buton(scene, w - 140, y, t('btn.claim'), async () => {
        const o = mm.gorev.odulAl(periyot, g.id);
        if (o) { await odulGoster(scene, o, t('reward.questDone')); scene.yenidenCiz(); }
      }, { gen: 150, yuk: 80, boyut: 30 });
    }
  });
  const by = UST_YUK + 250 + d.liste.length * 200 + 20;
  UIManager.panel(scene, 40, by - 60, w - 80, 120, { dolgu: 0x2a2140, kenar: d.bonusAlinabilir ? TEMA.vurgu : TEMA.panelKenar, kalinlik: d.bonusAlinabilir ? 5 : 3, yaricap: 26 });
  UIManager.metin(scene, 76, by - 16, t('quests.completeAll'), { boyut: 28, kalin: true, hiza: 0 });
  UIManager.metin(scene, 76, by + 24, t('quests.bonus', { reward: odulMetni(d.bonus) }), { boyut: 24, renk: '#8be9ff', hiza: 0 });
  if (d.bonusAlindi) UIManager.metin(scene, w - 130, by, t('streak.claimedTag'), { boyut: 24, kalin: true, renk: '#3bd16f' });
  else if (d.bonusAlinabilir) {
    UIManager.buton(scene, w - 140, by, t('btn.claim'), async () => {
      const o = mm.gorev.bonusAl(periyot);
      if (o) { await odulGoster(scene, o, t('reward.dailyBonus')); scene.yenidenCiz(); }
    }, { gen: 150, yuk: 80, boyut: 30 });
  }
}

// Günlük görevler (DailyQuestManager): 3 kart, ilerleme çubuğu, parlayan "AL", tümü bitince bonus bandı
class GorevlerScene extends MetaSahne {
  constructor() { super(META_SAHNE.GOREVLER); }

  create() {
    this.kur('quests.title', 'gorevler');
    const { width: w } = this.scale;
    const dq = this.mm.gunlukGorev;
    const gorevler = dq.getTodaysQuests();
    const kalan = dq.yenilenmeyeKalanMs();
    UIManager.metin(this, w / 2, UST_YUK + 128, t('quests.newIn', { time: t('time.hm', { h: Math.floor(kalan / 3600000), m: Math.floor((kalan % 3600000) / 60000) }) }), { boyut: 24, renk: TEMA.soluk });

    let y0 = UST_YUK + 190;
    if (dq.bonusAlinabilir() || dq.bonusAlindiMi() || gorevler.every((g) => g.completed)) {
      // üst bant: Günlük Bonus Hazır!
      const hazir = dq.bonusAlinabilir();
      const bant = UIManager.panel(this, 40, y0, w - 80, 110, { dolgu: hazir ? 0x3a2f12 : 0x1f3a2c, kenar: hazir ? TEMA.vurgu : 0x3bd16f, kalinlik: 5, yaricap: 24 });
      if (hazir) this.tweens.add({ targets: bant, alpha: 0.7, duration: 500, yoyo: true, repeat: -1 });
      UIManager.metin(this, 76, y0 + 36, t(hazir ? 'quests.bonusReady' : dq.bonusAlindiMi() ? 'quests.bonusClaimed' : 'quests.claimFirst'), { boyut: 30, kalin: true, hiza: 0, renk: hazir ? '#ffc83d' : '#3bd16f' });
      ikon(this, 'gem', 92, y0 + 78, 13);
      UIManager.metin(this, 112, y0 + 78, `+${dq.bonus.gem}`, { boyut: 24, kalin: true, hiza: 0 });
      if (hazir) {
        UIManager.buton(this, w - 140, y0 + 55, t('btn.claim'), async () => { const o = dq.claimBonus(); if (o) { await odulGoster(this, o, t('reward.dailyBonus')); this.yenidenCiz(); } }, { gen: 150, yuk: 80, boyut: 32 });
      }
      y0 += 140;
    }

    gorevler.forEach((g, i) => {
      const y = y0 + 90 + i * 210;
      const alinabilir = g.completed && !g.claimed;
      const kart = UIManager.panel(this, 40, y - 90, w - 80, 180, { kenar: alinabilir ? TEMA.vurgu : g.claimed ? 0x3bd16f : null, kalinlik: alinabilir ? 5 : 3, yaricap: 26 });
      if (alinabilir) this.tweens.add({ targets: kart, alpha: 0.75, duration: 450, yoyo: true, repeat: -1 });
      // ikon kutusu
      UIManager.panel(this, 60, y - 60, 100, 100, { dolgu: 0x2a2c55, kenar: TEMA.panelKenar, kalinlik: 2, yaricap: 20 });
      ikon(this, g.icon ?? 'oyna', 110, y - 10, 26);
      UIManager.sigdir(UIManager.metin(this, 180, y - 48, tAd('quest', g.id, g.name), { boyut: 30, kalin: true, hiza: 0 }), w - 400);
      // ilerleme çubuğu "2/3"
      const cubukGen = 300;
      this.add.rectangle(180, y + 4, cubukGen, 22, 0x34365c).setOrigin(0, 0.5);
      this.add.rectangle(180, y + 4, cubukGen * Math.min(1, g.progress / g.target), 22, g.completed ? 0x3bd16f : TEMA.vurgu).setOrigin(0, 0.5);
      UIManager.metin(this, 180 + cubukGen / 2, y + 4, `${g.progress}/${g.target}${g.birim ? ' ' + t('quests.unitMin') : ''}`, { boyut: 18, kalin: true });
      // ödül
      const odulTur = g.reward.gem ? 'gem' : 'coin';
      ikon(this, odulTur, 196, y + 50, 13);
      UIManager.metin(this, 216, y + 50, `+${g.reward[odulTur]}`, { boyut: 24, kalin: true, hiza: 0, renk: '#ffe9a8' });
      if (g.claimed) UIManager.metin(this, w - 120, y, t('streak.claimedTag'), { boyut: 24, kalin: true, renk: '#3bd16f' });
      else if (alinabilir) {
        const b = UIManager.buton(this, w - 125, y + 10, t('btn.claim'), async () => {
          const o = dq.claimReward(g.id);
          if (o) { await odulGoster(this, o, t('reward.questDone')); this.yenidenCiz(); }
        }, { gen: 140, yuk: 84, boyut: 34 });
        this.tweens.add({ targets: b, scale: 1.08, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      }
    });
  }
}

// Haftalık meydan okuma (WeeklyChallengeManager): büyük ilerleme, kalan gün, ödül + kozmetik önizleme
class HaftalikScene extends MetaSahne {
  constructor() { super(META_SAHNE.HAFTALIK); }

  create() {
    this.kur('challenge.title', 'haftalik');
    const { width: w } = this.scale;
    const mc = this.mm.meydan;
    const d = mc.durum();
    const kalanYazi = d.kalanGun > 1 ? t('challenge.daysLeft', { n: d.kalanGun }) : t('challenge.hoursLeft', { n: Math.max(1, Math.floor(d.kalanMs / 3600000)) });
    UIManager.metin(this, w / 2, UST_YUK + 128, kalanYazi, { boyut: 28, kalin: true, renk: d.kalanGun > 1 ? '#ffe9a8' : '#ff6b6b' });

    // büyük ilerleme çubuğu
    const y = UST_YUK + 230;
    UIManager.panel(this, 40, y - 70, w - 80, 220, { kenar: d.tamam ? TEMA.vurgu : 0x4cc9f0, kalinlik: 4, yaricap: 28 });
    UIManager.sigdir(UIManager.metin(this, w / 2, y - 20, tAd('weekly', d.id, d.ad), { boyut: 34, kalin: true }), w - 120);
    this.add.rectangle(80, y + 50, w - 160, 40, 0x34365c).setOrigin(0, 0.5);
    this.add.rectangle(80, y + 50, (w - 160) * Math.min(1, d.ilerleme / d.hedef), 40, d.tamam ? 0x3bd16f : TEMA.vurgu).setOrigin(0, 0.5);
    UIManager.metin(this, w / 2, y + 50, `${d.ilerleme} / ${d.hedef}`, { boyut: 26, kalin: true });
    UIManager.metin(this, w / 2, y + 115, t('challenge.onlyThisWeek'), { boyut: 22, renk: '#ff9aa2' });

    // ödül: gem + kozmetik önizleme
    const oy = UST_YUK + 560;
    UIManager.metin(this, w / 2, oy - 120, t('challenge.weekReward'), { boyut: 26, renk: TEMA.soluk });
    UIManager.panel(this, w / 2 - 270, oy - 85, 540, 250, { dolgu: 0x221a3d, kenar: 0xc77dff, kalinlik: 4, yaricap: 26 });
    if (d.kozmetik) {
      const secili = this.mm.koleksiyon.secili().karakter;
      if (d.kozmetik.aura) {
        const a = this.add.circle(w / 2 - 120, oy + 40, 62, d.kozmetik.aura, 0.35).setBlendMode('ADD');
        this.tweens.add({ targets: a, scale: 1.15, alpha: 0.2, duration: 700, yoyo: true, repeat: -1 });
      }
      const ciz = this.game.services.template.meta?.ikonCiz;
      const img = ciz ? ciz(this, secili, w / 2 - 120, oy + 30, 56, true) : null;
      if (img && d.kozmetik.renk) img.setTint(d.kozmetik.renk);
      UIManager.metin(this, w / 2 + 40, oy + 5, kozmetikAdi(d.kozmetik), { boyut: 30, kalin: true, hiza: 0, renk: '#d7b8ff' });
      UIManager.metin(this, w / 2 + 40, oy + 45, t('challenge.cosmeticThisWeek'), { boyut: 18, renk: TEMA.soluk, hiza: 0 });
    }
    ikon(this, 'gem', w / 2 + 56, oy + 95, 14);
    UIManager.metin(this, w / 2 + 78, oy + 95, `+${d.odul.gem}`, { boyut: 26, kalin: true, hiza: 0 });

    if (d.alindi) UIManager.metin(this, w / 2, oy + 220, t('challenge.claimed'), { boyut: 28, kalin: true, renk: '#3bd16f' });
    else if (d.tamam) {
      const b = UIManager.buton(this, w / 2, oy + 225, t('btn.claimReward'), async () => {
        const s = mc.claim();
        if (!s) return;
        this.cameras.main.flash(300, 255, 230, 160);
        kutlamaPatlat(this, w / 2, oy, { adet: 90 });
        await odulGoster(this, s.odul, t('reward.congrats'));
        if (s.kozmetik) bildirim(this, t('challenge.worn', { name: kozmetikAdi(s.kozmetik) }));
        this.yenidenCiz();
      }, { gen: 420 });
      this.tweens.add({ targets: b, scale: 1.06, duration: 450, yoyo: true, repeat: -1 });
    }

    // sahip olunan kozmetikler: dokununca giy/çıkar
    const sahip = this.mm.kozmetik.sahipOlunanlar().filter((kz) => (kz.kategori ?? 'aura') === 'aura').slice(0, Math.floor((w - 100) / 160));
    if (sahip.length) {
      const sy = UST_YUK + 900;
      const sec = this.mm.kozmetik.secili()?.id;
      UIManager.metin(this, 50, sy, t('challenge.yourCosmetics'), { boyut: 26, kalin: true, hiza: 0 });
      sahip.forEach((kz, i) => {
        const x = 50 + i * 160;
        const giyili = kz.id === sec;
        UIManager.panel(this, x, sy + 26, 150, 70, { kenar: giyili ? TEMA.vurgu : null, kalinlik: giyili ? 4 : 2, yaricap: 16 });
        UIManager.metin(this, x + 75, sy + 61, kozmetikAdi(kz), { boyut: 18, kalin: giyili, renk: giyili ? '#ffc83d' : TEMA.metin });
        this.add.zone(x + 75, sy + 61, 150, 70).setInteractive({ useHandCursor: true }).on('pointerup', () => { this.mm.kozmetik.sec(giyili ? null : kz.id); this.yenidenCiz(); });
      });
    }
  }
}

// ---------------------------------------------------------------- Kozmetik envanteri (CosmeticManager)
// Kategori sekmeleri; sahip olunana dokun → kuşan / çıkar; kilitliye dokun → açılma koşulu
const KOZ_SEKME = ['hepsi', 'aura', 'skin', 'silahIzi', 'ayakIzi', 'zafer'];
const kosulMetni = (k) => {
  if (!k) return '';
  if (k.tur === 'yildiz') return t('cos.cond.stars', { n: k.toplam });
  if (k.tur === 'bolum') return t('cos.cond.chapter', { n: k.bolum, s: k.yildiz });
  if (k.tur === 'battlepass') return t(k.serit === 'premium' ? 'cos.cond.bpPremium' : 'cos.cond.bpFree', { n: k.seviye });
  if (k.tur === 'gacha') return t('cos.cond.chest');
  return t('cos.cond.weekly');
};

class KozmetikScene extends MetaSahne {
  constructor() { super(META_SAHNE.KOZMETIK); }

  create() {
    this.kur('cos.title', 'koleksiyon');
    const { width: w } = this.scale;
    const km = this.mm.kozmetik;
    const sekme = this.sys.settings.data?.kategori ?? 'hepsi';
    this.kategori = sekme;
    UIManager.buton(this, 110, UST_YUK + 70, t('btn.back'), () => this.scene.start(META_SAHNE.KOLEKSIYON, { sekme: 'silah' }), { gen: 160, yuk: 60, boyut: 22 });
    const hepsi = km.envanter();
    UIManager.metin(this, w / 2, UST_YUK + 128, t('cos.owned', { n: hepsi.filter((x) => x.sahip).length, max: hepsi.length }), { boyut: 22, renk: '#d7b8ff' });
    const sg = (w - 40) / KOZ_SEKME.length;
    KOZ_SEKME.forEach((id, i) => {
      const b = UIManager.buton(this, 20 + sg * i + sg / 2, UST_YUK + 180, t(`cos.cat.${id}`), () => this.scene.restart({ kategori: id }), { birincil: sekme === id, gen: sg - 6, yuk: 52, boyut: 16 });
      b.kozKategori = id;
    });
    const liste = sekme === 'hepsi' ? hepsi : km.envanter(sekme);
    this.gosterilenKozmetikler = liste.map((x) => x.id);
    const SUTUN = 5, ARA = 10, hucre = (w - 60 - (SUTUN - 1) * ARA) / SUTUN, yuk = hucre * 1.18;
    const y0 = UST_YUK + 220;
    const secKar = this.mm.koleksiyon.secili().karakter;
    const ciz = this.game.services.template.meta?.ikonCiz;
    liste.forEach((x, i) => {
      const cx = 30 + hucre / 2 + (i % SUTUN) * (hucre + ARA), cy = y0 + yuk / 2 + Math.floor(i / SUTUN) * (yuk + ARA);
      const renk = NADIRLIK_RENK[x.nadirlik] ?? TEMA.panelKenar;
      UIManager.panel(this, cx - hucre / 2, cy - yuk / 2, hucre, yuk, { dolgu: x.sahip ? null : 0x1a1b30, kenar: x.giyili ? TEMA.vurgu : renk, kalinlik: x.giyili ? 5 : 2, yaricap: 16 });
      const py = cy - yuk * 0.18, a = x.sahip ? 1 : 0.35;
      const r = x.renk ?? x.aura ?? 0xffffff;
      if (x.kategori === 'aura' || x.kategori === 'skin') {
        if (x.aura) this.add.circle(cx, py, hucre * 0.3, x.aura, 0.35 * a).setBlendMode('ADD');
        const img = ciz ? ciz(this, secKar, cx, py, hucre * 0.22, true) : null;
        if (img) { if (x.renk) img.setTint(x.renk); img.setAlpha(a); }
      } else if (x.kategori === 'silahIzi') {
        for (let n = 0; n < 4; n++) this.add.circle(cx - hucre * 0.24 + n * hucre * 0.14, py, 4 + n * 3, r, (0.3 + n * 0.2) * a);
      } else if (x.kategori === 'ayakIzi') {
        this.add.ellipse(cx - hucre * 0.1, py + 10, 20, 12, r, 0.8 * a); this.add.ellipse(cx + hucre * 0.12, py - 8, 20, 12, r, 0.8 * a);
      } else {
        this.add.star(cx, py, 5, hucre * 0.07, hucre * 0.16, r, a);
        for (let n = 0; n < 6; n++) this.add.rectangle(cx + Math.cos(n) * hucre * 0.3, py + Math.sin(n * 2) * hucre * 0.2, 6, 10, [0xffc83d, 0xff6b9d, 0x4cc9f0][n % 3], a);
      }
      if (!x.sahip) UIManager.kilit(this, 0, 0).setPosition(cx + hucre * 0.34, cy - yuk * 0.36).setScale(0.42);
      UIManager.sigdir(UIManager.metin(this, cx, cy + yuk * 0.12, kozmetikAdi(x), { boyut: 15, kalin: true, renk: x.sahip ? TEMA.metin : TEMA.soluk }), hucre - 8);
      UIManager.metin(this, cx, cy + yuk * 0.24, t(`rarity.${x.nadirlik}`), { boyut: 12, renk: Phaser.Display.Color.IntegerToColor(renk).rgba });
      const alt = x.giyili ? t('cos.equipped') : x.sahip ? t('cos.equip') : kosulMetni(x.kosul);
      UIManager.sigdir(UIManager.metin(this, cx, cy + yuk * 0.37, alt, { boyut: 12, kalin: x.giyili, renk: x.giyili ? '#ffc83d' : x.sahip ? '#8be9ff' : TEMA.soluk }), hucre - 8);
      const z = this.add.zone(cx, cy, hucre, yuk).setInteractive({ useHandCursor: true });
      z.kozId = x.id;
      z.on('pointerup', () => {
        if (!x.sahip) return bildirim(this, kosulMetni(x.kosul));
        if (x.giyili) km.cikar(x.kategori); else km.kusan(x.id);
        this.yenidenCiz();
      });
    });
  }
}


// ---------------------------------------------------------------- Ekipman (EquipmentManager)
// Üstte set bonusları · ortada karakter + 6 slot (dairesel) · altında toplam stat · en altta envanter (4 sütun, sayfalı)
const SLOT_ACI = { helmet: -90, necklace: -30, ring: 30, boots: 90, gloves: 150, armor: 210 };

// Slot simgesi (vektör): miğfer · zırh · eldiven · bot · kolye · yüzük
function ekipmanSimge(scene, slot, x, y, b, renk, alfa = 1) {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(renk, alfa).lineStyle(Math.max(2, b * 0.08), 0x0a0b18, 0.8);
  if (slot === 'helmet') { g.slice(0, b * 0.15, b * 0.55, Math.PI, 0, false).fillPath(); g.fillRect(-b * 0.6, b * 0.1, b * 1.2, b * 0.18); g.fillStyle(0x0a0b18, 0.6).fillRect(-b * 0.08, -b * 0.3, b * 0.16, b * 0.45); }
  else if (slot === 'armor') { g.fillRoundedRect(-b * 0.5, -b * 0.5, b, b * 1.05, b * 0.15); g.fillStyle(renk, alfa).fillRect(-b * 0.78, -b * 0.5, b * 0.3, b * 0.45); g.fillRect(b * 0.48, -b * 0.5, b * 0.3, b * 0.45); g.fillStyle(0x0a0b18, 0.4).fillRect(-b * 0.04, -b * 0.4, b * 0.08, b * 0.85); }
  else if (slot === 'gloves') { g.fillRoundedRect(-b * 0.4, -b * 0.2, b * 0.8, b * 0.7, b * 0.15); for (let i = 0; i < 4; i++) g.fillRoundedRect(-b * 0.4 + i * b * 0.2, -b * 0.6, b * 0.17, b * 0.5, b * 0.08); g.fillRoundedRect(b * 0.32, -b * 0.15, b * 0.3, b * 0.18, b * 0.08); }
  else if (slot === 'boots') { g.fillRect(-b * 0.35, -b * 0.6, b * 0.42, b * 0.85); g.fillRoundedRect(-b * 0.35, b * 0.1, b * 0.85, b * 0.35, b * 0.12); }
  else if (slot === 'necklace') { g.lineStyle(b * 0.09, renk, alfa).beginPath().arc(0, -b * 0.25, b * 0.5, 0.15 * Math.PI, 0.85 * Math.PI).strokePath(); g.fillStyle(renk, alfa).fillCircle(0, b * 0.35, b * 0.24); g.fillStyle(0xffffff, 0.5).fillCircle(-b * 0.07, b * 0.28, b * 0.07); }
  else { g.lineStyle(b * 0.16, renk, alfa).strokeCircle(0, b * 0.12, b * 0.38); g.fillStyle(renk, alfa).fillCircle(0, -b * 0.36, b * 0.2); g.fillStyle(0xffffff, 0.6).fillCircle(-b * 0.05, -b * 0.4, b * 0.06); }
  return g;
}
const ekipmanAdi = (e) => tAd('equip', e.id, e.ad);
const statMetni = (s) => [s.hp && `+${s.hp} ${t('eq.hp')}`, s.damage && `+${s.damage} ${t('eq.damage')}`, s.speed && `+${s.speed} ${t('eq.speed')}`,
  s.critChance && `+%${s.critChance} ${t('eq.crit')}`, s.critDamage && `+%${s.critDamage} ${t('eq.critDmg')}`].filter(Boolean);

class EkipmanScene extends MetaSahne {
  constructor() { super(META_SAHNE.EKIPMAN); }
  init(data) { this.sayfa = data?.sayfa ?? 0; this.slotFiltre = data?.slot ?? null; }

  create() {
    this.kur('eq.title', 'oyna');
    const { width: w } = this.scale;
    const em = this.mm.ekipman;
    UIManager.buton(this, 90, UST_YUK + 70, '<', () => this.scene.start(SAHNE.MENU), { gen: 90, yuk: 64, boyut: 30, birincil: false });
    // set bonusları
    const setler = em.setDurumu();
    this.setDurumu = setler;
    const sy = UST_YUK + 132;
    if (!setler.length) UIManager.metin(this, w / 2, sy, t('eq.noSet'), { boyut: 18, renk: TEMA.soluk });
    setler.slice(0, 3).forEach((s, i) => {
      const renk = NADIRLIK_RENK[s.nadirlik];
      const etiket = `${tAd('eqset', s.id, s.ad)} ${s.parca}/6 · ${[2, 4, 6].map((e) => (s.parca >= e ? `✓${e}` : `${e}`)).join(' ')}`;
      UIManager.metin(this, w / 2, sy + i * 26, etiket, { boyut: 18, kalin: true, renk: '#' + renk.toString(16).padStart(6, '0') });
    });
    // karakter + 6 slot
    const cx = w / 2, cy = UST_YUK + 420, R = 175;
    this.add.circle(cx, cy, R, 0x14152b, 0.6).setStrokeStyle(2, 0x34365c);
    const ciz = this.game.services.template.meta?.ikonCiz;
    if (ciz) ciz(this, this.mm.koleksiyon.secili().karakter, cx, cy, 64, true);
    const kus = em.kusanilanlar();
    this.slotlar = [];
    for (const slot of SLOTLAR_EQ) {
      const a = Phaser.Math.DegToRad(SLOT_ACI[slot]), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R, e = kus[slot];
      const renk = e ? NADIRLIK_RENK[e.rarity] : 0x34365c;
      this.add.circle(x, y, 50, 0x1c1e38).setStrokeStyle(e ? 5 : 3, renk);
      ekipmanSimge(this, slot, x, y - (e ? 6 : 0), 30, e ? renk : 0x5d6189, e ? 1 : 0.7);
      if (e) {
        UIManager.metin(this, x, y + 32, `${t('hud.lvlShort', { n: e.level })} ${'★'.repeat(e.stars)}`, { boyut: 12, kalin: true, renk: '#ffe9a8' });
      } else UIManager.metin(this, x, y + 70, t(`eq.slot.${slot}`), { boyut: 14, renk: TEMA.soluk });
      const z = this.add.zone(x, y, 104, 104).setInteractive({ useHandCursor: true });
      z.ekSlot = slot;
      z.on('pointerup', () => (e ? this.#detay(e) : this.scene.restart({ slot: this.slotFiltre === slot ? null : slot })));
      this.slotlar.push({ slot, id: e?.id ?? null });
    }
    // toplam stat bonusu
    const top = em.getTotalStats();
    this.toplam = top;
    const ty = cy + R + 76;
    UIManager.metin(this, w / 2, ty, t('eq.total'), { boyut: 18, kalin: true, renk: TEMA.soluk });
    const parcalar = statMetni(top);
    if (top.hpYuzde) parcalar.push(`+%${top.hpYuzde} ${t('eq.hp')}`);
    if (top.hasarYuzde) parcalar.push(`+%${top.hasarYuzde} ${t('eq.damage')}`);
    UIManager.metin(this, w / 2, ty + 30, parcalar.length ? parcalar.join(' · ') : '—', { boyut: 17, kalin: true, renk: '#8be9ff' }).setWordWrapWidth(w - 60).setAlign('center');
    // envanter (4 sütun, sayfalı)
    const liste = em.envanter().filter((e) => !this.slotFiltre || e.slot === this.slotFiltre)
      .sort((a, b) => (b.kusanili - a.kusanili) || NADIRLIK_SIRA[b.rarity] - NADIRLIK_SIRA[a.rarity] || b.level - a.level);
    const SUT = 4, ARA = 10, kg = (w - 40 - (SUT - 1) * ARA) / SUT, kh = 120, iy = ty + 84, sayfaBoy = 8;
    const sayfaSay = Math.max(1, Math.ceil(liste.length / sayfaBoy));
    this.sayfa = Math.min(this.sayfa, sayfaSay - 1);
    UIManager.metin(this, 24, iy - 4, `${t('eq.inventory')} (${liste.length})${this.slotFiltre ? ` · ${t(`eq.slot.${this.slotFiltre}`)}` : ''}`, { boyut: 18, kalin: true, hiza: 0 });
    this.gosterilenEnvanter = [];
    liste.slice(this.sayfa * sayfaBoy, (this.sayfa + 1) * sayfaBoy).forEach((e, i) => {
      const x = 20 + (i % SUT) * (kg + ARA), y = iy + 18 + Math.floor(i / SUT) * (kh + ARA), renk = NADIRLIK_RENK[e.rarity];
      UIManager.panel(this, x, y, kg, kh, { kenar: renk, kalinlik: e.kusanili ? 5 : 2, yaricap: 14 });
      ekipmanSimge(this, e.slot, x + kg / 2, y + 40, 24, renk);
      UIManager.sigdir(UIManager.metin(this, x + kg / 2, y + 80, ekipmanAdi(e), { boyut: 13, kalin: true }), kg - 8);
      UIManager.metin(this, x + kg / 2, y + 100, `${t('hud.lvlShort', { n: e.level })} ${'★'.repeat(e.stars)}`, { boyut: 11, renk: '#ffe9a8' });
      if (e.kusanili) UIManager.metin(this, x + 8, y + 12, t('eq.equippedShort'), { boyut: 11, kalin: true, renk: '#ffc83d', hiza: 0 });
      if (e.birlestirilebilir) { this.add.circle(x + kg - 16, y + 16, 12, 0x3bd16f); UIManager.metin(this, x + kg - 16, y + 15, '↑', { boyut: 16, kalin: true }); }
      const z = this.add.zone(x + kg / 2, y + kh / 2, kg, kh).setInteractive({ useHandCursor: true });
      z.ekUid = e.uid;
      z.on('pointerup', () => this.#detay(e));
      this.gosterilenEnvanter.push({ uid: e.uid, id: e.id, kusanili: e.kusanili, yukseltilebilir: e.birlestirilebilir });
    });
    if (!liste.length) UIManager.metin(this, w / 2, iy + 70, t('eq.empty'), { boyut: 18, renk: TEMA.soluk }).setWordWrapWidth(w - 80).setAlign('center');
    if (sayfaSay > 1) {
      const by = iy + 18 + 2 * (kh + ARA) + 30;
      if (this.sayfa > 0) UIManager.buton(this, w / 2 - 110, by, '‹', () => this.scene.restart({ sayfa: this.sayfa - 1, slot: this.slotFiltre }), { gen: 80, yuk: 50, birincil: false });
      UIManager.metin(this, w / 2, by, `${this.sayfa + 1}/${sayfaSay}`, { boyut: 18, kalin: true });
      if (this.sayfa < sayfaSay - 1) UIManager.buton(this, w / 2 + 110, by, '›', () => this.scene.restart({ sayfa: this.sayfa + 1, slot: this.slotFiltre }), { gen: 80, yuk: 50, birincil: false });
    }
  }

  // Detay: görsel · nadirlik · seviye · yıldız · statlar · Kuşan/Çıkar · Yükselt · "Aynı ekipmandan n/3"
  #detay(e0) {
    const em = this.mm.ekipman, e = em.ornek(e0.uid);
    const { k, ust, alt, w } = pencere(this, { kenar: NADIRLIK_RENK[e.rarity], yuk: 820 });
    const renk = NADIRLIK_RENK[e.rarity], hexR = '#' + renk.toString(16).padStart(6, '0');
    k.add(this.add.circle(w / 2, ust + 120, 74, 0x1c1e38).setStrokeStyle(6, renk));
    k.add(ekipmanSimge(this, e.slot, w / 2, ust + 116, 46, renk));
    k.add(UIManager.sigdir(UIManager.metin(this, w / 2, ust + 230, ekipmanAdi(e), { boyut: 34, kalin: true }), 560));
    k.add(UIManager.metin(this, w / 2, ust + 274, `${t(`rarity.${e.rarity}`)} · ${t(`eq.slot.${e.slot}`)}`, { boyut: 20, kalin: true, renk: hexR }));
    k.add(UIManager.metin(this, w / 2, ust + 312, `${t('eq.level', { n: e.level })}   ${'★'.repeat(e.stars)}${'☆'.repeat(5 - e.stars)}`, { boyut: 24, kalin: true, renk: '#ffe9a8' }));
    statMetni(e.stats).forEach((s, i) => k.add(UIManager.metin(this, w / 2, ust + 362 + i * 34, s, { boyut: 22, renk: '#8be9ff' })));
    if (e.setId) k.add(UIManager.metin(this, w / 2, ust + 540, t('eq.setOf', { name: tAd('eqset', e.setId, em.setler[e.setId].ad) }), { boyut: 18, renk: TEMA.soluk }));
    const sayac = UIManager.metin(this, w / 2, alt - 200, t('eq.copies', { n: Math.min(e.kopya, 3) }), { boyut: 20, kalin: true, renk: e.birlestirilebilir ? '#3bd16f' : TEMA.soluk });
    k.add(sayac);
    this.detayDurum = { uid: e.uid, id: e.id, level: e.level, stars: e.stars, kopya: e.kopya, sayacMetni: sayac.text };
    const kapat = () => { k.destroy(); this.detayDurum = null; };
    const kb = UIManager.buton(this, w / 2 - 140, alt - 120, e.kusanili ? t('eq.unequip') : t('eq.equip'), () => {
      if (e.kusanili) em.cikar(e.slot); else em.kusan(e.uid);
      kapat(); this.scene.restart({ sayfa: this.sayfa, slot: this.slotFiltre });
    }, { gen: 250, birincil: !e.kusanili, boyut: 26 });
    kb.ekAksiyon = 'kusan';
    k.add(kb);
    const yb = UIManager.buton(this, w / 2 + 140, alt - 120, t('eq.upgrade'), () => {
      const r = em.birlestir(e.uid);
      if (!r) return bildirim(this, t('eq.needCopies'));
      this.cameras.main.flash(180, 255, 220, 140);
      bildirim(this, t('eq.upgraded', { n: r.level }));
      kapat(); this.scene.restart({ sayfa: this.sayfa, slot: this.slotFiltre });
    }, { gen: 250, birincil: e.birlestirilebilir, boyut: 26 });
    yb.ekAksiyon = 'yukselt';
    k.add(yb);
    k.add(UIManager.buton(this, w / 2, alt - 40, t('btn.back'), kapat, { gen: 200, yuk: 56, birincil: false, boyut: 20 }));
  }
}


// ---------------------------------------------------------------- Sandık (GachaManager.openChest)
// 4 sandık kartı (2 × 2): görsel · fiyat · içindekiler · pity sayacı · "Aç" / "10x Aç"
const SANDIK_SIRA = ['common', 'rare', 'epic', 'legendary'];

function sandikCiz(scene, x, y, b, renk) {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0x5a3a1e, 1).fillRoundedRect(-b, -b * 0.35, b * 2, b * 1.05, b * 0.12);          // gövde
  g.fillStyle(renk, 1).fillRoundedRect(-b * 1.04, -b * 0.85, b * 2.08, b * 0.6, { tl: b * 0.4, tr: b * 0.4, bl: 0, br: 0 }); // kapak
  g.fillStyle(renk, 1).fillRect(-b, b * 0.15, b * 2, b * 0.14);                                 // kuşak
  g.fillStyle(0xffe08a, 1).fillRoundedRect(-b * 0.18, -b * 0.4, b * 0.36, b * 0.42, b * 0.06);  // kilit
  g.fillStyle(0x0a0b18, 0.7).fillCircle(0, -b * 0.22, b * 0.06);
  return g;
}

class SandikScene extends MetaSahne {
  constructor() { super(META_SAHNE.SANDIK); }

  create() {
    this.kur('gacha.title', 'oyna');
    const { width: w } = this.scale;
    const gm = this.mm.gacha, tanim = gm.sandikTanimlari();
    UIManager.buton(this, 90, UST_YUK + 70, '<', () => this.scene.start(SAHNE.MENU), { gen: 90, yuk: 64, boyut: 30, birincil: false });
    const ARA = 14, kg = (w - 40 - ARA) / 2, kh = 470, y0 = UST_YUK + 130;
    this.sandiklar = [];
    SANDIK_SIRA.forEach((tur, i) => {
      const sd = tanim[tur], x = 20 + (i % 2) * (kg + ARA), y = y0 + Math.floor(i / 2) * (kh + ARA), cx = x + kg / 2;
      const renk = NADIRLIK_RENK[tur], hexR = '#' + renk.toString(16).padStart(6, '0');
      UIManager.panel(this, x, y, kg, kh, { kenar: renk, kalinlik: 3, yaricap: 20 });
      const isik = this.add.circle(cx, y + 92, 64, renk, 0.18).setBlendMode('ADD');
      this.tweens.add({ targets: isik, scale: 1.15, alpha: 0.08, duration: 900 + i * 120, yoyo: true, repeat: -1 });
      sandikCiz(this, cx, y + 100, 44, renk);
      UIManager.metin(this, cx, y + 172, t(`gacha.chest.${tur}`), { boyut: 24, kalin: true, renk: hexR });
      // içindekiler
      const satirlar = [t('gacha.inc.pieces', { n: sd.parca }),
        sd.karakter >= 1 ? t('gacha.inc.charSure') : t('gacha.inc.char', { p: Math.round(sd.karakter * 100) }),
        sd.silah >= 1 ? t('gacha.inc.wpnSure') : t('gacha.inc.wpn', { p: Math.round(sd.silah * 100) }),
        sd.ekipman > 0 ? t('gacha.inc.eq', { p: Math.round(sd.ekipman * 100), r: t(`rarity.${sd.ekipmanNadirlik}`) }) : null].filter(Boolean);
      satirlar.forEach((s, j) => UIManager.sigdir(UIManager.metin(this, cx, y + 210 + j * 24, s, { boyut: 15, renk: TEMA.metin }), kg - 16));
      // pity
      const p = gm.pity(tur);
      const pityMetni = t('gacha.pity', { n: p.sayac, max: p.esik, k: p.kalan, odul: t(tur === 'legendary' ? 'gacha.pityEq' : 'gacha.pityChar') });
      UIManager.sigdir(UIManager.metin(this, cx, y + 322, pityMetni, { boyut: 14, kalin: true, renk: '#ffe9a8' }), kg - 12);
      this.add.rectangle(x + 16, y + 344, kg - 32, 8, 0x2a2c55).setOrigin(0, 0.5);
      this.add.rectangle(x + 16, y + 344, (kg - 32) * (p.sayac / p.esik), 8, renk).setOrigin(0, 0.5);
      // butonlar
      const ac = (adet) => this.#ac(tur, adet);
      const b1 = UIManager.buton(this, cx, y + 386, `${t('gacha.open')}  ${sd.bedel}`, () => ac(1), { gen: kg - 24, yuk: 50, boyut: 19 });
      b1.sandik = `${tur}:1`;
      b1.add(ikon(this, sd.para === 'coin' ? 'coin' : 'gem', (kg - 24) / 2 - 26, 0, 10));
      const b10 = UIManager.buton(this, cx, y + 444, `${t('gacha.open10')}  ${sd.bedel * 10}`, () => ac(10), { gen: kg - 24, yuk: 50, boyut: 17, birincil: false });
      b10.sandik = `${tur}:10`;
      b10.add(ikon(this, sd.para === 'coin' ? 'coin' : 'gem', (kg - 24) / 2 - 26, 0, 10));
      this.sandiklar.push({ tur, bedel: sd.bedel, para: sd.para, pity: pityMetni });
    });
    UIManager.metin(this, w / 2, y0 + 2 * (kh + ARA) + 10, t('gacha.odds'), { boyut: 14, renk: TEMA.soluk }).setWordWrapWidth(w - 60).setAlign('center');
  }

  #ac(tur, adet) {
    const gm = this.mm.gacha;
    const r = gm.openChest(tur, adet);
    if (!r.basarili) {
      const g = r.gerekli;
      this.sonUyari = t('gacha.notEnough', { n: g.miktar, cur: t(g.para === 'coin' ? 'cur.coin' : 'cur.gem') });
      return bildirim(this, this.sonUyari);
    }
    this.ustYenile?.();
    this.#animasyon(tur, r);
  }

  // Kutu sallanır (0,5 sn) → patlama → kartlar tek tek açılır (nadirlik ışığı, "Yeni!")
  #animasyon(tur, r) {
    const { width: w, height: h } = this.scale;
    const renk = NADIRLIK_RENK[tur];
    const k = this.add.container(0, 0).setDepth(7000);
    k.add(this.add.rectangle(0, 0, w, h, 0x05060f, 0.86).setOrigin(0).setInteractive());
    const kutu = sandikCiz(this, w / 2, h * 0.42, 90, renk);
    k.add(kutu);
    const kartlar = r.acilislar.flatMap((a, ai) => a.oduller.map((o) => ({ ...o, pity: Boolean(o.garanti), acilis: ai })));
    this.sonAcilis = { tur, adet: r.adet, kartlar, yeni: kartlar.filter((x) => x.yeni).length, pity: r.acilislar.filter((a) => a.pity).length, asama: 'sallaniyor' };
    this.tweens.add({ targets: kutu, angle: { from: -9, to: 9 }, duration: 83, yoyo: true, repeat: 2, onComplete: () => {
      this.sonAcilis.asama = 'patlama';
      this.cameras.main.flash(260, 255, 240, 200);
      this.srv?.audio?.olay?.('level_up'); this.game.services.audio?.olay?.('level_up');
      for (let i = 0; i < 40; i++) {
        const p = this.add.circle(w / 2, h * 0.42, Phaser.Math.Between(4, 10), i % 3 ? renk : 0xffe08a);
        k.add(p);
        const a = Math.random() * Math.PI * 2, u = Phaser.Math.Between(120, 420);
        this.tweens.add({ targets: p, x: w / 2 + Math.cos(a) * u, y: h * 0.42 + Math.sin(a) * u, alpha: 0, duration: 700, ease: 'Cubic.Out' });
      }
      this.tweens.add({ targets: kutu, scale: 1.3, alpha: 0, duration: 300 });
      this.#kartlar(k, kartlar);
    } });
  }

  #kartlar(k, kartlar) {
    const { width: w, height: h } = this.scale;
    const SUT = kartlar.length > 12 ? 6 : kartlar.length > 6 ? 4 : 3, ARA = 10;
    const kg = Math.min(190, (w - 40 - (SUT - 1) * ARA) / SUT), kh = kg * 1.3;
    const satir = Math.ceil(kartlar.length / SUT), x0 = (w - (SUT * kg + (SUT - 1) * ARA)) / 2;
    const y0 = Math.max(UST_YUK + 40, h * 0.45 - (satir * (kh + ARA)) / 2);
    const ciz = this.game.services.template.meta?.ikonCiz;
    kartlar.forEach((o, i) => {
      const x = x0 + (i % SUT) * (kg + ARA) + kg / 2, y = y0 + Math.floor(i / SUT) * (kh + ARA) + kh / 2;
      const renk = NADIRLIK_RENK[o.nadirlik] ?? 0x9aa0c8, kart = this.add.container(x, y).setScale(0, 1).setAlpha(0);
      kart.add(this.add.rectangle(0, 0, kg + 14, kh + 14, renk, 0.35).setBlendMode('ADD')); // nadirlik ışığı
      kart.add(this.add.rectangle(0, 0, kg, kh, 0x1c1e38).setStrokeStyle(4, renk));
      const ib = kg * 0.24;
      if (o.tur === 'ekipman') kart.add(ekipmanSimge(this, o.slot, 0, -kh * 0.14, ib, renk));
      else if ((o.tur === 'karakter' || o.tur === 'silah') && ciz) { const img = ciz(this, o.id, 0, -kh * 0.14, ib, true); if (img) { k.remove?.(img); kart.add(img); } }
      else kart.add(ikon(this, o.tur === 'silahParca' ? 'kilic' : 'parca', 0, -kh * 0.14, ib * 0.5));
      const ad = o.tur === 'parca' || o.tur === 'yildizParca' ? t('gacha.card.pieces', { n: o.miktar }) : o.tur === 'silahParca' ? t('gacha.card.wpnPieces', { n: o.miktar })
        : o.tur === 'karakter' ? tAd('char', o.id, o.ad) : o.tur === 'silah' ? tAd('weapon', o.id, o.ad) : tAd('equip', o.id, o.ad);
      kart.add(UIManager.sigdir(UIManager.metin(this, 0, kh * 0.22, ad, { boyut: Math.max(12, kg * 0.1), kalin: true }), kg - 10));
      kart.add(UIManager.metin(this, 0, kh * 0.36, t(`gacha.kind.${o.tur}`), { boyut: Math.max(10, kg * 0.075), renk: '#' + renk.toString(16).padStart(6, '0') }));
      if (o.yeni) { kart.add(this.add.rectangle(kg * 0.28, -kh * 0.44, kg * 0.5, 22, 0xff4d6d).setAngle(8)); kart.add(UIManager.metin(this, kg * 0.28, -kh * 0.44, t('gacha.new'), { boyut: 13, kalin: true }).setAngle(8)); }
      if (o.pity) kart.add(UIManager.metin(this, 0, -kh * 0.36, t('gacha.pityHit'), { boyut: 11, kalin: true, renk: '#ffe08a' }));
      k.add(kart);
      this.tweens.add({ targets: kart, scaleX: 1, alpha: 1, delay: 380 + i * 160, duration: 220, ease: 'Back.Out',
        onStart: () => (o.nadirlik === 'legendary' || o.nadirlik === 'epic') && this.cameras.main.flash(120, 255, 230, 160) });
    });
    const sonra = 380 + kartlar.length * 160 + 250;
    this.time.delayedCall(sonra, () => {
      this.sonAcilis.asama = 'bitti';
      const b = UIManager.buton(this, w / 2, Math.min(h - SEKME_YUK - 70, y0 + satir * (kh + ARA) + 60), t('btn.great'), () => { k.destroy(); this.scene.restart(); }, { gen: 320 });
      b.setDepth?.(7001); k.add(b);
    });
  }
}

export function metaSahneleri() {
  return [YukseltScene, KoleksiyonScene, GunlukScene, BattlePassScene, GorevlerScene, HaftalikScene, GemShopScene, HaritaScene, KarakterScene, SilahScene, SilahSecimiScene, KozmetikScene, EkipmanScene, SandikScene];
}
