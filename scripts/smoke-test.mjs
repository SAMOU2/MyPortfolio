/* Test de fumée : démarre l'app dans jsdom et clique dans le bureau.
   Usage : node scripts/smoke-test.mjs
   Ce script n'est pas inclus dans le build de production. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import * as esbuild from 'esbuild';
import { JSDOM, VirtualConsole } from 'jsdom';
import { parseDuckDuckGo, parseDuckDuckGoLite, parseBing, parseYahoo, parseRss } from '../server/search.js';
import { ensureGifLoopBytes } from '../src/os/gif.js';
import {
  heightField,
  meshFromField,
  objFromMesh,
  renderRelief,
  camera,
  studioColor,
  silhouetteMask,
  resampleMask,
  isReliableMask,
  meshReport,
  STICKER_T,
  STICKER_DOME,
  CAM_DIST,
  MATERIAL,
  glslSurface
} from '../src/os/photo3d.js';
import { depthInputSize, normalizeDepth, depthErrorMessage, progressGate, depthBudget, TIGHT_INPUT, MODEL_BYTES, MODEL_HUMAN } from '../src/os/depth.js';
import { humanMediaSize } from '../src/os/media.js';
import {
  GENIE_RANGE,
  genieBox,
  genieDuration,
  genieFrames,
  reverseFrames,
  runOut
} from '../src/os/genie.js';
import path from 'node:path';

const bundle = await esbuild.build({
  entryPoints: ['src/main.jsx'],
  bundle: true,
  write: false,
  format: 'iife',
  jsx: 'automatic',
  target: 'es2020',
  loader: { '.css': 'empty' },
  define: { 'process.env.NODE_ENV': '"development"' },
  logLevel: 'silent'
});
const code = bundle.outputFiles[0].text;

const stubs = `
  window.__errors = [];
  window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => window.__errors.push('promise: ' + e.reason));
  const ctxStub = new Proxy({}, {
    get: (t, key) => {
      if (key === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (key === 'measureText') return () => ({ width: 10 });
      if (key === 'canvas') return null;
      return typeof key === 'string' ? function () {} : undefined;
    },
    set: () => true
  });
  HTMLCanvasElement.prototype.getContext = function () { return ctxStub; };
  window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  window.scrollTo = () => {};
  window.__opened = [];
  window.open = (u) => {
    window.__opened.push(String(u));
    return { document: { write() {}, close() {} }, focus() {}, print() {}, closed: false };
  };
  document.execCommand = () => true;
  window.__media = [];
  /* certifications : le serveur simulé garde la liste, comme le vrai index JSON */
  window.__certs = [];
  /* la corbeille est simulée comme le vrai serveur : suppression = déplacement */
  window.__trash = [];
  window.fetch = (url, opts) => {
    const u = String(url);
    const method = (opts && opts.method) || 'GET';
    const json = (body) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
    if (u.startsWith('/api/trash')) {
      const parts = u.slice('/api/trash'.length).split('/').filter(Boolean);
      const id = parts[0] || '';
      const action = parts[1] || '';
      if (method === 'POST' && action === 'restore') {
        const i = window.__trash.findIndex((t) => t.id === id);
        if (i === -1) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({ ok: false }) });
        const [entry] = window.__trash.splice(i, 1);
        const item = { ...entry };
        delete item.deletedAt;
        window.__media.push(item);
        return json({ ok: true, item });
      }
      if (method === 'DELETE' && id) {
        window.__trash = window.__trash.filter((t) => t.id !== id);
        return json({ ok: true });
      }
      if (method === 'DELETE') {
        window.__trash = [];
        return json({ ok: true });
      }
      return json({ count: window.__trash.length, items: window.__trash.slice() });
    }
    if (u.startsWith('/api/media') && method === 'DELETE') {
      const id = u.split('/').pop();
      const victim = window.__media.find((m) => m.id === id);
      window.__media = window.__media.filter((m) => m.id !== id);
      if (victim) window.__trash.unshift({ ...victim, deletedAt: new Date().toISOString(), url: '/uploads/trash/' + victim.name });
      return json({ ok: true });
    }
    if (u.startsWith('/api/media')) {
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ count: window.__media.length, items: window.__media.slice() }) });
    }
    if (u.includes('/api/upload')) {
      const name = decodeURIComponent((u.split('name=')[1] || 'fichier').split('+').join(' '));
      const kind = (opts && opts.headers && String(opts.headers['Content-Type']).startsWith('video/')) ? 'video' : 'image';
      const item = {
        id: 'up-' + (window.__media.length + 1),
        name,
        kind,
        mime: opts && opts.headers ? opts.headers['Content-Type'] : 'application/octet-stream',
        size: (opts && opts.body && opts.body.size) || 4096,
        at: new Date().toISOString(),
        url: '/uploads/' + kind + '/' + name,
        folder: kind === 'video' ? '/home/samuel/Vidéos' : '/home/samuel/Images'
      };
      window.__media.push(item);
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, item, folder: item.folder }) });
    }
    if (u.startsWith('/api/certifications')) {
      if (method === 'POST') {
        const name = decodeURIComponent((u.split('name=')[1] || 'certificat.pdf').split('&')[0].split('+').join(' '));
        const title = decodeURIComponent((u.split('&title=')[1] || name).split('&')[0].split('+').join(' '));
        const item = {
          id: 'cert-' + (window.__certs.length + 1),
          title,
          name,
          kind: 'pdf',
          mime: 'application/pdf',
          size: (opts && opts.body && opts.body.size) || 2048,
          at: new Date().toISOString(),
          file: 'certificat.pdf',
          url: '/uploads/certifications/certificat.pdf'
        };
        window.__certs.unshift(item);
        return json({ ok: true, item, count: window.__certs.length });
      }
      if (method === 'DELETE') {
        const id = u.split('/').pop();
        window.__certs = window.__certs.filter((c) => c.id !== id);
        return json({ ok: true, count: window.__certs.length });
      }
      return json({ ok: true, count: window.__certs.length, items: window.__certs.slice() });
    }
    if (u.startsWith('/api/system')) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          ok: true, real: true, source: 'bash',
          host: {
            hostname: 'smoke-host', user: 'user', distro: 'Debian GNU/Linux 12 (bookworm)',
            distroId: 'debian', kernel: '6.1.158-smoke', arch: 'x64', platform: 'linux',
            node: 'v22.22.3', shell: '/bin/bash', uptime: 9370,
            bootTime: new Date(Date.now() - 9370000).toISOString()
          },
          cpu: { model: 'Smoke CPU @ 2.60GHz', cores: 2, load: [0.04, 0.08, 0.06], percent: 2 },
          memory: { total: 4131278848, used: 302600192, free: 3828678656, percent: 7 },
          disk: { total: 21834924032, used: 973062144, avail: 20576649216, percent: 5, mount: '/', filesystem: '/dev/root' },
          network: { interface: 'eth0', ip: '169.254.0.21', prefix: 30, gateway: '169.254.0.22', dns: ['8.8.8.8'] },
          measuredAt: new Date().toISOString()
        })
      });
    }
    if (u.startsWith('/api/search')) {
      const q = decodeURIComponent((u.split('q=')[1] || '').split('&')[0]);
      if (/echec/.test(q)) {
        return Promise.resolve({
          ok: false,
          status: 502,
          json: () =>
            Promise.resolve({
              ok: false,
              error: 'Le moteur n’a renvoyé de résultat.',
              detail: 'Moteurs essayés : DuckDuckGo Lite (500) · Bing (500)',
              results: []
            })
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            ok: true,
            query: q,
            source: 'DuckDuckGo',
            count: 3,
            results: [
              { url: 'https://github.com/NationalSecurityAgency/ghidra', host: 'github.com', title: 'Ghidra — suite de rétro-ingénierie', snippet: 'Ghidra est un framework de rétro-ingénierie logicielle.' },
              { url: 'https://ghidra-sre.org/', host: 'ghidra-sre.org', title: 'Ghidra SRE — site officiel', snippet: 'Téléchargement, documentation et tutoriels.' },
              { url: 'https://example.org/tuto-ghidra', host: 'example.org', title: 'Tutoriel Ghidra en français', snippet: 'Premiers pas dans le désassembleur.' }
            ]
          })
      });
    }
    if (u.startsWith('/api/network/test')) {
      const targets = [
        ['github.com', 'code', 1.4],
        ['www.linkedin.com', 'linkedin', 0.7],
        ['samou2.github.io', 'globe', 0.9],
        ['parrotsec.org', 'shield', 1.1]
      ];
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          ok: true, real: true, source: 'bash',
          testedAt: new Date().toISOString(), durationMs: 108, reachable: 4, total: 4, averageMs: 1.0,
          results: targets.map(([host, icon, ms]) => ({
            host, icon, ms, port: 443, ip: '203.0.113.10', dnsMs: 12.3, ok: true, error: null,
            label: 'cible de test', url: 'https://' + host
          }))
        })
      });
    }
    if (u.startsWith('/api/network')) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          ok: true, real: true, source: 'bash', hostname: 'smoke-host', kernel: '6.1.158-smoke',
          distro: 'Debian GNU/Linux 12 (bookworm)', uptime: 9370, gateway: '169.254.0.22', dns: ['8.8.8.8'],
          interfaces: [
            { name: 'lo', up: true, loopback: true, mac: '00:00:00:00:00:00', ip: '127.0.0.1', prefix: 8, mtu: 65536, gateway: null },
            { name: 'eth0', up: true, loopback: false, mac: '02:fc:00:00:00:05', ip: '169.254.0.21', prefix: 30, mtu: 1500, gateway: '169.254.0.22' }
          ],
          primary: { name: 'eth0', up: true, loopback: false, mac: '02:fc:00:00:00:05', ip: '169.254.0.21', prefix: 30, mtu: 1500, gateway: '169.254.0.22' },
          wifi: null, measuredAt: new Date().toISOString()
        })
      });
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({
        ok: true, status: 'online', service: 'Express', version: '1.0.0', node: 'v22.22.3',
        uptimeSeconds: 9370, messages: 3, projects: 7, time: new Date().toISOString(),
        message: 'Message reçu. Samuel vous répondra dès que possible.'
      })
    });
  };
  Element.prototype.scrollIntoView = () => {};
`;

const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push('jsdom: ' + (e.stack || e.message)));
vc.on('error', (...args) => errors.push('console.error: ' + args.join(' ')));


const dom = new JSDOM(
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"></head><body>
   <div id="root"></div><script>${stubs}\n${code}</script></body></html>`,
  { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost:4000/', virtualConsole: vc }
);

const { window } = dom;
const doc = window.document;
const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const $ = (sel) => doc.querySelector(sel);
const $$ = (sel) => [...doc.querySelectorAll(sel)];
const log = (...a) => console.log(...a);
const failures = [];
const check = (cond, label) => {
  if (cond) log('  ✓', label);
  else {
    log('  ✗', label);
    failures.push(label);
  }
};
const click = (el) => el && el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
const dbl = (el) => el && el.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true, cancelable: true }));
const setValue = (input, value) => {
  const proto = input instanceof window.HTMLTextAreaElement ? window.HTMLTextAreaElement : window.HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, 'value').set;
  setter.call(input, value);
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
};
const key = (el, k) =>
  el.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const setSelect = (el, value) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new window.Event('change', { bubbles: true }));
};

/* Le serveur Express est un vrai processus Node : on le démarre pour vérifier
   qu'il s'importe et répond (un export manquant dans data.js casse tout ici). */
const checkServer = async () => {
  log('\n0. Serveur Express (processus réel)');
  const port = 4300 + Math.floor(Math.random() * 400);
  const child = spawn(process.execPath, ['server/index.js'], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stderr = '';
  child.stderr.on('data', (d) => {
    stderr += d;
  });
  const get = async (route) => {
    const res = await fetch(`http://127.0.0.1:${port}${route}`);
    return { status: res.status, body: await res.json() };
  };
  try {
    let up = false;
    for (let i = 0; i < 60 && !up; i++) {
      try {
        const h = await get('/api/health');
        up = h.status === 200;
      } catch {
        await new Promise((r) => setTimeout(r, 150));
      }
    }
    check(up, 'le serveur démarre (aucun export manquant)');
    if (!up) {
      log('    ' + (stderr.split('\n').filter(Boolean)[0] || 'aucune réponse'));
      return;
    }
    const prof = await get('/api/profile');
    check(
      prof.status === 200 && typeof prof.body.profile?.fullName === 'string',
      '/api/profile renvoie le profil'
    );
    const st = await get('/api/status');
    check(st.status === 200 && /^Node /.test(st.body.stack || ''), '/api/status expose une pile réelle');
    const sys = await get('/api/system');
    check(sys.status === 200 && !!sys.body.host?.distro, '/api/system renvoie une mesure réelle');
    /* processeur : un vrai taux d'occupation (la charge moyenne d'un conteneur
       reste souvent à 0 / 0 / 0 et faisait afficher « 0 % ») */
    const busyUntil = Date.now() + 400;
    while (Date.now() < busyUntil) {
      /* par tranches : la boucle de démarrage de la page continue de tourner */
      const slice = Date.now() + 20;
      while (Date.now() < slice) Math.sqrt(Math.random());
      await new Promise((r) => setTimeout(r, 0));
    }
    const sysBusy = await get('/api/system');
    const c = sysBusy.body.cpu || {};
    check(
      typeof c.percent === 'number' && c.percent >= 0 && c.percent <= 100,
      'processeur : pourcentage mesuré entre 0 et 100'
    );
    check(
      process.platform !== 'linux' || (c.source === 'proc' && c.percent > 0),
      'processeur : mesuré par écart de /proc/stat (plus de « 0 % » figé)'
    );

    /* corbeille réelle : suppression réversible, restauration, effacement */
    const call = (route, method) =>
      fetch(`http://127.0.0.1:${port}${route}`, { method }).then(async (r) => ({
        status: r.status,
        body: await r.json().catch(() => ({}))
      }));
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    const uploaded = await fetch(`http://127.0.0.1:${port}/api/upload?name=corbeille-smoke.png`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png' },
      body: png
    }).then((r) => r.json());
    check(!!uploaded?.item?.id, 'corbeille : fichier importé pour le test');
    const del = await call('/api/media/' + uploaded.item.id, 'DELETE');
    check(del.status === 200 && del.body.item?.deletedAt, 'corbeille : suppression = mise à la corbeille');
    const trashed = await call('/api/trash', 'GET');
    check(
      trashed.body.count === 1 && trashed.body.items.some((t) => t.name === 'corbeille-smoke.png'),
      'corbeille : le fichier y est bien listé'
    );
    check(
      /\/uploads\/trash\//.test(trashed.body.items[0].url),
      'corbeille : le fichier est déplacé dans uploads/trash'
    );
    const back = await call('/api/trash/' + uploaded.item.id + '/restore', 'POST');
    check(back.status === 200 && back.body.item?.name === 'corbeille-smoke.png', 'corbeille : restauration');
    const afterRestore = await get('/api/media');
    check(
      afterRestore.body.items.some((m) => m.id === uploaded.item.id),
      'corbeille : le média est revenu dans la médiathèque'
    );
    check((await call('/api/trash', 'GET')).body.count === 0, 'corbeille : plus rien après restauration');
    await call('/api/media/' + uploaded.item.id, 'DELETE');
    const purged = await call('/api/trash/' + uploaded.item.id, 'DELETE');
    check(purged.status === 200, 'corbeille : effacement définitif');
    check((await call('/api/trash', 'GET')).body.count === 0, 'corbeille : index vidé');

    /* certifications : le fichier est vraiment écrit sur le disque et relu */
    const pdf = Buffer.concat([
      Buffer.from('%PDF-1.4\n'),
      Buffer.from('%Certificat de test — clean-up après le test\n'),
      Buffer.from('%%EOF')
    ]);
    const certPost = await fetch(
      `http://127.0.0.1:${port}/api/certifications?name=certificat-smoke.pdf&title=Certificat%20Smoke`,
      { method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: pdf }
    ).then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) }));
    check(
      certPost.status === 200 && certPost.body.item?.title === 'Certificat Smoke',
      'certifications : import accepté par le serveur'
    );
    const certItem = certPost.body.item || {};
    const certDisk = path.join('server', 'uploads', 'certifications', String(certItem.file || ''));
    check(fs.existsSync(certDisk), 'certifications : le fichier existe sur le disque');
    let certIndex = [];
    try {
      certIndex = JSON.parse(fs.readFileSync(path.join('server', 'data', 'certifications.json'), 'utf8'));
    } catch {
      certIndex = [];
    }
    check(
      Array.isArray(certIndex) && certIndex.some((c) => c.id === certItem.id),
      'certifications : entrée écrite dans data/certifications.json'
    );
    const certUrl = await fetch(`http://127.0.0.1:${port}${certItem.url}`);
    const certBytes = Buffer.from(await certUrl.arrayBuffer());
    check(
      certUrl.status === 200 && certBytes.length === pdf.length && certBytes.equals(pdf),
      'certifications : le fichier est resservi à l’identique'
    );
    const certList = await get('/api/certifications');
    check(
      certList.body.items.some((c) => c.id === certItem.id),
      'certifications : listé par /api/certifications'
    );
    const notCert = await fetch(`http://127.0.0.1:${port}/api/certifications?name=faux.txt`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: Buffer.from('ceci n’est pas un certificat')
    });
    check(notCert.status === 415, 'certifications : un fichier non PDF/image est refusé');
    const certDel = await call('/api/certifications/' + certItem.id, 'DELETE');
    check(certDel.status === 200, 'certifications : suppression acceptée');
    check(!fs.existsSync(certDisk), 'certifications : fichier effacé du disque');
    check(
      !(await get('/api/certifications')).body.items.some((c) => c.id === certItem.id),
      'certifications : entrée retirée de l’index'
    );
    const stFinal = await get('/api/status');
    check(
      typeof stFinal.body.certifications === 'number',
      'certifications : compteur exposé par /api/status'
    );
  } finally {
    child.kill('SIGKILL');
  }
};

