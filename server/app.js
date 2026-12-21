/* ==========================================================================
   Samou Megharba — application Express (module réutilisable)
   • API du portfolio  (profil, projets, compétences, contact, statut)
   • Sert l'application React compilée par Vite (dist/)

   Le module exporte l'application : server/index.js l'écoute en local et sur
   Render, api/index.js la sert comme fonction serverless sur Vercel.
   ========================================================================== */
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

import { systemReport, networkReport, connectivityTest } from './probe.js';
import { searchWeb } from './search.js';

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
let pkg = { dependencies: { express: '4' } };
try {
  pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
} catch {
  /* paquet non embarqué (fonction serverless) : version par défaut */
}
const expressVersion = String(pkg.dependencies?.express || '').replace(/^[^\d]*/, '') || '4';
const distDir = path.join(rootDir, 'dist');
/* Dossiers d'écriture : à côté du code en local, dans os.tmpdir() quand le
   disque du projet est en lecture seule (Vercel : /var/task est figé).
   Les variables DATA_DIR / UPLOAD_DIR permettent de forcer un autre chemin. */
function writableDir(envKey, name) {
  const candidates = [
    process.env[envKey],
    path.join(__dirname, name),
    path.join(os.tmpdir(), 'samou-megharba', name)
  ].filter(Boolean);
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const probe = path.join(dir, '.write-test');
      fs.writeFileSync(probe, 'ok');
      fs.unlinkSync(probe);
      return dir;
    } catch {
      /* dossier suivant */
    }
  }
  return os.tmpdir();
}

const dataDir = writableDir('DATA_DIR', 'data');
const messagesFile = path.join(dataDir, 'messages.jsonl');
const uploadDir = writableDir('UPLOAD_DIR', 'uploads');
const mediaIndexFile = path.join(uploadDir, 'index.json');
/* la corbeille est un vrai dossier : les fichiers supprimés y sont déplacés */
const trashDir = path.join(uploadDir, 'trash');
const trashIndexFile = path.join(uploadDir, 'trash.json');
const startedAt = new Date();

['image', 'audio', 'video', 'trash'].forEach((kind) => {
  try {
    fs.mkdirSync(path.join(uploadDir, kind), { recursive: true });
  } catch {
    /* sous-dossier secondaire inaccessible : sans gravité */
  }
});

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

function readTrash() {
  try {
    const raw = JSON.parse(fs.readFileSync(trashIndexFile, 'utf8'));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeTrash(items) {
  fs.writeFileSync(trashIndexFile, JSON.stringify(items, null, 2));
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
    projects: projects.length,
    certifications: readCerts().length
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

/* --------------------------------- recherche web (résultats dans l'OS) */
const searchCache = new Map();
api.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 200);
  if (!q) return res.status(400).json({ ok: false, error: 'Requête vide.', results: [] });
  const key = q.toLowerCase();
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) {
    return res.json({
      ok: true,
      query: q,
      source: hit.source || 'DuckDuckGo',
      cached: true,
      count: hit.results.length,
      results: hit.results
    });
  }
  const found = await searchWeb(q);
  if (!found.ok) {
    return res.status(502).json({ ok: false, query: q, error: found.error, detail: found.detail, results: [] });
  }
  if (searchCache.size > 120) searchCache.delete(searchCache.keys().next().value);
  searchCache.set(key, { at: Date.now(), source: found.source, results: found.results });
  res.json({
    ok: true,
    query: q,
    source: found.source || 'DuckDuckGo',
    count: found.results.length,
    results: found.results
  });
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
  /* Hébergement serverless : disque éphémère + corps limité à 4,5 Mo.
     On refuse côté serveur pour que le navigateur prenne le relais (repli local). */
  if (process.env.VERCEL) {
    return res.status(501).json({
      ok: false,
      error: 'Import serveur indisponible sur Vercel : le fichier reste visible pendant la session.'
    });
  }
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

/* ------------------------------------------- corbeille (vraie, réversible) */
api.get('/trash', (req, res) => {
  const items = readTrash().sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)));
  res.json({ count: items.length, items });
});

