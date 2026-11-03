import SurvivorScene from './scenes/SurvivorScene.js';
import TutorialRunScene from './scenes/tutorial_run.js';
import { meta, metaSahneleri, metaMenuEkle } from '../../core/meta/index.js';
import { AssetManager } from '../../core/AssetManager.js';
import { UIManager } from '../../core/UIManager.js';
import { ftue, acikMi } from '../../core/FirstTimeUserExperience.js';
import { t } from '../../core/i18n/I18nManager.js';
import { ikonCiz } from './dokular.js';
import { temaKur, sesHaritasiKur } from './tema.js';
import { KARAKTERLER, SILAHLAR, SILAH_FUZYONLARI, SILAH_GOCU } from './icerik.js';
// Marka (tools/marka/kapak.py üretir): Deep Glow: Survivor
import logoUrl from './marka/logo-menu.png';
import faviconUrl from './marka/favicon-32.png';
import appleTouchUrl from './marka/apple-touch-icon.png';
import bolum1 from './maps/chapter_1.json';
import bolum2 from './maps/chapter_2.json';
import bolum3 from './maps/chapter_3.json';
import bolum4 from './maps/chapter_4.json';
import bolum5 from './maps/chapter_5.json';
import bolum6 from './maps/chapter_6.json';
import bolum7 from './maps/chapter_7.json';
import bolum8 from './maps/chapter_8.json';
import { YUKSELTMELER } from './yukseltmeler.js';

// Survivor Lite: tek elle oynanan dikey "hayatta kal" oyunu. Her bölge 3 dakika, sonunda boss.
// Seviyeler = bölgeler (levels/stage_01..05.json). Meta katmanı (core/meta) kalıcı ilerlemeyi yönetir.
// İlk 6 run senaryoludur (senaryo.js); sistemlerin açılma sırası core/FirstTimeUserExperience.js'te.
// Görsel/ses: theme-pack/ (Kenney) — eşleştirmeler tema.js ve theme-pack/audio-mapping.json'da.
temaKur();

// Derin Dalış: günlük sonsuz mod. 6. run'dan sonra ana menüde görünür. Bölge güne göre döner (açık bölgeler arasından).
function derinDalisButonu(scene) {
  const srv = scene.game.services, f = ftue(srv);
  if (!f || f.runCount() < 6) return;
  // Sandık açıksa aynı satırı paylaşır (sandık solda, Derin Dalış sağda); değilse sandığın yerinde tam genişlik
  const { width: w, height: h } = scene.scale, yan = acikMi(srv, 'gacha');
  UIManager.buton(scene, yan ? w * 0.71 : w / 2, h * 0.797, t('deep.menu'), () => {
    const m = meta(srv), acik = Math.max(1, m.harita.siradaki().no);
    const no = 1 + (Math.floor(Date.now() / 86400000) % acik);
    srv.loop.seviyeVerisiyleBaslat(m.harita.seviyeVerisi(no, 19), { index: no - 1, derin: true });
  }, { birincil: false, gen: yan ? w * 0.4 : w * 0.58 });
}

