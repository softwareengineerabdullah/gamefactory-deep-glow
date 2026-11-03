import Phaser from 'phaser';
import { AssetManager } from '../../core/AssetManager.js';
import { UIManager } from '../../core/UIManager.js';
import TEMA_JSON from './theme-pack/theme.json';
import SES_HARITASI from './theme-pack/audio-mapping.json';

// Survivor Lite tema paketi (Kenney: Tiny Dungeon, UI Pack, Particle Pack, UI Audio, Impact & Interface Sounds).
// Oyun öğesi → dosya eşleştirmesi bu dosyada; sesler theme-pack/audio-mapping.json'dan okunur.
// Dosya adları Kenney orijinalleridir (tile_0096.png = Tiny Dungeon 96. karo).

// theme-pack altındaki tüm görsel ve sesler (audio-mapping.json'da yol değiştirilince yeniden derleme gerekmez)
const DOSYALAR = import.meta.glob(['./theme-pack/sprites/**/*.png', './theme-pack/ui/**/*.png', './theme-pack/audio/**/*.ogg'],
  { eager: true, query: '?url', import: 'default' });
const yol = (goreli) => {
  const url = DOSYALAR[`./theme-pack/${goreli}`];
  if (!url) console.warn(`[Tema] dosya yok: theme-pack/${goreli}`);
  return url ?? `missing:${goreli}`;
};
const karo = (klasor, no) => yol(`sprites/${klasor}/tile_${String(no).padStart(4, '0')}.png`);
const parcacik = (ad) => yol(`sprites/particles/${ad}.png`);

