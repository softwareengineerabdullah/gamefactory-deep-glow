// Yeni oyun şablonu açar: template-empty'yi kopyalar, id/başlık/sahne anahtarını yeni ada çevirir.
// Kullanım: npm run yeni -- balon-patlat "Balon Patlat"
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const [ad, baslik] = process.argv.slice(2);

if (!ad || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(ad)) {
  console.error('Kullanım: npm run yeni -- <oyun-adi> ["Oyun Başlığı"]   (küçük harf, rakam ve tire)');
  process.exit(1);
}
const hedef = join(kok, 'templates', ad);
if (existsSync(hedef)) { console.error(`Zaten var: templates/${ad}`); process.exit(1); }

cpSync(join(kok, 'templates', 'template-empty'), hedef, { recursive: true });

const degistir = (dosya, ciftler) => {
  let s = readFileSync(dosya, 'utf8');
  for (const [a, b] of ciftler) s = s.split(a).join(b);
  writeFileSync(dosya, s);
};
degistir(join(hedef, 'index.js'), [
  ["id: 'template-empty'", `id: '${ad}'`],
  ["title: 'GameFactory'", `title: '${(baslik ?? ad).replace(/'/g, "\\'")}'`],
  ["subtitle: 'Merhaba, GameFactory hazır'", "subtitle: ''"],
  ['// Referans şablon. Yeni oyun: `npm run yeni -- oyun-adi` bu klasörü kopyalar.\n', ''],
]);
degistir(join(hedef, 'scenes', 'GameScene.js'), [["'template-empty:oyun'", `'${ad}:oyun'`]]);

console.log(`Hazır: templates/${ad}\nÇalıştır: VITE_TEMPLATE=${ad} npm run dev`);
