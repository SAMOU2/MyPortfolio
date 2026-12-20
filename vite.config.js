import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Frontend React (Vite) — l'API Express tourne sur le port 4000.
export default defineConfig({
  plugins: [react()],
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
