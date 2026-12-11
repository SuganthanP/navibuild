import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { fileURLToPath, URL } from 'node:url';

/**
 * `npm run dev` serves plain HTTP, which is fine for everything except
 * Web Bluetooth: browsers only expose it on a secure origin, and a LAN
 * address like http://192.168.1.20:5173 is not one. `npm run dev:secure`
 * adds a self-signed certificate so the tablet can reach the model.
 */
export default defineConfig(({ mode }) => ({
  /**
   * GitHub Pages serves a project repo from a subpath, so the built assets
   * have to be requested from `/navibuild/` rather than `/`. The deploy
   * workflow sets BASE_PATH; local builds keep the root and are unaffected.
   */
  base: process.env['BASE_PATH'] ?? '/',
  plugins: [react(), tailwindcss(), ...(mode === 'secure' ? [basicSsl()] : [])],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: true, // bind 0.0.0.0 so the kiosk tablet can reach the dev server over Wi-Fi
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: true,
    port: 4173,
  },
}));