// Oyun öğesi → sprite. "dondur": sprite'ın kendi yönü (yukarı bakan sprite uçuş yönüne çevrilirken eklenir)
export const SPRITE = {
  oyuncu: {
    savasci: { key: 'th-oyuncu-savasci', path: karo('player', 96), ad: 'Şövalye (miğferli)' },
    okcu: { key: 'th-oyuncu-okcu', path: karo('player', 112), ad: 'Korucu (yeşil bantlı)' },
    buyucu: { key: 'th-oyuncu-buyucu', path: karo('player', 84), ad: 'Büyücü (mor şapkalı)' },
    ninja: { key: 'th-oyuncu-ninja', path: karo('player', 111), ad: 'Kapüşonlu' },
    robot: { key: 'th-oyuncu-robot', path: karo('player', 97), ad: 'Ağır zırhlı şövalye' },
    // deniz kadrosu (tint: karaktere özgü ton)
    denizci: { key: 'th-oyuncu-denizci', path: karo('player', 85), ad: 'Mavi gömlekli genç' },
    balikci: { key: 'th-oyuncu-balikci', path: karo('player', 86), ad: 'Sakallı kel' },
    deniz_kizi: { key: 'th-oyuncu-deniz_kizi', path: karo('player', 99), ad: 'Mor elbiseli kız', tint: 0xc8f7ff },
    yosun_adam: { key: 'th-oyuncu-yosun_adam', path: karo('player', 88), ad: 'Çıplak savaşçı (yeşil)', tint: 0x9be8b8 },
    yengec_adam: { key: 'th-oyuncu-yengec_adam', path: karo('player', 98), ad: 'Zırhlı (turuncu)', tint: 0xffb199 },
    ahtapot: { key: 'th-oyuncu-ahtapot', path: karo('enemies', 122), ad: '8 bacaklı (mor)', tint: 0xd8b4fe },
    deniz_ejderi: { key: 'th-oyuncu-deniz_ejderi', path: karo('enemies', 123), ad: 'Kıvrık yılan (turkuaz)', tint: 0x7df9e6 },
  },
  dusman: {
    zombi: { key: 'th-dusman-zombi', path: karo('enemies', 108), ad: 'Yeşil balçık' },
    yarasa: { key: 'th-dusman-yarasa', path: karo('enemies', 120), ad: 'Yarasa' },
    golem: { key: 'th-dusman-golem', path: karo('enemies', 109), ad: 'Tek gözlü dev' },
  },
  boss: { key: 'th-boss', path: karo('enemies', 110), ad: 'Kırmızı iblis' },
  // silah: ikon (koleksiyon/kart) + mermi
  silah: {
    tabanca: { key: 'th-silah-tabanca', path: karo('weapons', 103), ad: 'Hançer', mermi: 'th-silah-tabanca', dondur: Math.PI / 2 },
    bumerang: { key: 'th-silah-bumerang', path: karo('weapons', 118), ad: 'Çift balta (dönen bumerang)', mermi: 'th-silah-bumerang', dondur: 0 },
    alev_topu: { key: 'th-p-fire', path: parcacik('fire_01'), ad: 'Alev (Particle Pack)', mermi: 'th-p-fire', dondur: 0, tint: 0xff7b2e, ikonOlcek: 1.6 },
    buz_oku: { key: 'th-silah-yay', path: karo('weapons', 131), ad: 'Ok (buz rengi)', mermi: 'th-silah-yay', dondur: Math.PI / 2, tint: 0x9be7ff },
    yildirim: { key: 'th-silah-lazer', path: karo('weapons', 130), ad: 'Mavi asa', mermi: 'th-p-spark', dondur: 0 },
    zehir_bulutu: { key: 'th-p-smoke', path: parcacik('smoke_04'), ad: 'Duman (yeşil)', mermi: 'th-p-smoke', dondur: 0, tint: 0x7bd36f, ikonOlcek: 1.7 },
    kara_delik: { key: 'th-p-twirl', path: parcacik('twirl_02'), ad: 'Girdap (mor)', mermi: 'th-p-twirl', dondur: 0, tint: 0x9d4edd, ikonOlcek: 1.7 },
    alev_bumerangi: { key: 'th-silah-bumerang', path: karo('weapons', 118), ad: 'Balta (alev)', mermi: 'th-silah-bumerang', dondur: 0, tint: 0xff7b2e },
    buz_firtinasi: { key: 'th-silah-lazer', path: karo('weapons', 130), ad: 'Asa (buz)', mermi: 'th-p-spark', dondur: 0, tint: 0x9be7ff },
    kara_zehir: { key: 'th-p-twirl', path: parcacik('twirl_02'), ad: 'Girdap (zehir)', mermi: 'th-p-twirl', dondur: 0, tint: 0x6a994e, ikonOlcek: 1.7 },
    tas_atici: { key: 'th-silah-tas', path: karo('pickups', 102), ad: 'Taş', mermi: 'th-silah-tas', dondur: 0 },
    uc_disli_yaba: { key: 'th-silah-yaba', path: karo('weapons', 106), ad: 'Uzun kılıç (yaba)', mermi: 'th-silah-yaba', dondur: Math.PI / 2, tint: 0xffe08a },
    balik_kilcigi: { key: 'th-silah-kilcik', path: karo('weapons', 105), ad: 'Hançer (kılçık)', mermi: 'th-silah-kilcik', dondur: Math.PI / 2, tint: 0xe0fbfc },
    asit_siringasi: { key: 'th-silah-siringa', path: karo('pickups', 126), ad: 'Yeşil şişe', mermi: 'th-silah-siringa', dondur: Math.PI / 2 },
    cift_bumerang: { key: 'th-silah-balta2', path: karo('weapons', 119), ad: 'Balta (mavi)', mermi: 'th-silah-balta2', dondur: 0, tint: 0x90e0ef },
    su_tabancasi: { key: 'th-silah-su', path: karo('pickups', 116), ad: 'Mavi iksir', mermi: 'th-p-circle', dondur: 0 },
    lav_firlatici: { key: 'th-silah-lav', path: karo('weapons', 107), ad: 'Turuncu kılıç', mermi: 'th-p-fire', dondur: 0, tint: 0xff8a3d },
    ses_dalgasi: { key: 'th-p-magic', path: parcacik('magic_02'), ad: 'Büyü (mor)', mermi: 'th-p-magic', dondur: 0, tint: 0xc77dff, ikonOlcek: 1.6 },
    mercan_mizragi: { key: 'th-silah-yay', path: karo('weapons', 131), ad: 'Ok (mercan)', mermi: 'th-silah-yay', dondur: Math.PI / 2, tint: 0xff8fab },
    zaman_bukumu: { key: 'th-p-twirl1', path: parcacik('twirl_01'), ad: 'Girdap (açık mavi)', mermi: 'th-p-twirl1', dondur: 0, tint: 0x9bf6ff, ikonOlcek: 1.7 },
    kiyamet: { key: 'th-p-flare', path: parcacik('flare_01'), ad: 'Parlama (pembe)', mermi: 'th-p-flare', dondur: 0, tint: 0xff006e, ikonOlcek: 1.7 },
    deniz_ejderi_nefesi: { key: 'th-p-flame', path: parcacik('flame_03'), ad: 'Alev (turkuaz)', mermi: 'th-p-flame', dondur: 0, tint: 0x00e5cc, ikonOlcek: 1.6 },
  },
  toplanir: {
    xp: { key: 'th-p-circle', path: parcacik('circle_05'), ad: 'Parlayan daire (Particle Pack)' },
    coin: { key: 'th-coin', path: karo('pickups', 101), ad: 'Sikke' },
  },
  kart: {
    hasar: { key: 'th-ikon-kilic', path: karo('weapons', 104), ad: 'Kılıç' },
    atesHizi: { key: 'th-p-star', path: parcacik('star_04'), ad: 'Parıltı', tint: 0xffc83d },
    can: { key: 'th-ikon-can', path: karo('pickups', 115), ad: 'Kırmızı iksir' },
    hiz: { key: 'th-ikon-hiz', path: karo('pickups', 114), ad: 'Yeşil iksir' },
    miknatis: { key: 'th-p-circle', path: parcacik('circle_05'), ad: 'Parlayan daire', tint: 0x23a6d5 },
    bahis: { key: 'th-p-flare', path: parcacik('flare_01'), ad: 'Kızıl parlama (Riskli Anlaşma)', tint: 0xff4d6d },
  },
  efekt: {
    magic: { key: 'th-p-magic', path: parcacik('magic_02') },
    trace: { key: 'th-p-trace', path: parcacik('trace_01') },
    duman: { key: 'th-p-smoke', path: parcacik('smoke_04') },
    flare: { key: 'th-p-flare', path: parcacik('flare_01') },
    spark: { key: 'th-p-spark', path: parcacik('spark_05') },
  },
};