api.delete('/media/:id', (req, res) => {
  const items = readMedia();
  const index = items.findIndex((m) => m.id === req.params.id);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Média introuvable.' });
  const [item] = items.splice(index, 1);
  writeMedia(items);
  /* le fichier ne disparaît pas : il est déplacé dans uploads/trash */
  const ext = String(item.file || '').includes('.') ? item.file.split('.').pop() : 'bin';
  const trashFile = `${item.id}.${ext}`;
  let moved = true;
  try {
    fs.renameSync(path.join(uploadDir, item.kind, item.file), path.join(trashDir, trashFile));
  } catch {
    moved = false; /* fichier déjà absent : la fiche reste récupérable */
  }
  const entry = {
    ...item,
    deletedAt: new Date().toISOString(),
    trashFile,
    file: trashFile,
    url: moved ? `/uploads/trash/${trashFile}` : item.url,
    restorable: moved
  };
  const trash = readTrash();
  trash.unshift(entry);
  writeTrash(trash);
  console.log(`🗑️  Corbeille : ${item.name}`);
  res.json({ ok: true, item: entry });
});

api.post('/trash/:id/restore', (req, res) => {
  const trash = readTrash();
  const index = trash.findIndex((t) => t.id === req.params.id);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Élément absent de la corbeille.' });
  const [entry] = trash.splice(index, 1);
  let restored = true;
  try {
    fs.renameSync(path.join(trashDir, entry.trashFile), path.join(uploadDir, entry.kind, entry.file));
  } catch {
    restored = false;
  }
  if (!restored) {
    writeTrash(trash);
    return res.status(409).json({ ok: false, error: 'Fichier introuvable sur le disque.' });
  }
  const item = { ...entry };
  delete item.deletedAt;
  delete item.trashFile;
  delete item.restorable;
  const items = readMedia();
  if (!items.some((m) => m.id === item.id)) items.push(item);
  writeMedia(items);
  writeTrash(trash);
  console.log(`♻️  Restauré : ${item.name}`);
  res.json({ ok: true, item });
});

api.delete('/trash/:id', (req, res) => {
  const trash = readTrash();
  const index = trash.findIndex((t) => t.id === req.params.id);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Élément absent de la corbeille.' });
  const [entry] = trash.splice(index, 1);
  try {
    fs.unlinkSync(path.join(trashDir, entry.trashFile));
  } catch {
    /* déjà effacé */
  }
  writeTrash(trash);
  res.json({ ok: true });
});

api.delete('/trash', (req, res) => {
  const trash = readTrash();
  trash.forEach((entry) => {
    try {
      fs.unlinkSync(path.join(trashDir, entry.trashFile));
    } catch {
      /* déjà effacé */
    }
  });
  writeTrash([]);
  console.log(`🧹 Corbeille vidée (${trash.length} élément(s))`);
  res.json({ ok: true, removed: trash.length });
});

/* ------------------------------------------ certifications (vraies, gardées)
   Le fichier importé est écrit dans uploads/certifications/ et son entrée dans
   data/certifications.json : il survit au rechargement, au redémarrage du
   serveur et se retrouve depuis n'importe quel navigateur. */
const certDir = path.join(uploadDir, 'certifications');
try {
  fs.mkdirSync(certDir, { recursive: true });
} catch {
  /* dossier secondaire inaccessible : l'API répondra 500 à l'import */
}
const certIndexFile = path.join(dataDir, 'certifications.json');
const CERT_MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };
const CERT_MAX = 25 * 1024 * 1024;

