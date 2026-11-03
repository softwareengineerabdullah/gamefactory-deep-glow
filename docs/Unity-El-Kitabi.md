# Unity El Kitabı (Tolak Studio)

> Abdullah'ın 30 Ekim 2026 isteği: üst seviye, "yapay zekâyla yapıldığı belli olmayan" oyunlar için Unity'ye geçiş.
> Bu belge araştırmanın özetidir; **yeniden araştırmadan önce burayı oku**, eksik bir şey çıkarsa araştır ve buraya ekle.
> İlgili: `docs/Tasarim-Ses-Standartlari.md` (özgünlük/telif kuralları burada da geçerli).

## 0. Makinedeki durum (30 Ekim 2026'da doğrulandı)
| Konu | Durum | Ne gerekiyor |
|---|---|---|
| Unity Editor | 6000.4.0f1 (Unity 6.4) kurulu, Unity Hub kurulu | — |
| Lisans | ✅ Unity Personal aktif (30 Ekim 2026, Abdullah ekledi; Hub ekranında görünmese de çalışıyor) | — |
| Derleme modülleri | ✅ iOS, Android (OpenJDK, SDK & NDK), Web | — |
| Claude ↔ Unity köprüsü | ✅ `unity@unity-agent-plugin` eklentisi + Unity CLI 1.0.0-beta.15 (`~/.unity/bin/unity`) | Yeni sürüm: `unity self-update` |
| Yazılım şartları | ✅ Editörde bir kez kabul edildi (Abdullah) | — |

## 1. Unity'nin resmi Claude Code eklentisi (en önemli bulgu)
Unity, Eylül 2026'da Claude Code için birinci taraf bir eklenti yayınladı. 29 hazır beceri (skill) yüklüyor, Unity CLI ile **açık Editörü** sürmeyi sağlıyor: GameObject oluşturma/değiştirme, sahne ve varlık düzenleme, hiyerarşi okuma, C# çalıştırma, kurulum/lisans/derleme/log.
- Kurulum (Claude Code oturumunda, **Abdullah yazar**):
  ```
  /plugin marketplace add Unity-Technologies/unity-agent-plugin
  /plugin install unity@unity-agent-plugin
  ```
  Doğrulama: `/unity:` yazınca beceri listesi çıkmalı; `/plugin` içinde `unity` etkin görünmeli.
- Bizim için önemli beceriler: `/new-unity-project`, `/unity-cli`, `/unity-package-management`, `/urp-postprocessing`, `/validate-urp-render-graph-renderer-feature`, `/shader-graph-create-custom-node`, `/ui-uitk`, `/optimize-text-mesh-pro`, `/optimize-audio`, `/audio-setup-mixers`, `/implement-in-app-purchases`, `/levelplay-unity-integration`, `/build-live-game`, `/localization`.
- Unity'nin kendi notu: model Unity özelliklerinin çoğunu eklentisiz de kurabiliyor, ama eski yöntemlere kayıyor; eklenti doğruluğu sağlıyor.
- Topluluk alternatifleri (resmi olan varken gerek yok): CoplayDev "MCP for Unity", IvanMurzak "AI Game Developer", CoderGamester "mcp-unity". Bunlar üçüncü taraf koddur; kurmadan önce Abdullah'a sor.
- Kaynak: https://unity.com/blog/unity-plugin-for-claude-code · https://docs.unity.com/en-us/ai/unity-plugin/claude-code

