import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const desktop = mode === 'desktop';
  return {
    base: './',
    build: { outDir: desktop ? 'dist/desktop' : 'dist/web', emptyOutDir: true, chunkSizeWarningLimit: 700 },
    plugins: [
      VitePWA({
        disable: desktop,
        // A new version waits until the app is closed, so it never reloads during a run.
        registerType: 'prompt',
        // A separate script file, because the page's security policy blocks inline ones.
        injectRegister: 'script-defer',
        workbox: { globPatterns: ['**/*.{js,css,html,png}'] },
        manifest: {
          name: 'Locked In',
          short_name: 'Locked In',
          description: 'A clean, minimal aim trainer.',
          display: 'standalone',
          background_color: '#111112',
          theme_color: '#111112',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
      }),
    ],
  };
});