function readCerts() {
  try {
    const raw = JSON.parse(fs.readFileSync(certIndexFile, 'utf8'));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeCerts(items) {
  fs.writeFileSync(certIndexFile, JSON.stringify(items, null, 2));
}

/* Le contenu doit vraiment être un PDF ou une image : on lit sa signature,
   pas seulement l'extension annoncée. */
function certSignature(buf) {
  if (!buf || buf.length < 16) return '';
  if (buf.slice(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (buf[0] === 0x89 && buf.slice(1, 4).toString('latin1') === 'PNG') return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return 'webp';
  return '';
}

api.get('/certifications', (req, res) => {
  const items = readCerts().sort((a, b) => String(b.at).localeCompare(String(a.at)));
  res.json({ ok: true, count: items.length, items });
});

api.post('/certifications', express.raw({ type: '*/*', limit: '30mb' }), (req, res) => {
  if (process.env.VERCEL) {
    return res.status(501).json({
      ok: false,
      error: 'Sur Vercel le disque n’est pas conservé : importez le certificat depuis une instance avec stockage (Render, VPS, local).'
    });
  }
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({ ok: false, error: 'Fichier vide ou absent.' });
  }
  if (req.body.length > CERT_MAX) {
    return res.status(413).json({ ok: false, error: 'Certificat trop volumineux (25 Mo maximum).' });
  }
  const kind = certSignature(req.body);
  if (!kind) {
    return res.status(415).json({ ok: false, error: 'Seuls les PDF, PNG, JPEG et WebP sont acceptés.' });
  }

  const name = safeName(req.query.name);
  const fallback = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const title = safeName(req.query.title || fallback || 'Certificat');
  const id = crypto.randomUUID();
  const diskName = `${id}.${kind}`;
  try {
    fs.writeFileSync(path.join(certDir, diskName), req.body);
  } catch (err) {
    console.error('Certificat : écriture impossible :', err.message);
    return res.status(500).json({ ok: false, error: 'Écriture impossible sur le disque.' });
  }

  const item = {
    id,
    title,
    name,
    kind,
    mime: CERT_MIME[kind],
    size: req.body.length,
    at: new Date().toISOString(),
    file: diskName,
    url: `/uploads/certifications/${diskName}`
  };
  const items = readCerts();
  items.unshift(item);
  writeCerts(items);
  console.log(`🎓 Certificat importé : ${title} (${Math.round(item.size / 1024)} Kio)`);
  res.json({ ok: true, item, count: items.length });
});

api.delete('/certifications/:id', (req, res) => {
  const items = readCerts();
  const index = items.findIndex((c) => c.id === req.params.id);
  if (index === -1) return res.status(404).json({ ok: false, error: 'Certificat introuvable.' });
  const [item] = items.splice(index, 1);
  writeCerts(items);
  try {
    fs.unlinkSync(path.join(certDir, item.file));
  } catch {
    /* fichier déjà absent : l'entrée est bien retirée */
  }
  console.log(`🗑️  Certificat supprimé : ${item.title}`);
  res.json({ ok: true, removed: item.id, count: items.length });
});

/* Formulaire de contact : validation + stockage local (JSONL) */
const recentSubmissions = new Map();

api.post('/contact', async (req, res) => {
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

  /* Livraison réelle du message : indispensable sur un hébergeur sans disque
     persistant (Vercel). CONTACT_WEBHOOK = URL Formspree / Zapier / Make… */
  let delivered = false;
  if (process.env.CONTACT_WEBHOOK) {
    try {
      const hook = await fetch(process.env.CONTACT_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          message: data.message,
          at: entry.at,
          site: 'samoumegharba'
        })
      });
      delivered = hook.ok;
      if (!hook.ok) console.error('Webhook contact : HTTP ' + hook.status);
    } catch (err) {
      console.error('Webhook contact injoignable :', err.message);
    }
  }

  try {
    fs.appendFileSync(messagesFile, JSON.stringify(entry) + '\n');
  } catch (err) {
    console.error('Impossible d’enregistrer le message :', err.message);
    if (!delivered) {
      return res.status(500).json({ ok: false, error: 'Enregistrement impossible pour le moment.' });
    }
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

/* L'application est exportée : server/index.js l'écoute en local / Render,
   api/index.js la sert comme fonction serverless sur Vercel. */
export default app;
export { hasBuild, dataDir, uploadDir };
