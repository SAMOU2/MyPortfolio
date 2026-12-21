/* ==========================================================================
   Samou Megharba — point d'entrée local / Render / VPS
   L'application Express vit dans server/app.js : ce fichier ne fait que
   l'écouter sur un port. Sur Vercel, c'est api/index.js qui sert l'application
   comme fonction serverless (aucun port à ouvrir).
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import app from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const hasBuild = fs.existsSync(path.join(path.resolve(__dirname, '..'), 'dist', 'index.html'));

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || '0.0.0.0';

const server = app.listen(PORT, HOST, () => {
  console.log(`\n👁  Samou Megharba — serveur local`);
  console.log(`    http://${HOST}:${PORT}  ${hasBuild ? '(interface compilée)' : '(API seule — lancez npm run build)'}`);
  console.log(
    `    API : /api/health · /api/profile · /api/projects · /api/status · /api/system · /api/network · /api/media\n`
  );
});

export default server;
