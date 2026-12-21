import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* En développement, Vite renvoie le bureau (index.html) pour toutes les adresses.
   Ce greffon sert la vraie page 404 (public/404.html) dès qu'une adresse ne
   correspond à aucun fichier — pour pouvoir la voir comme en production. */
const page404 = () => ({
  name: 'samou-404',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      const url = (req.url || '/').split('?')[0];
      const interne =
        url === '/' ||
        url.startsWith('/@') || // client Vite, HMR
        url.startsWith('/src/') ||
        url.startsWith('/node_modules/') ||
        url.startsWith('/api/') ||
        url.startsWith('/uploads/') ||
        /\.[a-z0-9]+$/i.test(url); // fichiers réels (assets, .html, .pdf…)
      if (interne) return next();
      /* dossier du dossier public (par ex. /legacy/) : on sert son index.html */
      const dirIndex = path.join(process.cwd(), 'public', url, 'index.html');
      if (fs.existsSync(dirIndex)) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        fs.createReadStream(dirIndex).pipe(res);
        return;
      }
      const file = path.join(process.cwd(), 'public', '404.html');
      if (!fs.existsSync(file)) return next();
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      fs.createReadStream(file).pipe(res);
    });
  }
});

// Frontend React (Vite) — l'API Express tourne sur le port 4000.
export default defineConfig({
  plugins: [react(), page404()],
  // `host: 0.0.0.0` + `allowedHosts` : accès via le réseau local ou un proxy de dev
  // (Arena, tunnel) — le serveur de dev n'est jamais exposé en production.
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/uploads': { target: 'http://127.0.0.1:4000', changeOrigin: true }
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: false
  }
});
