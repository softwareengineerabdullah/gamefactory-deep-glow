// Template kaydı: yalnızca "hangi template aktif" bilgisini tutar ve onu yükler.
// Template'lerin iç mantığını bilmez; her template'in index.js dosyasının default export'unu olduğu gibi döndürür.
//
// Aktif template'i değiştirmek için:
//   - kalıcı olarak: VARSAYILAN_TEMPLATE değerini değiştir
//   - tek seferlik: VITE_TEMPLATE=<ad> npm run dev

export const VARSAYILAN_TEMPLATE = 'survivor-lite';

const YUKLEYICILER = import.meta.glob('../templates/*/index.js');

export function aktifTemplate() {
  return import.meta.env.VITE_TEMPLATE || VARSAYILAN_TEMPLATE;
}

export function templateListesi() {
  return Object.keys(YUKLEYICILER).map((yol) => yol.split('/')[2]);
}

export async function templateYukle(ad = aktifTemplate()) {
  const yukle = YUKLEYICILER[`../templates/${ad}/index.js`];
  if (!yukle) throw new Error(`Template bulunamadı: "${ad}". Mevcut: ${templateListesi().join(', ')}`);
  return (await yukle()).default;
}