## 1.1 Doğrulanmış çalışma akışı (30 Ekim 2026, test projesi `~/Desktop/Oyunlar/unity-test/IlkSahne`)
```bash
export PATH="$HOME/.unity/bin:$PATH" UNITY_NO_BANNER=1 UNITY_NO_PAGER=1
P=<proje yolu>; u(){ unity command "$@" --project-path $P --caller plugin --skill unity-cli --format json; }   # zsh'de değişkenle komut bölünmez, fonksiyon kullan
unity projects create "Ad" --path <klasör> --editor-version 6000.4.0f1 --template com.unity.template.urp-blank --non-interactive --no-cloud
unity pipeline install --project-path $P          # Editörü AÇMADAN önce
unity open $P; unity status --until-ready --project-path $P --timeout 600
u script recompile; u script recompile_status     # 'completed' + compilationFailed:false olana kadar bekle
u script eval --code 'OrnekSahne.Kur(); return "ok";'   # Editor betiğindeki statik metodu çalıştır
u capture game_view --source camera --width 1600 --height 900 --save_path Ekran/x.png   # yol proje içinde olmalı → Assets/Ekran/x.png
```
- Sahneyi elle YAML düzenleyerek değil, Editor C# kurucu betiğiyle (`Assets/Editor/*.cs`, `[MenuItem]` + statik metot) kur: tekrar çalıştırılabilir, Abdullah menüden de çalıştırabilir.
- Hazır toon shader: test projesinde `Assets/Shaders/TolakToon.shader` (kademeli ramp + gölge tonu + rim + ekran uzayında sabit kalınlıklı inverted hull çizgi + Lit'ten ShadowCaster/DepthOnly/DepthNormals). Yeni projeye kopyalanabilir.
- Dersler: üst üste silindirlerin tepeleri aynı yükseklikte olursa z-fighting (dilim dilim renk); geniş su/zemin gölge alırsa halka şeklinde gölge hatası → `shadowBias≈0.08`, `normalBias≈0.6`, gerekirse su `receiveShadows=false`. Çimde hafif halka izleri hâlâ var: baked ışığa geçince ya da zemin ağ yoğunluğunu artırınca çözülür.

## 2. Üretim hattı (bizim yöntem)
1. **Konsept + görsel yön onayı önce** (tek ekranlık örnek render ile). Acele prototip yok.
2. **Modelleme Blender'da** (insan kararıyla, telif bizde). Unity'ye FBX ya da glTF (Unity'nin resmi `com.unity.cloud.gltfast` paketi) ile gelir.
3. **Unity 6 + URP (Universal Render Pipeline), mobil şablon.**
4. Sahneyi Claude, Unity eklentisi/CLI ile kurar; Abdullah Editörde bakar, beğenmediğini söyler.
5. Derleme: iOS → Xcode projesi (sonra Xcode'dan arşiv), Android → AAB. Komut satırı: `-batchmode -nographics -projectPath ... -executeMethod Builder.BuildAndroid -quit -logFile -` (derleme metodu `Assets/Editor/` altında statik metot; parametreler `System.Environment.GetCommandLineArgs()` ile okunur).

## 2.5 Seçilen görsel stil: PREMIUM MİNİMAL (Abdullah, 30 Ekim 2026)
Çizgi film/toon denemesi "çocuk oyunu gibi" diye reddedildi. Seçilen: sade geometri, yumuşak ışık, boğuk sınırlı palet (Monument Valley / Alto hissi). Kalın kenar çizgisi, şeker renk, balon ağaç yok.
- Test: `unity-test/IlkSahne`, menü Tolak > Minimal Sahneyi Kur (`Assets/Editor/MinimalSahne.cs`), shader `Tolak/Minimal` (yarı-lambert sarma ışık, renkli gölge çarpanı, hafif gölge, yüksekliğe göre koyulaşma, sis) + `Tolak/Gokyuzu` (degrade skybox). Ortografik kamera (32°, 45°); dikey telefonda `orthographicSize` ≈ 16 (genişlik = 2·size·en/boy).
- Palet: kum #E6D8C3, taş #D9CAB3, kırık beyaz #F2EEE7, terrakota #C47A62, gül kurusu #D8A49C, adaçayı #9BB3A0, petrol #3F6B6E, kömür #3B3E4A, su #7FA7A6. Post: Neutral tonemap, kontrast −4, doygunluk −6, sıcaklık +4.
- Aşağıdaki §3 genel reçetedir; toon/çizgi maddeleri bu stilde kullanılmaz.

## 3. "Profesyonel, yapay zekâ gibi durmayan" görünüm reçetesi
Low-poly/stilize sahneleri güzel yapan şey geometri değil, **ışık ve renk**. Sıra:
1. **Siluet önce:** her nesne 40 px'te tanınmalı. Üçgenleri dış hattın değiştiği yere koy; ayrıntıyı normal map'e (cıvata, dikiş) ya da vertex color'a ver.
2. **Sabit palet:** oyun başına 16-32 renk, malzeme türleri (metal, kauçuk, boya, cam) renk/değerle ayrılsın. Varyasyon için yeni doku yerine **vertex color** ve **Material Variant**.
3. **Işık:** mobilde önce **baked (pişmiş) ışık**, Mixed değil. Statik nesneler lightmap; hareketliler **Light Probe**. Tek ana yönlü güneş (sol üst) + gökyüzü ambient. Baked AO köşelere derinlik verir. Geometri ya da ışık değişince yeniden pişir.
4. **Toon gölgelendirme:** Shader Graph ile 2-3 kademeli ramp (rampa doku) + rim light. Tamamen çizgi film bir görünümde **Unlit + elle boyanmış gradyan** da bir seçenek (ışık hesabı yok, en ucuz).
5. **Kenar çizgisi:** mobilde iki yol: (a) **inverted hull** (ters normal kopya) ayrı malzemede, karakter/öne çıkan nesnelerde; (b) **yalnızca derinlikten** tam ekran kenar algılama (DepthNormals ön geçişi gerektirmez, sabit maliyet). Cihazda ölçmeden karar verme.
6. **Post-processing (URP Volume):** tonemapping (Neutral ya da ACES), Color Adjustments, hafif Bloom (yalnızca ışık/neon vurgularında), hafif Vignette, **LUT ile renk düzenleme** (color grading mobilde görünüşü en çok değiştiren adım). Motion blur ve DOF mobilde yok.
7. **Juice:** her eylemde tween + parçacık + ses + haptik aynı karede (§5). Hareketsiz sahne "yapay" durur.
8. **Asla:** üretken yapay zekâ görselini son ürüne koyma (Unity AI üreteçleri dahil); kuralı `docs/Tasarim-Ses-Standartlari.md` §0.

## 4. Mobil performans (Unity 6 URP)
- **SRP Batcher açık**, mümkün olduğunca **ortak malzeme**, renk farkları için Material Variant. URP'de MaterialPropertyBlock kullanma.
- **GPU Resident Drawer:** büyük sahnelerde draw call düşürür. Açmak için SRP Batcher açık + BatchRendererGroup shader stripping "Keep All" + GPU Resident Drawer "Instanced Drawing". **Statik batching ile birlikte çalışmaz**, onu kapat. Derleme süresi uzar. Küçük tek ekranlı oyunda gerekmeyebilir; profilde ölç.
- Dinamik ışık sayısını düşük tut; şeffaflık ve parçacıkta overdraw'a dikkat; dokular ASTC; LOD grupları; gölge mesafesi kısa.
- Hedef: orta segment Android'de 60 fps. **Her zaman gerçek cihazda Profiler ile ölç.**
- Kaynak: https://docs.unity3d.com/Manual/optimizing-draw-calls-choose-method.html · https://docs.unity3d.com/6/Documentation/Manual/urp/gpu-resident-drawer.html · https://developer.android.com/games/optimize/lighting-for-mobile-games-with-unity · https://unity.com/how-to/mobile-game-optimization-tips-part-2

## 5. Paketler (seçilmiş)
| İş | Paket | Not |
|---|---|---|
| Tween/juice | **PrimeTween** (MIT, GitHub KyryloKuzyk/PrimeTween) | Bellek ayırmasız; DOTween ile yan yana çalışır. Kamera sarsıntısı hazır. Unity 6 uyumunu kurarken kontrol et. |
| Kamera | Cinemachine (resmi) | Takip, yumuşatma, sarsıntı (Impulse) |
| Seviye blokajı | ProBuilder, Polybrush (resmi) | Son modeller Blender'da |
| glTF içe aktarma | glTFast (resmi) | Blender çıktıları |
| UI | UI Toolkit (Unity 6 varsayılanı) ya da uGUI | Eklentinin `/ui` becerisi hangisini seçeceğini belirler |
| Metin | TextMeshPro | SDF yazı tipleri, OFL fontlar |
| Satın alma | Unity IAP | Eklentinin `/implement-in-app-purchases` becerisi |
| Reklam | AdMob (mevcut hesap) ya da LevelPlay | LevelPlay'e geçiş ayrı karar |
| Canlı içerik | Unity Gaming Services: Remote Config, Cloud Save, Analytics | `/build-live-game` |
- Asset Store'dan **satın alma** gerekiyorsa Abdullah onaylar ve öder. Kenney kullanılmaz (Abdullah kararı). Ücretsiz varlıkta yalnızca CC0, lisans `docs/lisans-defteri.md`'ye yazılır.

## 6. Oyun tasarımı (hybrid-casual / idle-arcade)
- **Çekirdek birkaç saniyede anlaşılmalı**; derinliği meta katmanları verir ama çekirdeği bastırmaz.
- Katmanlar: kanca (ilk 5 sn "vay" anı) → oturum döngüsü → meta (koleksiyon, harita, inşa edilen bir yer) → ekonomi. Oyuncu çekirdek dışındaki bir şey için geri gelir.
- Supersonic'in önerisi: en az 20-30 seviye (~1 saat oynanış) olmadan yayına çıkma; karar verdiren mekanikler idle-hybrid oyunlarda işe yarıyor.
- **Yavaş-hızlı tempo:** idle (birikim) evresi ile hızlı arcade evresini değiştir.
- Uzun ömür (Gold & Goblins gibi): canlı etkinlikler, sezonlar, düzenli yeni içerik; ekonomi simülasyonla doğrulanır.
- Kaynaklar: https://nextbiggames.com/2026/01/16/how-to-design-a-hit-hybrid-casual-game-supersonic-design-masterclass · https://gamegrowthadvisor.com/blog/2026-04-16-hybrid-casual-game-design-strategy-2026/ · https://www.pocketgamer.biz/deconstructing-a-100m-idle-game-what-5-years-of-gold-and-goblins-reveals-about-live-ops-and-retention/ · https://supersonic.com/learn/case-studies/hibox-and-supersonic-make-pick-me-up-a-hybrid-hit-with-deeper-gameplay/

## 7. Dürüst sınırlar
- Claude Unity'yi "öğrenip" kalıcı olarak hatırlamaz; kalıcı bilgi bu belge ve Unity eklentisinin becerileridir.
- Editörü görsel olarak sürmek (fareyle) yerine eklenti/CLI kullanılır; sonucu Claude ekran görüntüsü/render ile kontrol eder, son göz Abdullah'tır.
- Sanat kalitesinin tavanı Blender modellerinin ve ışık/renk çalışmasının kalitesidir. Bunu tek turda değil, örnek ekran → geri bildirim → düzeltme döngüsüyle yükselt.

## 8. Sıradaki adımlar
1. Abdullah: Unity Hub'da giriş + Personal lisans; iOS + Android modülleri; Claude Code'da eklentiyi kur (§0, §1).
2. Claude: lisans gelince boş URP mobil proje + test sahnesi (toon malzeme, baked ışık, post-processing) → render → Abdullah'a göster.
3. Görsel yön onaylanınca: konsept seçimi (bkz. `docs/OyunStudioSistemi.md`), tek oyuna odak.
