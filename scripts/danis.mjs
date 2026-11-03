#!/usr/bin/env node
// Çok modelli danışıklı çalışma: Claude (ana geliştirici) gerektiğinde başka yapay zekâlara danışır.
//   node scripts/danis.mjs listele                                  → hangi sağlayıcının anahtarı hazır
//   node scripts/danis.mjs sor <sağlayıcı|hepsi> "istek" [--dosya yol.md] [--model ad]
//   node scripts/danis.mjs modeller <sağlayıcı>                     → anahtarın erişebildiği modeller
//   node scripts/danis.mjs gorsel "istek" [--cikti ad.png]          → Gemini ile görsel (assets/danis/)
// Sağlayıcılar: gemini, deepseek, openai, grok, mistral. Yeni sağlayıcı = SAGLAYICILAR'a bir satır.
// Anahtar: <SAĞLAYICI>_API_KEY ortam değişkeni ya da ~/.config/deepglow/<sağlayıcı>.key (sohbete yazılmaz).
// Kural: danışmanlar yalnızca ÖNERİR. Cevaptaki komut/kod otomatik çalıştırılmaz; Claude inceler, Abdullah onaylar.
// Gönderilen: docs/Danisman-Brief.md + istek + (varsa) --dosya. Anahtar, şifre, e-posta gönderilmez.
import { readFileSync, writeFileSync, mkdirSync, appendFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
// tur 'openai' = OpenAI uyumlu /chat/completions. Model adlarını `modeller` komutuyla doğrula; env ile değiştirilebilir.
const SAGLAYICILAR = {
  gemini:   { tur: 'gemini', taban: 'https://generativelanguage.googleapis.com/v1beta', model: process.env.GEMINI_MODEL ?? 'gemini-3.8-flash', gorsel: process.env.GEMINI_IMAGE_MODEL ?? 'gemini-3.1-flash-image' },
  deepseek: { tur: 'openai', taban: 'https://api.deepseek.com', model: process.env.DEEPSEEK_MODEL ?? 'deepseek-reasoner' },
  openai:   { tur: 'openai', taban: 'https://api.openai.com/v1', model: process.env.OPENAI_MODEL ?? 'gpt-5' },
  grok:     { tur: 'openai', taban: 'https://api.x.ai/v1', model: process.env.GROK_MODEL ?? 'grok-4' },
  mistral:  { tur: 'openai', taban: 'https://api.mistral.ai/v1', model: process.env.MISTRAL_MODEL ?? 'mistral-large-latest' },
};

const anahtar = (ad) => {
  const e = process.env[`${ad.toUpperCase()}_API_KEY`];
  if (e) return e.trim();
  const f = join(homedir(), '.config/deepglow', `${ad}.key`);
  return existsSync(f) ? readFileSync(f, 'utf8').trim() : null;
};
const arg = (ad) => { const i = process.argv.indexOf(ad); return i > -1 ? process.argv[i + 1] : null; };
const brief = () => { const f = join(KOK, 'docs/Danisman-Brief.md'); return existsSync(f) ? readFileSync(f, 'utf8') : ''; };
const gunluk = (ad, istek) => {
  const d = join(KOK, 'assets/danis'); mkdirSync(d, { recursive: true });
  appendFileSync(join(d, 'gunluk.md'), `- ${new Date().toISOString()} · ${ad} · ${istek.slice(0, 160).replace(/\n/g, ' ')}\n`);
};
const kurulumIpucu = (ad) => `${ad} anahtarı yok. Anahtarı kopyala ve çalıştır:\n  ! mkdir -p ~/.config/deepglow && pbpaste > ~/.config/deepglow/${ad}.key && chmod 600 ~/.config/deepglow/${ad}.key`;

async function sor(ad, metin, modelAd) {
  const s = SAGLAYICILAR[ad]; if (!s) throw new Error(`Bilinmeyen sağlayıcı: ${ad}`);
  const k = anahtar(ad); if (!k) throw new Error(kurulumIpucu(ad));
  const model = modelAd ?? s.model;
  if (s.tur === 'gemini') {
    const r = await fetch(`${s.taban}/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': k }, body: JSON.stringify({ contents: [{ parts: [{ text: metin }] }] }) });
    const j = await r.json(); if (!r.ok) throw new Error(`${ad} ${r.status}: ${j.error?.message}`);
    return { model, cevap: j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '' };
  }
  const r = await fetch(`${s.taban}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${k}` }, body: JSON.stringify({ model, messages: [{ role: 'user', content: metin }] }) });
  const j = await r.json(); if (!r.ok) throw new Error(`${ad} ${r.status}: ${j.error?.message ?? JSON.stringify(j).slice(0, 200)}`);
  return { model, cevap: j.choices?.[0]?.message?.content ?? '' };
}

const [, , komut, a2, a3] = process.argv;
const istekMetni = (x) => (x && !x.startsWith('--') ? x : '');

if (komut === 'listele') {
  for (const ad of Object.keys(SAGLAYICILAR)) console.log(`${anahtar(ad) ? '✅ hazır ' : '⬜ anahtar yok'}  ${ad}  (${SAGLAYICILAR[ad].model})`);
} else if (komut === 'modeller') {
  const s = SAGLAYICILAR[a2]; const k = s && anahtar(a2);
  if (!s) { console.error('Bilinmeyen sağlayıcı'); process.exit(2); } if (!k) { console.error(kurulumIpucu(a2)); process.exit(2); }
  const r = s.tur === 'gemini' ? await fetch(`${s.taban}/models?pageSize=100`, { headers: { 'x-goog-api-key': k } }) : await fetch(`${s.taban}/models`, { headers: { authorization: `Bearer ${k}` } });
  const j = await r.json(); if (!r.ok) { console.error('Hata:', j.error?.message); process.exit(1); }
  for (const m of j.models ?? j.data ?? []) console.log((m.name ?? m.id).replace('models/', ''));
} else if (komut === 'sor') {
  const istek = istekMetni(a3); if (!istek) { console.error('İstek metni gerekli'); process.exit(2); }
  const dosya = arg('--dosya');
  const metin = `${brief()}\n\n---\nEKLİ DOSYA:\n${dosya ? readFileSync(dosya, 'utf8') : '(yok)'}\n\n---\nİSTEK:\n${istek}`;
  const adlar = a2 === 'hepsi' ? Object.keys(SAGLAYICILAR).filter((x) => anahtar(x)) : [a2];
  if (!adlar.length) { console.error('Hazır sağlayıcı yok. `listele` ile bak.'); process.exit(2); }
  const sonuc = await Promise.allSettled(adlar.map((ad) => { gunluk(ad, istek); return sor(ad, metin, arg('--model')); }));
  sonuc.forEach((x, i) => console.log(`\n===== ${adlar[i]}${x.status === 'fulfilled' ? ` (${x.value.model})` : ''} =====\n${x.status === 'fulfilled' ? x.value.cevap : 'HATA: ' + x.reason.message}`));
} else if (komut === 'gorsel') {
  const istek = istekMetni(a2); if (!istek) { console.error('İstek metni gerekli'); process.exit(2); }
  const s = SAGLAYICILAR.gemini, k = anahtar('gemini'); if (!k) { console.error(kurulumIpucu('gemini')); process.exit(2); }
  gunluk('gemini-gorsel', istek);
  const r = await fetch(`${s.taban}/models/${s.gorsel}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': k }, body: JSON.stringify({ contents: [{ parts: [{ text: `${brief()}\n\nGÖRSEL İSTEĞİ:\n${istek}` }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
  const j = await r.json(); if (!r.ok) { console.error('Hata:', j.error?.message); process.exit(1); }
  const p = j.candidates?.[0]?.content?.parts?.find((x) => x.inlineData); if (!p) { console.error('Görsel gelmedi'); process.exit(1); }
  const d = join(KOK, 'assets/danis'); mkdirSync(d, { recursive: true });
  const yol = join(d, arg('--cikti') ?? `gorsel-${Date.now()}.png`); writeFileSync(yol, Buffer.from(p.inlineData.data, 'base64')); console.log('Kaydedildi:', yol);
} else { console.error('Kullanım: danis.mjs listele | sor <saglayici|hepsi> "istek" | modeller <saglayici> | gorsel "istek"'); process.exit(2); }