try {
  await checkServer();
  log('\n1. Démarrage');
  await wait(150);
  check(!!$('.bash-term') && !!$('.boot'), 'démarrage en console (bash)');
  check(!$('.grub') && $$('.grub-entry').length === 0, 'aucun menu GRUB');
  check(fs.existsSync('public/assets/sharingan.png'), 'logo Sharingan disponible');
  check(
    ['', '-192', '-180', '-64', '-32'].every((suffix) =>
      fs.existsSync('public/assets/samuel-circle' + suffix + '.png')
    ),
    'icône du site : photo ronde en 512 / 192 / 180 / 64 / 32'
  );
  const indexHtml = fs.readFileSync('index.html', 'utf8');
  check(
    /rel="icon"[^>]*samuel-circle-32\.png/.test(indexHtml) &&
      /apple-touch-icon[^>]*samuel-circle-180\.png/.test(indexHtml) &&
      !/sharingan/.test(indexHtml),
    'favicon et icône d’accueil : la photo remplace le Sharingan'
  );
  check(
    !/sharingan\.png/.test(fs.readFileSync('src/apps/About.jsx', 'utf8')) &&
      !/sharingan\.png/.test(fs.readFileSync('src/components/PowerScreen.jsx', 'utf8')) &&
      !/sharingan\.png/.test(fs.readFileSync('src/components/TopPanel.jsx', 'utf8')),
    'À propos, écran d’extinction et barre du haut : photo ronde'
  );
  check(fs.existsSync('public/assets/wallpaper-sharingan.jpg'), 'fond Sharingan disponible');
  await wait(1300);
  const bootLog = $('.bash-body')?.textContent || '';
  check(!$('.bash-head') && !$('.bash-dots'), 'démarrage sans cadre de fenêtre (console plein écran)');
  check(/session visiteur/.test(bootLog), 'console de démarrage : session du visiteur');
  check(!/smoke-host|Debian GNU\/Linux 12|6\.1\.158-smoke/.test(bootLog), 'console : plus de données du serveur');
  check(/uname -srm/.test(bootLog) && /xdpyinfo/.test(bootLog), 'commandes bash exécutées au démarrage');
  check(/LANG=/.test(bootLog), 'console : langue réelle du navigateur');
  check(/Time zone: /.test(bootLog), 'console : fuseau horaire réel');
  /* on attend le texte plutôt qu'un délai fixe : la séquence de démarrage
     peut être retardée par les mesures du serveur faites juste avant */
  let bootFull = '';
  for (let i = 0; i < 120; i += 1) {
    bootFull = $('.bash-body')?.textContent || '';
    if (/cœurs logiques/.test(bootFull) && /networkctl status/.test(bootFull)) break;
    await wait(50);
  }
  check(/cœurs logiques/.test(bootFull) && /networkctl status/.test(bootFull), 'console : cœurs et réseau réels du visiteur');
  await wait(2400);

  log('\n2. Connexion');
  check(!!$('.login'), 'écran de connexion affiché');
  check(!$('.login-os'), 'connexion : plus de libellé système en haut');
  check(!!$('.login-clock') && /\d{2}:\d{2}/.test($('.login-clock').textContent), 'connexion : horloge réelle');
  check(!$('.login-sub') && !$('.login-hint'), 'connexion : sous-titres et mentions de mot de passe retirés');
  check(!$('.login-credit'), 'connexion : plus de crédit « Portfolio de … »');
  check(!$('.boot-skip'), 'démarrage : bouton « Passer » retiré');
  check(!$('.login-meta'), 'bandeau « session » statique retiré');
  const nameInput = $('.login-name');
  check(!!nameInput, 'champ prénom');
  const loginPhoto = $('.login-avatar img');
  check(
    !!loginPhoto && /\.(jpe?g|png|webp|avif)$/i.test(loginPhoto.getAttribute('src') || ''),
    'photo de profil réelle sur la connexion'
  );
  check(!$('.login-status'), 'connexion : point d’état retiré de la photo');
  /* attend qu'une condition devienne vraie (les transitions ont leur propre durée) */
  const waitFor = async (fn, ms = 5000) => {
    const started = Date.now();
    while (Date.now() - started < ms) {
      if (fn()) return true;
      await wait(50);
    }
    return false;
  };
  setValue(nameInput, 'Amine');
  click($('.login-submit'));
  /* la frappe du « Bonjour » prend ~45 ms par lettre : on attend le texte
     complet au lieu d'un délai fixe (qui rendait le test instable) */
  check(await waitFor(() => !!$('.greeting'), 4000), 'animation « Bonjour »');
  await waitFor(() => ($('.greeting-text')?.textContent || '').includes('Amine'), 3000);
  check(($('.greeting')?.textContent || '').includes('Amine'), 'prénom affiché dans l’accueil');
  check(!$('.greeting-sub'), 'accueil : aucune mention « session prête »');
  check(
    ($('.greeting-text')?.textContent || '').trim().startsWith('Bonjour, Amine'),
    'accueil : « Bonjour, <prénom> » écrit en clair (aucune lettre masquée)'
  );
  check(!$('.greet-char'), 'accueil : plus de lettres animées invisibles');
  check(!$('.win.app-browser .bw-note'), 'navigateur : note retirée');
  check(await waitFor(() => !!$('.skeleton'), 4000), 'écran de chargement après l’accueil');
  check(!$('.desktop'), 'le bureau attend la fin du chargement');
  check(
    !!$('.skeleton .sk-ring') && !$('.skeleton .sk-icon') && !$('.skeleton .sk-win'),
    'chargement minimal : un anneau, aucun bloc gris'
  );
  check(
    !$('.skeleton .sk-label') &&
      !/Chargement de l’interface/.test($('.skeleton')?.textContent || '') &&
      !($('.skeleton')?.textContent || '').trim(),
    'chargement silencieux : aucun mot à l’écran'
  );
  check(await waitFor(() => !!$('.desktop'), 5000), 'bureau affiché');
  check(!$('.skeleton'), 'chargement refermé');
  check(!$('.greeting'), 'accueil refermé');
  check($$('.dicon').length >= 8, 'icônes du bureau');
  {
    const icon = $('[data-icon-id="projects"]');
    const before = icon ? `${icon.style.left},${icon.style.top}` : '';
    if (icon) {
      icon.dispatchEvent(new window.MouseEvent('pointerdown', {
        bubbles: true, button: 0, clientX: 100, clientY: 100
      }));
      window.dispatchEvent(new window.MouseEvent('pointermove', {
        bubbles: true, clientX: 180, clientY: 180
      }));
      window.dispatchEvent(new window.MouseEvent('pointerup', {
        bubbles: true, clientX: 180, clientY: 180
      }));
    }
    await wait(120);
    check(
      icon && `${icon.style.left},${icon.style.top}` !== before &&
        JSON.parse(window.localStorage.getItem('samuel-os:desktop-icon-positions') || '{}').projects,
      'icônes : glisser déplace réellement l’icône et mémorise sa position'
    );
    $('.panel.top')?.dispatchEvent(new window.MouseEvent('pointerdown', {
      bubbles: true, button: 0, clientX: 500, clientY: 14
    }));
    await wait(80);
    check($$('.snowflake').length >= 20, 'barre du haut : la neige apparaît au toucher');
  }
  const photoWall = $('.wallpaper-fit .wp-fg');
  check(
    (photoWall?.getAttribute('src') || '').includes('samuel.jpg'),
    'fond par défaut : la photo du portfolio'
  );
  check(
    !!$('.wallpaper-fit .wp-bg') && !!photoWall,
    'photo de fond entière sur un flou d’elle-même'
  );
  check(!$('.eyes-wall'), 'plus de fond « yeux animés »');
  check($$('img[src*="parrot"]').length === 0 && !/perroquet/i.test(doc.body.textContent), 'aucun perroquet à l’écran');
  const wsNums = $$('.ws-pager .ws-btn')
    .map((b) => b.textContent.trim())
    .filter((t) => /^\d+$/.test(t));
  check(wsNums.join(',') === '1', 'pager : seuls les bureaux occupés sont numérotés');
  check(!!$('.ws-pager .ws-add'), 'bouton « + » pour créer un bureau');
  check(!$('.panel.bottom .ws-list'), 'pager retiré de la barre du bas');
  await wait(1500);
  const releaseToast = [...doc.querySelectorAll('.toast')].map((t) => t.textContent).join(' ');
  check(
    releaseToast.includes('smoke-host') && releaseToast.includes('6.1.158-smoke'),
    'notification de session : mesure réelle du serveur'
  );
  check(
    (doc.documentElement.style.getPropertyValue('--accent') || '').toLowerCase().includes('#22d3ee'),
    'accent cyan ParrotOS 7.5'
  );
  check(
    (doc.querySelector('.brand-btn img')?.getAttribute('src') || '').includes('samuel-circle'),
    'barre du haut : la photo ronde remplace le Sharingan'
  );
  check(($('.panel-session')?.textContent || '').trim() === 'Amine', 'panneau : nom saisi à la connexion');
  check(!/smoke-host|@/.test($('.panel-session')?.textContent || ''), 'panneau : plus d’identifiant technique du serveur');
  const deskText = doc.querySelector('.desktop')?.textContent || '';
  check(!/React|Express/.test(deskText), 'aucune mention React/Express à l’écran');
  check(!deskText.includes('/home/samuel'), 'aucun chemin personnel affiché par défaut');

  log('\n3. Phrase d’accueil sur le bureau');
  const intro = $('.intro');
  const introCssEarly = fs.readFileSync('src/styles/os.css', 'utf8');
  check(!$('.win.app-welcome'), 'plus de fenêtre « Bienvenue » au démarrage');
  check(!!intro, 'phrase de présentation posée sur le bureau');
  check(
    (intro?.textContent || '').includes('Red et Blue Teaming'),
    'la phrase d’accueil porte la présentation réelle'
  );
  check(
    !$('.intro .intro-dot') && !/intro-dot/.test(introCssEarly),
    'phrase d’accueil : pas de pastille ni de bulle, texte posé sur le fond'
  );
  check(
    /\.intro \{[\s\S]{0,300}?bottom: calc\(var\(--panel-bottom\) \+ 26px\)/.test(introCssEarly) &&
      /\.intro p \{[\s\S]{0,220}?text-align: center/.test(introCssEarly),
    'phrase d’accueil : en bas du bureau, centrée en largeur'
  );
  /* la phrase s'évapore lettre par lettre */
  check(
    intro.querySelectorAll('.intro .lettre').length > 80,
    'phrase : découpée en lettres'
  );
  const introSrc = fs.readFileSync('src/components/Intro.jsx', 'utf8');
  const introCss = fs.readFileSync('src/styles/os.css', 'utf8');
  check(
    introSrc.includes("'--x'") && introSrc.includes("'--y'") && introSrc.includes("'--r'"),
    'phrase : chaque lettre part dans sa propre direction'
  );
  check(
    /\.intro\.evapore \.lettre \{[^}]*opacity: 0[^}]*blur\(8px\)[^}]*translate\(var\(--x\), var\(--y\)\)/.test(introCss),
    'phrase : évaporation (flou + dérive + rotation)'
  );
  check(
    /\.intro\.partie \{[^}]*visibility: hidden/.test(introCss),
    'phrase : la bulle s’efface après la dernière lettre'
  );
  check(
    /\.intro \{[\s\S]{0,600}?border: 0[\s\S]{0,200}?pointer-events: none/.test(introCssEarly) &&
      !/onClick/.test(introSrc),
    'phrase : aucun cadre, aucun clic — elle part d’elle-même'
  );
  const introDismiss = await waitFor(() => !$('.intro'), 9000);
  check(introDismiss, 'la phrase se dissipe toute seule après quelques secondes');
  check(
    !/Accès rapide|Trois façons de commencer/.test($('.desktop')?.textContent || ''),
    'plus de contenu de bienvenue sur le bureau'
  );

  log('\n4. Menu Applications');
  const appBtn = $$('.panel-btn').find((b) => b.textContent.trim() === 'Applications');
  click(appBtn);
  await wait(120);
  check(!!$('.menu-apps'), 'menu applications ouvert');
  check($$('.app-tile').length >= 10, 'applications listées');
  click(appBtn);
  await wait(120);
  check(!$('.menu-apps'), 'menu refermé');

  const openFromMenu = async (title) => {
    const btn = [...doc.querySelectorAll('.panel-btn')].find((b) => b.textContent.trim() === 'Applications');
    click(btn);
    await wait(120);
    const tile = [...doc.querySelectorAll('.app-tile')].find((t) => t.textContent.trim() === title);
    if (!tile) {
      failures.push('application absente du menu : ' + title);
      log('  ✗ application absente du menu :', title);
      log('    menu ouvert :', !!doc.querySelector('.menu-apps'), '| tuiles :',
        [...doc.querySelectorAll('.app-tile')].map((t) => t.textContent).join(' / '));
      click(btn);
      return;
    }
    click(tile);
    await wait(160);
  };
  await openFromMenu('Paramètres');
  await openFromMenu('Moniteur système');
  await openFromMenu('À propos');
  await openFromMenu('Assistant Samuel');
  await openFromMenu('Visionneuse d’images');
  check(!!$('.win.app-settings'), 'Paramètres ouvert via le menu');
  check(!!$('.win.app-system'), 'Moniteur système ouvert');
  const sysText = $('.win.app-system')?.textContent || '';
  check(!sysText.includes('Samuel OS ·') && !sysText.includes('Service du portfolio en ligne'), 'Moniteur allégé (pas de sous-titre ni de pastille)');
  check(!!$('.win.app-about'), 'À propos ouvert');
  check(
    /<title>Samou Megharba<\/title>/.test(fs.readFileSync('index.html', 'utf8')),
    'onglet du navigateur : « Samou Megharba »'
  );
  check(!/Samuel OS/.test($('.win.app-about')?.textContent || ''), 'plus de « Samuel OS » dans À propos');
  {
    const aboutWin = $('.win.app-about');
    const aboutText = aboutWin ? aboutWin.textContent : '';
    check(!aboutWin?.querySelector('.about-head'), 'À propos : en-tête « Un portfolio… » retiré');
    check(!/Crédits/.test(aboutText) && !/Parrot Security/.test(aboutText), 'À propos : bloc Crédits retiré');
    check(!aboutWin?.querySelector('.about-legal'), 'À propos : mention légale retirée');
  }
  {
    const setWin = $('.win.app-settings');
    check(!setWin?.querySelector('.set-foot'), 'Paramètres : pied de page retiré');
    check(!/Détails actuels/.test(setWin?.textContent || ''), 'Paramètres : bouton « Détails actuels » retiré');
    check(!/réglages sont enregistrés/.test(setWin?.textContent || ''), 'Paramètres : plus de mention de stockage');
  }
  check(
    !/Samuel OS/.test(doc.querySelector('.panel.top')?.textContent || '') && doc.querySelector('.brand-btn'),
    'panneau supérieur sans « Samuel OS »'
  );
  check(!!$('.win.app-assistant'), 'Assistant ouvert');
  {
    const assistantWin = $('.win.app-assistant');
    check(
      !assistantWin?.querySelector('.ai-depth-badge') &&
        !assistantWin.textContent.includes('Profondeur IA') &&
        !assistantWin.textContent.includes('données réelles · mesures live'),
      'Assistant : badge Profondeur IA et ancienne mention retirés'
    );
  }
  check(!!$('.win.app-image'), 'Visionneuse ouverte');

  /* le registre des fenêtres et les icônes du bureau doivent se correspondre :
     une icône qui pointe sur une application inconnue ouvre une fenêtre vide */
  {
    const apps = fs.readFileSync('src/apps/index.jsx', 'utf8');
    const icons = fs.readFileSync('src/components/DesktopIcons.jsx', 'utf8');
    for (const id of ['terminal', 'files', 'browser', 'projects', 'cv', 'photo3d', 'certifications', 'network', 'contact']) {
      check(
        new RegExp("\\b" + id + ":").test(apps),
        'Le registre des fenêtres connaît « ' + id + ' »'
      );
      check(
        new RegExp("app: '" + id + "'").test(icons),
        'Les icônes du bureau connaissent « ' + id + ' »'
      );
    }
  }
  log('\n5. Applications via les icônes du bureau');
  const icons = $$('.dicon');
  for (const icon of icons) {
    dbl(icon);
    await wait(160);
  }
  const openApps = $$('.win').map((w) => w.className.replace(/.*app-/, '').split(' ')[0]);
  log('   fenêtres ouvertes :', openApps.join(', '));
  check(!!$('.win.app-files'), 'Fichiers ouvert');
  check(!!$('.win.app-terminal'), 'Terminal ouvert');
  check(!!$('.win.app-projects'), 'Projets ouvert');
  check(!!$('.win.app-browser'), 'Navigateur ouvert');
  check(!!$('.win.app-cv'), 'CV ouvert');
  const cvWin = $('.win.app-cv');
  check(
    (cvWin.querySelector('.cv-frame iframe')?.getAttribute('src') || '').startsWith(
      '/assets/CV_Megharba_Samou.pdf'
    ),
    'CV : le PDF d’origine est affiché tel quel'
  );
  check(
    !!cvWin.querySelector('a[href="/assets/CV_Megharba_Samou.pdf"][download]'),
    'CV : PDF téléchargeable'
  );
  check(!cvWin.querySelector('.cv-doc'), 'CV : plus de reconstitution HTML du curriculum');
  check(!!$('.win.app-contact'), 'Contact ouvert');
  check(!!$('.win.app-network'), 'Réseau ouvert');
  check(!!$('.win.app-certifications'), 'Certifications ouvertes depuis le bureau');

  log('\n6. Terminal');
  const term = $('.win.app-terminal');
  const input = term?.querySelector('.term-input');
  check(!!input, 'invite du terminal');
  await wait(400);
  check(
    ((term.querySelector('.tp-user') || {}).textContent || '').trim() === 'Amine',
    'invite du terminal = nom de la session'
  );
  check(!term.querySelector('.term-cursor, .term-cursor-line'), 'curseur ▋ décoratif retiré sous l’invite');
  setValue(input, 'help');
  key(input, 'Enter');
  await wait(120);
  let out = term.querySelector('.term-out').textContent;
  check(!/Dernière connexion|portfolio de|— noyau /.test(out), 'bannière du terminal épurée (aucun libellé en double)');
  check(out.includes('Commandes disponibles'), 'commande help');
  setValue(input, 'ls');
  key(input, 'Enter');
  await wait(80);
  out = term.querySelector('.term-out').textContent;
  check(out.includes('Documents') && out.includes('README.md'), 'commande ls');
  setValue(input, 'cd Documents');
  key(input, 'Enter');
  setValue(input, 'pwd');
  key(input, 'Enter');
  await wait(80);
  out = term.querySelector('.term-out').textContent;
  check(out.includes('/home/samuel/Documents'), 'commande cd + pwd');
  setValue(input, 'neofetch');
  key(input, 'Enter');
  await wait(220);
  out = term.querySelector('.term-out').textContent;
  check(out.includes('smoke-host') && out.includes('6.1.158-smoke'), 'commande neofetch (mesures réelles)');
  check(/Poste\s*:/.test(out) && /Fuseau\s*:/.test(out) && /Écran\s*:/.test(out), 'neofetch : poste réel du visiteur');
  setValue(input, 'open gtb');
  key(input, 'Enter');
  await wait(160);
  check($$('.win').some((w) => w.textContent.includes('GTB')), 'open gtb');

  log('\n6b. Menus et raccourcis de fenêtre');
  const menuBtn = (w, label) =>
    [...w.querySelectorAll('.win-menu-item')].find((b) => b.textContent.trim() === label);
  const menuRow = (w, label) =>
    [...w.querySelectorAll('.app-menu-row')].find((b) => b.textContent.includes(label));
  const termCount = () => $$('.win.app-terminal').length;
  const termBefore = termCount();
  const termA = $('.win.app-terminal');
  click(menuBtn(termA, 'Fichier'));
  await wait(60);
  check(!!menuRow(termA, 'Nouvelle fenêtre'), 'menu Fichier du terminal listé');
  click(menuRow(termA, 'Nouvelle fenêtre'));
  await wait(200);
  check(termCount() === termBefore + 1, '« Nouvelle fenêtre » ouvre vraiment une 2e fenêtre');
  const termB = $$('.win.app-terminal').pop();
  click(menuBtn(termB, 'Fichier'));
  await wait(60);
  click(menuRow(termB, 'Fermer'));
  await wait(200);
  check(termCount() === termBefore, '« Fermer » ferme la fenêtre depuis le menu');

  const termC = $('.win.app-terminal');
  termC.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));
  await wait(60);
  click(menuBtn(termC, 'Affichage'));
  await wait(60);
  click(menuRow(termC, 'Agrandir'));
  await wait(200);
  check(termC.className.includes('max'), '« Agrandir » agrandit réellement la fenêtre');
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'F11', bubbles: true }));
  await wait(200);
  check(!termC.className.includes('max'), 'raccourci F11 annoncé par le menu : fonctionne');
  setValue(termC.querySelector('.term-input'), 'ls');
  key(termC.querySelector('.term-input'), 'Enter');
  await wait(150);
  check(
    termC.querySelector('.term-out').textContent.includes('README.md'),
    'sortie du terminal présente avant Ctrl+L'
  );
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'l', ctrlKey: true, bubbles: true }));
  await wait(150);
  check(
    !termC.querySelector('.term-out').textContent.includes('README.md'),
    'raccourci Ctrl+L efface réellement le terminal'
  );

  const filesA = $('.win.app-files');
  const filesCount = () => $$('.win.app-files').length;
  const filesBefore = filesCount();
  filesA.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));
  click(menuBtn(filesA, 'Fichier'));
  await wait(60);
  click(menuRow(filesA, 'Nouvelle fenêtre'));
  await wait(200);
  check(filesCount() === filesBefore + 1, '« Nouvelle fenêtre » fonctionne aussi dans Fichiers');
  const filesB = $$('.win.app-files').pop();
  click(menuBtn(filesB, 'Fichier'));
  await wait(60);
  click(menuRow(filesB, 'Fermer'));
  await wait(200);
  check(filesCount() === filesBefore, 'Fichiers : « Fermer » referme la nouvelle fenêtre');

  log('\n7. Fichiers');
  const filesWin = $('.win.app-files');
  const homeBtn = [...filesWin.querySelectorAll('.fm-place')].find((n) =>
    n.textContent.includes('Dossier personnel')
  );
  click(homeBtn);
  await wait(120);
  check(filesWin.textContent.includes('README.md'), 'dossier personnel listé');
  check(!$('.win-chip'), 'petits labels de barre de titre retirés (plus de « Dolphin », « Apparence »…)');
  check(
    !['Dolphin', 'Apparence', 'Kate', 'Gwenview', 'Kitty'].some((label) =>
      $$('.win-bar').some((bar) => bar.textContent.includes(label))
    ),
    'aucun nom d’application tierce dans les barres de titre'
  );
  const crumbs = [...filesWin.querySelectorAll('.crumb')].map((n) => n.textContent).join(' › ');
  check(!/home|samuel/.test(crumbs) && crumbs.includes('Dossier personnel'), 'fil d’Ariane sans chemin');
  const projectFolder = [...filesWin.querySelectorAll('.file-item')].find((n) =>
    n.textContent.includes('Documents')
  );
  dbl(projectFolder);
  await wait(120);
  const projFolder = [...filesWin.querySelectorAll('.file-item')].find((n) =>
    n.textContent.includes('Projets')
  );
  dbl(projFolder);
  await wait(120);
  check(filesWin.textContent.includes('GTB'), 'navigation Documents → Projets');
  const gtbFolder = [...filesWin.querySelectorAll('.file-item')].find((n) => n.textContent.includes('GTB'));
  dbl(gtbFolder);
  await wait(120);
  const readme = [...filesWin.querySelectorAll('.file-item')].find((n) =>
    n.textContent.includes('README')
  );
  check(!!readme, 'README présent');
  dbl(readme);
  await wait(160);
  check($$('.win.app-editor').length >= 1, 'README ouvert dans l’éditeur');
  const edWin = $$('.win.app-editor').pop();
  const edInput = edWin.querySelector('.ed-input');
  check(!!edInput, 'éditeur : zone de texte réellement modifiable');
  const saveBtnOf = (w) => [...w.querySelectorAll('.btn')].find((b) => b.textContent.includes('Enregistrer'));
  check(saveBtnOf(edWin)?.disabled === true, '« Enregistrer » inactif tant que le fichier est intact');
  setValue(edInput, '# README GTB\n\nmodifié pendant le test');
  await wait(120);
  check(saveBtnOf(edWin)?.disabled === false, '« Enregistrer » devient actif après modification');
  click(saveBtnOf(edWin));
  await wait(200);
  check(
    (window.localStorage.getItem('samuel-os-files-v1') || '').includes('modifié pendant le test'),
    'enregistrement réel du fichier dans le stockage du navigateur'
  );
  click([...edWin.querySelectorAll('.btn')].find((b) => b.textContent.trim() === 'Fermer'));
  await wait(200);
  const readmeAgain = [...filesWin.querySelectorAll('.file-item')].find((n) => n.textContent.includes('README'));
  dbl(readmeAgain);
  await wait(250);
  const edAgain = $$('.win.app-editor').pop();
  check(
    (edAgain?.querySelector('.ed-input')?.value || '').includes('modifié pendant le test'),
    'fichier rouvert avec le contenu enregistré'
  );
  click([...edAgain.querySelectorAll('.btn')].find((b) => b.textContent.trim() === 'Fermer'));
  await wait(200);

  log('\n7b. Import d’un média');
  const videosPlace = [...filesWin.querySelectorAll('.fm-place')].find((n) => n.textContent.includes('Vidéos'));
  click(videosPlace);
  await wait(120);
  check(filesWin.textContent.includes('demo-gtb.mp4'), 'dossier Vidéos');
  const drop = new window.Event('drop', { bubbles: true, cancelable: true });
  Object.defineProperty(drop, 'dataTransfer', {
    value: { files: [new window.File(['demo'], 'ma-video.mp4', { type: 'video/mp4' })] }
  });
  filesWin.querySelector('.fm-main').dispatchEvent(drop);
  await wait(350);
  check(filesWin.textContent.includes('ma-video.mp4'), 'vidéo importée listée');
  check(!!filesWin.querySelector('.fm-place.active') && filesWin.querySelector('.fm-place.active').textContent.includes('Vidéos'), 'rangée dans Vidéos');
  check(window.__media.some((m) => m.name === 'ma-video.mp4' && m.folder === '/home/samuel/Vidéos'), 'API d’import appelée');
  const imported = [...filesWin.querySelectorAll('.file-item')].find((n) => n.textContent.includes('ma-video.mp4'));
  dbl(imported);
  await wait(250);
  check(!!$('.win.app-media'), 'lecteur multimédia ouvert');
  check(!!$('.win.app-media .media-video') || !!$('.win.app-media .media-empty'), 'zone de lecture présente');
  check(!$('.toast') || !doc.body.textContent.includes('Aucun lecteur audio installé'), 'plus de message « aucun lecteur »');

  log('\n8. Navigateur');
  const browser = $('.win.app-browser');
  check(!!browser, 'fenêtre Navigateur ouverte');
  const bwField = browser.querySelector('.bw-form input');
  check(!!bwField, 'champ d’adresse et de recherche');
  check(browser.querySelectorAll('.bw-card').length >= 4, 'raccourcis vers les vrais sites');
  check(
    !browser.querySelector('.site-bar, .newtab-search, .br-url, .br-tabbar'),
    'plus de site simulé dans le navigateur'
  );
  check(!/Live Research/.test(browser.textContent), 'plus aucune page « Live Research »');

  const bwSubmit = () => {
    browser.querySelector('.bw-form').dispatchEvent(
      new window.Event('submit', { bubbles: true, cancelable: true })
    );
  };
  window.__opened.length = 0;
  setValue(browser.querySelector('.bw-form input'), 'github.com/samou2');
  await wait(60);
  bwSubmit();
  await wait(140);
  check(
    window.__opened[0] === 'https://github.com/samou2',
    'une adresse s’ouvre dans un vrai onglet'
  );

  window.__opened.length = 0;
  const bwInput = browser.querySelector('.bw-form input');
  setValue(bwInput, 'ghidra tutoriel');
  await wait(60);
  check(
    (browser.querySelector('.bw-go') || {}).textContent.trim() === 'Rechercher',
    'bouton « Rechercher » quand la saisie n’est pas une adresse'
  );
  bwSubmit();
  await wait(220);
  check(window.__opened.length === 0, 'une recherche n’ouvre plus d’onglet');
  check(!!browser.querySelector('.bw-results'), 'les résultats s’affichent dans la fenêtre');
  check(browser.querySelectorAll('.bw-result').length === 3, 'trois résultats listés');
  check(
    /3 résultats pour « ghidra tutoriel »/.test(browser.querySelector('.bw-results-count').textContent),
    'résumé de la recherche'
  );
  check(
    /via DuckDuckGo/.test(browser.querySelector('.bw-results-count').textContent),
    'moteur affiché sous le résumé'
  );
  check(
    (browser.querySelector('.bw-result .bw-result-host') || {}).textContent === 'github.com',
    'domaine affiché pour chaque résultat'
  );
  window.__opened.length = 0;
  click(browser.querySelector('.bw-result'));
  await wait(140);
  check(
    window.__opened[0] === 'https://github.com/NationalSecurityAgency/ghidra',
    'un clic sur un résultat ouvre la page réelle'
  );
  click(browser.querySelector('.bw-results-close'));
  await wait(140);
  check(!browser.querySelector('.bw-results') && !!browser.querySelector('.bw-shortcuts'), 'retour aux raccourcis');

  /* échec du moteur : message clair + détail technique des moteurs essayés */
  setValue(bwInput, 'test echec');
  await wait(60);
  bwSubmit();
  await wait(220);
  check(
    /Le moteur n’a renvoyé de résultat/.test(browser.querySelector('.bw-results-error')?.textContent || ''),
    'échec de recherche : message clair'
  );
  check(
    /DuckDuckGo Lite \(500\)/.test(browser.querySelector('.bw-results-detail')?.textContent || ''),
    'échec de recherche : moteurs essayés affichés'
  );
  click(browser.querySelector('.bw-results-close'));
  await wait(140);

  window.__opened.length = 0;
  click(browser.querySelector('.bw-card'));
  await wait(140);
  check(
    /samoumegharba\.(com|vercel\.app)/.test(window.__opened[0] || ''),
    'raccourci Portfolio ouvert pour de vrai'
  );

  /* analyse réelle d'une page de résultats DuckDuckGo (aucun réseau requis) */
  {
    const html = [
      '<div class="result__body"><h2><a rel="nofollow" class="result__a"',
      ' href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fghidra-sre.org%2F&amp;rut=x">Ghidra &amp; SRE</a></h2>',
      '<a class="result__snippet" href="y">Le framework <b>Ghidra</b> de la NSA.</a></div>',
      '<div class="result__body"><h2><a class="result__a" href="https://github.com/NationalSecurityAgency/ghidra">GitHub</a></h2></div>'
    ].join('');
    const parsed = parseDuckDuckGo(html);
    check(parsed.length === 2, 'analyse DDG : deux résultats');
    check(parsed[0].url === 'https://ghidra-sre.org/', 'analyse DDG : lien « uddg » décodé');
    check(parsed[0].title === 'Ghidra & SRE', 'analyse DDG : entités HTML décodées');
    check(parsed[0].host === 'ghidra-sre.org', 'analyse DDG : domaine extrait');
    check(/framework Ghidra/.test(parsed[0].snippet), 'analyse DDG : extrait nettoyé');

    /* point d'entrée « lite » : celui qui répond réellement depuis un serveur */
    const lite = `<tr><td valign="top">1.&nbsp;</td><td><a rel="nofollow" href="https://github.com/NationalSecurityAgency/ghidra" class='result-link'>GitHub - ghidra</a></td></tr>
    <tr><td>&nbsp;</td><td class='result-snippet'>Framework de rétro-ingénierie.</td></tr>
    <tr><td valign="top">2.&nbsp;</td><td><a rel="nofollow" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fen.wikipedia.org%2Fwiki%2FGhidra" class='result-link'>Ghidra - Wikipedia</a></td></tr>
    <tr><td>&nbsp;</td><td class='result-snippet'>Outil libre.</td></tr>`;
    const liteResults = parseDuckDuckGoLite(lite);
    check(liteResults.length === 2, 'analyse DDG lite : deux résultats');
    check(liteResults[0].host === 'github.com', 'analyse DDG lite : domaine');
    check(liteResults[0].snippet.includes('rétro-ingénierie'), 'analyse DDG lite : extrait');
    check(liteResults[1].url === 'https://en.wikipedia.org/wiki/Ghidra', 'analyse DDG lite : lien uddg');

    /* moteurs de secours : le centre de données se fait souvent refuser par DDG */
    const bing = `<ol><li class="b_algo"><h2><a href="https://github.com/NationalSecurityAgency/ghidra">Ghidra — GitHub</a></h2><div><p class="b_lineclamp4">Framework de rétro-ingénierie.</p></div></li><li class="b_algo"><h2><a href="https://ghidra-sre.org/">Ghidra SRE</a></h2><p>Site officiel.</p></li></ol>`;
    const bingResults = parseBing(bing);
    check(bingResults.length === 2 && bingResults[1].host === 'ghidra-sre.org', 'analyse Bing : deux résultats');
    check(bingResults[0].snippet.includes('rétro-ingénierie'), 'analyse Bing : extrait');

    const yahoo = `<div class="dd algo algo-sr"><h3 class="title"><a href="https://r.search.yahoo.com/_ylt=x/RU=https%3a%2f%2fexample.com%2fpage/RK=2">Exemple de page</a></h3><div class="compText aAbs"><p>Un extrait lisible.</p></div></div>`;
    const yahooResults = parseYahoo(yahoo);
    check(yahooResults.length === 1 && yahooResults[0].url === 'https://example.com/page', 'analyse Yahoo : lien RU décodé');

    /* Bing en RSS : flux XML, bien moins filtré qu'une page HTML */
    const rss = `<?xml version="1.0"?><rss><channel><item><title>Ghidra &amp; co</title><link>https://ghidra-sre.org/</link><description><![CDATA[Le framework <b>Ghidra</b>.]]></description></item><item><title>GitHub</title><link>https://github.com/NationalSecurityAgency/ghidra</link><description>Dépôt officiel</description></item></channel></rss>`;
    const rssResults = parseRss(rss);
    check(rssResults.length === 2, 'analyse Bing RSS : deux résultats');
    check(rssResults[0].host === 'ghidra-sre.org' && rssResults[0].title === 'Ghidra & co', 'analyse Bing RSS : titre et domaine');
    check(/framework Ghidra/.test(rssResults[0].snippet), 'analyse Bing RSS : CDATA nettoyée');

    /* les liens Bing passent par /ck/a?u=a1<base64> : on remet l'URL réelle */
    const bingRedirect = `<li class="b_algo"><h2><a href="https://www.bing.com/ck/a?!&amp;&amp;p=abc&amp;u=a1aHR0cHM6Ly9naGlkcmEtc3JlLm9yZy8&amp;ntb=1">Ghidra SRE</a></h2><p class="b_lineclamp4">Site officiel.</p></li>`;
    const decoded = parseBing(bingRedirect);
    check(decoded.length === 1 && decoded[0].url === 'https://ghidra-sre.org/', 'lien Bing décodé (plus de bing.com/ck)');
    check(decoded[0].host === 'ghidra-sre.org', 'domaine réel affiché, pas « bing.com »');
    const broken = parseBing('<li class="b_algo"><h2><a href="https://www.bing.com/ck/a?!&amp;u=zzz">Suivi</a></h2></li>');
    check(!broken.some((r) => /bing\.com/.test(r.url)), 'redirection illisible ignorée');
  }

  /* GIF sans bloc de boucle : réparé pour que l'animation ne se fige pas */
  {
    const minimal = Uint8Array.from([
      0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00,
      0x00, 0x00, 0x00, 0xff, 0xff, 0xff,
      0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
      0x02, 0x02, 0x44, 0x01, 0x00, 0x3b
    ]);
    const fixed = ensureGifLoopBytes(minimal);
    check(fixed.length === minimal.length + 19, 'GIF : bloc de boucle inséré (19 octets)');
    check(Buffer.from(fixed).includes(Buffer.from('NETSCAPE2.0')), 'GIF : boucle NETSCAPE2.0 présente');
    check(fixed[4] === 0x39 && fixed[5] === 0x61, 'GIF : entête passé en GIF89a');
    check(fixed[fixed.length - 1] === 0x3b, 'GIF : fin de fichier intacte');
    check(ensureGifLoopBytes(fixed) === fixed, 'GIF : boucle jamais ajoutée deux fois');
    const oeuf = fs.readFileSync('public/assets/assistant-orb.gif');
    check(ensureGifLoopBytes(new Uint8Array(oeuf)).length === oeuf.length, 'GIF déjà bouclé : inchangé');
  }

  {
    /* la requête DuckDuckGo part en POST : le GET renvoie 202 « anomaly » */
    const searchSrc = fs.readFileSync('server/search.js', 'utf8');
    check(/name: 'DuckDuckGo',[\s\S]{0,160}?method: 'POST'/.test(searchSrc), 'recherche : DuckDuckGo interrogé en POST');
    check(/format=rss/.test(searchSrc), 'recherche : Bing RSS essayé');
  }
  const mediaSrc2 = fs.readFileSync('src/os/media.js', 'utf8');
  check(mediaSrc2.includes('ensureGifLoopBytes'), 'import d’un GIF : boucle vérifiée avant envoi');
  const desktopSrc = fs.readFileSync('src/components/Desktop.jsx', 'utf8');
  check(/animWall[\s\S]{0,600}?wp-anim/.test(desktopSrc), 'fond GIF : affiché une seule fois (pas de copie floue)');

  log('\n8b. Navigateur : plus rien de simulé');
  check(!browser.querySelector('.site-nav, .ext-card, .proj-hero, .live-grid'), 'ni pages, ni fiches simulées');
  check(!browser.querySelector('.bw-note, .bw-title'), 'ni titre ni note dans le navigateur');

  log('\n9. Contact');
  const contact = $('.win.app-contact');
  check(!contact.querySelector('.ct-api'), 'pastille « Service du portfolio » retirée');
  check(
    !/Service du portfolio/.test(contact.textContent),
    'plus aucune mention « Service du portfolio » dans Contact'
  );
  const fields = contact.querySelectorAll('.ct-form input');
  setValue(fields[0], 'Testeur');
  setValue(fields[1], 'test@example.com');
  setValue(contact.querySelector('textarea'), 'Bonjour Samuel, ceci est un test automatisé du formulaire.');
  contact.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await wait(250);
  check(!!contact.querySelector('.ct-success'), 'confirmation d’envoi');

  log('\n10. Paramètres / thème');
  const settings = $('.win.app-settings');
  check(!!settings, 'fenêtre Paramètres');
  const themeCard = settings.querySelectorAll('.theme-card')[3];
  click(themeCard);
  await wait(120);
  check(doc.documentElement.dataset.theme === 'twilight', 'thème appliqué');
  const wallTab = [...settings.querySelectorAll('.set-side button')].find((b) =>
    b.textContent.includes('Fond d’écran')
  );
  click(wallTab);
  await wait(120);
  check(
    !/Echo/.test([...settings.querySelectorAll('.theme-card')].map((c) => c.textContent).join(' ')),
    'aucun nom de thème reprenant le nom de code de version'
  );
  check(!!settings.querySelector('.wp-grid'), 'galerie de fonds d’écran');
  check(!/Sharingan · Rinnegan/.test(settings.querySelector('.wp-grid').textContent), 'fonds Sharingan retirés de la galerie');
  check(!settings.querySelector('.set-side-foot'), 'duplicata « Samuel OS / distribution » retiré de la barre latérale');
  check(
    !/« Echo »|\(Echo\)|Version 7\.5/.test(settings.textContent),
    'plus de numéro de version en dur dans les réglages'
  );
  check(
    (settings.querySelector('.wp-card.active') || {}).textContent?.includes('Ma photo'),
    'fond « Ma photo » sélectionné par défaut'
  );
  check(
    [...settings.querySelectorAll('.wp-card')].every((c) => !!c.querySelector('.wp-del')),
    'bouton de suppression sur chaque fond'
  );
  const parrotCard = [...settings.querySelectorAll('.wp-card')].find((c) => c.textContent.includes('ParrotOS 7.5'));
  click(parrotCard);
  await wait(120);
  check(
    ($('.wallpaper')?.getAttribute('style') || '').includes('wallpaper-75'),
    'changement de fond appliqué au bureau'
  );
  const neonCard = [...settings.querySelectorAll('.wp-card')].find((c) => c.textContent.includes('Neon Parrot'));
  click(neonCard);
  await wait(120);
  check(
    (doc.querySelector('.wp-card.active') || {}).textContent?.includes('Neon Parrot'),
    'autre fond activé'
  );
  check(
    JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}').prevWallpaper === 'parrot75',
    'fond quitté mémorisé (prevWallpaper)'
  );
  const undoWall = settings.querySelector('.wp-undo button');
  check(!!undoWall && /ParrotOS 7\.5/.test(undoWall.textContent), 'bouton « Revenir au fond précédent »');
  click(undoWall);
  await wait(160);
  check(
    (doc.querySelector('.wp-card.active') || {}).textContent?.includes('ParrotOS 7.5'),
    'fond précédent rétabli en un clic'
  );
  const auroraCard = [...settings.querySelectorAll('.wp-card')].find((c) => c.textContent.includes('Aurore'));
  click(auroraCard.querySelector('.wp-del'));
  await wait(160);
  check(
    ![...settings.querySelectorAll('.wp-card')].some((c) => c.textContent.includes('Aurore')),
    'fond intégré supprimé de la galerie'
  );
  check(
    (JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}').hiddenWalls || []).includes('aurora'),
    'suppression du fond enregistrée'
  );
  check(!!settings.querySelector('.wp-restore'), 'bouton de restauration proposé');
  click(settings.querySelector('.wp-restore button'));
  await wait(160);
  check(
    [...settings.querySelectorAll('.wp-card')].some((c) => c.textContent.includes('Aurore')),
    'fond restauré'
  );

  log('\n11. Projets / filtres');
  const projectsWin = $('.win.app-projects');
  const cyberChip = [...projectsWin.querySelectorAll('.chip')].find((c) => c.textContent === 'Cybersécurité');
  click(cyberChip);
  await wait(100);
  check(projectsWin.textContent.includes('DorkLS') && !projectsWin.textContent.includes('StockVison'), 'filtre cybersécurité');
  const allChip = [...projectsWin.querySelectorAll('.chip')].find((c) => c.textContent === 'Tous');
  click(allChip);
  await wait(100);
  const search = projectsWin.querySelector('.pj-search input');
  setValue(search, 'compilateur');
  await wait(80);
  check(projectsWin.textContent.includes('PHP Compiler'), 'recherche de projet');
  setValue(search, '');
  await wait(100);

  /* les 11 projets du CV doivent tous être présents dans l'application */
  const cvProjects = [
    ['MS-Transformer', 'MS-Transformer Zero-Day'],
    ['SOC', 'Security Operations Center'],
    ['DorkLS', 'DorkLS'],
    ['Ghidra', 'Ghidra AI'],
    ['Solidity', 'Contrats Solidity'],
    ['RGB-TimeCrypt', 'RGB-TimeCrypt'],
    ['DDoS Lab', 'DDoS Lab'],
    ['MS17-010', 'MS17-010'],
    ['CryptoSteganoPro', 'CryptoSteganoPro'],
    ['StockVison', 'StockVison'],
    ['COVID', 'COVID']
  ];
  const cards = [...projectsWin.querySelectorAll('.pj-card')];
  check(cards.length >= 11, 'tous les projets du CV sont dans l’application (' + cards.length + ')');
  check(cards.every((c) => c.querySelector('.pj-edit')), 'chaque fiche propose réellement le bouton Modifier');
  const missing = cvProjects.filter(([, label]) => !projectsWin.textContent.includes(label));
  check(missing.length === 0, 'chaque projet du CV est affiché' + (missing.length ? ' — manque : ' + missing.map((m) => m[0]).join(', ') : ''));
  const transformerCard = cards.find((c) => c.textContent.includes('MS-Transformer Zero-Day'));
  check(!!transformerCard && !transformerCard.querySelector('.pj-progress'), 'pas d’avancement inventé sur les projets du CV');
  check(
    transformerCard?.textContent.includes('93,12') === true,
    'résultats chiffrés du CV affichés (93,12 % de rappel)'
  );
  check(
    [...projectsWin.querySelectorAll('.chip')].some((c) => c.textContent === 'Blockchain'),
    'catégorie Blockchain disponible'
  );

  /* modification d'un projet intégré : formulaire prérempli, persistance et
     absence de doublon. Le nom est restauré ensuite pour les tests suivants. */
  {
    const originalName = 'MS-Transformer Zero-Day';
    const originalCard = cards.find((c) => c.textContent.includes(originalName));
    click(originalCard.querySelector('.pj-edit'));
    await wait(140);
    const editModal = $('.pj-modal[data-mode="edit"]');
    check(
      !!editModal && editModal.querySelector('h3')?.textContent === 'Modifier le projet',
      'projet intégré : le formulaire passe en mode Modifier'
    );
    if (editModal) {
      const editInputs = editModal.querySelectorAll('.pj-modal-body input');
      const editAreas = editModal.querySelectorAll('.pj-modal-body textarea');
      check(
        editInputs[0].value === originalName &&
          editInputs[1].value === 'Python, Transformer, CICIDS2017, Streamlit' &&
          editInputs[2].value.startsWith('Détection d’attaques') &&
          editAreas[1].value.includes('Encodeur Transformer'),
        'projet intégré : nom, technologies, description et fonctionnalités préremplis'
      );
      setValue(editInputs[0], 'MS-Transformer Test');
      await wait(80);
      click(editModal.querySelector('.pj-modal-foot button[type="submit"]'));
      await wait(180);
      const editedCard = [...projectsWin.querySelectorAll('.pj-card')].find((c) =>
        c.textContent.includes('MS-Transformer Test')
      );
      check(
        !!editedCard && projectsWin.querySelectorAll('.pj-card').length === cards.length,
        'projet intégré modifié sans créer de doublon'
      );
      const storedEdit = JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}');
      check(
        storedEdit.projectEdits?.['ms-transformer']?.name === 'MS-Transformer Test',
        'modification du projet intégré enregistrée dans les préférences'
      );
      check(
        storedEdit.projectEdits?.['ms-transformer']?.icon === 'bot' &&
          storedEdit.projectEdits?.['ms-transformer']?.catLabel === 'IA & Cybersécurité' &&
          storedEdit.projectEdits?.['ms-transformer']?.links?.repo === 'https://github.com/SAMOU2/ms-transformer-Zday',
        'icône, catégorie et lien non édités du projet intégré conservés'
      );
      if (editedCard) {
        click(editedCard.querySelector('.pj-edit'));
        await wait(120);
        const restoreModal = $('.pj-modal[data-mode="edit"]');
        setValue(restoreModal.querySelectorAll('.pj-modal-body input')[0], originalName);
        click(restoreModal.querySelector('.pj-modal-foot button[type="submit"]'));
        await wait(160);
        check(projectsWin.textContent.includes(originalName), 'nom du projet intégré restauré');
      }
    }
  }

  /* ajout d'un projet : créé dans la collection, persisté, puis supprimable */
  const beforeCount = projectsWin.querySelectorAll('.pj-card').length;
  click(projectsWin.querySelector('.pj-new'));
  await wait(140);
  const pjModal = $('.pj-modal');
  check(!!pjModal, 'formulaire d’ajout de projet');
  if (pjModal) {
    const pjInputs = pjModal.querySelectorAll('.pj-modal-body input');
    const pjAreas = pjModal.querySelectorAll('.pj-modal-body textarea');
    setValue(pjInputs[0], 'Port Scanner');
    setSelect(pjModal.querySelector('select'), 'cyber');
    setValue(pjInputs[1], 'Python, Nmap');
    setValue(pjInputs[2], 'Scanner de ports pédagogique écrit en Python.');
    setValue(pjAreas[0], 'Analyse des ports ouverts et bannière des services.');
    setValue(pjAreas[1], 'Scan TCP\nExport JSON');
    setValue(pjInputs[3], 'https://example.org/port-scanner');
    await wait(100);
    click(pjModal.querySelector('.pj-modal-foot button[type="submit"]'));
    await wait(180);

    check(!$('.pj-modal'), 'formulaire refermé après ajout');
    check(projectsWin.textContent.includes('Port Scanner'), 'projet ajouté à la collection');
    check(
      projectsWin.querySelectorAll('.pj-card').length === beforeCount + 1,
      'la grille compte un projet de plus'
    );
    const customCard = [...projectsWin.querySelectorAll('.pj-card')].find((c) =>
      c.textContent.includes('Port Scanner')
    );
    check(!!customCard?.querySelector('.pj-remove'), 'projet ajouté marqué comme supprimable');
    check(
      customCard?.querySelectorAll('.tag')?.length === 2,
      'technologies du projet ajouté affichées'
    );
    const stored = JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}');
    check(
      Array.isArray(stored.customProjects) && stored.customProjects.length === 1,
      'projet ajouté enregistré dans les préférences'
    );

    /* modification du projet perso : les champs changent, l'identifiant et la
       suppression restent ceux du projet d'origine. */
    let customCardToRemove = customCard;
    const customId = stored.customProjects[0].id;
    click(customCard.querySelector('.pj-edit'));
    await wait(120);
    const customEditModal = $('.pj-modal[data-mode="edit"]');
    check(
      customEditModal?.querySelectorAll('.pj-modal-body input')[0]?.value === 'Port Scanner',
      'projet perso : le formulaire est prérempli pour Modifier'
    );
    if (customEditModal) {
      const customEditInputs = customEditModal.querySelectorAll('.pj-modal-body input');
      setValue(customEditInputs[0], 'Port Scanner Pro');
      setValue(customEditInputs[1], 'Python, Nmap, Scapy');
      setValue(customEditInputs[2], 'Description modifiée du scanner.');
      click(customEditModal.querySelector('.pj-modal-foot button[type="submit"]'));
      await wait(180);
      const editedCustomCard = [...projectsWin.querySelectorAll('.pj-card')].find((c) =>
        c.textContent.includes('Port Scanner Pro')
      );
      customCardToRemove = editedCustomCard || customCard;
      const storedCustomEdit = JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}');
      const savedCustom = storedCustomEdit.customProjects?.[0];
      check(
        !!editedCustomCard && editedCustomCard.querySelector('.pj-remove'),
        'projet perso modifié affiché et toujours supprimable'
      );
      check(
        savedCustom?.id === customId &&
          savedCustom?.name === 'Port Scanner Pro' &&
          savedCustom?.stack?.includes('Scapy') &&
          savedCustom?.desc === 'Description modifiée du scanner.',
        'modification du projet perso persistée sans changer son identifiant'
      );
    }

    /* visible aussi sur le site vitrine et dans la recherche */
    setValue(projectsWin.querySelector('.pj-search input'), 'Port Scanner');
    await wait(100);
    check(projectsWin.textContent.includes('Port Scanner'), 'recherche du projet ajouté');
    setValue(projectsWin.querySelector('.pj-search input'), '');
    await wait(100);

    if (customCardToRemove) click(customCardToRemove.querySelector('.pj-remove'));
    await wait(160);
    check(!projectsWin.textContent.includes('Port Scanner'), 'projet ajouté supprimé');
    const stored2 = JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}');
    check(
      Array.isArray(stored2.customProjects) && stored2.customProjects.length === 0,
      'suppression enregistrée'
    );
  }

  log('\n11b. Certifications (application à part, import enregistré)');
  const certIcons = $$('.dicon').map((d) => d.textContent.trim());
  check(
    certIcons.indexOf('Certifications') === certIcons.indexOf('Projets') + 1,
    'icône « Certifications » juste sous « Projets » sur le bureau'
  );
  check(!projectsWin.querySelector('.cert'), 'la fenêtre Projets ne contient plus les certificats');
  const certWin = $('.win.app-certifications');
  const certSection = certWin;
  check(!!certSection?.querySelector('.cert-app'), 'fenêtre Certifications dédiée');
  check(!!certSection?.querySelector('.cert-add input[type="file"]'), 'bouton d’import de certificat');
  /* le certificat livré avec le dépôt est visible même si le serveur est vide
     (c'est ce qui manquait sur Vercel : rien ne restait pour les visiteurs) */
  check(
    /Certifications \(Credly\)/.test(certSection?.textContent || ''),
    'certificat livré avec le site affiché sans serveur'
  );
  check(
    !!certSection?.querySelector('a[href], .cert-open') &&
      !!certSection?.querySelector('.cert-del-bundled') &&
      !certSection?.querySelector('.cert-card .cert-del:not(.cert-del-bundled)'),
    'certificat du dépôt : marqueur « livré », pas de suppression'
  );
  check(
    /livré\(s\) avec le portfolio/.test(certSection?.textContent || ''),
    'en-tête : origine des certificats indiquée'
  );
  const certInput = certSection.querySelector('.cert-add input[type="file"]');
  const pdfBytes = new Uint8Array([
    0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0x25, 0x45, 0x4f, 0x46
  ]);
  /* on imite un vrai navigateur : vider `value` vide aussi la FileList, donc
     la sélection doit être copiée avant (c'est ce qui n'était pas fait) */
  let certSelection = [
    new window.File([pdfBytes], 'AWS_Cloud_Practitioner.pdf', { type: 'application/pdf' })
  ];
  Object.defineProperty(certInput, 'files', { get: () => certSelection, configurable: true });
  Object.defineProperty(certInput, 'value', {
    configurable: true,
    get: () => (certSelection.length ? 'C:\\fakepath\\AWS_Cloud_Practitioner.pdf' : ''),
    set: () => {
      certSelection = [];
    }
  });
  certInput.dispatchEvent(new window.Event('change', { bubbles: true }));
  await wait(320);
  check(
    window.__certs.length === 1,
    'certificat envoyé au serveur malgré le vidage du champ'
  );
  const certCard = certWin.querySelector('.cert-card');
  check(
    !!certCard && certCard.textContent.includes('AWS Cloud Practitioner'),
    'certificat listé avec un titre lisible'
  );
  check(!!certWin.querySelector('.cert-thumb.pdf'), 'vignette PDF dans la liste');
  click(certWin.querySelector('.cert-open'));
  await wait(160);
  check(!!$('.cert-view') && !!$('.cert-frame'), 'aperçu du certificat dans le bureau');
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await wait(160);
  check(!$('.cert-view'), 'Échap referme l’aperçu');
  window.confirm = () => true;
  click(certWin.querySelector('.cert-del:not(.cert-del-bundled)'));
  await wait(260);
  check(window.__certs.length === 0, 'suppression enregistrée côté serveur');
  check(
    certWin.querySelectorAll('.cert-card').length === 1 &&
      !certWin.querySelector('.cert-card .cert-del:not(.cert-del-bundled)'),
    'carte du serveur retirée, certificat du dépôt conservé'
  );

  /* connexion : plus de question au-dessus du champ, seulement le libellé dedans */
  const loginSrc = fs.readFileSync('src/components/Login.jsx', 'utf8');
  check(
    !/Quel est votre nom/.test(loginSrc) && /placeholder=\{t\('Votre nom'\)\}/.test(loginSrc),
    'connexion : question retirée, « Votre nom » dans le champ'
  );

  log('\n12. Assistant');
  const assistant = $('.win.app-assistant');
  if (assistant) {
    const aiInput = assistant.querySelector('.ai-input input');
    setValue(aiInput, 'Quels sont tes projets ?');
    assistant.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await wait(1100);
    check(!assistant.querySelector('.ai-suggestions'), 'suggestions de départ supprimées');
    check(assistant.querySelectorAll('.ai-msg').length >= 3, 'réponse de l’assistant');
    check(assistant.textContent.includes('projets'), 'contenu de la réponse');
  } else {
    failures.push('assistant non ouvert');
    log('  ✗ assistant non ouvert');
  }

  /* suspendre : l'écran de veille doit vraiment s'afficher (il plantait :
     `t` était un Date appelé comme une fonction) puis se réveiller au clic */
  {
    const systemBtn = $('.panel-btn.system-btn');
    click(systemBtn);
    await wait(140);
    const sleepRow = [...doc.querySelectorAll('.menu-system .drop-row')].find((r) =>
      /Suspendre/.test(r.textContent)
    );
    check(!!sleepRow, 'menu du panneau : entrée « Suspendre »');
    if (sleepRow) {
      click(sleepRow);
      await wait(220);
      const sleepScreen = $('.power-screen.sleep');
      check(!!sleepScreen, 'suspendre : écran de veille affiché');
      check(
        !!sleepScreen && /Veille/.test(sleepScreen.textContent) && /\d{2}:\d{2}/.test(sleepScreen.textContent),
        'écran de veille : titre et heure réelle'
      );
      if (sleepScreen) {
        click(sleepScreen);
        await wait(220);
        check(!$('.power-screen.sleep'), 'un clic réveille la session');
      }
    } else {
      click(systemBtn);
      await wait(80);
    }
  }

  /* icônes du bureau : aucun carré derrière le nom au survol */
  check(
    /\.dicon:hover[^}]*background: none/.test(fs.readFileSync('src/styles/os.css', 'utf8')) &&
      /\.dicon-label \{[^}]*background: none/.test(fs.readFileSync('src/styles/os.css', 'utf8')),
    'icônes du bureau : pas de carré derrière le nom'
  );

  /* contact : deux colonnes qui s'empilent quand la fenêtre se resserre */
  {
    const cssNow = fs.readFileSync('src/styles/os.css', 'utf8');
    check(
      /\.ct \{[^}]*display: flex[^}]*flex-wrap: wrap/.test(cssNow) &&
        /\.ct-side \{[^}]*flex: 0 1 320px/.test(cssNow) &&
        /\.ct-form-wrap \{[^}]*flex: 1 1 400px/.test(cssNow),
      'contact : colonnes flexibles (elles s’empilent quand la fenêtre rétrécit)'
    );
    const contactSrc = fs.readFileSync('src/apps/Contact.jsx', 'utf8');
    check(/noValidate/.test(contactSrc), 'contact : messages d’erreur du site, pas ceux du navigateur');

    /* tablette / portable : les applications suivent LA FENÊTRE (conteneur),
       pas la largeur de l'écran — les onglets/sections restent visibles */
    check(
      /container-type:\s*inline-size/.test(cssNow) && /container-name:\s*win/.test(cssNow),
      'fenêtre = conteneur : les apps réagissent à leur fenêtre, pas à l’écran'
    );
    const pjTabletCss = cssNow.match(/@container win \(max-width: 900px\) \{([\s\S]*?)\n\}/)?.[1] || '';
    const pjPhoneCss = cssNow.match(/@container win \(max-width: 620px\) \{([\s\S]*?)\n\}/)?.[1] || '';
    check(
      /\.pj-head-actions \{[^}]*flex: 1 1 100%/.test(pjTabletCss) &&
        /\.pj-modal \{[^}]*max-height: calc\(100dvh - var\(--panel-top\) - var\(--panel-bottom\) - 24px\)/.test(pjTabletCss),
      'Projets tablette : ajout toujours visible et formulaire borné à la hauteur de l’écran'
    );
    check(
      /\.pj-head-actions \{[^}]*grid-template-columns: minmax\(0, 1fr\)/.test(pjPhoneCss) &&
        /\.pj-modal \{[^}]*max-height: calc\(100dvh - var\(--panel-top\) - var\(--panel-bottom\) - 16px\)/.test(pjPhoneCss) &&
        /\.pj-modal-row \{ grid-template-columns: 1fr;/.test(pjPhoneCss) &&
        /\.pj-modal-foot \{[^}]*grid-template-columns: 1fr 1fr/.test(pjPhoneCss) &&
        /\.pj-modal-foot \.btn \{[^}]*min-height: 40px/.test(pjPhoneCss),
      'Projets téléphone : recherche, bouton, champs et actions sur une colonne tactile'
    );
    check(
      /body:has\(\.pj-modal-layer\) \.toasts \{ display: none; \}/.test(cssNow),
      'Projets : une notification ne recouvre jamais le formulaire ou ses actions'
    );
    check(
      /@container win \(max-width: 740px\)[\s\S]{0,400}?\.set-side \{[\s\S]{0,200}?flex-wrap:\s*wrap/.test(cssNow),
      'Paramètres : onglets en lignes dans la fenêtre (« Fond d’écran » toujours visible)'
    );
    check(
      /@container win \(max-width: 600px\)[\s\S]{0,120}?\.fm-side \{ display: none/.test(cssNow),
      'Ordinateur : sidebar gardée tant que la fenêtre tient (masquée < 600 px)'
    );
    check(
      /\.ct-form-wrap \{[^}]*overflow: visible/.test(cssNow),
      'Contact : un seul défilement — les coordonnées restent joignables'
    );
  }

  /* Photo 3D : import d'une photo, relief calculé, export OBJ réel */
  {
    check(!!$('.win.app-photo3d'), 'Photo 3D ouverte');
    const p3 = $('.win.app-photo3d');
    check(!!p3.querySelector('.p3d-canvas') && !!p3.querySelector('input[type="file"]'), 'Photo 3D : aperçu et import');
    check(!!p3.querySelector('.p3d-dl'), 'Photo 3D : bouton de téléchargement');
    /* les deux états sont cliquables même sans photo importée : le bouton et
       la préférence persistante suivent exactement le réglage, sans badge
       dans l'Assistant. */
    check(
      p3.querySelector('.p3d-ai.off')?.textContent.includes('Profondeur IA désactivée'),
      'Photo 3D : état initial Profondeur IA désactivée'
    );
    click(p3.querySelector('.p3d-ai'));
    await wait(140);
    const depthPrefsOn = JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}');
    check(
      p3.querySelector('.p3d-ai.on')?.textContent.includes('Profondeur IA activée') &&
        !$('.win.app-assistant .ai-depth-badge') &&
        depthPrefsOn.aiDepth === true,
      'Photo 3D : activation visible et persistée, sans badge dans l’Assistant'
    );
    click(p3.querySelector('.p3d-ai'));
    await wait(140);
    const depthPrefsOff = JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}');
    check(
      p3.querySelector('.p3d-ai.off')?.textContent.includes('Profondeur IA désactivée') &&
        !$('.win.app-assistant .ai-depth-badge') &&
        depthPrefsOff.aiDepth === false,
      'Photo 3D : désactivation visible et persistée, sans badge dans l’Assistant'
    );
    check(
      certIcons.indexOf('Photo 3D') === certIcons.indexOf('Contact') + 1,
      'icône « Photo 3D » juste sous « Contact » sur le bureau'
    );
    /* générateur pur : une image 4×4 → un vrai OBJ */
    const w = 4, h = 4;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i += 1) {
      data[i * 4] = 40 + i * 10; data[i * 4 + 1] = 90; data[i * 4 + 2] = 120; data[i * 4 + 3] = 255;
    }
    const field = heightField({ data, width: w, height: h }, 4);
    const mesh = meshFromField(field);
    const obj = objFromMesh(mesh);
    const lines = obj.split('\n');
    const vs = lines.filter((l) => l.startsWith('v '));
    const faces = lines.filter((l) => l.startsWith('f '));
    /* sticker : face + dos + tranche. 4×4 = 16 sommets de face, 16 de dos,
       12 arêtes de bord × 4 sommets = 80 sommets, 60 triangles */
    check(vs.length === 80 && vs[0].split(' ').length === 7, 'Photo 3D : OBJ — 80 sommets colorés (v x y z r g b)');
    check(faces.length === 60 && faces[0].split(' ').length === 4, 'Photo 3D : OBJ — 60 facettes triangulaires');
    const cr = mesh.cols * mesh.rows;
    const box2 = (from, to) => {
      const b = [Infinity, -Infinity, Infinity, -Infinity];
      for (let k = from; k < to; k += 1) {
        const xv = mesh.vertices[k * 3];
        const yv = mesh.vertices[k * 3 + 1];
        if (xv < b[0]) b[0] = xv;
        if (xv > b[1]) b[1] = xv;
        if (yv < b[2]) b[2] = yv;
        if (yv > b[3]) b[3] = yv;
      }
      return b;
    };
    const boxFace = box2(0, cr);
    const boxAll = box2(0, mesh.vcount);
    let zMin = Infinity;
    let zMax = -Infinity;
    let behind = 0;
    let tMin = Infinity;
    let tMax = -Infinity;
    for (let k = 0; k < cr; k += 1) {
      const zf = mesh.vertices[k * 3 + 2];
      const zb = mesh.vertices[(cr + k) * 3 + 2];
      if (zf < zMin) zMin = zf;
      if (zf > zMax) zMax = zf;
      if (zb < zf) behind += 1; /* le dos est bien derrière sa face */
      const t = (zf - zb) * mesh.depth; /* épaisseur réellement rendue */
      if (t < tMin) tMin = t;
      if (t > tMax) tMax = t;
    }
    const report = meshReport(mesh);
    check(
      mesh.closed === true &&
        report.open === 0 &&
        report.flipped === 0 &&
        report.welded === report.welded &&
        behind === cr,
      'Photo 3D : volume fermé ET orienté (0 arête ouverte, 0 face retournée)'
    );
    check(
      meshReport({ ...mesh, indices: mesh.indices.slice(0, mesh.indices.length - 6) }).open > 0,
      'Photo 3D : la vérification du volume voit réellement une ouverture (test non décoratif)'
    );
    /* objet gonflé : fin (STICKER_T) sur le fond plat, plus épais au sommet du
       sujet — mais jamais moins, et jamais plus que le bombage annoncé */
    check(
      tMin >= STICKER_T - 1e-3 &&
        tMax <= STICKER_T + (1 + STICKER_DOME) * mesh.depth + 1e-3 &&
        Math.abs(mesh.thickness - (STICKER_T + (1 + STICKER_DOME) * mesh.depth)) < 1e-6,
      'Photo 3D : épaisseur bornée (jamais de pincement, jamais plus gros que prévu)'
    );
    /* le dos se bombe vers l'arrière : la matière s'empile sous le sujet et non
       derrière le fond — c'est ce qui rend l'objet lisible quand on le retourne */
    let hLo = Infinity;
    let hHi = -Infinity;
    let zBackAtLo = 0;
    let zBackAtHi = 0;
    for (let k = 0; k < cr; k += 1) {
      const hv = mesh.heights[k];
      if (hv < hLo) {
        hLo = hv;
        zBackAtLo = mesh.vertices[(cr + k) * 3 + 2];
      }
      if (hv > hHi) {
        hHi = hv;
        zBackAtHi = mesh.vertices[(cr + k) * 3 + 2];
      }
    }
    check(
      hHi > hLo && zBackAtHi < zBackAtLo,
      'Photo 3D : le dos se bombe sous le sujet (miroir autour du plan médian)'
    );
    check(
      Math.abs(boxAll[0] - boxFace[0]) < 1e-3 &&
        Math.abs(boxAll[1] - boxFace[1]) < 1e-3 &&
        Math.abs(boxAll[2] - boxFace[2]) < 1e-3 &&
        Math.abs(boxAll[3] - boxFace[3]) < 1e-3,
      'Photo 3D : face et dos ont la même empreinte (aucune paroi fantôme, aucune ailette)'
    );
    check(zMin < 0 && zMax > 0, 'Photo 3D : la face garde le relief de la photo');
    /* relief lissé, normalisé, et bords aplatis (silhouette nette) */
    const big = 24;
    const bigData = new Uint8ClampedArray(big * big * 4);
    for (let i = 0; i < big * big; i += 1) {
      const x = i % big;
      const y = Math.floor(i / big);
      const v = ((x * 7 + y * 5) % 17) * 14;
      bigData[i * 4] = v;
      bigData[i * 4 + 1] = 255 - v;
      bigData[i * 4 + 2] = (v * 3) % 255;
      bigData[i * 4 + 3] = 255;
    }
    const bigField = heightField({ data: bigData, width: big, height: big }, big);
    const hMax = Math.max(...bigField.h);
    const hMin = Math.min(...bigField.h);
    check(
      hMax <= 1 + 1e-6 && hMin >= -1e-6 && hMax - hMin > 0.2 && bigField.h[0] === 0.5,
      'Photo 3D : hauteurs normalisées, bords de la photo laissés plats'
    );
    const cssP3 = fs.readFileSync('src/styles/os.css', 'utf8');
    check(/\.p3d-src \{/.test(cssP3), 'Photo 3D : miniature de la photo d’origine');
    const p3dSrc = fs.readFileSync('src/apps/Photo3D.jsx', 'utf8');
    check(
      /getContext\('webgl'/.test(p3dSrc) && /gl\.drawElements\(gl\.TRIANGLES/.test(p3dSrc),
      'Photo 3D : relief dessiné par la carte graphique (une seule passe, aucun quadrillage)'
    );
    /* budget : texture bornée, maillage borné, et aucun calcul quand rien ne bouge */
    check(
      /const TEX_MAX = 1024/.test(p3dSrc) &&
        /GRID_MAX = 256/.test(fs.readFileSync('src/os/photo3d.js', 'utf8')) &&
        /!v\.spin && !dirty\.current\) return/.test(p3dSrc) &&
        !/ctx\.fillStyle/.test(p3dSrc),
      'Photo 3D : rendu économe (texture ≤ 1024 px, rien à recalculer à l’arrêt)'
    );
    /* l'objet est un volume fermé : deux fois plus de géométrie. Le rendu
       logiciel de secours garde donc sa propre grille, plus légère, pour rester
       sous les 60 ms par image mesurés */
    check(
      /export const CPU_GRID = 96/.test(fs.readFileSync('src/os/photo3d.js', 'utf8')) &&
        /Math\.min\(CPU_GRID, cols\), CPU_GRID \* CPU_GRID/.test(p3dSrc),
      'Photo 3D : rendu logiciel borné (grille de secours 96, budget 60 ms tenu)'
    );
    check(
      mesh.uvs.length === (mesh.vertices.length / 3) * 2 &&
        mesh.normals.length === mesh.vertices.length &&
        mesh.indices.length === 180 &&
        mesh.vcount === 80 &&
        mesh.ao.length === mesh.vcount,
      'Photo 3D : maillage complet (texture, normales, triangles)'
    );
    /* ombres de contact : un creux est plus sombre que son entourage */
    {
      const pit = {
        cols: 8,
        rows: 8,
        h: new Float32Array(64).fill(0.8),
        c: new Uint8ClampedArray(8 * 8 * 3).fill(120),
        mask: null
      };
      pit.h[3 * 8 + 3] = 0.1;
      const pitMesh = meshFromField(pit);
      check(
        !!mesh.ao &&
          mesh.ao.length === mesh.vcount &&
          !!pitMesh.ao &&
          pitMesh.ao[3 * 8 + 3] < 0.6 &&
          pitMesh.ao[0] > 0.9,
        'Photo 3D : ombres de contact (les creux s’assombrissent)'
      );
    }
    /* l'objet se regarde des deux côtés : le verso montre le même relief,
       éclairé, et le volume est fermé — plus de « vide » à l'arrière */
    {
      const photo = { data, width: w, height: h };
      const faceBuf = renderRelief(mesh, photo, 64, 64, {
        yaw: 0,
        pitch: 0,
        depth: 0.12,
        zoom: 1
      });
      const backBuf = renderRelief(mesh, photo, 64, 64, {
        yaw: Math.PI,
        pitch: 0,
        depth: 0.12,
        zoom: 1
      });
      const centre = (buf) => {
        let sum = 0;
        let n = 0;
        let painted = 0;
        for (let y = 24; y < 40; y += 1)
          for (let x = 24; x < 40; x += 1) {
            const q = (y * 64 + x) * 4;
            const lum = (buf[q] + buf[q + 1] + buf[q + 2]) / 3;
            sum += lum;
            n += 1;
            if (lum > 25) painted += 1; /* rien de peint = trou dans l'objet */
          }
        return { lum: sum / n, painted };
      };
      const faceView = centre(faceBuf);
      const backView = centre(backBuf);
      check(
        mesh.closed === true &&
          faceView.lum > 40 &&
          backView.lum > 40 && /* le verso n'est pas noir : il est éclairé */
          faceView.painted === 256 &&
          backView.painted === 256 && /* aucun trou, ni de face ni de dos */
          Math.abs(faceView.lum - backView.lum) < 90,
        'Photo 3D : sticker fermé, le dos montre le relief éclairé sans vide'
      );
    }
    /* cadrage : un objet épais doit rester ENTIER à l'écran dans toutes les
       positions — la règle « rien n'est coupé » vaut aussi pour la 3D */
    {
      const photoW = 900;
      const photoH = 600;
      let worst = 0;
      for (let i = 0; i < 12; i += 1) {
        const yaw = (i * Math.PI) / 6;
        const pitch = -0.06 - 0.06 * (i % 4);
        const c = camera(photoW / photoH, yaw, pitch, mesh.ratio, 1, mesh.thickness, mesh.zoff);
        const M = c.mvp;
        for (let k = 0; k < mesh.vcount; k += 1) {
          const x = mesh.vertices[k * 3];
          const y = mesh.vertices[k * 3 + 1];
          const z = mesh.vertices[k * 3 + 2] * mesh.depth;
          const cw = M[3] * x + M[7] * y + M[11] * z + M[15];
          if (!(cw > 0)) continue;
          worst = Math.max(worst, Math.abs((M[0] * x + M[4] * y + M[8] * z + M[12]) / cw));
          worst = Math.max(worst, Math.abs((M[1] * x + M[5] * y + M[9] * z + M[13]) / cw));
        }
      }
      check(
        worst <= 1 && CAM_DIST === 3,
        `Photo 3D : l’objet tourné reste entièrement dans le cadre (` + worst.toFixed(2) + ` ≤ 1)`
      );
    }

    /* profondeur estimée : la carte du modèle remplace la clarté comme relief */
    {
      const size = depthInputSize(1024, 684);
      const spread = normalizeDepth(new Float32Array([2, 5, 2, 5]));
      const flat = normalizeDepth(new Float32Array([3, 3, 3, 3]));
      /* une photo uniforme : la clarté seule ne donne aucun relief */
      const iw = 64;
      const ih = 64;
      const px = new Uint8ClampedArray(iw * ih * 4).fill(160);
      for (let i = 3; i < px.length; i += 4) px[i] = 255;
      const img = { data: px, width: iw, height: ih };
      const plain = heightField(img, 16);
      /* carte du modèle : le bas est proche, le haut est lointain */
      const dw = 4;
      const dh = 4;
      const dep = new Float32Array(dw * dh);
      for (let j = 0; j < dh; j += 1)
        for (let i = 0; i < dw; i += 1) dep[j * dw + i] = j / (dh - 1);
      const deep = heightField(img, 16, 16 * 16, { data: dep, width: dw, height: dh });
      /* carte invalide (un seul point) : on retombe sur la clarté sans erreur */
      const bad = heightField(img, 16, 16 * 16, { data: new Float32Array(1), width: 1, height: 1 });
      const band = (f, a, b) => {
        let s = 0;
        let n = 0;
        for (let j = a; j < b; j += 1)
          for (let i = 0; i < f.cols; i += 1) {
            s += f.h[j * f.cols + i];
            n += 1;
          }
        return s / n;
      };
      check(
        size.width % 14 === 0 &&
          size.height % 14 === 0 &&
          size.width <= 532 &&
          spread[0] === 0 &&
          spread[1] === 1 &&
          flat.every((v) => v === 0) &&
          Math.abs(band(plain, 2, 4) - band(plain, plain.rows - 4, plain.rows - 2)) < 0.05 &&
          band(deep, deep.rows - 4, deep.rows - 2) - band(deep, 2, 4) > 0.25 &&
          Math.abs(bad.h[8 * 16 + 8] - plain.h[8 * 16 + 8]) < 1e-6 &&
          /connexion/i.test(depthErrorMessage(new TypeError('Failed to fetch'))),
        'Photo 3D : la profondeur du modèle remplace la clarté (distance réelle)'
      );
    }
    /* silhouette : un fond uniforme se découpe, un dégradé ne triche pas */
    const sN = 16;
    const sData = new Uint8ClampedArray(sN * sN * 4);
    for (let j = 0; j < sN; j += 1) {
      for (let i = 0; i < sN; i += 1) {
        const k = (j * sN + i) * 4;
        const on = Math.hypot(i - 7.5, j - 7.5) <= 4.5;
        sData[k] = on ? 30 : 210;
        sData[k + 1] = on ? 40 : 210;
        sData[k + 2] = on ? 60 : 210;
        sData[k + 3] = 255;
      }
    }
    const sField = heightField({ data: sData, width: sN, height: sN }, sN);
    let sFg = 0;
    if (sField.mask) for (let k = 0; k < sN * sN; k += 1) if (sField.mask[k]) sFg += 1;
    check(
      !!sField.mask && sFg > sN * sN * 0.15 && sFg < sN * sN * 0.6,
      'Photo 3D : silhouette découpée (le disque sombre sort du fond gris)'
    );
    const gData = new Uint8ClampedArray(sN * sN * 4);
    for (let j = 0; j < sN; j += 1) {
      for (let i = 0; i < sN; i += 1) {
        const k = (j * sN + i) * 4;
        const v = Math.round((i * 200) / 15);
        gData[k] = v;
        gData[k + 1] = v;
        gData[k + 2] = v;
        gData[k + 3] = 255;
      }
    }
    const gField = heightField({ data: gData, width: sN, height: sN }, sN);
    check(gField.mask === null, 'Photo 3D : sans silhouette nette, la plaque reste complète');
    /* photo terne : le relief doit rester lisible (sinon « pas de 3D ») */
    const lcN = 64;
    const lcData = new Uint8ClampedArray(lcN * lcN * 4);
    for (let i = 0; i < lcN * lcN; i += 1) {
      const v = 100 + (i % 13);
      lcData[i * 4] = v;
      lcData[i * 4 + 1] = v;
      lcData[i * 4 + 2] = v;
      lcData[i * 4 + 3] = 255;
    }
    const lcField = heightField({ data: lcData, width: lcN, height: lcN }, 32);
    const lcAmp = Math.max(...lcField.h) - Math.min(...lcField.h);
    check(lcAmp > 0.4, 'Photo 3D : même une photo terne devient un relief lisible (pas de « 3D » absente)');
    check(
      silhouetteMask(4, 4, new Uint8Array(4 * 4 * 3)) === null,
      'Photo 3D : découpe refusée quand tout se ressemble (plaque complète)'
    );
    /* Objets génériques : aucune forme ou aucun modèle prédéfini n'est requis.
       Ces cas vérifient le maillage, les normales, le rendu et l'OBJ, pas seulement
       la présence d'un drapeau `cutout`. */
    {
      const n = 32;
      const makeImage = (inside, transparent = false, noisy = false) => {
        const pixels = new Uint8ClampedArray(n * n * 4);
        for (let y = 0; y < n; y += 1) {
          for (let x = 0; x < n; x += 1) {
            const k = (y * n + x) * 4;
            const on = inside(x, y);
            const v = noisy && !on ? (x * 37 + y * 61) % 255 : 220;
            pixels[k] = on ? 30 : v;
            pixels[k + 1] = on ? 80 : v;
            pixels[k + 2] = on ? 160 : v;
            pixels[k + 3] = transparent && !on ? 0 : 255;
          }
        }
        return { data: pixels, width: n, height: n };
      };
      const makeMask = (inside, alpha = false) => {
        const pixels = new Uint8ClampedArray(n * n * 4);
        for (let y = 0; y < n; y += 1) {
          for (let x = 0; x < n; x += 1) {
            const k = (y * n + x) * 4;
            const on = inside(x, y);
            pixels[k] = pixels[k + 1] = pixels[k + 2] = on ? 255 : 0;
            pixels[k + 3] = alpha ? (on ? 255 : 0) : 255;
          }
        }
        return { data: pixels, width: n, height: n };
      };
      const shapes = [
        ['disque', (x, y) => Math.hypot(x - 15.5, y - 15.5) < 10],
        ['carré', (x, y) => x >= 7 && x <= 24 && y >= 7 && y <= 24],
        ['irrégulier', (x, y) => Math.hypot(x - 15.5, y - 15.5) < 10 || (x > 20 && x < 27 && y > 8 && y < 15)],
        ['anneau', (x, y) => {
          const d = Math.hypot(x - 15.5, y - 15.5);
          return d < 11 && d > 6;
        }]
      ];
      let genericOK = true;
      let genericDetail = '';
      for (const [label, inside] of shapes) {
        const image = makeImage(inside);
        const field = heightField(image, n, n * n);
        const cut = meshFromField(field, 0.12, { cutout: true });
        const full = meshFromField(field, 0.12, { cutout: false });
        const report = meshReport(cut);
        const obj = objFromMesh(cut);
        const objVertices = obj.split('\n').filter((line) => line.startsWith('v ')).length;
        const objFaces = obj.split('\n').filter((line) => line.startsWith('f ')).length;
        const rendered = renderRelief(cut, image, 48, 48, { yaw: 0.35, pitch: -0.1, depth: 0.12 });
        let normalsOK = true;
        for (let t = 0; t < cut.indices.length; t += 3) {
          const ids = [cut.indices[t], cut.indices[t + 1], cut.indices[t + 2]];
          const p = ids.map((i) => [cut.vertices[i * 3], cut.vertices[i * 3 + 1], cut.vertices[i * 3 + 2] * 0.12]);
          const [a, b, c] = p;
          const u = b.map((value, i) => value - a[i]);
          const v = c.map((value, i) => value - a[i]);
          const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          const normal = ids.map((i) => [cut.normals[i * 3], cut.normals[i * 3 + 1], cut.normals[i * 3 + 2]]);
          const avg = normal.reduce((sum, value) => sum.map((component, i) => component + value[i]), [0, 0, 0]);
          if (cross[0] * avg[0] + cross[1] * avg[1] + cross[2] * avg[2] < -1e-8) normalsOK = false;
        }
        const valid = cut.cutout === true && report.open === 0 && report.flipped === 0 &&
          cut.vcount < full.vcount && normalsOK && objVertices === cut.vcount &&
          objFaces === cut.indices.length / 3 && !/NaN|Infinity/.test(obj) && rendered.length === 48 * 48 * 4;
        if (!valid) {
          genericOK = false;
          genericDetail += ` ${label}`;
        }
      }
      check(genericOK, 'Photo 3D : objets génériques fermés, orientés, rendus et exportés' + genericDetail);

      const transparentImage = makeImage((x, y) => x >= 5 && x <= 26 && y >= 5 && y <= 26, true);
      const transparentField = heightField(transparentImage, n, n * n);
      const transparentMesh = meshFromField(transparentField, 0.12, { cutout: true });
      check(
        transparentField.maskSource === 'auto' && transparentMesh.cutout && meshReport(transparentMesh).open === 0,
        'Photo 3D : la transparence PNG définit une silhouette fiable, même sans couleur de fond uniforme'
      );

      const complexInside = (x, y) => x >= 5 && x <= 26 && y >= 6 && y <= 25;
      const complexImage = makeImage(complexInside, false, true);
      const complexMaskImage = makeMask(complexInside);
      /* L'import navigateur stocke une ImageData dans un objet { data, ... } :
         ce test couvre exactement cette forme, pas seulement un tableau brut. */
      const complexMask = { data: complexMaskImage, width: n, height: n };
      const complexField = heightField(complexImage, n, n * n, null, complexMask);
      const complexMesh = meshFromField(complexField, 0.12, { cutout: true });
      const resampled = resampleMask(complexMask, n, n, 16, 16);
      check(
        complexField.maskSource === 'png' && complexMesh.cutout && meshReport(complexMesh).open === 0 &&
          resampled.length === 16 * 16 && isReliableMask(resampled, 16, 16, true),
        'Photo 3D : masque PNG local sur un fond complexe et rééchantillonnage'
      );

      const twoInside = (x, y) => Math.hypot(x - 9, y - 15.5) < 5 || Math.hypot(x - 23, y - 15.5) < 5;
      const twoField = heightField(makeImage(twoInside), n, n * n, null, makeMask(twoInside, true));
      const twoMesh = meshFromField(twoField, 0.12, { cutout: true });
      check(
        twoField.maskSource === 'png' && twoMesh.cutout && meshReport(twoMesh).open === 0 && meshReport(twoMesh).flipped === 0,
        'Photo 3D : plusieurs objets peuvent partager un même masque local'
      );

      const autoImage = makeImage(shapes[0][1]);
      const autoField = heightField(autoImage, n, n * n);
      const autoFull = meshFromField(autoField, 0.12, { cutout: false });
      let fallbackOK = true;
      for (const badMask of [new Uint8Array(n * n).fill(1), new Uint8Array(n * n), new Uint8Array(2)]) {
        const field = heightField(autoImage, n, n * n, null, badMask);
        const mesh = meshFromField(field, 0.12, { cutout: true });
        if (field.mask || mesh.cutout || mesh.vcount !== autoFull.vcount) fallbackOK = false;
      }
      const wholeField = heightField(autoImage, n, n * n, null, false);
      const wholeMesh = meshFromField(wholeField, 0.12, { cutout: false });
      check(
        fallbackOK && !wholeField.mask && !wholeMesh.cutout && wholeMesh.vcount === autoFull.vcount,
        'Photo 3D : masque invalide ou mode photo entière conserve toujours le repli complet'
      );
    }
    /* sans ce tampon lié, drawElements ne dessine rien (écran noir) */
    check(
      /idxBuf,\s*\n\s*count:/.test(p3dSrc) && /bindBuffer\(gl\.ELEMENT_ARRAY_BUFFER, buffers\.idxBuf\)/.test(p3dSrc),
      'Photo 3D : tampon d’indices conservé et relié avant le dessin'
    );
    /* repli : si la carte graphique n'écrit rien, on rend la scène en JavaScript */
    const cpuPixels = renderRelief(mesh, { data, width: w, height: h }, 80, 60, {
      yaw: -0.18,
      pitch: -0.16,
      depth: 0.32
    });
    let painted = 0;
    for (let i = 0; i < 80 * 60; i += 1) {
      const u = ((i % 80) + 0.5) / 80;
      const v = (Math.floor(i / 80) + 0.5) / 60;
      const bgc = studioColor(u, v);
      if (
        Math.abs(cpuPixels[i * 4] - bgc[0]) > 10 ||
        Math.abs(cpuPixels[i * 4 + 1] - bgc[1]) > 10 ||
        Math.abs(cpuPixels[i * 4 + 2] - bgc[2]) > 10
      ) {
        painted += 1;
      }
    }
    check(painted > 200, 'Photo 3D : rendu logiciel de secours (l’objet et son ombre sont peints)');
    /* aucun trou interne : un triangle vu en coupe ne doit pas laisser
       passer le fond (aiguilles noires sur le repli logiciel) */
    {
      const diskMesh = meshFromField(sField);
      const RW = 240;
      const RH = 240;
      const holePx = renderRelief(diskMesh, { data: sData, width: sN, height: sN }, RW, RH, {
        yaw: 0.7,
        pitch: -0.16,
        depth: 0.32,
        zoom: 1
      });
      const isBg = (x, y) => {
        const o = (y * RW + x) * 4;
        const s = studioColor((x + 0.5) / RW, (y + 0.5) / RH);
        /* égalité exacte : un pixel jamais peint garde le studio au pixel
           près — un pixel d'ombre (studio atténué) n'est pas un trou */
        const u = new Uint8ClampedArray([s[0], s[1], s[2]]);
        return holePx[o] === u[0] && holePx[o + 1] === u[1] && holePx[o + 2] === u[2];
      };
      let holes = 0;
      for (let y = 1; y < RH - 1; y += 1) {
        for (let x = 1; x < RW - 1; x += 1) {
          if (!isBg(x, y)) continue;
          let around = 0;
          for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
              if ((dx || dy) && !isBg(x + dx, y + dy)) around += 1;
            }
          }
          if (around >= 6) holes += 1;
        }
      }
      check(holes === 0, 'Photo 3D : repli logiciel sans trou interne (aucune aiguille noire)');
    }
    /* ---------------- MATIÈRE : tranche, dos, lumière ----------------
       Trois défauts trahissaient l'artisanat : la tranche portait de la photo
       étirée (une découpe réelle est d'une couleur unie), le dos portait la
       photo clonée (un dos réel est teinté), et la lumière était plate.
       Contrôlé ici des DEUX côtés : le shader et le rendu logiciel doivent
       sortir de la même table MATERIAL. */
    {
      const glsl = glslSurface(MATERIAL);
      check(
        /glslSurface\(MATERIAL\)/.test(p3dSrc) &&
          /'attribute vec2 aMat;'/.test(p3dSrc) &&
          /'uniform vec3 uCut;'/.test(p3dSrc) &&
          /aMat >= 0/.test(p3dSrc) &&
          !/0\.55 \+ 0\.52 \* d1/.test(p3dSrc),
        'Photo 3D : une seule table de matière — le shader est généré, pas recopié'
      );
      check(
        /^[\x00-\x7F]*$/.test(glsl) && !/[(,]\s*\d+(?![.\d])/.test(glsl),
        'Photo 3D : GLSL généré sans caractère non ASCII et sans entier nu (pow(float, int) est refusé)'
      );

      /* photo synthétique très colorée : si la matière n'est pas appliquée, la
         chroma de la photo se retrouve telle quelle sur la tranche et au dos */
      const MW = 64;
      const MH = 48;
      const mdata = new Uint8ClampedArray(MW * MH * 4);
      for (let j = 0; j < MH; j += 1) {
        for (let i = 0; i < MW; i += 1) {
          const o = (j * MW + i) * 4;
          const cx = Math.abs(i / MW - 0.5) * 2;
          const cy = Math.abs(j / MH - 0.5) * 2;
          const inside = cx < 0.7 && cy < 0.7;
          mdata[o] = inside ? 235 : 20;
          mdata[o + 1] = inside ? 40 : 190;
          mdata[o + 2] = inside ? 30 : 40;
          mdata[o + 3] = 255;
        }
      }
      const mimg = { data: mdata, width: MW, height: MH };
      const mmesh = meshFromField(heightField(mimg, 64));
      const mcr = mmesh.cols * mmesh.rows;
      let nBack = 0;
      let nRim = 0;
      let both = 0;
      let rimColorOK = 0;
      for (let k = 0; k < mmesh.vcount; k += 1) {
        const mb = mmesh.mat[k * 2];
        const mc = mmesh.mat[k * 2 + 1];
        if (mb > 0 && mc > 0) both += 1;
        if (mc > 0.5) {
          nRim += 1;
          const cc = mmesh.cutColor;
          if (
            Math.abs(mmesh.colors[k * 3] - cc[0]) < 1 &&
            Math.abs(mmesh.colors[k * 3 + 1] - cc[1]) < 1 &&
            Math.abs(mmesh.colors[k * 3 + 2] - cc[2]) < 1
          )
            rimColorOK += 1;
        } else if (mb > 0) {
          nBack += 1;
        }
      }
      check(
        mmesh.mat.length === mmesh.vcount * 2 &&
          nBack === mcr &&
          nRim === 4 * (2 * (mmesh.cols - 1) + 2 * (mmesh.rows - 1)) &&
          both === 0 &&
          rimColorOK === nRim,
        'Photo 3D : chaque sommet sait s’il est face, dos ou tranche (aucun mélange)'
      );
      const cspread =
        Math.max(...mmesh.cutColor) - Math.min(...mmesh.cutColor);
      check(
        Math.abs(mmesh.mat[mcr * 2] - MATERIAL.backMix) < 1e-6 &&
        /* le premier quad de tranche : liseré (0,92) puis fond de coupe (0,6) —
           les sommets de tranche commencent après la face ET le dos */
          mmesh.ao[2 * mcr] > mmesh.ao[2 * mcr + 2] &&
          cspread < 120,
        'Photo 3D : la couleur de découpe est neutre et la tranche s’assombrit vers son fond'
      );

      /* mesure comportementale : sur les pixels que la matière change, la chroma
         doit baisser — c'est exactement ce qui distinguait une découpe teintée
         d'une photo étirée, sans rien supposer de la géométrie */
      const RW2 = 300;
      const RH2 = 220;
      const bare = { ...mmesh, mat: new Float32Array(mmesh.vcount * 2) };
      const vuesMat = [
        ['la tranche de profil', 1.5, -0.05, 380],
        ['le dos', 2.7, -0.25, 900]
      ];
      for (const [label, yaw, pitch, minChanged] of vuesMat) {
        const A = renderRelief(mmesh, mimg, RW2, RH2, { yaw, pitch, depth: 0.12, zoom: 1 });
        const B = renderRelief(bare, mimg, RW2, RH2, { yaw, pitch, depth: 0.12, zoom: 1 });
        let changed = 0;
        let chromaAvant = 0;
        let chromaApres = 0;
        for (let o = 0; o < A.length; o += 4) {
          const d = Math.max(Math.abs(A[o] - B[o]), Math.abs(A[o + 1] - B[o + 1]), Math.abs(A[o + 2] - B[o + 2]));
          if (d < 24) continue;
          changed += 1;
          chromaAvant += Math.max(B[o], B[o + 1], B[o + 2]) - Math.min(B[o], B[o + 1], B[o + 2]);
          chromaApres += Math.max(A[o], A[o + 1], A[o + 2]) - Math.min(A[o], A[o + 1], A[o + 2]);
        }
        check(
          changed > minChanged && chromaApres * 1 < chromaAvant * 0.85,
          'Photo 3D : ' + label + ' n’est pas de la photo clonée (' + changed + ' pixels repeints, chroma divisée par ' + (chromaAvant / Math.max(1, chromaApres)).toFixed(2) + ')'
        );
      }

      /* le fond ne doit plus passer à travers l'objet. Le repli logiciel
         écartait les facettes d'après la normale lissée de leurs sommets : or la
         coque bombée est auto-intersectée dans les fortes pentes, une facette
         « arrière » s'y trouve parfois la plus proche — le fond du studio
         ressortait en bande (48 px comptés sur quatre vues avec l'ancien tri,
         contre 10 aujourd'hui). Le seuil laisse le cheveu de 1 px qui subsiste
         à l'arête vue par la tranche, et échoue dès que le trou revient. */
      {
        const HW = 300;
        const HH = 220;
        let pits = 0;
        for (const [yaw, pitch] of [[-0.4, -0.2], [1.45, -0.05], [2.7, -0.25], [4.7, -0.5]]) {
          const px = renderRelief(mmesh, mimg, HW, HH, { yaw, pitch, depth: 0.12, zoom: 1 });
          const isBg = (x, y) => {
            const o = (y * HW + x) * 4;
            const sd = studioColor((x + 0.5) / HW, (y + 0.5) / HH);
            return px[o] === sd[0] && px[o + 1] === sd[1] && px[o + 2] === sd[2];
          };
          for (let y = 1; y < HH - 1; y += 1) {
            for (let x = 1; x < HW - 1; x += 1) {
              if (!isBg(x, y)) continue;
              let around = 0;
              for (let dy = -1; dy <= 1; dy += 1) {
                for (let dx = -1; dx <= 1; dx += 1) {
                  if ((dx || dy) && !isBg(x + dx, y + dy)) around += 1;
                }
              }
              if (around >= 6) pits += 1;
            }
          }
        }
        check(pits <= 16, 'Photo 3D : le fond ne passe plus à travers le repli logiciel (' + pits + ' px, 48 avec l’ancien tri)');
      }

      /* le modelé : la face plate doit être éclairée (lit ≈ 1) et le liseré de
         contour doit exister — sinon l'objet se confond avec le fond */
      const flat = renderRelief(mmesh, mimg, 200, 160, { yaw: 0, pitch: 0, depth: 0.12, zoom: 1 });
      let lum = 0;
      let top = 0;
      let n = 0;
      for (let o = 0; o < flat.length; o += 4) {
        const px = (o / 4) % 200;
        const py = Math.floor(o / 4 / 200);
        const sd = studioColor((px + 0.5) / 200, (py + 0.5) / 160);
        /* uniquement les pixels peints par l'objet (l'ombre atténue le fond, ce
           n'est pas un pixel d'objet) */
        if (flat[o] === sd[0] && flat[o + 1] === sd[1] && flat[o + 2] === sd[2]) continue;
        const l = 0.299 * flat[o] + 0.587 * flat[o + 1] + 0.114 * flat[o + 2];
        lum += l;
        n += 1;
        if (l > top) top = l;
      }
      /* référence : la luminance du sujet dans la photo elle-même (235, 40, 30) */
      const sujet = 0.299 * 235 + 0.587 * 40 + 0.114 * 30;
      check(
        n > 3000 && lum / n > sujet * 0.72 && top > sujet * 0.9,
        'Photo 3D : l’objet reste éclairé et se détache du fond (' +
          Math.round(lum / n) +
          ' de luminance moyenne, plafond ' +
          Math.round(sujet) +
          ')'
      );
    }
    /* -------- téléphone : l'interface ne doit pas se déchirer --------
       Vu sur téléphone pendant le chargement du modèle : des lignes arrachées et
       des rangées dupliquées sous la fenêtre, et une scène figée. Trois mécanismes
       du code produisent ça, et les trois sont contrôlés ici. */
    {
      /* 1) l'avance du téléchargement : un millier de morceaux ne doit pas
         provoquer un millier de re-rendus */
      let t = 0;
      const gate = progressGate(120, () => t);
      let shown = 0;
      let held = 0;
      for (let i = 0; i < 1000; i += 1) {
        t += 1;
        if (gate.allow()) shown += 1;
        else held += 1;
      }
      check(
        shown >= 6 && shown <= 12 && held === 1000 - shown && gate.wait() <= 120,
        'Photo 3D : l’avance du modèle est regroupée (' + shown + ' affichages pour 1 000 morceaux)'
      );
      t += 5000;
      check(gate.allow() === true, 'Photo 3D : après une pause, l’avance repasse sans attendre');

      /* 2) un appareil serré ne reçoit pas la même charge qu'un poste de travail */
      const phone = depthBudget({
        deviceMemory: 4,
        hardwareConcurrency: 8,
        maxTouchPoints: 5,
        innerWidth: 390
      });
      const desk = depthBudget({
        deviceMemory: 16,
        hardwareConcurrency: 8,
        maxTouchPoints: 0,
        innerWidth: 1440
      });
      const tablette = depthBudget({
        hardwareConcurrency: 8,
        maxTouchPoints: 10,
        innerWidth: 1024,
        coarse: true
      });
      const tactileLarge = depthBudget({
        hardwareConcurrency: 8,
        maxTouchPoints: 8,
        innerWidth: 1440,
        deviceMemory: 8,
        coarse: false
      });
      const unknown = depthBudget({ hardwareConcurrency: 6, maxTouchPoints: 5, innerWidth: 390 });
      check(
        phone.threads === 1 && phone.input === TIGHT_INPUT && phone.grid === 144 && phone.tight === true,
        'Photo 3D : téléphone — un thread, entrée ' + TIGHT_INPUT + ' px, grille allégée'
      );
      check(
        desk.threads === 4 && desk.input === 518 && desk.grid === 256 && desk.tight === false,
        'Photo 3D : poste de travail — threads et finesse conservés'
      );
      check(
        tablette.threads === 1 && tablette.input === TIGHT_INPUT && tablette.grid === 144,
        'tablette paysage : budget mobile, plus celui du poste de travail (' +
          tablette.threads +
          ' thread, ' +
          tablette.input +
          ' px, grille ' +
          tablette.grid +
          ')'
      );
      check(
        tactileLarge.tight === false && tactileLarge.threads === 4,
        'portable à écran tactile : budget de bureau conservé (' + tactileLarge.threads + ' threads)'
      );
      check(
        unknown.tight === true && unknown.input === TIGHT_INPUT,
        'Photo 3D : mémoire inconnue (Safari, Firefox) — l’écran tactile étroit décide'
      );
      const small = depthInputSize(1024, 684, TIGHT_INPUT);
      check(
        small.width % 14 === 0 && small.height % 14 === 0 && Math.abs(small.width / small.height - 1024 / 684) < 0.06,
        'Photo 3D : l’entrée réduite garde les patchs de 14 et les proportions de la photo'
      );

      /* la taille annoncée doit être celle du fichier livré : l'affichage divise
         par 1 048 576, les commentaires disent « 27 Mo » au sens décimal */
      const onDisk = fs.statSync('public/models/depth-vits-q8.onnx').size;
      check(
        onDisk === MODEL_BYTES && MODEL_HUMAN === humanMediaSize(MODEL_BYTES),
        'Photo 3D : la taille du modèle affichée correspond au fichier (' +
          MODEL_HUMAN +
          ' pour ' +
          onDisk +
          ' octets)'
      );

      /* 3) contexte WebGL repris par le navigateur : bascule, et non un écran de
         lignes arrachées ou figé */
      check(
        /addEventListener\(\s*'webglcontextlost'/.test(p3dSrc) &&
          /ev\.preventDefault\(\)/.test(p3dSrc) &&
          /isContextLost\(\)/.test(p3dSrc) &&
          /removeEventListener\(\s*'webglcontextlost'/.test(p3dSrc),
        'Photo 3D : contexte WebGL perdu — l’app bascule sur le rendu logiciel'
      );
      /* la coupure de boucle passe par un drapeau, jamais par `raf` : la
         déclaration du `let` est plus bas dans la même fonction et l'événement
         peut partir avant — ReferenceError, et la scène reste figée */
      check(
        !/cancelAnimationFrame\(raf\);\s*\n\s*setCpu\(true\);/.test(p3dSrc),
        'Photo 3D : la coupure ne touche pas à l’horloge avant sa déclaration'
      );
      check(
        /estimateDepth\(data,\s*onProgress\s*\)/.test(p3dSrc) &&
          /progressGate\(AI_THROTTLE\)/.test(p3dSrc) &&
          /clearTimeout\(aiDelay\.current\)/.test(p3dSrc),
        'Photo 3D : l’avance passe par le regroupateur (et sa temporisation est annulée)'
      );
      check(
        /browserBudget\(\)\.grid/.test(p3dSrc) && /gl\.deleteBuffer\(buffers\.matBuf\)/.test(p3dSrc),
        'Photo 3D : grille adaptée à l’appareil, et tampon de matière libéré'
      );

      /* 4) le repli logiciel ne doit rien rejeter par image : à 900 × 600, une
         sortie + un z-buffer + six tableaux de sommets font ~4,5 Mo de déchets,
         et c'est assez pour faire décrocher la page sur un téléphone. Les tampons
         réutilisables rendent EXACTEMENT la même image, et l'appel sans `scratch`
         reste indépendant (les comparaisons de matière s'appuient dessus) */
      {
        const msrc = new Uint8ClampedArray(48 * 34 * 4);
        for (let y = 0; y < 34; y += 1) {
          for (let x = 0; x < 48; x += 1) {
            const o = (y * 48 + x) * 4;
            const v = x % 8 < 4 ? 60 : 200;
            msrc[o] = v;
            msrc[o + 1] = 90;
            msrc[o + 2] = 120;
            msrc[o + 3] = 255;
          }
        }
        const mimg = { data: msrc, width: 48, height: 34 };
        const mesh = meshFromField(heightField(mimg, 48));
        const SW = 260;
        const SH = 180;
        const view = { yaw: 0.9, pitch: -0.3, depth: 0.12, zoom: 1 };
        const plain = renderRelief(mesh, mimg, SW, SH, view);
        const scratch = {};
        /* Piège à éviter ici : avec `scratch`, deux rendus successifs renvoient LE
           MÊME tampon. Comparer les deux retours directement ne comparerait que des
           alias, toujours égaux — on fige une copie avant de bouger la vue. */
        const reused = renderRelief(mesh, mimg, SW, SH, { ...view, scratch });
        let diff = 0;
        for (let o = 0; o < plain.length; o += 1) if (plain[o] !== reused[o]) diff += 1;
        const second = renderRelief(mesh, mimg, SW, SH, { ...view, scratch });
        const third = renderRelief(mesh, mimg, SW, SH, view);
        check(
          diff === 0 && second === reused && third !== plain && third.length === plain.length,
          'Photo 3D : tampons de rendu réutilisables — même image, et rendu isolé sans scratch'
        );
        /* et non « 2 000 » : la vue de dos d'un maillage 48 × 34 à 260 × 180 ne
           changeait qu'une cinquantaine de pixels — le seuil racontait une
           réalité qu'on n'avait pas mesurée. La mesure honnête passe par une
           vue plus large, où l'objet entier bouge à l'écran */
        const wide = renderRelief(mesh, mimg, SW, SH, view);
        const heldWide = Uint8ClampedArray.from(wide);
        const other = renderRelief(mesh, mimg, SW, SH, { ...view, yaw: 2.7 });
        let moved = 0;
        for (let o = 0; o < other.length; o += 4) if (other[o] !== heldWide[o]) moved += 1;
        check(moved > 2000, 'Photo 3D : un autre angle rend une autre image (' + moved + ' px)');
        const heldShared = Uint8ClampedArray.from(renderRelief(mesh, mimg, SW, SH, { ...view, scratch }));
        const next = renderRelief(mesh, mimg, SW, SH, { ...view, yaw: 1.7, scratch });
        let moved2 = 0;
        for (let o = 0; o < next.length; o += 4) if (next[o] !== heldShared[o]) moved2 += 1;
        check(moved2 > 0, 'Photo 3D : le tampon partagé est réécrit à chaque image (' + moved2 + ' px)');
      }
    }

    check(
      /uMode/.test(p3dSrc) && /studioColor/.test(fs.readFileSync('src/os/photo3d.js', 'utf8')),
      'Photo 3D : studio — dégradé de fond et ombre douce sous l’objet'
    );
    check(
      /readPixels/.test(p3dSrc) && /setCpu\(true\)/.test(p3dSrc) && /camera\(/.test(p3dSrc),
      'Photo 3D : bascule automatique vers le rendu logiciel si la carte ne dessine rien'
    );
    check(camera(1.6, 0, 0, 1).mvp.length === 16, 'Photo 3D : caméra partagée (une seule projection)');
    /* zoom à la molette, sans bouton : la caméra grossit le relief */
    check(
      /addEventListener\('wheel', onWheel, \{ passive: false \}\)/.test(p3dSrc) &&
        /camera\(\s*aspect,\s*v\.yaw \+ phase\.current,\s*v\.pitch,\s*mesh\.ratio,\s*v\.zoom\b/.test(p3dSrc),
      'Photo 3D : zoom à la molette (aucun bouton)'
    );
    check(
      camera(1.6, 0, 0, 1, 2).mvp[0] > camera(1.6, 0, 0, 1, 1).mvp[0],
      'Photo 3D : le zoom agrandit bien la scène'
    );
    /* curseur de relief : piste remplie, curseur rond, valeur en clair */
    check(
      /\.p3d-depth input\[type="range"\]::-webkit-slider-thumb/.test(cssP3) &&
        /--val/.test(p3dSrc) &&
        /\.p3d-depth-val/.test(cssP3),
      'Photo 3D : curseur de relief soigné (piste remplie, curseur rond, pourcentage)'
    );
    check(
      bigField.h.every((v) => v >= 0 && v <= 1) &&
        new Set(Array.from(bigField.h).map((v) => v.toFixed(3))).size > 10,
      'Photo 3D : la luminance devient la hauteur (relief varié)'
    );
  }

  log('\n12b. Panneaux et tiroirs');
  check(!!$('.tray-pill'), 'barre d’état groupée en une pastille (façon panneau KDE)');
  check(
    !!$('.tray-pill .tray-battery') && !!$('.tray-pill .tray-more') && !$('.tray-pill .tray-clock'),
    'pastille : batterie et menu « toutes les commandes » (horloge en bas)'
  );
  const bottomClock = $('.panel.bottom .bottom-clock-btn');
  check(
    !!bottomClock && /\d{2}:\d{2}/.test(bottomClock.textContent),
    'date et heure réelles dans la barre du bas'
  );
  const moreBtn = $('.tray-more');
  click(moreBtn);
  await wait(120);
  check(!!$('.menu-more'), 'menu du panneau accessible');
  const moreRows = $$('.menu-more .drop-row').map((r) => r.textContent.trim());
  check(
    moreRows.some((t) => /Notifications/.test(t)) &&
      moreRows.some((t) => /Corbeille/.test(t)) &&
      moreRows.some((t) => /Éteindre/.test(t)),
    'menu du panneau : notifications, corbeille, extinction'
  );
  click(moreBtn);
  await wait(80);
  check(!$('.menu-more'), 'menu du panneau refermé');

  /* le calendrier vit dans la barre du bas, le menu du panneau doit l'ouvrir */
  click(moreBtn);
  await wait(120);
  click($$('.menu-more .drop-row').find((r) => /Calendrier/.test(r.textContent)));
  await wait(160);
  check(!!$('.panel.bottom .cal-drop'), 'calendrier ouvert depuis le menu du panneau');
  if ($('.cal-close')) click($('.cal-close'));
  await wait(140);
  check(!$('.cal-drop'), 'calendrier refermé');
  const notifBtn = $$('.tray-btn').find((b) => b.title === 'Notifications');
  click(notifBtn);
  await wait(100);
  check(!!$('.notif-drop'), 'centre de notifications');
  check(
    !/ParrotOS 7\.5|Pare-feu actif|Noyau 7\.2\.11/.test($('.notif-drop')?.textContent || ''),
    'aucune fausse notification système (mise à jour, pare-feu)'
  );
  click(notifBtn);
  const clockBtn = $('.panel.bottom .bottom-clock-btn');
  click(clockBtn);
  await wait(100);
  check(!!$('.cal-drop'), 'calendrier');
  click(clockBtn);
  const appsBtn2 = [...doc.querySelectorAll('.panel-btn')].find((b) => b.textContent.trim() === 'Places');
  click(appsBtn2);
  await wait(100);
  check(!!$('.menu-places'), 'menu Places');
  click(appsBtn2);

  log('\n12c. Terminal : ping et matrix');
  const t2 = $('.win.app-terminal');
  const input2 = t2.querySelector('.term-input');
  setValue(input2, 'ping github.com');
  key(input2, 'Enter');
  await wait(2900);
  check(t2.querySelector('.term-out').textContent.includes('ping statistics'), 'commande ping');
  setValue(input2, 'matrix');
  key(input2, 'Enter');
  await wait(1500);
  check(t2.querySelector('.term-out').textContent.includes('Wake up'), 'easter egg matrix');
  setValue(input2, 'clear');
  key(input2, 'Enter');
  await wait(80);
  check(!t2.querySelector('.term-out').textContent.includes('Wake up'), 'commande clear');

  log('\n13. Verrouillage / déverrouillage');
  click($$('.tray-btn').find((b) => b.title === 'Éteindre'));
  await wait(120);
  const lockRow = [...doc.querySelectorAll('.power-drop .drop-row')].find((r) =>
    r.textContent.includes('Verrouiller')
  );
  click(lockRow);
  await wait(200);
  check(!!$('.overlay-layer .login.locked'), 'écran de verrouillage');
  click($('.overlay-layer .login-submit'));
  await wait(1000);
  check(!$('.overlay-layer .login.locked'), 'session déverrouillée');

  log('\n14. Fenêtres : réduction, agrandissement, fermeture');
  const target = $('.win.app-projects');
  click(target.querySelector('.ctl.min'));
  await wait(80);
  check(target.className.includes('minimized'), 'fenêtre réduite');
  check(target.dataset.winId === 'w1' || !!target.dataset.winId, 'la fenêtre porte son identifiant (cible du génie)');
  check(
    $$('.task').every((b) => !!b.dataset.winId),
    'chaque bouton de la barre porte son identifiant'
  );
  const task = [...doc.querySelectorAll('.task')].find((t) => t.textContent.trim().startsWith('Projets'));
  click(task);
  await wait(120);
  check(!target.className.includes('minimized'), 'fenêtre restaurée');

  /* Clics rapides réduire/restaurer : aucun état bloqué, géométrie intacte. */
  const geomOf = () =>
    `${target.style.left}|${target.style.top}|${target.style.width}|${target.style.height}`;
  const geomBefore = geomOf();
  const taskBtn = () =>
    [...doc.querySelectorAll('.task')].find((b) => b.textContent.trim().startsWith('Projets'));
  for (let i = 0; i < 5; i++) {
    click(target.querySelector('.ctl.min'));
    await wait(30);
    click(taskBtn());
    await wait(30);
  }
  await wait(400);
  check(
    !target.className.includes('minimized'),
    'clics rapides réduire/restaurer : fenêtre restaurée, pas bloquée'
  );
  check(
    !target.style.transform && geomOf() === geomBefore,
    'clics rapides : position et taille inchangées (aucune transformation résiduelle)'
  );
  click(target.querySelector('.ctl.max'));
  await wait(80);
  check(target.className.includes('max'), 'fenêtre agrandie');
  click(target.querySelector('.ctl.close'));
  await wait(200);
  check(!$('.win.app-projects'), 'fenêtre fermée');

  log('\n15. Espaces de travail');
  click($('.ws-pager .ws-add'));
  await wait(120);
  check($$('.win').length === 0, 'bureau 2 vide');
  check((($('.ws-btn.active') || {}).textContent || '').trim() === '2', 'bureau 2 créé par le bouton +');
  check(
    $$('.ws-pager .ws-btn').map((b) => b.textContent.trim()).join(',') === '1,2,+',
    'pager : 1 et 2 une fois le second bureau créé'
  );
  const ws1 = [...doc.querySelectorAll('.ws-btn')].find((b) => b.textContent.trim() === '1');
  click(ws1);
  await wait(100);
  check($$('.win').length > 0, 'retour au bureau 1');
  const ctls = $('.win .win-ctls');
  check(!!ctls && ctls.lastElementChild?.classList.contains('close'), 'contrôles de fenêtre à droite (Breeze)');

  log('\n16. Menu contextuel système (clic droit)');
  const rightClick = (el, x, y) =>
    el &&
    el.dispatchEvent(
      new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y })
    );
  rightClick($('.desktop'), 420, 300);
  await wait(80);
  check(!!$('.ctx-menu'), 'clic droit sur le bureau → menu contextuel');
  check(/Terminal ici/i.test($('.ctx-menu')?.textContent || ''), 'menu du bureau : « Terminal ici »');
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await wait(80);
  check(!$('.ctx-menu'), 'Échap referme le menu contextuel');

  rightClick($('.panel.top'), 500, 14);
  await wait(80);
  check(/Tout réduire/i.test($('.ctx-menu')?.textContent || ''), 'clic droit sur le panneau → menu du panneau');
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await wait(60);

  rightClick($('.dicon'), 130, 180);
  await wait(80);
  check(/Ouvrir/i.test($('.ctx-menu')?.textContent || ''), 'clic droit sur une icône → menu de l’icône');
  check(/Propriétés/i.test($('.ctx-menu')?.textContent || ''), 'menu d’icône : « Propriétés »');
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await wait(60);

  log('\n17. Fonds d’écran importés');
  click([...doc.querySelectorAll('.panel-btn')].find((b) => b.textContent.trim() === 'Applications'));
  await wait(140);
  click([...doc.querySelectorAll('.app-tile')].find((t) => t.textContent.trim() === 'Paramètres'));
  await wait(260);
  const setWin = $('.win.app-settings');
  check(!!setWin, 'fenêtre Paramètres ouverte');
  const navWall = [...(setWin?.querySelectorAll('.set-nav') || [])].find((b) => /Fond d’écran/.test(b.textContent));
  click(navWall);
  await wait(120);
  const importBtn = [...(setWin?.querySelectorAll('.wp-actions button') || [])][0];
  check(/Importer un fond/.test(importBtn?.textContent || ''), 'bouton d’import de fond d’écran');
  const wallInput = setWin?.querySelector('.wp-actions input[type="file"]');
  check(!!wallInput, 'sélecteur de fichier pour le fond d’écran');
  const pngFile = new window.File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'mon-fond.png', {
    type: 'image/png'
  });
  Object.defineProperty(wallInput, 'files', { value: [pngFile], configurable: true });
  wallInput.dispatchEvent(new window.Event('change', { bubbles: true }));
  await wait(320);
  check($$('.wp-card.wp-custom').length === 1, 'fond importé affiché dans la galerie');
  const prefsAfterImport = JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}');
  check((prefsAfterImport.customWalls || []).length === 1, 'fond importé enregistré (persistant)');
  check(
    String(prefsAfterImport.wallpaper || '').startsWith('wall-') &&
      prefsAfterImport.wallpaper === prefsAfterImport.customWalls?.[0]?.id,
    'fond importé sélectionné automatiquement'
  );
  const fitImg = doc.querySelector('.wallpaper-fit .wp-fg');
  check(
    (fitImg?.getAttribute('src') || '').includes('/uploads/image/mon-fond.png'),
    'fond importé appliqué au bureau'
  );
  const wallCss = fs.readFileSync('src/styles/os.css', 'utf8');
  check(
    /\.wallpaper-fit \.wp-fg \{[^}]*object-fit: contain/.test(wallCss),
    'fond importé : image entière, jamais coupée'
  );
  check(
    /\.wallpaper-fit \.wp-bg \{[^}]*filter: blur/.test(wallCss),
    'fond importé : reste de l’écran comblé par un flou de l’image'
  );
  const mp4File = new window.File([new Uint8Array([0, 0, 0, 24])], 'mon-fond.mp4', {
    type: 'video/mp4'
  });
  Object.defineProperty(wallInput, 'files', { value: [mp4File], configurable: true });
  wallInput.dispatchEvent(new window.Event('change', { bubbles: true }));
  await wait(320);
  check($$('.wp-card.wp-custom').length === 2, 'fond vidéo accepté (MP4)');
  const videoWall = $('.wallpaper-video');
  check(!!videoWall && /\/uploads\/video\/mon-fond\.mp4/.test(videoWall.getAttribute('src') || ''), 'fond vidéo appliqué au bureau');
  click($('.wp-card.wp-custom .wp-del'));
  await wait(240);
  click($('.wp-card.wp-custom .wp-del'));
  await wait(280);
  check($$('.wp-card.wp-custom').length === 0, 'fonds importés supprimés de la galerie');
  check(
    (JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}').customWalls || []).length === 0,
    'suppression enregistrée (persistante)'
  );
  check(!$('.wallpaper-video'), 'bureau revenu à un fond intégré après suppression');
  click(setWin.querySelector('.ctl.close'));
  await wait(160);

  log('\n18. Menu contextuel dans les fichiers');
  click([...doc.querySelectorAll('.panel-btn')].find((b) => b.textContent.trim() === 'Applications'));
  await wait(140);
  click([...doc.querySelectorAll('.app-tile')].find((t) => t.textContent.trim() === 'Fichiers'));
  await wait(260);
  const fmWin = $('.win.app-files');
  check(!!fmWin, 'fenêtre Fichiers ouverte');
  rightClick(fmWin?.querySelector('.fm-main'), 300, 300);
  await wait(100);
  check(/Importer un média/i.test($('.ctx-menu')?.textContent || ''), 'clic droit dans un dossier → menu fichiers');
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await wait(60);
  click(fmWin.querySelector('.ctl.close'));
  await wait(160);

  log('\n19. Fenêtres réactives');
  click([...doc.querySelectorAll('.panel-btn')].find((b) => b.textContent.trim() === 'Applications'));
  await wait(140);
  click([...doc.querySelectorAll('.app-tile')].find((t) => t.textContent.trim() === 'Projets'));
  await wait(240);
  const rw = $('.win.app-projects');
  Object.defineProperty(window, 'innerWidth', { value: 820, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 620, configurable: true });
  window.dispatchEvent(new window.Event('resize'));
  await wait(160);
  const rect = {
    x: parseFloat(rw.style.left),
    y: parseFloat(rw.style.top),
    w: parseFloat(rw.style.width),
    h: parseFloat(rw.style.height)
  };
  check(rect.x >= 0 && rect.x + rect.w <= 826, 'fenêtre recalée dans la largeur visible');
  check(rect.y >= 0 && rect.y + rect.h <= 620, 'fenêtre recalée dans la hauteur visible');
  click(rw.querySelector('.ctl.close'));
  await wait(160);
  Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 900, configurable: true });
  window.dispatchEvent(new window.Event('resize'));
  await wait(120);

  log('\n20. Mesures réelles (bash + Express)');
  click([...doc.querySelectorAll('.panel-btn')].find((b) => b.textContent.trim() === 'Applications'));
  await wait(140);
  click([...doc.querySelectorAll('.app-tile')].find((t) => t.textContent.trim() === 'Réseau'));
  await wait(320);
  const netWin = $('.win.app-network');
  check(!!netWin, 'fenêtre Réseau ouverte');
  const netText = netWin ? netWin.textContent : '';
  check(netText.includes('smoke-host'), 'réseau : nom d’hôte réel');
  check(netText.includes('169.254.0.21/30'), 'réseau : interface et adresse réelles');
  check(netText.includes('1.4 ms') && netText.includes('4/4 joignables'), 'réseau : latences mesurées');
  check(!/démonstration statique|ParrotNet|196\.20/.test(netText), 'réseau : aucune donnée simulée');
  click(netWin.querySelector('.ctl.close'));
  await wait(160);

  click([...doc.querySelectorAll('.panel-btn')].find((b) => b.textContent.trim() === 'Applications'));
  await wait(140);
  click([...doc.querySelectorAll('.app-tile')].find((t) => t.textContent.trim() === 'Moniteur système'));
  await wait(320);
  const sysWin = $('.win.app-system');
  const sysReal = sysWin ? sysWin.textContent : '';
  check(sysReal.includes('6.1.158-smoke'), 'moniteur : noyau réel');
  check(!/Samuel OS$/.test(sysWin.querySelector('.win-bar')?.textContent || ''), 'titre du moniteur allégé');
  check(sysReal.includes('7 %') && sysReal.includes('5 %'), 'moniteur : mémoire et disque mesurés');
  check(!/Aucune analyse réseau réelle/.test(sysReal), 'moniteur : mention « démo » retirée');
  click(sysWin.querySelector('.ctl.close'));
  await wait(160);

  click([...doc.querySelectorAll('.panel-btn')].find((b) => b.textContent.trim() === 'Applications'));
  await wait(140);
  click([...doc.querySelectorAll('.app-tile')].find((t) => t.textContent.trim() === 'Terminal'));
  await wait(260);
  const termReal = $('.win.app-terminal');
  const termInput = termReal.querySelector('.term-input');
  setValue(termInput, 'uname -a');
  key(termInput, 'Enter');
  await wait(200);
  check(
    termReal.querySelector('.term-out').textContent.includes('smoke-host 6.1.158-smoke'),
    'terminal : uname réel'
  );
  setValue(termInput, 'ip');
  key(termInput, 'Enter');
  await wait(220);
  check(termReal.querySelector('.term-out').textContent.includes('eth0'), 'terminal : ip addr réel');
  click(termReal.querySelector('.ctl.close'));
  await wait(160);

  log('\n21. Centre de contrôle, calendrier et terminal réels');
  /* l'icône soleil ouvre la luminosité seule ; la pastille d'énergie ouvre le
     centre de contrôle complet */
  const brightBtn = $('.tray-btn.bright-btn');
  check(!!brightBtn && brightBtn.title === 'Luminosité', 'icône soleil : bouton « Luminosité »');
  if (brightBtn) {
    click(brightBtn);
    await wait(140);
    const bright = $('.bright-drop');
    check(!!bright, 'panneau de luminosité ouvert');
    const brightText = bright ? bright.textContent : '';
    check(/Veilleuse/.test(brightText), 'panneau de luminosité : réglage de veilleuse');
    check(!!(bright && bright.querySelector('input[type="range"]')), 'panneau de luminosité : curseur présent');
    check(!$('.cc-drop'), 'le panneau de luminosité n’ouvre pas tout le centre de contrôle');
    if (bright) {
      const slider = bright.querySelector('input[type="range"]');
      setValue(slider, '55');
      await wait(140);
      const dim = doc.documentElement.style.getPropertyValue('--screen-dim');
      check(Math.abs(Number(dim) - 0.55) < 0.02, 'le curseur change réellement la luminosité du bureau');
      setValue(slider, '100');
      await wait(120);
    }
    const toCc = [...(bright ? bright.querySelectorAll('.drop-row') : [])].find((r) =>
      /Centre de contrôle/.test(r.textContent)
    );
    check(!!toCc, 'lien vers le centre de contrôle depuis la luminosité');
    click(brightBtn);
    await wait(100);
  }

  const batteryTile = $('.tray-battery.cc-btn');
  check(!!batteryTile, 'bouton Centre de contrôle dans le panneau (pastille d’énergie)');
  check(
    !!(batteryTile && !batteryTile.querySelector('[data-icon="power"]')),
    'pastille d’énergie sans icône d’extinction (tiret seul sans batterie)'
  );
  const ccBtn = batteryTile;
  click(ccBtn);
  await wait(140);
  const cc = $('.cc-drop');
  check(!!cc, 'centre de contrôle ouvert');
  const ccText = cc ? cc.textContent : '';
  check(/Veilleuse/.test(ccText) && /Ne pas déranger/.test(ccText), 'tuiles veilleuse et ne pas déranger');
  check(/Affichage/.test(ccText) && /Son/.test(ccText), 'curseurs affichage (luminosité) et son');
  check(/Batterie|secteur|Énergie/.test(ccText), 'état d’énergie réel affiché');
  check(/Profil d’alimentation/.test(ccText), 'profil d’alimentation lu sur le serveur');
  check(cc.querySelectorAll('.cc-quick-btn').length === 4, 'quatre raccourcis réels dans le centre de contrôle');
  check(!!cc.querySelector('.cc-slider-in .cc-in-ico'), 'curseurs avec icône intégrée (affichage, son)');
  check(/Sortie audio/.test(ccText), 'périphérique de sortie audio réel affiché');
  const segBtns = [...cc.querySelectorAll('.cc-seg-btn')];
  check(
    segBtns.length === 3 && segBtns.some((b) => /Équilibré/.test(b.textContent)),
    'modes d’énergie proposés dans le centre de contrôle'
  );
  const perfSeg = segBtns.find((b) => /Performance/.test(b.textContent));
  click(perfSeg);
  await wait(140);
  check(
    JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}').powerMode === 'boost',
    'mode d’énergie réellement enregistré'
  );
  check(/toutes les 2 s/.test(cc.textContent), 'rythme réel des relevés affiché');
  click(segBtns.find((b) => /Équilibré/.test(b.textContent)));
  await wait(140);
  check(/toutes les 6 s/.test(cc.textContent), 'retour au rythme équilibré');

  const nightTile = [...cc.querySelectorAll('.cc-tile')].find((t) => /Veilleuse/.test(t.textContent));
  click(nightTile);
  await wait(120);
  check(
    (doc.documentElement.style.getPropertyValue('--screen-warm') || '0') !== '0',
    'veilleuse appliquée au bureau (filtre réel)'
  );
  click(nightTile);
  await wait(120);
  check(
    (doc.documentElement.style.getPropertyValue('--screen-warm') || '0') === '0',
    'veilleuse désactivée'
  );

  const brightInput = cc.querySelectorAll('.cc-slider input[type="range"]')[0];
  check(
    brightInput.getAttribute('style')?.includes('--val') === true,
    'curseur de luminosité piloté par --val (piste continue)'
  );
  setValue(brightInput, '55');
  await wait(120);
  check(
    Math.abs(Number(doc.documentElement.style.getPropertyValue('--screen-dim')) - 0.55) < 0.02,
    'luminosité appliquée réellement'
  );
  check(
    Number(JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}').brightness) === 55,
    'luminosité enregistrée'
  );
  const volInput = cc.querySelectorAll('.cc-slider input[type="range"]')[1];
  check(
    volInput.getAttribute('style')?.includes('--val') === true,
    'curseur de volume piloté par --val (piste continue)'
  );
  setValue(volInput, '35');
  await wait(120);
  check(
    Number(JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}').volume) === 35,
    'volume réel enregistré'
  );

  const dndTile = [...cc.querySelectorAll('.cc-tile')].find((t) => /Ne pas déranger/.test(t.textContent));
  click(dndTile);
  await wait(120);
  check(
    JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}').dnd === true,
    'ne pas déranger activé'
  );
  check(
    dndTile.getAttribute('aria-pressed') === 'true' &&
      dndTile.querySelector('[data-icon="bell-off"]'),
    'tuile « Ne pas déranger » : icône cloche barrée quand c’est actif'
  );
  check(
    !!$('.panel.top .tray-btn [data-icon="bell-off"]'),
    'barre du haut : cloche barrée quand le mode est actif'
  );
  click(dndTile);
  await wait(120);
  /* ---------- le tampon de dessin et la boucle à la demande ---------- */
  {
    const p3d = await import('../src/os/photo3d.js');
    const { surfaceScale, MAX_SURFACE_PX_TOUCH, MAX_SURFACE_PX_DESKTOP } = p3d;
    /* tablette 11 pouces paysage : 1 488 × 1 136 css en densité 2 → sans plafond,
       3,8 Mpx de tampon multisamplé, ce qu'un GPU mobile n'alloue pas. */
    const tab = surfaceScale(1488, 1136, 2, true, 1.5);
    const tabPx = Math.round(1488 * tab) * Math.round(1136 * tab);
    check(
      tabPx > 0 && tabPx <= MAX_SURFACE_PX_TOUCH * 1.02,
      'tablette : le tampon reste sous le plafond mémoire (' +
        (tabPx / 1e6).toFixed(2) +
        ' Mpx pour ' +
        (MAX_SURFACE_PX_TOUCH / 1e6).toFixed(1) +
        ' Mpx)'
    );
    const tel = surfaceScale(390, 844, 3, true, 1.5);
    check(tel >= 1.49, 'téléphone : densité conservée à 1,5 (' + tel.toFixed(2) + ')');
    const post = surfaceScale(1600, 900, 2, false, 1.5);
    const postPx = Math.round(1600 * post) * Math.round(900 * post);
    check(
      postPx <= MAX_SURFACE_PX_DESKTOP * 1.02 && post >= 1.4,
      'poste de travail : netteté intacte et tampon borné (' +
        (postPx / 1e6).toFixed(2) +
        ' Mpx, densité ' +
        post.toFixed(2) +
        ')'
    );
    const petit = surfaceScale(280, 200, 1, true, 1.5);
    check(petit === 1, 'fenêtre réduite : aucune dégradation de densité (' + petit + ')');

    /* le tampon alloué peut être plus petit que le tampon demandé : la boîte du
       canvas doit suivre la réalité, sinon le viewport peint des bandes vides */
    const fakeCanvas = { width: 984, height: 656 };
    const real = p3d.syncBuffer(fakeCanvas, { drawingBufferWidth: 974, drawingBufferHeight: 656 });
    check(
      real.w === 974 && real.h === 656 && fakeCanvas.width === 974,
      'tampon rogné par le pilote : le canvas se recale sur la taille réelle (' +
        real.w +
        ' × ' +
        real.h +
        ')'
    );
    const same = p3d.syncBuffer({ width: 900, height: 600 }, { drawingBufferWidth: 900, drawingBufferHeight: 600 });
    check(same.w === 900 && same.h === 600, 'tampon conforme : aucune realloc inutile');
    const nogl = p3d.syncBuffer({ width: 800, height: 500 }, {});
    check(nogl.w === 800 && nogl.h === 500, 'contexte sans taille de tampon : on garde la boîte demandée');

    const src = fs.readFileSync('src/apps/Photo3D.jsx', 'utf8');
    check(
      /syncBuffer\(canvas, gl\)/.test(src),
      'le dessin GPU utilise le tampon réel'
    );
    check(
      (src.match(/surfaceScale\(/g) || []).length >= 2,
      'les deux voies de rendu respectent le plafond de tampon'
    );
    /* la boucle saute les images quand rien ne bouge : sans conservation du
       tampon, un compositeur mobile montre de la mémoire périmée */
    check(
      /if \(!v\.spin && !dirty\.current\) return/.test(src),
      'la boucle s’arrête quand rien ne bouge'
    );
    check(
      /preserveDrawingBuffer:\s*true/.test(src),
      'le tampon est conservé entre deux images : pas de mémoire périmée à l’écran'
    );
    check(!/stencil:\s*true/.test(src), 'aucune bordure de tampon inutile demandée');
  }

  /* ---------- les vitres dépolies ne doivent pas être demandées à un mobile ----------
     Une surface en `backdrop-filter` est recalculée à chaque image sur TOUT ce qui
     passe derrière. Sur les GPU mobiles, ce recalcul est la cause connue des
     bandes et lignes « arrachées » à l'écran quand quelque chose d'animé (un
     canvas, un fondu) défile sous la vitre. Le poste de travail garde son verre ;
     l'écran tactile étroit passe au plein, même opacité, même contraste. */
  {
    /* jsdom ne résout pas les média queries : la vérification se fait sur la
       règle elle-même. Toute simulation de matchMedia ici détournerait les
       autres contrôles (prefers-reduced-motion notamment) */
    /* jsdom ne connaît pas les média queries : la simulation du téléphone se
       fait sur le texte de la feuille, ce qui est d'ailleurs plus robuste */
    const cssMobile = fs.readFileSync('src/styles/os.css', 'utf8');
    const feuille = cssMobile.replace(/\/\*[\s\S]*?\*\//g, '');
    const rule = (feuille.match(/@media \(pointer: coarse\)[\s\S]*?\n\}/) || [''])[0];
    const vitres = ['login-card', 'tray-pill:has', '.panel-drop', 'cert-view-layer', 'pj-modal-layer',
                    'app-assistant', 'ai-head', 'ai-bubble', 'ai-input'];
    check(
      rule.length > 80 && vitres.every((v) => rule.includes(v)),
      'tactile étroit : les neuf vitres sont éteintes (' +
        vitres.filter((v) => rule.includes(v)).length +
        '/9)'
    );
    check(
      rule.includes('-webkit-backdrop-filter: none') && rule.includes('backdrop-filter: none'),
      'tactile étroit : variante préfixée éteinte aussi (Safari iOS anciens)'
    );
    check(
      !/login-card[\s\S]{0,300}?\bbackground:\s*transparent/.test(rule),
      'tactile étroit : la carte de connexion rend un plein, pas une vitre sans fond'
    );
    /* l'inventaire des vitres floues est fait sur la feuille, sélecteur par
       sélecteur : chacune doit figurer dans la règle tactile, sinon le flou
       survive sur téléphone et le défaut revient */
    const glassSel = [];
    const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
    let mm;
    while ((mm = ruleRe.exec(feuille))) {
      if (/backdrop-filter:\s*blur/.test(mm[2]) && !/@media/.test(mm[1])) {
        mm[1].split(',').forEach((sel) => {
          const clean = sel.trim().replace(/\s+/g, ' ');
          if (clean) glassSel.push(clean);
        });
      }
    }
    const alive = glassSel.filter((sel) => !rule.includes(sel));
    check(
      glassSel.length >= 6 && alive.length === 0,
      'vitre floue (' +
        glassSel.length +
        ') toutes éteintes sous « pointer: coarse » — survivantes : ' +
        (alive.length ? alive.join(', ') : 'aucune')
    );
    /* chaque vitre doit être doublée en variante préfixée : les anciens Safari
       iOS ne connaissent pas la forme non préfixée */
    const std = (cssMobile.match(/(?<!-)backdrop-filter:\s*blur/g) || []).length;
    const webkit = (cssMobile.match(/-webkit-backdrop-filter:\s*blur/g) || []).length;
    check(
      std >= 1 && webkit >= std,
      'vitre doublée pour les anciens Safari : ' + webkit + ' préfixées pour ' + std + ' vitres'
    );
    check(
      !/backdrop-filter/.test(fs.readFileSync('src/apps/Photo3D.jsx', 'utf8')),
      'la fenêtre 3D ne superpose aucune vitre à son canvas'
    );
  }
  check(
    dndTile.querySelector('[data-icon="bell"]') &&
      !!$('.panel.top .tray-btn [data-icon="bell"]'),
    'mode désactivé : la cloche redevient normale'
  );
  click(ccBtn);
  await wait(120);

  const clockBtn2 = $('.panel.bottom .bottom-clock-btn');
  click(clockBtn2);
  await wait(140);
  const cal = $('.cal-drop');
  check(!!cal && /Événements/.test(cal.textContent), 'calendrier réel ouvert');
  click([...cal.querySelectorAll('.link-btn')].find((b) => /Nouvel événement/.test(b.textContent)));
  await wait(120);
  const eventInput = cal.querySelector('.cal-event-form input');
  check(!!eventInput, 'formulaire de nouvel événement');
  setValue(eventInput, 'Dentiste');
  await wait(80);
  click(cal.querySelector('.cal-event-form button[type="submit"]'));
  await wait(160);
  check(/Dentiste/.test(cal.textContent), 'événement ajouté et affiché');
  check(
    (JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}').events || []).length === 1,
    'événement enregistré (persistant)'
  );
  click(cal.querySelector('.cal-event-del'));
  await wait(140);
  check(
    (JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}').events || []).length === 0,
    'événement supprimé'
  );
  click(clockBtn2);
  await wait(120);

  log('\n22. Affichage mobile (390 px)');
  check(!!$('.panel-btn.system-btn'), 'bouton Système identifiable sur mobile');
  check(!!$('.ai-orb'), 'assistant accessible sur mobile (sphère flottante)');
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 844, configurable: true });
  window.dispatchEvent(new window.Event('resize'));
  await wait(120);
  const closeAll = [...doc.querySelectorAll('.ctl.close')];
  for (const c of closeAll) click(c);
  await wait(200);
  click([...doc.querySelectorAll('.panel-btn')].find((b) => b.textContent.trim() === 'Applications'));
  await wait(120);
  click([...doc.querySelectorAll('.app-tile')].find((t) => t.textContent.trim() === 'Terminal'));
  await wait(200);
  const mwin = $('.win.app-terminal');
  check(!!mwin && !mwin.className.includes('max'), 'fenêtre réduite sur mobile (jamais plein écran)');
  const mwinW = parseFloat(mwin?.style.width || '0');
  const mwinX = parseFloat(mwin?.style.left || '0');
  check(
    mwinW > 0 && mwinW <= Math.round((390 - 16) * 0.92) + 1 && mwinX >= 8,
    'fenêtre de mobile centrée avec une marge de bureau'
  );

  // feuille de style : paliers responsive attendus (jsdom ne calcule pas la mise en page)
  const css = fs.readFileSync('src/styles/os.css', 'utf8');
  check(css.includes('grid-template-columns: repeat(4, minmax(0, 1fr))'), 'icônes en grille de 4 sous 760 px');
  check(css.includes('grid-template-columns: repeat(3, minmax(0, 1fr))'), 'icônes en grille de 3 sous 520 px');
  check(/@media \(max-width: 520px\)/.test(css) && /\.task-title\s*\{\s*display: none/.test(css), 'barre des tâches compacte sous 520 px');
  check(/\.desktop-icons\s*\{[^}]*overflow-y: auto/.test(css), 'icônes du bureau défilantes');
  check(/\.panel-menus\s*\{[^}]*overflow-x: auto/.test(css), 'menus du panneau défilants');
  check($$('.panel-menus .panel-btn').length >= 3 && !!$('.tray-pill'), 'menus + pastille présents sur mobile');
  check(
    /\.cc-grid \{ display: grid; grid-template-columns: repeat\(auto-fit, minmax\(118px, 1fr\)\)/.test(css),
    'centre de contrôle fluide (aucun débordement horizontal)'
  );
  check(/\.panel-drop \{[^}]*overflow-x: hidden/.test(css), 'menus du panneau sans défilement latéral');

  log('\n22b. Téléphones : tous les formats de la fiche (5,8" → 6,9")');
  const phones = [
    [320, 568, 'très compact · iPhone SE'],
    [360, 780, 'compact · Galaxy S25'],
    [375, 667, 'compact · iPhone 16e (375)'],
    [390, 844, 'compact · iPhone 16e / Pixel 8a'],
    [412, 915, 'standard · Pixel 8a / S25 Ultra'],
    [428, 926, 'standard · iPhone 17'],
    [430, 932, 'grand · iPhone 17 Pro Max'],
    [480, 1024, 'limite portrait / tablette'],
    [844, 390, 'paysage · 844 × 390'],
    [932, 430, 'paysage · iPhone 17 Pro Max']
  ];
  for (const [w, h, name] of phones) {
    Object.defineProperty(window, 'innerWidth', { value: w, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: h, configurable: true });
    window.dispatchEvent(new window.Event('resize'));
    await wait(70);
    const shell = $('.panel.top') && $('.panel.bottom') && $('.desktop-icons');
    const win = doc.querySelector('.win');
    check(!!shell, `bureau monté en ${w}×${h} (${name})`);
    check(!!win, `fenêtre rendue en ${w}×${h} (${name})`);
  }
  check(/:root \{[^}]*--panel-top: calc\(32px \+ env\(safe-area-inset-top/.test(css), 'encoche iOS prise en compte (zones sûres)');
  check(
    /\.panel \{[\s\S]{0,400}?background: transparent/.test(css) &&
      /\.panel \{[\s\S]{0,400}?backdrop-filter: none/.test(css),
    'barres du haut et du bas transparentes'
  );
  check(
    /\.panel\.top \{[\s\S]{0,120}?border-bottom: none/.test(css) &&
      /\.panel\.bottom \{[\s\S]{0,160}?border-top: none/.test(css),
    'barres transparentes : plus de traits de séparation'
  );
  check(/\.win\.app-assistant \{[\s\S]{0,220}?backdrop-filter: blur/.test(css), 'assistant : fenêtre en verre dépoli');
  check(/@keyframes aiMsgIn/.test(css) && /@keyframes aiGlow/.test(css), 'assistant : animations d’entrée et de halo');
  check(/\.bw-result-title \{[\s\S]{0,220}?-webkit-line-clamp: 2/.test(css), 'navigateur : titres bornés à deux lignes');
  check(/\.bw-results \{[\s\S]{0,160}?overflow-y: auto/.test(css), 'navigateur : liste de résultats qui défile');
  check(
    /\.tray-pill \{[\s\S]{0,320}?background: transparent/.test(css) &&
      /\.tray-pill:hover[\s\S]{0,200}?background: rgba\(8, 14, 18/.test(css),
    'zone de notification : transparente au repos, visible au survol'
  );
  check(
    /\.bottom-state \{[\s\S]{0,320}?background: transparent/.test(css) &&
      /\.bottom-state:hover[\s\S]{0,160}?background: rgba\(255, 255, 255, 0\.12\)/.test(css),
    'pastille mémoire/uptime : transparente au repos, visible au survol'
  );
  check(/@media \(max-height: 520px\) and \(max-width: 1000px\)/.test(css), 'palier paysage téléphone présent');
  check(/@media \(max-width: 430px\)/.test(css) && /@media \(max-width: 390px\)/.test(css) && /@media \(max-width: 360px\)/.test(css), 'paliers 430 / 390 / 360 px présents');
  check(/clamp\(15px, 4\.6vw, 18px\)/.test(css), 'titres fluides avec clamp()');
  /* contrôles natifs alignés sur le reste du système */
  check(
    /\.set-select \{[^}]*appearance: none[^}]*color-scheme: dark/.test(css) &&
      /\.set-select option \{[^}]*background-color: #0d1a22/.test(css),
    'liste déroulante : chevron dessiné, liste sombre (plus de contrôle natif gris)'
  );
  check(
    /\.pj-modal \.field select \{[^}]*appearance: none/.test(css),
    'liste déroulante du formulaire projet : même style'
  );
  check(
    /\.bottom-clock-btn \{[^}]*align-items: center/.test(css) &&
      !/\.bottom-clock-btn \{[^}]*align-items: baseline/.test(css),
    'date et heure de la barre du bas alignées avec les autres boutons'
  );
  check(/-webkit-text-size-adjust: 100%/.test(css), 'pas de redimensionnement automatique du texte (iOS)');

  log('\n22c. Photo de profil');
  /* l'image elle-même doit rester en portrait : une photo carrée = rognée */
  const jpegSize = (buf) => {
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) {
        i += 1;
        continue;
      }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xc3) {
        return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
    return null;
  };
  const photo = jpegSize(fs.readFileSync('public/assets/samuel.jpg'));
  /* la photo complète fournie (1083 × 1254, portrait) — aucun recadrage carré */
  check(
    !!photo && photo.w === 1083 && photo.h === 1254,
    `photo de profil complète (${photo?.w}×${photo?.h})`
  );
  check(!!photo && photo.h > photo.w, 'photo de profil en portrait (non recadrée)');
  check(
    /\.login-avatar img \{[^}]*object-fit: contain/.test(css),
    'connexion : photo entière'
  );
  check(!/\.wel-status|\.login-status/.test(css), 'plus de règle CSS pour les points d’état');

  log('\n22d. Page 404');
  const page404 = fs.readFileSync('public/404.html', 'utf8');
  check(/<title>404<\/title>/.test(page404), 'page 404 réduite au mot « 404 »');
  check(
    page404.includes('/assets/404-marche-sur-place.gif'),
    'page 404 : le nouveau GIF (marche sur la Lune)'
  );
  check(
    !page404.includes('404-sharingan'),
    'page 404 : plus aucune référence au GIF du Sharingan'
  );
  check(/name="robots" content="noindex"/.test(page404), 'page 404 non indexée');
  check(
    !/Retour au bureau|Voir les projets|Télécharger le CV|<footer/.test(page404),
    'page 404 : ni texte ajouté, ni pied de page'
  );
  /* le bouton dessiné dans le GIF est rendu cliquable par une zone invisible */
  check(
    (page404.match(/<a /g) || []).length === 1 &&
      page404.includes('href="/"') &&
      /aria-label="Retour à l’accueil/.test(page404),
    'page 404 : le bouton dessiné ramène au bureau'
  );
  check(
    /\.art-btn \{[^}]*left: 37\.1%[^}]*top: 73\.3%[^}]*width: 25\.7%[^}]*height: 7\.2%/.test(page404),
    'page 404 : zone cliquable alignée sur le bouton dessiné'
  );
  /* l’illustration couvre toute la fenêtre : aucun cadre, aucune marge */
  check(
    /html, body \{ height: 100%; margin: 0; overflow: hidden; \}/.test(page404) &&
      /aspect-ratio: 1920 \/ 1080/.test(page404) &&
      /max\(100vw, calc\(100(?:dvh|vh) \* var\(--ratio-w\) \/ var\(--ratio-h\)\)\)/.test(page404),
    'page 404 : le GIF remplit toute la fenêtre, sans cadre'
  );
  check(
    !/<figure|border-radius: clamp/.test(page404),
    'page 404 : plus de cadre autour de l’image'
  );
  check(
    /\.art \{[^}]*top: 50%[^}]*left: 50%[^}]*translate\(-50%, -50%\)/.test(page404),
    'page 404 : illustration centrée, le bouton du bas reste visible'
  );
  const gif = fs.readFileSync('public/assets/404-marche-sur-place.gif');
  check(gif.slice(0, 6).toString() === 'GIF89a', 'illustration 404 : GIF valide');
  check(
    gif.readUInt16LE(6) === 1920 && gif.readUInt16LE(8) === 1080,
    `illustration 404 : ${gif.readUInt16LE(6)}×${gif.readUInt16LE(8)}`
  );
  check(gif.length > 100000 && gif.length < 2500000, `illustration 404 : ${Math.round(gif.length / 1024)} Ko`);
  check(gif.includes(Buffer.from('NETSCAPE2.0')), 'illustration 404 : boucle infinie déclarée');
  check(
    /--bg: #183354/.test(page404),
    'page 404 : fond de page de la couleur des bords du GIF'
  );
  const viteSrc = fs.readFileSync('vite.config.js', 'utf8');
  check(
    viteSrc.includes("name: 'samou-404'") && viteSrc.includes('statusCode = 404'),
    'page 404 aussi servie par le serveur de développement'
  );
  const serverSrc = fs.readFileSync('server/app.js', 'utf8');
  check(
    /res\.status\(404\)[\s\S]{0,200}notFound/.test(serverSrc),
    'le serveur renvoie la page 404 avec le code 404'
  );
  check(
    /\.iv-img \{[^}]*object-fit: contain/.test(css),
    'visionneuse : image entière'
  );
  check(
    /photo: '\/assets\/samuel\.jpg'/.test(fs.readFileSync('src/os/data.js', 'utf8')),
    'le profil pointe sur la photo restaurée'
  );

  log('\n22e. Déploiement Vercel');
  const vercelJson = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  check(vercelJson.outputDirectory === 'dist', 'vercel.json publie dist/');
  check(vercelJson.buildCommand === 'npm run build', 'vercel.json compile avec Vite');
  check(
    (vercelJson.rewrites || []).some((r) => r.source === '/api/(.*)' && r.destination === '/api'),
    'vercel.json envoie /api/* vers la fonction serverless'
  );
  const apiSrc = fs.readFileSync('api/index.js', 'utf8');
  check(apiSrc.includes("from '../server/app.js'"), 'la fonction serverless réutilise l’application Express');
  check(apiSrc.includes('bodyParser: false'), 'Express garde la main sur le corps des requêtes');
  const appSrc = fs.readFileSync('server/app.js', 'utf8');
  check(appSrc.includes('export default app'), 'server/app.js exporte l’application');
  check(appSrc.includes('CONTACT_WEBHOOK'), 'contact : relais webhook disponible');
  check(appSrc.includes('writableDir('), 'dossiers d’écriture repliés sur /tmp si le disque est figé');
  check(appSrc.includes('process.env.VERCEL'), 'import de médias refusé proprement en serverless');
  const entrySrc = fs.readFileSync('server/index.js', 'utf8');
  check(
    entrySrc.includes('app.listen') && !entrySrc.includes("from 'express'"),
    'server/index.js reste un simple lanceur'
  );
  const apiModule = await import('../api/index.js');
  check(typeof apiModule.default === 'function', 'api/index.js exporte un gestionnaire appelable');
  check(
    Boolean(apiModule.config && apiModule.config.api && apiModule.config.api.bodyParser === false),
    'config serverless : corps laissé à Express'
  );

  log('\n22f. État du système (barre du bas)');
  const bpSrc = fs.readFileSync('src/components/BottomPanel.jsx', 'utf8');
  check(bpSrc.includes("className={'bottom-state'"), 'compteur mémoire + uptime dans la barre du bas');
  check(bpSrc.includes('useSystemInfo(6000)'), 'compteur rafraîchi toutes les 6 s');
  check(bpSrc.includes('function Sparkline('), 'graphe SVG dédié dans le compteur');
  check(bpSrc.includes('className="bs-graph"'), 'courbe de charge dans le compteur');
  check(bpSrc.includes('levelColor(') && bpSrc.includes("'#d9584a'"), 'graphe : paliers vert / orange / rouge');
  check(bpSrc.includes('SPARK_POINTS'), 'fenêtre glissante de relevés');
  check(bpSrc.includes('let lo =') && bpSrc.includes('let hi ='), 'échelle calée sur la variation réelle');
  check(bpSrc.includes('const pad = Math.max(0.6'), 'marge adaptative (courbe vivante même mémoire stable)');
  check(bpSrc.includes('(mem.used / mem.total) * 100'), 'pourcentage non arrondi pour la courbe');
  check(bpSrc.includes('linearGradient') && bpSrc.includes('bs-graph-fill'), 'aire remplie sous la courbe');
  check(/\.bottom-state \.bs-graph \{[^}]*width: 64px/.test(css), 'graphe 64 px sur grand écran');
  check(bpSrc.includes("os.openApp('system')"), 'un clic ouvre le moniteur système');
  check(bpSrc.includes('shortUptime('), 'durée lisible (j / h / min)');
  check(/\.bottom-state \{[\s\S]{0,500}?font-variant-numeric: tabular-nums/.test(css), 'chiffres à largeur fixe');
  check(/@media \(max-width: 1100px\) \{\s*\.bottom-state \.bs-sep/.test(css), 'uptime masqué sous 1100 px');
  check(/@media \(max-width: 760px\) \{\s*\.bottom-state \{/.test(css), 'compteur resserré sur téléphone');
  check(!/\.bottom-state \{[^}]*display: none/.test(css), 'compteur jamais masqué (même sur téléphone)');
  check(/@media \(max-width: 330px\) \{\s*\.bottom-state \.bs-ram/.test(css), 'chiffre effacé seulement sous 330 px');
  const stateBtn = $('.bottom-state');
  check(!!stateBtn, 'compteur présent dans le bureau rendu');
  check(Boolean(stateBtn && stateBtn.querySelector('.bs-ram')), 'mémoire affichée dans le compteur');
  const graph = stateBtn && stateBtn.querySelector('svg.bs-graph');
  check(Boolean(graph), 'graphe SVG rendu dans le compteur');
  check(Boolean(graph && graph.querySelectorAll('path').length === 2), 'courbe + aire tracées');
  check(Boolean(graph && graph.querySelectorAll('circle').length === 1), 'point courant marqué sur la courbe');

  log('\n22g. Corbeille vide');
  const filesSrc = fs.readFileSync('src/apps/Files.jsx', 'utf8');
  check(!filesSrc.includes('Le portfolio est en sécurité'), 'phrase « le portfolio est en sécurité » retirée');
  check(filesSrc.includes('La corbeille est vide'), 'titre « La corbeille est vide » conservé');

  log('\n22h. Assistant réel, orbe et moniteur visiteur');
  const orbSrc = fs.readFileSync('src/components/AssistantOrb.jsx', 'utf8');
  check(orbSrc.includes('/assets/assistant-orb.gif'), 'sphère animée fournie utilisée comme lanceur');
  check(
    /<picture>[\s\S]*?max-width: 760px[\s\S]*?assistant-orb\.png/.test(orbSrc),
    'petit écran : version fixe (PNG) à la place du GIF'
  );
  {
    const gif = fs.readFileSync('public/assets/assistant-orb.gif');
    check(gif.slice(0, 6).toString() === 'GIF89a', 'orbe : GIF valide');
    check(gif.readUInt16LE(6) === 364 && gif.readUInt16LE(8) === 364, 'orbe : 364×364, image entière');
    check(gif.includes(Buffer.from('NETSCAPE2.0')), 'orbe : animation en boucle');
  }
  check(
    /\.ai-orb \{[\s\S]{0,400}?top: 25%/.test(css) && /\.ai-orb \{[\s\S]{0,200}?right: 14px/.test(css),
    'orbe ancrée à droite, à 25 % de la hauteur'
  );
  check(/@keyframes aiOrbFloat/.test(css), 'dérive verticale de l’orbe');
  check(!!$('.ai-orb'), 'orbe rendue dans le bureau');
  const aiSrc = fs.readFileSync('src/apps/Assistant.jsx', 'utf8');
  check(aiSrc.includes('liveSystem()') && aiSrc.includes("fetch('/api/system'"), 'assistant : mesures réelles du serveur');
  check(aiSrc.includes('getClient()'), 'assistant : informations du visiteur');
  check(aiSrc.includes('getUserName()'), 'assistant : nom saisi à la connexion');
  check(aiSrc.includes('function findProject('), 'assistant : recherche générique de projet');
  check(aiSrc.includes('/assets/assistant-orb.png'), 'avatar de l’assistant remplacé par la sphère');
  check(!aiSrc.includes('GTB est une application'), 'plus de réponses figées par projet');
  const sysSrc = fs.readFileSync('src/apps/System.jsx', 'utf8');
  check(sysSrc.includes('Votre machine (visiteur)'), 'moniteur : section de la machine du visiteur');
  check(sysSrc.includes('getClient()'), 'moniteur : lecture réelle du navigateur');
  check(sysSrc.includes('getUserName()') && (sysSrc.includes('<dt>{t(\'Utilisateur\')}</dt>') || sysSrc.includes('<dt>Utilisateur</dt>')), 'moniteur : nom saisi à la connexion');
  const panelSrc = fs.readFileSync('src/components/BottomPanel.jsx', 'utf8');
  check(!panelSrc.includes('user-tag'), 'étiquette samuel@parrot retirée');
  const topSrc = fs.readFileSync('src/components/TopPanel.jsx', 'utf8');
  check(!topSrc.includes('assistant-btn'), 'plus de bouton assistant dans le panneau haut');
  const netSrc = fs.readFileSync('src/apps/Network.jsx', 'utf8');
  check(!netSrc.includes('Valeurs lues sur la machine du serveur'), 'note « valeurs lues sur la machine » retirée');
  const orbPng = fs.readFileSync('public/assets/assistant-orb.png');
  check(orbPng.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'sphère : PNG valide');
  check(
    orbPng.readUInt32BE(16) === 297 && orbPng.readUInt32BE(20) === 307,
    `sphère importée telle quelle : ${orbPng.readUInt32BE(16)}×${orbPng.readUInt32BE(20)}`
  );
  check(orbPng[25] === 6, 'sphère : transparence conservée (RGBA)');
  check(!!$('.ai-orb') && $('.ai-orb').tagName === 'BUTTON', 'sphère : un vrai bouton, pas une image posée');
  check(
    ($('.ai-orb img') || {}).getAttribute?.('src') === '/assets/assistant-orb.gif',
    'sphère : le GIF est bien la source de l’image'
  );

  /* l'orbe ouvre vraiment l'assistant, et il répond en calculant */
  const orbBtn = $('.ai-orb');
  click(orbBtn);
  await wait(200);
  const aiWin = $('.win.app-assistant');
  check(!!aiWin, 'l’orbe ouvre la fenêtre de l’assistant');
  if (aiWin) {
    const field = aiWin.querySelector('.ai-input input');
    setValue(field, 'quelle heure est-il ?');
    const form = aiWin.querySelector('.ai-input');
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await wait(1400);
    const bubbles = [...aiWin.querySelectorAll('.ai-msg.bot .ai-bubble p')];
    const lastReply = (bubbles[bubbles.length - 1] || {}).textContent || '';
    check(/Il est \d{1,2}:\d{2}/.test(lastReply), 'réponse calculée à la volée (heure réelle)');
  }
  check(/\.panel-drop\s*\{[^}]*max-width: calc\(100vw - 12px\)/.test(css), 'menus du panneau bornés à la largeur de l\'écran');
  check(/\.panel-drop\s*\{[^}]*min-width: min\(280px/.test(css), 'min-width des menus replié sur écran étroit');
  check(/@media \(max-width: 560px\)[\s\S]*?\.app-grid \{ grid-template-columns: 1fr/.test(css), 'menu Applications sur une colonne sous 560 px');
  check(/@media \(max-width: 560px\)[\s\S]*?\.panel-drop \{[\s\S]{0,80}?left: 4px/.test(css), 'menus en pleine largeur sous 560 px');
  click([...doc.querySelectorAll('.panel-btn')].find((b) => b.textContent.trim() === 'Applications'));
  await wait(150);
  const appsDrop = $('.panel-drop.menu-apps') || $('.panel-drop');
  check(!!appsDrop, 'menu Applications ouvert');
  const dropStyle = appsDrop?.getAttribute('style') || '';
  check(/left:\s*-?\d+px/.test(dropStyle), 'menu Applications positionné dans l\'écran');
  if (appsDrop) click([...doc.querySelectorAll('.panel-btn')].find((b) => b.textContent.trim() === 'Applications'));

  log('\n22i. Corbeille réelle (fenêtre Fichiers)');
  let trashWin = $('.win.app-files');
  if (!trashWin) {
    const trashIcon = $$('.dicon').find((d) => /Corbeille/.test(d.textContent));
    if (trashIcon) dbl(trashIcon);
    await wait(600);
    trashWin = $('.win.app-files');
  }
  check(!!trashWin, 'fenêtre Fichiers disponible');
  if (trashWin) {
    const placeOf = (name) =>
      [...trashWin.querySelectorAll('.fm-place')].find((p) => p.textContent.includes(name));
    const trashPlace = placeOf('Corbeille');
    click(trashPlace);
    await wait(300);
    const beforeTrash = trashWin.querySelectorAll('.file-item').length;
    check(
      !trashWin.querySelector('.fm-empty') || beforeTrash === 0,
      'corbeille : liste réelle (pas de page vide figée)'
    );

    /* supprimer une vidéo importée : elle doit atterrir dans la corbeille */
    click(placeOf('Vidéos'));
    await wait(350);
    const victim = [...trashWin.querySelectorAll('.file-item')].find((n) => /ma-video/.test(n.textContent));
    check(!!victim, 'vidéo importée toujours présente dans Vidéos');
    if (victim) {
      rightClick(victim, 400, 320);
      await wait(120);
      const delBtn = [...doc.querySelectorAll('.ctx-menu button')].find((b) => /^Supprimer$/.test(b.textContent.trim()));
      check(!!delBtn, 'menu du fichier : « Supprimer »');
      if (delBtn) {
        click(delBtn);
        await wait(800);
        click(trashPlace);
        await wait(600);
        const inTrash = [...trashWin.querySelectorAll('.file-item')].find((n) => /ma-video/.test(n.textContent));
        check(!!inTrash, 'le fichier supprimé arrive dans la corbeille');
        check(
          trashWin.querySelectorAll('.file-item').length === beforeTrash + 1,
          'corbeille : exactement un élément de plus'
        );
        if (inTrash) {
          click(inTrash);
          await wait(100);
          const restoreBtn = [...trashWin.querySelectorAll('.fm-toolbar .tb-btn')].find((b) =>
            /Restaurer/.test(b.getAttribute('title') || '')
          );
          check(!!restoreBtn && !restoreBtn.disabled, 'bouton « Restaurer » actif sur la sélection');
          if (restoreBtn) {
            click(restoreBtn);
            await wait(900);
            const gone = ![...trashWin.querySelectorAll('.file-item')].some((n) => /ma-video/.test(n.textContent));
            check(gone, 'restauration : le fichier quitte la corbeille');
            click(placeOf('Vidéos'));
            await wait(400);
            const backInVideos = [...trashWin.querySelectorAll('.file-item')].some((n) => /ma-video/.test(n.textContent));
            check(backInVideos, 'restauration : le fichier revient dans Vidéos');
          }
        }
      }
    }
  }

  log('\n22j. Langue : français / anglais');
  const openSettings = () => {
    const btn = [...doc.querySelectorAll('.panel-btn')].find((b) => /Applications/.test(b.textContent));
    click(btn);
  };
  openSettings();
  await wait(200);
  const tileSettings = [...doc.querySelectorAll('.app-tile')].find((b) => /Paramètres/.test(b.textContent));
  check(!!tileSettings, 'menu Applications : Paramètres présent');
  if (tileSettings) {
    click(tileSettings);
    await wait(300);
    const setWin = $('.win.app-settings');
    check(!!setWin, 'fenêtre Paramètres ouverte');
    if (setWin) {
      const langNav = [...setWin.querySelectorAll('.set-nav')].find((b) => /Langue/.test(b.textContent));
      check(!!langNav, 'section « Langue » dans les paramètres');
      if (langNav) {
        click(langNav);
        await wait(200);
        check(setWin.querySelectorAll('.lang-card').length === 2, 'deux langues proposées');
        /* l’assistant doit être ouvert avant le passage en anglais (son titre
           change de langue dans le menu une fois le bureau traduit) */
        if (!$('.win.app-assistant')) await openFromMenu('Assistant Samuel');
        const enCard = [...setWin.querySelectorAll('.lang-card')].find((c) => /English/.test(c.textContent));
        click(enCard);
        await wait(300);
        check(window.localStorage.getItem('samuel-os:lang') === 'en', 'choix de langue mémorisé');
        const menus = [...doc.querySelectorAll('.panel-btn')].map((b) => b.textContent.trim());
        check(menus.includes('System') && menus.includes('Places'), 'panneau haut traduit en anglais');
        const navLabels = [...setWin.querySelectorAll('.set-nav')].map((b) => b.textContent.trim()).join(' ');
        check(/Appearance/.test(navLabels) && /Settings/.test(setWin.textContent), 'paramètres traduits en anglais');
        /* les contenus éditoriaux suivent aussi : projets, parcours, bio */
        const pjWin = $('.win.app-projects');
        if (pjWin) {
          check(
            /Cybersecurity|Development|Reverse engineering/.test(pjWin.textContent) &&
              !/Cybersécurité/.test(pjWin.querySelector('.pj-grid')?.textContent || ''),
            'projets : catégories et descriptions traduites en anglais'
          );
        }
        /* l’assistant bascule avec le bureau : accueil, sous-titre, réponses,
           boutons — et les questions en anglais sont comprises */
        const aiWin = $('.win.app-assistant');
        if (aiWin) {
          check(
            /I am Samou Megharba’s assistant/.test(aiWin.textContent),
            'assistant : message d’accueil en anglais'
          );
          check(
            !aiWin.querySelector('.ai-depth-badge') &&
              !/Profondeur IA|AI depth/.test(aiWin.querySelector('.ai-head')?.textContent || ''),
            'assistant : aucun badge Profondeur IA dans l’en-tête'
          );
          setValue(aiWin.querySelector('.ai-input input'), 'what are his skills?');
          aiWin
            .querySelector('form')
            .dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
          await wait(1100);
          const lastBot = [...aiWin.querySelectorAll('.ai-msg.bot p')].pop();
          check(
            /Development: |Tools: /.test(lastBot?.textContent || ''),
            'assistant : question en anglais, réponse en anglais'
          );
          check(/His projects|His CV/.test(aiWin.textContent), 'assistant : boutons proposés en anglais');
        } else {
          failures.push('assistant non ouvert pour le test bilingue');
          log('  ✗ assistant non ouvert pour le test bilingue');
        }
        const frCard = [...setWin.querySelectorAll('.lang-card')].find((c) => /Français/.test(c.textContent));
        click(frCard);
        await wait(300);
        const backMenus = [...doc.querySelectorAll('.panel-btn')].map((b) => b.textContent.trim());
        check(backMenus.includes('Système'), 'retour au français');
        const aiBack = $('.win.app-assistant');
        check(
          !!aiBack && /Je suis l’assistant de Samou Megharba/.test(aiBack.textContent),
          'assistant : retour au français immédiat'
        );
        check(window.localStorage.getItem('samuel-os:lang') === 'fr', 'français mémorisé');
      }
    }
  }

  log('\n22k. Réduction des fenêtres (animation)');

  /* Géométrie pure : la fenêtre ENTIÈRE rétrécit vers son bouton, à l'échelle. */
  const gFrom = { x: 120, y: 80, w: 720, h: 480 };
  const gTo = { x: 600, y: 690, w: 40, h: 30 };
  const frames = genieFrames(gFrom, gTo);
  check(frames.length >= 12 && frames[0].offset === 0, 'fenêtres : images-clés générées');
  check(
    /translate3d\(0px, 0px, 0\) scale\(1, 1\)/.test(frames[0].transform),
    'fenêtres : première image = fenêtre entière, place exacte'
  );
  check(
    frames.every((f, i) => i === 0 || f.offset > frames[i - 1].offset),
    'fenêtres : progression strictement croissante'
  );
  /* Aucun découpage : ni clip-path, ni masque, sur AUCUNE image. */
  check(
    frames.every(
      (f) =>
        f.clipPath === undefined &&
        f.mask === undefined &&
        f.maskImage === undefined &&
        f.webkitMaskImage === undefined &&
        f.clipPath === undefined
    ),
    'fenêtres : aucun clip-path ni masque (fenêtre jamais tronquée)'
  );
  check(
    frames.every((f) => !/clip|polygon|inset/i.test(String(f.transform))),
    'fenêtres : la transformation seule décrit le mouvement'
  );

  const parseFrame = (f) => {
    const m = /translate3d\(([-\d.]+)px, ([-\d.]+)px, 0\) scale\(([\d.]+), ([\d.]+)\)/.exec(
      f.transform
    );
    return m ? m.slice(1).map(Number) : null;
  };
  const lastT = parseFrame(frames[frames.length - 1]);
  const gLast = frames[frames.length - 1];
  const lastCx = gFrom.x + lastT[0] + (gFrom.w * lastT[2]) / 2;
  const lastCy = gFrom.y + lastT[1] + (gFrom.h * lastT[3]) / 2;
  check(
    Math.abs(lastCx - (gTo.x + gTo.w / 2)) < 1 && Math.abs(lastCy - (gTo.y + gTo.h / 2)) < 1,
    'fenêtres : la fenêtre finit centrée sur son bouton'
  );
  check(lastT[2] === lastT[3], 'fenêtres : rétrécissement homothétique (contenu non écrasé)');
  check(gLast.opacity === 0 && frames[0].opacity === 1, 'fenêtres : fondu léger en fin de course');

  const gMid = genieBox(gFrom, gTo, 0.5);
  check(
    gMid.w < gFrom.w && gMid.h < gFrom.h && Math.abs(gMid.w / gMid.h - gFrom.w / gFrom.h) < 0.01,
    'fenêtres : la fenêtre rétrécit en gardant ses proportions'
  );
  const gBack = reverseFrames(frames);
  check(
    gBack[0].offset === 0 && gBack[0].transform === gLast.transform,
    'fenêtres : restauration = réduction inversée'
  );
  check(
    genieDuration({ genieMs: 5000 }) === GENIE_RANGE.max &&
      genieDuration({ genieMs: 10 }) === GENIE_RANGE.min &&
      genieDuration({}) === 300 &&
      genieDuration({ genieMs: 300 }) === 300,
    'fenêtres : durée bornée 150 – 1200 ms, 300 ms par défaut'
  );

  /* Réglages : la section existe et pilote vraiment les préférences. */
  const setWin2 = $('.win.app-settings');
  if (setWin2) {
    const animNav = [...setWin2.querySelectorAll('.set-nav')].find((b) =>
      /Animations/.test(b.textContent)
    );
    check(!!animNav, 'section « Animations » dans les paramètres');
    if (animNav) {
      click(animNav);
      await wait(200);
      check(!!setWin2.querySelector('.set-range input[type="range"]'), 'réglage de durée présent');
      check(
        setWin2.querySelectorAll('.set-select option').length === 4,
        'direction de fermeture : quatre bords'
      );
      const genieSwitch = [...setWin2.querySelectorAll('.set-row.toggle')].find((r) =>
        /Réduction animée/.test(r.textContent)
      );
      check(!!genieSwitch, 'interrupteur « Réduction animée »');
      if (genieSwitch) {
        click(genieSwitch.querySelector('.switch-row'));
        await wait(120);
        let saved = JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}');
        check(saved.genie === false, 'génie coupé : préférence mémorisée');
        click(genieSwitch.querySelector('.switch-row'));
        await wait(120);
        saved = JSON.parse(window.localStorage.getItem('samuel-os:prefs') || '{}');
        check(saved.genie === true, 'génie rallumé : préférence mémorisée');
      }
    }
  }

  log('\n22l. Réduction : la fenêtre ne revient jamais en grand avant d’être masquée');

  /* Une fenêtre de test hors application : on vérifie l'ORDRE des opérations —
     l'action (masquer) d'abord, l'animation retirée seulement ensuite. */
  const probe = doc.createElement('section');
  probe.className = 'win test-win';
  probe.dataset.winId = 'zz-probe';
  probe.style.display = 'flex';
  doc.body.appendChild(probe);
  probe.getBoundingClientRect = () => ({
    x: 120, y: 90, width: 520, height: 360, left: 120, top: 90, right: 640, bottom: 450
  });

  const events = [];
  let displayAtCancel = null;
  const fake = {
    listeners: {},
    cancelled: false,
    addEventListener(type, fn) {
      (this.listeners[type] = this.listeners[type] || []).push(fn);
    },
    cancel() {
      this.cancelled = true;
      displayAtCancel = probe.style.display;
      events.push('cancel');
      (this.listeners.cancel || []).forEach((fn) => fn());
    },
    finish() {
      (this.listeners.finish || []).forEach((fn) => fn());
    }
  };
  /* le module importé ici lit les globales de Node : on lui donne celles de jsdom */
  const savedGlobals = { window: globalThis.window, document: globalThis.document, Element: globalThis.Element };
  globalThis.window = window;
  globalThis.document = doc;
  globalThis.Element = window.Element;
  const realAnimate = window.Element.prototype.animate;
  window.Element.prototype.animate = () => fake;

  const started = runOut('zz-probe', {
    prefs: { genie: true, animations: true, genieMs: 300 },
    mode: 'minimize',
    /* React n'applique l'état qu'au rendu suivant : on simule 2 images de retard */
    onDone: () => {
      events.push('done');
      setTimeout(() => {
        probe.style.display = 'none';
      }, 40);
    }
  });
  check(started === true, 'réduction animée lancée (simulation)');
  fake.finish();
  check(events[0] === 'done', 'l’action est appliquée avant de retirer l’animation');
  await wait(20);
  check(
    !fake.cancelled && probe.style.display !== 'none',
    'animation maintenue tant que la fenêtre est encore visible (aucun retour en grand)'
  );
  await wait(140);
  check(fake.cancelled, 'animation retirée après coup');
  check(displayAtCancel === 'none', 'animation retirée seulement une fois la fenêtre masquée');

  window.Element.prototype.animate = realAnimate;
  globalThis.window = savedGlobals.window;
  globalThis.document = savedGlobals.document;
  globalThis.Element = savedGlobals.Element;
  probe.remove();

} catch (e) {
  failures.push('exception: ' + e.message);
  errors.push('exception: ' + (e.stack || e.message));
}

const consoleErrors = errors.filter((e) => !e.includes('Not implemented'));
console.log('\nErreurs runtime :', consoleErrors.length);
consoleErrors.slice(0, 12).forEach((e) => console.log(' -', e.slice(0, 600)));

console.log('\nRésultat :', failures.length === 0 ? 'TOUT EST OK' : failures.length + ' échec(s)');
if (failures.length) {
  console.log(failures.map((f) => ' - ' + f).join('\n'));
  process.exitCode = 1;
}
dom.window.close();
