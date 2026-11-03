# Ortak varlıklar

Tüm oyunlarda kullanılan UI sesleri, yazı tipleri ve simgeler buraya konur.
Core, `ui-tik` anahtarlı bir ses yüklüyse butonlarda çalar; yoksa sessizce geçer.

Bir template ortak bir varlığı şöyle yükler:

```js
scene.load.audio('ui-tik', new URL('../../assets/shared/ui-tik.mp3', import.meta.url).href);
```
