/* ==========================================================================
   Samou Megharba — serveur Express
   • API du portfolio  (profil, projets, compétences, contact, statut)
   • Sert l'application React compilée par Vite (dist/)
   ========================================================================== */
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { systemReport, networkReport, connectivityTest } from './probe.js';

import {
  profile,
  projects,
  skills,
  stats,
  education,
  languages,
  techChart
} from '../src/os/data.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const expressVersion = String(pkg.dependencies?.express || '').replace(/^[^\d]*/, '') || '4';
const distDir = path.join(rootDir, 'dist');
const dataDir = path.join(__dirname, 'data');
const messagesFile = path.join(dataDir, 'messages.jsonl');
const uploadDir = path.join(__dirname, 'uploads');
const mediaIndexFile = path.join(uploadDir, 'index.json');
const startedAt = new Date();

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadDir, { recursive: true });
['image', 'audio', 'video'].forEach((kind) => fs.mkdirSync(path.join(uploadDir, kind), { recursive: true }));

/* --------------------------------------------------- médiathèque */
const MEDIA_FOLDERS = { image: '/home/samuel/Images', audio: '/home/samuel/Musique', video: '/home/samuel/Vidéos' };
const EXT_KINDS = {
  jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', gif: 'image', avif: 'image', svg: 'image',
  mp3: 'audio', ogg: 'audio', oga: 'audio', wav: 'audio', flac: 'audio', m4a: 'audio', aac: 'audio', opus: 'audio',
  mp4: 'video', webm: 'video', mov: 'video', mkv: 'video', ogv: 'video'
};

function readMedia() {
  try {
    const raw = JSON.parse(fs.readFileSync(mediaIndexFile, 'utf8'));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeMedia(items) {
  fs.writeFileSync(mediaIndexFile, JSON.stringify(items, null, 2));
}

function safeName(input) {
  const base = String(input || 'fichier')
    .replace(/[\u0000-\u001f]/g, '')
    .replace(/[\\/:*?"<>|]/g, '-')
    .trim();
  return (base || 'fichier').slice(0, 120);
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

/* En-têtes de sécurité (sans blocage d'iframe : la preview Arena doit pouvoir
   afficher le site dans un cadre). */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

/* --------------------------------------------------------------- API */
const api = express.Router();

api.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'samuel-os-api', time: new Date().toISOString() });
});

api.get('/profile', (req, res) => {
  res.json({ profile, stats });
});

api.get('/projects', (req, res) => {
  res.json({ count: projects.length, projects });
});

api.get('/skills', (req, res) => {
  res.json({ skills, education, languages, techChart });
});

api.get('/status', (req, res) => {
  let messages = 0;
  try {
    if (fs.existsSync(messagesFile)) {
      messages = fs.readFileSync(messagesFile, 'utf8').split('\n').filter(Boolean).length;
    }
  } catch {
    messages = 0;
  }
  res.json({
    status: 'online',
    service: 'Express',
    version: '1.0.0',
    stack: `Node ${process.version} · Express ${expressVersion}`,
    startedAt: startedAt.toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    node: process.version,
    messages,
    projects: projects.length
  });
});

/* ---------------------------------------- sondes réelles (bash + Express) */
api.get('/system', async (req, res) => {
  try {
    res.json(await systemReport());
  } catch (err) {
    res.status(500).json({ ok: false, error: 'Mesure système impossible.', detail: err.message });
  }
});

api.get('/network', async (req, res) => {
  try {
    res.json(await networkReport());
  } catch (err) {
    res.status(500).json({ ok: false, error: 'Mesure réseau impossible.', detail: err.message });
  }
});

api.get('/network/test', async (req, res) => {
  try {
    res.json(await connectivityTest());
  } catch (err) {
    res.status(500).json({ ok: false, error: 'Test de connexion impossible.', detail: err.message });
  }
});

/* ------------------------------------------------------- médiathèque */
api.get('/media', (req, res) => {
  const kind = String(req.query.kind || '');
  const items = readMedia()
    .filter((m) => !kind || m.kind === kind)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
  res.json({ count: items.length, items, folders: MEDIA_FOLDERS });
});

api.post('/upload', express.raw({ type: '*/*', limit: '150mb' }), (req, res) => {
  const name = safeName(req.query.name);
  const mime = String(req.get('content-type') || 'application/octet-stream').split(';')[0].trim();
  const ext = (name.includes('.') ? name.split('.').pop() : '').toLowerCase();
  if (mime === 'image/svg+xml') {
    return res.status(415).json({ ok: false, error: 'Les SVG ne sont pas acceptés (sécurité). Utilisez PNG, JPEG ou WebP.' });
  }
  let kind = mime.split('/')[0];
  if (!MEDIA_FOLDERS[kind]) kind = EXT_KINDS[ext] || '';
  if (!MEDIA_FOLDERS[kind]) {
    return res.status(415).json({ ok: false, error: 'Format non pris en charge (image, audio ou vidéo uniquement).' });
  }
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({ ok: false, error: 'Fichier vide ou absent.' });
  }

  const id = crypto.randomUUID();
  const diskName = `${id}.${ext || (kind === 'image' ? 'png' : kind === 'audio' ? 'mp3' : 'mp4')}`;
  try {
    fs.writeFileSync(path.join(uploadDir, kind, diskName), req.body);
  } catch (err) {
    console.error('Import impossible :', err.message);
    return res.status(500).json({ ok: false, error: 'Écriture impossible sur le disque.' });
  }

  const item = {
    id,
    name,
    kind,
    mime,
    size: req.body.length,
    at: new Date().toISOString(),
    file: diskName,
    url: `/uploads/${kind}/${diskName}`,
    folder: MEDIA_FOLDERS[kind]
  };
  const items = readMedia();
  items.push(item);
  writeMedia(items);

  console.log(`📥 Import ${kind} : ${name} (${Math.round(item.size / 1024)} Kio) → ${MEDIA_FOLDERS[kind]}`);
  res.json({ ok: true, item, folder: MEDIA_FOLDERS[kind] });
});

