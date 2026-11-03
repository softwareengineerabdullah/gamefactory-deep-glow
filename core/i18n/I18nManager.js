import { Capacitor } from '@capacitor/core';
import { EventBus } from '../EventBus.js';
import tr from './locales/tr.json';

// Çoklu dil. Ana pazar Türkiye: varsayılan ve yedek dil TR — bir çeviri eksikse Türkçesi gösterilir.
//   import { t } from '../i18n/I18nManager.js';
//   t('btn.play')                          → "OYNA" / "PLAY" …
//   t('energy.spent', { n: 4, max: 5 })    → "-1 enerji  ·  kalan 4/5"
//   i18n.setLanguage('en')                 → dili değiştirir, kaydeder, açık arayüz sahnelerini yeniden çizer
//   i18n.getCurrentLanguage() · i18n.isRTL() · i18n.loadLocale('de')
// Dil sırası: oyuncunun Ayarlar'da seçtiği dil → cihaz dili (telefonda @capacitor/device, tarayıcıda
// navigator.languages) → TR. Desteklenmeyen cihaz dili de TR'ye düşer.
//
// Dosyalar: core/i18n/locales/<kod>.json (ortak arayüz) + template'in kendi metinleri
// (template index.js → i18n: import.meta.glob('./locales/*.json', { import: 'default' })). Anahtarlar iç içe
// JSON'dur, t() noktalı yolla okur. Yeni anahtar her dil dosyasına eklenir (bkz. tests/e2e: anahtar eşitliği).
//
// Veriden gelen adlar (görev, meydan okuma, kozmetik, karakter…) kimlikle çevrilir:
//   tAd('quest', 'run_3', '3 run tamamla') → anahtar varsa çeviri, yoksa verideki ad

export const DILLER = [
  { kod: 'tr', ad: 'Türkçe', yerel: 'tr-TR' },
  { kod: 'en', ad: 'English', yerel: 'en-US' },
  { kod: 'es', ad: 'Español', yerel: 'es-ES' },
  { kod: 'pt-BR', ad: 'Português (BR)', yerel: 'pt-BR' },
  { kod: 'de', ad: 'Deutsch', yerel: 'de-DE' },
  { kod: 'fr', ad: 'Français', yerel: 'fr-FR' },
];
export const VARSAYILAN_DIL = 'tr';
// Sağdan sola yazılan diller: henüz dosyası yok; eklendiğinde isRTL() true döner ve arayüz aynalanır.
const RTL = new Set(['ar', 'he', 'fa', 'ur']);

const CORE_DOSYALAR = import.meta.glob('./locales/*.json', { import: 'default' });

// { a: { b: 'x' } } → { 'a.b': 'x' }
function duzle(nesne, onek = '', hedef = {}) {
  for (const [k, v] of Object.entries(nesne ?? {})) {
    if (v && typeof v === 'object') duzle(v, `${onek}${k}.`, hedef);
    else hedef[`${onek}${k}`] = String(v);
  }
  return hedef;
}

// "pt-PT" → "pt-BR", "en-GB" → "en", "ja" → null
export function dilEsle(etiket) {
  if (!etiket) return null;
  const e = String(etiket).toLowerCase().replace('_', '-');
  const kok = e.split('-')[0];
  if (kok === 'pt') return 'pt-BR';
  if (RTL.has(kok)) return kok; // dosyası eklenince kullanılır
  return DILLER.find((d) => d.kod === kok)?.kod ?? null;
}

class I18nManager {
  constructor() {
    this.dil = VARSAYILAN_DIL;
    this.sozluk = { tr: duzle(tr) };
    this.templateDosyalar = {};
    this.uyarilan = new Set();
    this.rtlZorla = null; // Debug: RTL düzenini dil eklemeden denemek için
    this.hazir = Promise.resolve();
  }