const PIKSEL = (key) => key.startsWith('th-oyuncu') || key.startsWith('th-dusman') || key.startsWith('th-boss')
  || key.startsWith('th-silah') || key.startsWith('th-ikon') || key === 'th-coin';

// UI derisi: UI Pack gri sprite'ları theme.json renkleriyle boyanır
const hex = (h) => Phaser.Display.Color.HexStringToColor(h).color;
const R = TEMA_JSON.renkler;
const UI = [
  { key: 'th-ui-buton', path: yol(TEMA_JSON.buton.doku), type: 'image' },
  { key: 'th-ui-panel', path: yol(TEMA_JSON.panel.doku), type: 'image' },
];

export function temaKur() {
  const gorseller = [];
  const ekle = (o) => { if (o?.key && o.path && !gorseller.some((g) => g.key === o.key)) gorseller.push({ key: o.key, path: o.path, type: 'image', piksel: PIKSEL(o.key) }); };
  Object.values(SPRITE.oyuncu).forEach(ekle);
  Object.values(SPRITE.dusman).forEach(ekle);
  ekle(SPRITE.boss);
  Object.values(SPRITE.silah).forEach(ekle);
  Object.values(SPRITE.toplanir).forEach(ekle);
  Object.values(SPRITE.kart).forEach(ekle);
  Object.values(SPRITE.efekt).forEach(ekle);

  const sesler = Object.entries(SES_HARITASI).filter(([ad]) => !ad.startsWith('_'))
    .map(([ad, s]) => ({ key: `ses:${ad}`, path: yol(s.dosya), type: 'audio' }));

  AssetManager.kaydet([...gorseller, ...UI, ...sesler]);

  UIManager.deri = {
    buton: { key: 'th-ui-buton', kenar: TEMA_JSON.buton.kenar },
    panel: { key: 'th-ui-panel', kenar: TEMA_JSON.panel.kenar },
    renk: {
      birincil: hex(R.birincil), birincilMetin: R.birincilMetin, ikincil: hex(R.ikincil), ikincilMetin: R.ikincilMetin,
      panel: hex(R.panel), panelSaydamlik: R.panelSaydamlik, neon: hex(R.neon),
    },
  };
}

// Ses haritasını AudioManager'a verir (olay → yüklenen ses anahtarı)
export function sesHaritasiKur(audio) {
  audio.haritaKur(Object.fromEntries(Object.entries(SES_HARITASI).filter(([ad]) => !ad.startsWith('_'))
    .map(([ad, s]) => [ad, { key: `ses:${ad}`, ses: s.ses, aralikMs: s.aralikMs }])));
}
