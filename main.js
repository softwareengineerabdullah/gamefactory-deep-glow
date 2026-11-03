import { GameLoop } from './core/GameLoop.js';
import { templateYukle } from './core/templates.js';

templateYukle()
  .then((template) => {
    const dongu = new GameLoop(template, { parent: 'oyun' }).start();
    // Geliştirme: ?oyna → menüyü atlayıp oyunu başlatır (simülatör/otomatik test için)
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('oyna')) setTimeout(() => dongu.seviyeVerisiyleBaslat({ ad: 'Fabrika' }, { index: 0 }), 2500);
    return dongu;
  })
  .catch((hata) => {
    document.body.innerHTML = `<p style="color:#fff;font:16px sans-serif;padding:24px">${hata.message}</p>`;
    console.error(hata);
  });
