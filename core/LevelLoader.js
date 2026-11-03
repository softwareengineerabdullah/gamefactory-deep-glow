// Seviyeleri /templates/<template-adi>/levels/*.json dosyalarından okur.
// Dosyalar derleme anında pakete girer (Capacitor'da ağ gerekmez) ve dosya adına göre sıralanır:
//   001.json, 002.json, ... → index 0, 1, ...

const TUM_SEVIYELER = import.meta.glob('../templates/*/levels/*.json', { eager: true, import: 'default' });

export class LevelLoader {
  constructor(templateId) {
    const onek = `../templates/${templateId}/levels/`;
    this.seviyeler = Object.keys(TUM_SEVIYELER)
      .filter((yol) => yol.startsWith(onek))
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
      .map((yol, index) => ({
        index,
        dosya: yol.slice(onek.length),
        ad: TUM_SEVIYELER[yol].ad ?? `Seviye ${index + 1}`,
        ...TUM_SEVIYELER[yol],
      }));
  }

  sayi() { return this.seviyeler.length; }
  tumu() { return this.seviyeler; }

  al(index) {
    const s = this.seviyeler[index];
    if (!s) throw new RangeError(`Seviye yok: ${index} (toplam ${this.sayi()})`);
    return s;
  }

  varMi(index) { return index >= 0 && index < this.seviyeler.length; }
}
