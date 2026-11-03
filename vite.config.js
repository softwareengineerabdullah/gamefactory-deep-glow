import { defineConfig } from 'vite';

// Hangi template'in çalışacağı VITE_TEMPLATE ortam değişkeniyle seçilir:
//   npm run dev                              → template-empty
//   VITE_TEMPLATE=balon-patlat npm run dev   → templates/balon-patlat
export default defineConfig({
  base: './', // Capacitor dosyaları yerel olarak yükler; göreli yollar şart
  server: { host: true, port: 5180 },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000, // Phaser tek başına ~1.5 MB
  },
});