api.delete('/media/:id', (req, res) => {
  const items = readMedia();
  const index = items.findIndex((m) => m.id === req.params.id);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Média introuvable.' });
  const [item] = items.splice(index, 1);
  try {
    fs.unlinkSync(path.join(uploadDir, item.kind, item.file));
  } catch {
    /* fichier déjà absent */
  }
  writeMedia(items);
  res.json({ ok: true });
});

/* Formulaire de contact : validation + stockage local (JSONL) */
const recentSubmissions = new Map();

api.post('/contact', (req, res) => {
  const { name, email, message } = req.body || {};
  const clean = (v) => (typeof v === 'string' ? v.trim() : '');
  const data = { name: clean(name), email: clean(email), message: clean(message) };

  if (!data.name || !data.email || !data.message) {
    return res.status(422).json({ ok: false, error: 'Tous les champs sont obligatoires.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) {
    return res.status(422).json({ ok: false, error: 'Adresse e-mail invalide.' });
  }
  if (data.message.length < 10) {
    return res.status(422).json({ ok: false, error: 'Le message est trop court (10 caractères minimum).' });
  }
  if (data.name.length > 120 || data.email.length > 160 || data.message.length > 4000) {
    return res.status(413).json({ ok: false, error: 'Message trop long.' });
  }

  const ip = req.ip || 'unknown';
  const last = recentSubmissions.get(ip) || 0;
  if (Date.now() - last < 20000) {
    return res.status(429).json({ ok: false, error: 'Merci de patienter quelques secondes avant un nouvel envoi.' });
  }
  recentSubmissions.set(ip, Date.now());

  const entry = { ...data, at: new Date().toISOString(), ip };
  try {
    fs.appendFileSync(messagesFile, JSON.stringify(entry) + '\n');
  } catch (err) {
    console.error('Impossible d’enregistrer le message :', err.message);
    return res.status(500).json({ ok: false, error: 'Enregistrement impossible pour le moment.' });
  }

  console.log(`✉  Nouveau message de ${data.name} <${data.email}>`);
  res.json({
    ok: true,
    message: 'Message reçu. Samuel vous répondra dès que possible.',
    replyTo: profile.email
  });
});

app.use('/api', api);

/* 404 JSON pour les routes API inconnues */
app.use('/api', (req, res) => res.status(404).json({ ok: false, error: 'Route API inconnue.' }));

/* Erreurs de corps de requête (fichier trop volumineux…) */
app.use((err, req, res, next) => {
  if (!err) return next();
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ ok: false, error: 'Fichier trop volumineux (150 Mo maximum).' });
  }
  console.error('Erreur serveur :', err.message);
  res.status(500).json({ ok: false, error: 'Erreur interne du serveur.' });
});

/* Médiathèque : fichiers importés (images, sons, vidéos) */
app.use('/uploads', express.static(uploadDir, { index: false, maxAge: '1h' }));

/* --------------------------------------------------- frontend compilé */
const hasBuild = fs.existsSync(path.join(distDir, 'index.html'));
if (hasBuild) {
  /* `index` : « / » et tout dossier contenant un index.html (par ex. /legacy/) */
  app.use(express.static(distDir, { index: ['index.html'], maxAge: '1h' }));
  const spa = path.join(distDir, 'index.html');
  const notFound = path.join(distDir, '404.html');
  /* toute autre adresse : vraie page 404 (le bureau vit sur « / ») */
  app.get('*', (req, res) => {
    res.status(404);
    if (fs.existsSync(notFound)) res.sendFile(notFound);
    else res.sendFile(spa);
  });
} else {
  app.get('*', (req, res) => {
    res
      .status(200)
      .type('html')
      .send(`<!doctype html><html lang="fr"><meta charset="utf-8">
        <title>Samou Megharba — API prête</title>
        <body style="font-family:system-ui;background:#08111a;color:#e6f1f5;padding:40px;line-height:1.6">
        <h1>API Samou Megharba en ligne</h1>
        <p>Le build React n’a pas encore été généré.</p>
        <pre style="background:#101b24;padding:16px;border-radius:8px">npm run build   # compile le frontend
npm start       # sert le site + l'API</pre>
        <p>Ou lancez <code>npm run dev</code> (Vite + API).</p>
        <p><a style="color:#3ddc84" href="/api/health">/api/health</a></p></body></html>`);
  });
}

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(`\n👁  Samou Megharba — serveur local`);
  console.log(`    http://${HOST}:${PORT}  ${hasBuild ? '(interface compilée)' : '(API seule — lancez npm run build)'}`);
  console.log(
    `    API : /api/health · /api/profile · /api/projects · /api/status · /api/system · /api/network · /api/media\n`
  );
});