  // GameLoop çağırır: kayıt + template metinleri. Dil yüklenince this.hazir çözülür (Boot sahnesi bekler).
  baslat({ save, analytics, template }) {
    this.save = save;
    this.analytics = analytics;
    this.templateDosyalar = template?.i18n ?? {};
    this.hazir = (async () => {
      await this.loadLocale(VARSAYILAN_DIL); // template'in TR metinleri de yedek olarak yüklensin
      const secilen = save.ayar('dil');
      const dil = (secilen && this.#destekli(secilen)) ? secilen : (await this.#cihazDili()) ?? VARSAYILAN_DIL;
      await this.#uygula(dil);
      console.log(`[i18n] dil: ${this.dil}${secilen ? ' (oyuncu seçimi)' : ' (cihaz)'}`);
    })().catch((e) => console.warn('[i18n] başlatılamadı, TR kullanılıyor:', e));
    return this.hazir;
  }

  bagla(game) { this.game = game; }

  // ------------------------------------------------------------ yükleme
  async loadLocale(kod) {
    if (!this.#destekli(kod)) throw new Error(`Desteklenmeyen dil: ${kod}`);
    if (this.sozluk[kod]?.yuklendi) return this.sozluk[kod];
    const dosya = (liste) => Object.entries(liste).find(([yol]) => yol.endsWith(`/${kod}.json`))?.[1];
    const [ortak, ozel] = await Promise.all([dosya(CORE_DOSYALAR)?.(), dosya(this.templateDosyalar)?.()]);
    const s = { ...duzle(ortak), ...duzle(ozel) };
    Object.defineProperty(s, 'yuklendi', { value: true });
    this.sozluk[kod] = s;
    return s;
  }

  #destekli(kod) { return DILLER.some((d) => d.kod === kod); }

  async #cihazDili() {
    try {
      if (Capacitor.isNativePlatform()) {
        // WKWebView'da navigator.language uygulamanın paket dilini döndürür; cihaz dili Device'tan okunur
        const { Device } = await import('@capacitor/device');
        const { value } = await Device.getLanguageTag();
        const d = dilEsle(value);
        if (d && this.#destekli(d)) return d;
      }
    } catch (e) { console.warn('[i18n] cihaz dili okunamadı:', e); }
    for (const etiket of navigator.languages ?? [navigator.language]) {
      const d = dilEsle(etiket);
      if (d && this.#destekli(d)) return d;
    }
    return null;
  }

  async #uygula(kod) {
    await this.loadLocale(kod);
    this.dil = kod;
    if (typeof document !== 'undefined') {
      document.documentElement.lang = kod;
      document.documentElement.dir = this.isRTL() ? 'rtl' : 'ltr';
    }
  }

  // ------------------------------------------------------------ API
  getCurrentLanguage() { return this.dil; }
  dilBilgisi(kod = this.dil) { return DILLER.find((d) => d.kod === kod) ?? DILLER[0]; }
  isRTL() { return this.rtlZorla ?? RTL.has(this.dil.split('-')[0]); }

  async setLanguage(kod) {
    if (!this.#destekli(kod)) { console.warn('[i18n] desteklenmeyen dil:', kod); return false; }
    const eski = this.dil;
    await this.#uygula(kod);
    this.save?.ayarla('dil', kod);
    if (eski !== kod) {
      this.analytics?.olay('dil_degisti', { eski, yeni: kod });
      EventBus.emit('language_changed', { dil: kod, eski });
    }
    this.yenidenCiz();
    return true;
  }

  // Açık arayüz sahnelerini (menü, ayarlar, meta ekranları) baştan çizer. Oyun sahnesi yarıda kesilmez.
  yenidenCiz() {
    const sm = this.game?.scene;
    if (!sm) return;
    const oyun = this.game.services?.template?.gameScene;
    for (const s of sm.getScenes(true)) {
      const k = s.scene.key;
      if (k === 'core:boot' || k === oyun || !(k.startsWith('core:') || k.startsWith('meta:'))) continue;
      s.scene.restart(s.sys.settings.data);
    }
  }

  var(anahtar) { return anahtar in (this.sozluk[this.dil] ?? {}) || anahtar in this.sozluk.tr; }

  t(anahtar, params) {
    let metin = this.sozluk[this.dil]?.[anahtar] ?? this.sozluk.tr[anahtar];
    if (metin === undefined) {
      // Anahtar biçiminde değilse (ör. template'in düz metni) olduğu gibi döner
      if (import.meta.env.DEV && /^[\w-]+(\.[\w-]+)+$/.test(anahtar) && !this.uyarilan.has(anahtar)) {
        this.uyarilan.add(anahtar);
        console.warn('[i18n] eksik anahtar:', anahtar);
      }
      metin = String(anahtar);
    }
    return params ? metin.replace(/\{(\w+)\}/g, (tam, ad) => (params[ad] ?? tam)) : metin;
  }

  tAd(tur, id, yedek = id) { const k = `${tur}.${id}`; return this.var(k) ? this.t(k) : yedek; }
}

export const i18n = new I18nManager();
export const t = (anahtar, params) => i18n.t(anahtar, params);
export const tAd = (tur, id, yedek) => i18n.tAd(tur, id, yedek);