export default {
  id: 'survivor-lite',
  title: 'Deep Glow: Survivor',
  logo: 'marka-logo',
  ikon: { favicon: faviconUrl, appleTouch: appleTouchUrl },
  // Mağaza ürün kimlikleri (App Store Connect + Play Console'da birebir bu kimliklerle açılır)
  iap: {
    // App Store Paid Apps Agreement imzalanana kadar satın almalar kapalı (yalnız reklamlı sürüm). Açmak için false.
    kapali: true,
    magazaId: Object.fromEntries(['no_ads', 'starter_pack', 'battle_pass_premium', 'gems_100', 'gems_300', 'gems_700', 'gems_1500', 'gems_3500']
      .map((id) => [id, `com.tolakstudio.deepglow.${id}`])),
  },
  subtitle: 'game.subtitle', // i18n anahtarı (templates/survivor-lite/locales)
  i18n: import.meta.glob('./locales/*.json', { import: 'default' }),
  gameScene: SurvivorScene.KEY,
  scenes: [...metaSahneleri(), SurvivorScene, TutorialRunScene],

  preload(scene) {
    const srv = scene.game.services;
    AssetManager.preload(scene);
    scene.load.image('marka-logo', logoUrl);
    sesHaritasiKur(srv.audio);
    // İlk oturumda geçiş reklamı yok (FTUE: gecis_reklami 7. run'da açılır)
    srv.ads.gecisEngeli = () => !acikMi(srv, 'gecis_reklami');
    // Sıra önemli: önce meta (saat + gün kontrolü), sonra FTUE (saatini meta'dan okur)
    const m = meta(srv);
    const f = ftue(srv);
    if (import.meta.env.DEV) { window.gf.meta = m; window.gf.ftue = f; }
  },

  // Ana menüye meta katmanının para çubuğu + sekmeleri (FTUE'ye göre kilitli/açık)
  menuEk(scene) {
    const f = ftue(scene.game.services);
    metaMenuEkle(scene, { sandikYarim: Boolean(f && f.runCount() >= 6) });
    derinDalisButonu(scene);
  },
  // OYNA → haritadaki sıradaki seviye (core/meta MapManager). Seviye seçimi "Harita" sekmesinden.
  // 2+ silah varsa önce silah seçim ekranı (core/meta SilahSecimi), sonra run
  oyna(scene) {
    const srv = scene.game.services, m = meta(srv);
    if (m.silah.sahipOlunanlar().length >= 2) { scene.scene.start('meta:silahSecimi', {}); return; }
    const s = m.harita.siradaki();
    srv.loop.seviyeVerisiyleBaslat(m.harita.seviyeVerisi(s.no, s.index), { index: s.no - 1, harita: s });
  },
  // İlk run'da yalnızca "Oyna": Ayarlar sonra görünür. Eski "Seviyeler" listesinin yerini Harita aldı.
  menuButonlari: (scene) => ({
    seviyeler: false,
    ayarlar: acikMi(scene.game.services, 'ayarlar'),
  }),

  // Aşamalı açılım (core/FirstTimeUserExperience.js) — eşikler varsayılan; burada ezilebilir
  ftue: {
    simdi: (srv) => meta(srv).saat.simdi(), // geliştirirken gf.meta.saat.ileriSar() ile birlikte kayar
    hediyeVer: (srv, hediye) => meta(srv).para.odulVer(hediye),
  },

  // core/meta içerik ezmeleri (varsayılanlar core/meta/varsayilan.js)
  meta: {
    ikonCiz,
    // Harita: 8 bölüm × 20 seviye (maps/chapter_N.json) — bossların davranışı boss/bosslar.js
    harita: [bolum1, bolum2, bolum3, bolum4, bolum5, bolum6, bolum7, bolum8],
    // Ortak yükseltmeler (15): etkileri SurvivorScene okur
    yukseltmeler: YUKSELTMELER,
    // Karakter temel statları (CharacterManager seviye/yıldız/yetenekleri bunun üstüne ekler)
    // İmza yetenekleri (15. seviyede açılır, run'da sol alttaki butonla): etki SurvivorScene'de uygulanır
    imzaYetenekleri: {
      savasci: { id: 'kalkan_duvari', etki: 'dokunulmaz', sure: 5, cd: [60, 50, 40], renk: '#4cc9f0' },
      okcu: { id: 'coklu_ok', etki: 'cokluOk', sure: 6, cd: [45, 37, 30], renk: '#3bd16f' },
      buyucu: { id: 'zincirleme', etki: 'zincir', sure: 6, cd: [40, 33, 27], renk: '#c77dff' },
      ninja: { id: 'golge_adim', etki: 'gecis', sure: 3, cd: [50, 42, 33], renk: '#f72585' },
      robot: { id: 'asiri_yukleme', etki: 'asiri', sure: 3, cd: [55, 46, 37], renk: '#ff9f1c' },
      denizci: { id: 'hazine_dalgasi', etki: 'coinYagmuru', sure: 6, cd: [50, 42, 34], renk: '#ffd166' },
      balikci: { id: 'buyuk_av', etki: 'xpAv', sure: 5, cd: [45, 38, 30], renk: '#90be6d' },
      deniz_kizi: { id: 'siren_sarkisi', etki: 'siren', sure: 4, cd: [50, 42, 34], renk: '#8be9ff' },
      yosun_adam: { id: 'kok_salma', etki: 'kok', sure: 5, cd: [55, 46, 37], renk: '#52b788' },
      yengec_adam: { id: 'kiskac', etki: 'kiskac', sure: 4, cd: [45, 38, 30], renk: '#ff7b54' },
      ahtapot: { id: 'murekkep', etki: 'murekkep', sure: 3, cd: [50, 42, 34], renk: '#c77dff' },
      deniz_ejderi: { id: 'tsunami', etki: 'tsunami', sure: 2, cd: [60, 50, 40], renk: '#00e5cc' },
    },
    karakterStatlari: Object.fromEntries(Object.entries(KARAKTERLER).map(([id, k]) => [id, { can: k.can, hasar: 0, hiz: k.hiz }])),
    // Koleksiyon karakterleri (12): bedel gem; nadirlik kart rengini ve parça hedefini belirler
    karakterler: [
      { id: 'savasci', ad: 'Savaşçı', bedel: 0, nadirlik: 'common' },
      { id: 'okcu', ad: 'Okçu', bedel: 50, nadirlik: 'common' },
      { id: 'denizci', ad: 'Denizci', bedel: 120, nadirlik: 'common' },
      { id: 'balikci', ad: 'Balıkçı', bedel: 120, nadirlik: 'common' },
      { id: 'buyucu', ad: 'Büyücü', bedel: 100, nadirlik: 'rare' },
      { id: 'deniz_kizi', ad: 'Deniz Kızı', bedel: 280, nadirlik: 'rare' },
      { id: 'yosun_adam', ad: 'Yosun Adam', bedel: 280, nadirlik: 'rare' },
      { id: 'ninja', ad: 'Ninja', bedel: 150, nadirlik: 'epic' },
      { id: 'yengec_adam', ad: 'Yengeç Adam', bedel: 450, nadirlik: 'epic' },
      { id: 'ahtapot', ad: 'Ahtapot', bedel: 450, nadirlik: 'epic' },
      { id: 'robot', ad: 'Robot', bedel: 250, nadirlik: 'legendary' },
      { id: 'deniz_ejderi', ad: 'Deniz Ejderi', bedel: 800, nadirlik: 'legendary' },
    ],
    // Koleksiyon: başlangıçta yalnızca tabanca; bumerang Run 4'te gelir. Diğerleri gem / reklam; füzyonlar yalnızca füzyonla.
    silahlar: [
      { id: 'tabanca', ad: 'Tabanca', bedel: 0, nadirlik: 'common' },
      { id: 'bumerang', ad: 'Bumerang', bedel: 300, reklamAdet: 5, nadirlik: 'common' },
      { id: 'alev_topu', ad: 'Alev Topu', bedel: 300, reklamAdet: 5, nadirlik: 'common' },
      { id: 'buz_oku', ad: 'Buz Oku', bedel: 500, reklamAdet: 8, nadirlik: 'rare' },
      { id: 'yildirim', ad: 'Yıldırım', bedel: 500, reklamAdet: 8, nadirlik: 'rare' },
      { id: 'zehir_bulutu', ad: 'Zehir Bulutu', bedel: 800, reklamAdet: 12, nadirlik: 'epic' },
      { id: 'kara_delik', ad: 'Kara Delik', bedel: 1200, nadirlik: 'legendary' },
      { id: 'tas_atici', ad: 'Taş Atıcı', bedel: 250, reklamAdet: 5, nadirlik: 'common' },
      { id: 'uc_disli_yaba', ad: 'Üç Dişli Yaba', bedel: 250, reklamAdet: 5, nadirlik: 'common' },
      { id: 'balik_kilcigi', ad: 'Balık Kılçığı', bedel: 250, reklamAdet: 5, nadirlik: 'common' },
      { id: 'asit_siringasi', ad: 'Asit Şırıngası', bedel: 500, reklamAdet: 8, nadirlik: 'rare' },
      { id: 'cift_bumerang', ad: 'Çift Bumerang', bedel: 500, reklamAdet: 8, nadirlik: 'rare' },
      { id: 'su_tabancasi', ad: 'Su Tabancası', bedel: 500, reklamAdet: 8, nadirlik: 'rare' },
      { id: 'lav_firlatici', ad: 'Lav Fırlatıcı', bedel: 800, reklamAdet: 12, nadirlik: 'epic' },
      { id: 'ses_dalgasi', ad: 'Ses Dalgası', bedel: 800, reklamAdet: 12, nadirlik: 'epic' },
      { id: 'mercan_mizragi', ad: 'Mercan Mızrağı', bedel: 800, reklamAdet: 12, nadirlik: 'epic' },
      { id: 'zaman_bukumu', ad: 'Zaman Bükümü', bedel: 1200, nadirlik: 'legendary' },
      { id: 'kiyamet', ad: 'Kıyamet', bedel: 1500, nadirlik: 'legendary' },
      { id: 'deniz_ejderi_nefesi', ad: 'Deniz Ejderi Nefesi', bedel: 1500, nadirlik: 'legendary' },
      { id: 'alev_bumerangi', ad: 'Alev Bumerangı', nadirlik: 'legendary', fuzyon: true },
      { id: 'buz_firtinasi', ad: 'Buz Fırtınası', nadirlik: 'legendary', fuzyon: true },
      { id: 'kara_zehir', ad: 'Kara Zehir', nadirlik: 'legendary', fuzyon: true },
    ],
    // Silah gelişimi (core/meta/WeaponManager): statlar + evrimler icerik.js'te
    silahTanimlari: SILAHLAR,
    silahFuzyonlari: SILAH_FUZYONLARI,
    silahGocu: SILAH_GOCU,
    // Günlük giriş takvimi: core varsayılanı (core/meta/varsayilan.js → gunluk)
  },

  // AdMob (info@tolakstudio.com · pub-8510509699688125) — Deep Glow uygulamaları: Android ~7564444958 · iOS ~9316636633
  ads: {
    gecisArasiSeviye: 3, gecisArasiMinSn: 60,
    // Mağazaya bağlanmamış AdMob uygulaması "sınırlı reklam sunumu" modundadır (29 Ekim 2026: iOS ~9316636633 ve Android ~7564444958 "İnceleme gerekli").
    // Bu yüzden beta/TestFlight derlemeleri test reklamıyla çalışır. Mağazada yayınlanıp AdMob'a eklenince gerçek reklam için:  VITE_ADS_LIVE=1 npm run cap:ios
    test: import.meta.env.VITE_ADS_LIVE !== '1',
    admob: {
      ios: { interstitial: 'ca-app-pub-8510509699688125/6087838061', rewarded: 'ca-app-pub-8510509699688125/8685954937' },
      android: { interstitial: 'ca-app-pub-8510509699688125/2232353534', rewarded: 'ca-app-pub-8510509699688125/2312118271' },
    },
  },
};
