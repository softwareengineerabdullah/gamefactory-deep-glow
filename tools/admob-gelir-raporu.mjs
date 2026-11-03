// AdMob gelir raporu — TL (TRY) olarak. SUNUCU/GELİŞTİRİCİ TARAFINDA çalışır, uygulamaya GİRMEZ:
// kimlik bilgileri (OAuth) asla oyunun içine konmaz.
//
// Neden burada? Reklam SDK'sı (@capacitor-community/admob) gelir verisi döndürmez; gelir yalnızca
// AdMob Reporting API'den okunur. Para birimi isteğin localizationSettings.currencyCode alanıyla seçilir.
// (Ödemeler ise AdMob hesabı → Ödemeler ayarındaki para birimiyle yapılır; bu araç onu değiştirmez.)
//
// Kurulum (bir kez):
//   1) Google Cloud'da AdMob API'yi aç, "OAuth client ID (Desktop)" oluştur.
//   2) admob.readonly kapsamıyla bir refresh token al (ör. OAuth Playground).
//   3) Ortam değişkenleri: ADMOB_PUBLISHER_ID=pub-xxxxxxxxxxxxxxxx ADMOB_CLIENT_ID=… ADMOB_CLIENT_SECRET=… ADMOB_REFRESH_TOKEN=…
// Kullanım:
//   node tools/admob-gelir-raporu.mjs                 → son 7 gün, gün × uygulama × format, TL
//   node tools/admob-gelir-raporu.mjs --gun 30        → son 30 gün
//   node tools/admob-gelir-raporu.mjs --kuru          → istek gövdesini yazar, API'ye gitmez (kimlik gerekmez)

const PARA_BIRIMI = 'TRY';
const arg = process.argv.slice(2);
const gun = Number(arg[arg.indexOf('--gun') + 1]) || 7;
const kuru = arg.includes('--kuru');

const tarih = (d) => ({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() });
const bitis = new Date(); bitis.setDate(bitis.getDate() - 1); // AdMob dünü tamamlar
const baslangic = new Date(bitis); baslangic.setDate(bitis.getDate() - (gun - 1));

export const istekGovdesi = {
  reportSpec: {
    dateRange: { startDate: tarih(baslangic), endDate: tarih(bitis) },
    dimensions: ['DATE', 'APP', 'FORMAT'],
    metrics: ['ESTIMATED_EARNINGS', 'IMPRESSIONS', 'IMPRESSION_RPM', 'AD_REQUESTS', 'MATCH_RATE'],
    sortConditions: [{ dimension: 'DATE', order: 'ASCENDING' }],
    localizationSettings: { currencyCode: PARA_BIRIMI, languageCode: 'tr-TR' },
  },
};

const tl = (micros) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: PARA_BIRIMI }).format(Number(micros ?? 0) / 1e6);

async function erisimTokeni() {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.ADMOB_CLIENT_ID, client_secret: process.env.ADMOB_CLIENT_SECRET,
      refresh_token: process.env.ADMOB_REFRESH_TOKEN, grant_type: 'refresh_token',
    }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(`OAuth token alınamadı: ${JSON.stringify(j)}`);
  return j.access_token;
}

async function main() {
  console.log(`[AdMob Rapor] ${tarih(baslangic).day}.${tarih(baslangic).month} – ${tarih(bitis).day}.${tarih(bitis).month}.${tarih(bitis).year} · para birimi: ${PARA_BIRIMI}`);
  if (kuru) { console.log('[AdMob Rapor] kuru çalışma — istek gövdesi:\n' + JSON.stringify(istekGovdesi, null, 2)); return; }
  const eksik = ['ADMOB_PUBLISHER_ID', 'ADMOB_CLIENT_ID', 'ADMOB_CLIENT_SECRET', 'ADMOB_REFRESH_TOKEN'].filter((k) => !process.env[k]);
  if (eksik.length) { console.error(`[AdMob Rapor] eksik ortam değişkeni: ${eksik.join(', ')} (bkz. dosya başı)`); process.exit(2); }
  const token = await erisimTokeni();
  const r = await fetch(`https://admob.googleapis.com/v1/accounts/${process.env.ADMOB_PUBLISHER_ID}/networkReport:generate`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(istekGovdesi),
  });
  const veri = await r.json();
  if (!r.ok) throw new Error(`AdMob API hata ${r.status}: ${JSON.stringify(veri)}`);
  const baslik = veri.find((x) => x.header)?.header;
  if (baslik?.localizationSettings?.currencyCode && baslik.localizationSettings.currencyCode !== PARA_BIRIMI) {
    console.warn(`[AdMob Rapor] UYARI: rapor ${baslik.localizationSettings.currencyCode} döndü`);
  }
  const satirlar = veri.filter((x) => x.row).map(({ row }) => ({
    tarih: row.dimensionValues.DATE?.value, uygulama: row.dimensionValues.APP?.displayLabel, format: row.dimensionValues.FORMAT?.value,
    gelir: tl(row.metricValues.ESTIMATED_EARNINGS?.microsValue), gosterim: Number(row.metricValues.IMPRESSIONS?.integerValue ?? 0),
    rpm: tl(row.metricValues.IMPRESSION_RPM?.microsValue ?? Math.round((row.metricValues.IMPRESSION_RPM?.doubleValue ?? 0) * 1e6)),
  }));
  console.table(satirlar);
  const toplam = veri.filter((x) => x.row).reduce((a, { row }) => a + Number(row.metricValues.ESTIMATED_EARNINGS?.microsValue ?? 0), 0);
  console.log(`[AdMob Rapor] toplam tahmini gelir: ${tl(toplam)} (${PARA_BIRIMI})`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error('[AdMob Rapor]', e.message); process.exit(1); });
