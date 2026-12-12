import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';

// Dev only: serve the Vercel-style /api/* functions (youtube, gemini, plantid,
// weather, push, cron/tick) from `npm run dev`, so `vercel dev` is not required
// locally. Server-only vars (GEMINI_API_KEY, PLANT_ID_API_KEY, WEATHER_API_KEY,
// FIREBASE_SERVICE_ACCOUNT, CRON_SECRET, ...) are loaded from .env into
// process.env here and are never sent to the browser (they have no VITE_ prefix).
function localApi() {
  return {
    name: 'plantaid-local-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [k, v] of Object.entries(env)) {
        if (process.env[k] === undefined) process.env[k] = v;
      }
      server.middlewares.use('/api', async (req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const name = url.pathname.replace(/^\/+|\/+$/g, '');
        // only plain handler names; never the private _lib helpers
        if (!/^[a-z0-9][a-z0-9/_-]*$/i.test(name) || name.startsWith('_lib')) return next();
        const file = path.join(process.cwd(), 'api', `${name}.js`);
        if (!fs.existsSync(file)) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.js`);
          req.url = `/api/${name}${url.search}`;
          await mod.default(req, res);
        } catch (err) {
          console.error(`[local-api] ${name} handler failed:`, err?.message);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
          }
          res.end(JSON.stringify({ status: 'unavailable', error: 'handler_failed', videos: [] }));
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