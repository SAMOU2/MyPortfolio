/* ==========================================================================
   Vercel — fonction serverless unique pour toute l'API.
   vercel.json réécrit « /api/(.*) » vers ce fichier : le chemin d'origine est
   conservé, donc le routeur Express (monté sur « /api ») reçoit bien
   /api/contact, /api/system, /api/network/test, /api/media/:id…
   ========================================================================== */
import app from '../server/app.js';

/* Vercel ne doit pas lire le corps de la requête : Express s'en charge
   (express.json pour le contact, express.raw pour les imports). */
export const config = { api: { bodyParser: false } };

export default app;
