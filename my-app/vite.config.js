import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Dev only: serve the Vercel-style /api/youtube function from `npm run dev`, so
// `vercel dev` is not required locally. Server-only vars (YOUTUBE_API_KEY, ...) are
// loaded from .env into process.env here and are never sent to the browser.
function localApi() {
  return {
    name: 'plantaid-local-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [k, v] of Object.entries(env)) {
        if (process.env[k] === undefined) process.env[k] = v;
      }
      server.middlewares.use('/api/youtube', async (req, res) => {
        try {
          const mod = await server.ssrLoadModule('/api/youtube.js');
          req.url = `/api/youtube${req.url === '/' ? '' : req.url}`;
          await mod.default(req, res);
        } catch (err) {
          console.error('[local-api] youtube handler failed:', err?.message);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ status: 'unavailable', videos: [] }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    localApi(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico'],
      // Adds the "tap a reminder notification to open PlantAid" handler.
      workbox: {
        importScripts: ['/notification-sw.js'],
      },
      manifest: {
        name: 'PlantAid',
        short_name: 'PlantAid',
        description: 'Plant Care Assistant',
        theme_color: '#22c55e',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
});