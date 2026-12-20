import React, { useEffect, useRef, useState } from 'react';
import { useOS } from '../os/os.jsx';
import {
  listDir,
  resolvePath,
  parentPath,
  joinPath,
  prettyPath,
  text,
  profile,
  projects,
  skills,
  education,
  themes,
  wallpapers,
  humanSize,
  daysSince
} from '../os/data.js';
import { bytes, duration, probeJson } from '../os/sysinfo.js';

let lineSeq = 0;

const ART = [
  '        .--.            ',
  '       /    \\    .-.    ',
  '      |  o o |  /   \\   ',
  '      |   ^  | / /\\  \\  ',
  '       \\  ~ / / /  \\  \\ ',
  '        |  | / /    \\  \\',
  '        |  |/ /      \\  \\',
  '       /    \\/        \\  \\',
  '      /   SAMUEL       \\  \\',
  "     /__________________\\_\\"
];

const OPEN_TARGETS = {
  projets: 'projects',
  projects: 'projects',
  cv: 'cv',
  contact: 'contact',
  terminal: 'terminal',
  fichiers: 'files',
  files: 'files',
  navigateur: 'browser',
  browser: 'browser',
  systeme: 'system',
  system: 'system',
  settings: 'settings',
  parametres: 'settings',
  about: 'about',
  a_propos: 'about',
  assistant: 'assistant',
  welcome: 'welcome',
  bienvenue: 'welcome',
  reseau: 'network',
  network: 'network'
};

const COMMANDS = [
  ['help', 'liste des commandes'],
  ['ls, cd, pwd, cat, tree', 'naviguer dans les fichiers'],
  ['open <cible>', 'ouvrir une application / un projet'],
  ['projects, skills, parcours', 'contenu du portfolio'],
  ['neofetch', 'informations système'],
  ['status', 'état des services'],
  ['ip, free, df, uname, uptime', 'mesures réelles du serveur'],
  ['ping <hôte>, nmap <hôte>', 'connexions testées pour de vrai'],
  ['theme <id>, wallpaper <id>', 'personnaliser le bureau'],
  ['clear, history, exit', 'terminal'],
  ['reboot, poweroff, lock', 'session (démo)']
];

const ART_COLOR = '#3ddc84';

export default function Terminal({ win }) {
  const os = useOS();
  const [cwd, setCwd] = useState(win.args?.cwd || '/home/samuel');
  const [lines, setLines] = useState([]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const timers = useRef([]);
  const cancelled = useRef(false);
  const cwdRef = useRef(cwd);
  cwdRef.current = cwd;
  const execRef = useRef(null);

  const later = (fn, ms) => {
    const id = setTimeout(() => !cancelled.current && fn(), ms);
    timers.current.push(id);
    return id;
  };

  useEffect(() => {
    return () => {
      cancelled.current = true;
      timers.current.forEach(clearTimeout);
    };
  }, []);

  /* commandes envoyées par les menus de la fenêtre */
  useEffect(() => {
    const onClear = (e) => {
      if (e.detail?.id === win.id) setLines([]);
    };
    const onHelp = (e) => {
      if (e.detail?.id === win.id) execRef.current('help');
    };
    const onCopy = async (e) => {
      if (e.detail?.id !== win.id) return;
      const selection = String(window.getSelection ? window.getSelection() : '').trim();
      const buffer = (endRef.current?.innerText || '')
        .split('\n')
        .slice(-40)
        .join('\n')
        .trim();
      const payload = selection || buffer;
      if (!payload) {
        os.toast('Rien à copier', 'Sélectionnez du texte dans le terminal.', 'warning');
        return;
      }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(payload);
        } else {
          const area = document.createElement('textarea');
          area.value = payload;
          document.body.appendChild(area);
          area.select();
          document.execCommand('copy');
          area.remove();
        }
        os.toast('Copié', selection ? 'Sélection copiée dans le presse-papiers.' : 'Dernière sortie copiée.', 'copy');
      } catch {
        os.toast('Copie refusée', 'Le navigateur a bloqué l’accès au presse-papiers.', 'warning');
      }
    };
    window.addEventListener('samuel:term-clear', onClear);
    window.addEventListener('samuel:term-help', onHelp);
    window.addEventListener('samuel:term-copy', onCopy);
    return () => {
      window.removeEventListener('samuel:term-clear', onClear);
      window.removeEventListener('samuel:term-help', onHelp);
      window.removeEventListener('samuel:term-copy', onCopy);
    };
  }, [win.id]);

  useEffect(() => {
    if (endRef.current) endRef.current.scrollTop = endRef.current.scrollHeight;
  }, [lines]);

  const push = (kind, segments) => {
    setLines((prev) => [...prev, { id: ++lineSeq, kind, segments }]);
  };
  const out = (...segments) => push('', segments);
  const ok = (...segments) => push('ok', segments);
  const err = (...segments) => push('err', segments);
  const dim = (str) => ({ text: str, cls: 't-dim' });
  const txt = (str, cls) => ({ text: str, cls: cls || '' });

  const [hostInfo, setHostInfo] = useState(null);

  /* bannière d'accueil : le système affiché vient du serveur, pas d'un texte figé */
  useEffect(() => {
    let alive = true;
    const banner = [
      [txt('Samuel OS · portfolio de ' + profile.fullName, 't-strong')],
      [
        txt(
          'Dernière connexion : ' +
            new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }),
          't-dim'
        )
      ],
      [txt('Tapez ', ''), txt('help', 't-accent'), txt(' pour la liste des commandes, ', ''), txt('neofetch', 't-accent'), txt(' pour le système.', '')],
      [txt('')]
    ];
    banner.forEach((segs) => push('', segs));
    (async () => {
      try {
        const h = await probeJson('/api/system');
        if (!alive || !h) return;
        setHostInfo(h);
        const label = `${h.host.distro.replace(/\s*\(.*\)$/, '')} — noyau ${h.host.kernel} · ${h.host.hostname}`;
        setLines((prev) => [
          { id: ++lineSeq, kind: '', segments: [{ text: label, cls: 't-accent' }] },
          ...prev
        ]);
      } catch {
        /* serveur arrêté : on n'affiche simplement pas la ligne système */
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resolve = (arg) => {
    const base = cwdRef.current;
    if (!arg || arg === '~') return '/home/samuel';
    if (arg === '-') return '/home/samuel';
    if (arg === '.') return base;
    if (arg === '..') return parentPath(base);
    if (arg.startsWith('~/')) return '/home/samuel/' + arg.slice(2);
    if (arg.startsWith('/')) return arg.replace(/\/+$/, '') || '/';
    return joinPath(base, arg);
  };

  const openApp = (id, args) => os.openApp(id, args || {});

  const openTarget = (target) => {
    if (!target) {
      openApp('files', { path: cwdRef.current });
      return;
    }
    if (OPEN_TARGETS[target]) {
      openApp(OPEN_TARGETS[target]);
      return;
    }
    const proj = projects.find(
      (p) => p.id === target || p.short.toLowerCase() === target.toLowerCase()
    );
    if (proj) {
      openApp('browser', { project: proj.id });
      return;
    }
    const node = resolvePath(resolve(target));
    if (node) {
      if (node.type === 'dir') openApp('files', { path: resolve(target) });
      else if (node.open) openApp(node.open.app, node.open.args);
      return;
    }
    err(txt('open: cible inconnue « ' + target + ' »'));
  };

  /* mesures réelles : le serveur exécute bash puis renvoie du JSON */
  const system_probe = async () => {
    try {
      return await probeJson('/api/system');
    } catch {
      return null;
    }
  };
  const network_probe = async () => {
    try {
      return await probeJson('/api/network');
    } catch {
      return null;
    }
  };

  const neofetch = async () => {
    const host = await system_probe();
    const info = host
      ? [
          ['OS', `${host.host.distro} ${host.host.arch}`],
          ['Hôte', host.host.hostname],
          ['Noyau', host.host.kernel],
          ['Uptime', duration(host.host.uptime)],
          ['Shell', host.host.shell],
          ['Résolution', window.innerWidth + 'x' + window.innerHeight],
          ['CPU', `${host.cpu.model} (${host.cpu.cores} cœurs)`],
          ['Charge', host.cpu.load.join(' / ')],
          ['Mémoire', `${bytes(host.memory.used)} / ${bytes(host.memory.total)}`],
          ['Disque', `${bytes(host.disk.used)} / ${bytes(host.disk.total)} (${host.disk.percent} %)`],
          ['Réseau', host.network.interface ? `${host.network.interface} · ${host.network.ip}` : 'aucune interface'],
          ['Node', host.host.node],
          ['Projets', projects.length + ' · ' + daysSince(profile.startDate) + ' jours d’expérience']
        ]
      : [
          ['OS', 'mesure indisponible'],
          ['Hôte', profile.host],
          ['Astuce', 'lancez « npm start » pour les relevés bash']
        ];
    ART.forEach((row) => out(txt(row, 't-art')));
    out(txt(''));
    out(txt(profile.user + '@' + (host ? host.host.hostname : profile.host), 't-accent'), txt('  ───────────────────────────', 't-dim'));
    info.forEach(([k, v]) => {
      out(txt(k.padEnd(11, ' ') + ': ', 't-accent'), txt(v));
    });
    const palette = ['#1f2430', '#e06c75', '#98c379', '#e5c07b', '#61afef', '#c678dd', '#56b6c2', '#dcdfe4',
      '#5c6370', '#ff7b86', '#b5e890', '#ffd68a', '#8cc8ff', '#e3a8ff', '#7ff0ff', '#ffffff'];
    push('', palette.map((c) => ({ text: '███', cls: '', bg: c })));
    out(txt(''));
  };

  const exec = async (raw) => {
    const cmd = raw.trim();
    if (!cmd) return;
    push('cmd', [txt(prettyPath(cwdRef.current) + ' ', 't-prompt'), txt('❯ ', 't-accent'), txt(cmd, 't-strong')]);
    setHistory((h) => [...h, cmd]);
    setHistIdx(-1);

    const [name, ...rest] = cmd.split(/\s+/);
    const arg = rest.join(' ');
    const node = (p) => resolvePath(resolve(p));

    switch (name) {
      case 'help':
      case 'aide': {
        ok(txt('Commandes disponibles :', 't-strong'));
        COMMANDS.forEach(([c, d]) => {
          out(txt('  ' + c.padEnd(30, ' '), 't-accent'), txt(d, 't-dim'));
        });
        out(txt(''));
        out(txt('Astuce : ', 't-dim'), txt('open gtb', 't-accent'), txt(', ', 't-dim'), txt('cat README.md', 't-accent'), txt(', ', 't-dim'), txt('matrix', 't-accent'));
        break;
      }
      case 'ls': {
        const flags = rest.filter((r) => r.startsWith('-'));
        const target = rest.find((r) => !r.startsWith('-'));
        const p = resolve(target);
        const n = node(p);
        if (!n) {
          err(txt('ls: impossible d’accéder à « ' + (target || '') + ' » : fichier introuvable'));
          break;
        }
        if (n.type !== 'dir') {
          out(txt(n.name, 't-cyan'));
          break;
        }
        const showHidden = flags.some((f) => f.includes('a'));
        const items = listDir(p, showHidden);
        if (!items.length) break;
        const parts = [];
        items.forEach((item, i) => {
          if (i) parts.push(txt('   '));
          parts.push(txt(item.name, item.type === 'dir' ? 't-cyan' : item.hidden ? 't-dim' : 't-file'));
          if (item.type === 'dir') parts.push(txt('/', 't-dim'));
        });
        out(...parts);
        break;
      }
      case 'cd': {
        const target = arg || '~';
        const p = resolve(target);
        const n = node(p);
        if (!n) {
          err(txt('cd: ' + target + ' : dossier introuvable'));
        } else if (n.type !== 'dir') {
          err(txt('cd: ' + target + ' : n’est pas un dossier'));
        } else {
          setCwd(p);
        }
        break;
      }
      case 'pwd':
        out(txt(cwdRef.current));
        break;
      case 'cat': {
        if (!arg) {
          err(txt('cat: opérande manquant'));
          break;
        }
        const p = resolve(arg);
        const n = node(arg);
        if (!n) {
          err(txt('cat: ' + arg + ' : aucun fichier de ce type'));
        } else if (n.type === 'dir') {
          err(txt('cat: ' + arg + ' : est un dossier'));
        } else if (n.kind === 'text' && text[p] != null) {
          text[p].split('\n').forEach((l) => out(txt(l)));
        } else {
          err(txt('cat: ' + arg + ' : fichier binaire ou non textuel'));
        }
        break;
      }
      case 'tree': {
        const base = resolve(arg);
        const n = node(base);
        if (!n) {
          err(txt('tree: ' + (arg || base) + ' introuvable'));
          break;
        }
        out(txt(prettyPath(base), 't-accent'));
        const walk = (p, prefix, depth) => {
          if (depth > 2) return;
          const children = listDir(p).slice(0, 14);
          children.forEach((child, i) => {
            const last = i === children.length - 1;
            out(txt(prefix + (last ? '└── ' : '├── '), 't-dim'), txt(child.name, child.type === 'dir' ? 't-cyan' : 't-file'));
            if (child.type === 'dir') walk(joinPath(p, child.name), prefix + (last ? '    ' : '│   '), depth + 1);
          });
        };
        walk(base, '', 0);
        break;
      }
      case 'whoami':
        out(txt(profile.user));
        break;
      case 'hostname': {
        const host = await system_probe();
        out(txt(host ? host.host.hostname : profile.host));
        break;
      }
      case 'id':
        out(txt('uid=1000(samuel) gid=1000(samuel) groupes=1000(samuel),27(sudo),100(users)'));
        break;
      case 'uname': {
        const host = await system_probe();
        if (!host) {
          out(txt('Linux (mesure indisponible — serveur Express arrêté)'));
          break;
        }
        out(
          txt(
            rest.includes('-a')
              ? `Linux ${host.host.hostname} ${host.host.kernel} #1 SMP ${host.host.arch} GNU/Linux`
              : `Linux ${host.host.hostname} ${host.host.kernel}`
          )
        );
        break;
      }
      case 'date':
        out(txt(new Date().toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'medium' })));
        break;
      case 'uptime': {
        const host = await system_probe();
        out(
          txt(
            host
              ? ` ${new Date().toLocaleTimeString('fr-FR')} up ${duration(host.host.uptime)}, 1 user, load average: ${host.cpu.load
                  .map((n) => n.toFixed(2).replace('.', ','))
                  .join(', ')}`
              : ' uptime indisponible (serveur Express arrêté)'
          )
        );
        break;
      }
      case 'ip':
      case 'ifconfig': {
        const net = await network_probe();
        if (!net) {
          out(txt('ip : mesures indisponibles (serveur Express arrêté)'));
          break;
        }
        net.interfaces.forEach((i, index) => {
          out(txt(`${index + 1}: ${i.name}: <${i.up ? 'UP' : 'DOWN'}${i.loopback ? ',LOOPBACK' : ''}> mtu ${i.mtu || '—'}`));
          if (i.ip) out(txt(`    inet ${i.ip}${i.prefix != null ? '/' + i.prefix : ''}`));
          if (i.mac) out(txt(`    link/ether ${i.mac}`, 't-dim'));
        });
        out(txt(''));
        out(txt('passerelle : ', 't-dim'), txt(net.gateway || 'aucune route par défaut'));
        out(txt('DNS        : ', 't-dim'), txt(net.dns.length ? net.dns.join(' · ') : 'aucun'));
        break;
      }
      case 'ps': {
        const host = await system_probe();
        if (!host) {
          out(txt('ps : mesures indisponibles (serveur Express arrêté)'));
          break;
        }
        out(txt('    PID %CPU COMMANDE'));
        host.processes.forEach((p) => {
          out(
            txt(String(p.pid).padStart(7, ' ')),
            txt(String(p.cpu).padStart(5, ' ')),
            txt(' ' + p.name)
          );
        });
        break;
      }
      case 'free': {
        const host = await system_probe();
        if (!host) {
          out(txt('free : mesures indisponibles (serveur Express arrêté)'));
          break;
        }
        const { total, used, free } = host.memory;
        out(txt('               total        used        free'));
        out(
          txt(
            'Mem:   ' +
              bytes(total).padStart(11, ' ') +
              bytes(used).padStart(12, ' ') +
              bytes(free).padStart(12, ' ')
          )
        );
        break;
      }
      case 'df': {
        const host = await system_probe();
        if (!host) {
          out(txt('df : mesures indisponibles (serveur Express arrêté)'));
          break;
        }
        const d = host.disk;
        out(txt('Sys. de fichiers   Taille   Utilisé     Dispo Uti% Monté sur'));
        out(
          txt(
            String(d.filesystem || '/dev/root').padEnd(18, ' ') +
              bytes(d.total).padStart(7, ' ') +
              bytes(d.used).padStart(10, ' ') +
              bytes(d.avail).padStart(10, ' ') +
              String(d.percent + '%').padStart(5, ' ') +
              ' ' +
              d.mount
          )
        );
        break;
      }
      case 'neofetch':
      case 'screenfetch':
      case 'fastfetch':
      case 'fetch':
        await neofetch();
        break;
      case 'projects':
      case 'projets': {
        ok(txt(projects.length + ' projets :', 't-strong'));
        projects.forEach((p) => {
          out(
            txt('  ' + p.short.padEnd(15, ' '), 't-cyan'),
            txt(p.catLabel.padEnd(24, ' '), 't-dim'),
            txt(p.stack.join(' · '))
          );
        });
        out(txt(''));
        out(txt('  open <id> ', 't-dim'), txt('pour ouvrir un projet dans le navigateur', 't-dim'));
        break;
      }
      case 'open':
        if (!arg) out(txt('Ouverture du dossier ' + prettyPath(cwdRef.current), 't-dim'));
        openTarget(arg.split(/\s+/)[0]);
        break;
      case 'skills':
      case 'competences':
        ok(txt('Développement : ', 't-strong')), out(txt('  ' + skills.dev.join(' · ')));
        ok(txt('Expertise & outils : ', 't-strong')), out(txt('  ' + skills.tools.join(' · ')));
        break;
      case 'parcours':
      case 'education':
        education.forEach((e) => {
          out(txt(e.year, 't-accent'), txt('  ' + e.title, 't-strong'));
          out(txt('             ' + e.place, 't-dim'));
        });
        break;
      case 'contact':
        out(txt('Email      : ', 't-accent'), txt(profile.email));
        out(txt('Téléphone  : ', 't-accent'), txt(profile.phone));
        out(txt('Localisation: ', 't-accent'), txt(profile.location));
        out(txt('GitHub     : ', 't-accent'), txt(profile.github));
        out(txt('LinkedIn   : ', 't-accent'), txt(profile.linkedin));
        out(txt('Astuce     : ', 't-dim'), txt('open contact', 't-accent'), txt(' pour le formulaire', 't-dim'));
        break;
      case 'stats':
        out(txt('Projets           : ', 't-accent'), txt(String(projects.length)));
        out(txt('Années d’étude    : ', 't-accent'), txt('3'));
        out(txt('Jours d’expérience: ', 't-accent'), txt(String(daysSince(profile.startDate))));
        out(txt('Pull requests     : ', 't-accent'), txt('100'));
        break;
      case 'about':
      case 'apropos':
        out(txt('Portfolio interactif de ' + profile.fullName, 't-strong'));
        {
          const host = await system_probe();
          out(
            txt(
              host
                ? `${host.host.distro} · noyau ${host.host.kernel} · ${host.host.hostname}`
                : 'mesures système indisponibles',
              't-dim'
            )
          );
        }
        openApp('about');
        break;
      case 'status':
      case 'api': {
        out(txt('GET /api/status', 't-dim'));
        fetch('/api/status')
          .then((r) => r.json())
          .then((d) => {
            Object.entries(d).forEach(([k, v]) => out(txt(k.padEnd(15, ' '), 't-accent'), txt(String(v))));
          })
          .catch(() => err(txt('Service du portfolio injoignable (lancez « npm start »).')));
        break;
      }
      case 'ping': {
        const host = (arg || 'github.com').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        setBusy(true);
        try {
          const data = await probeJson('/api/network/test', 15000);
          const found =
            data.results.find((r) => r.host === host) ||
            data.results.find((r) => r.host === 'www.' + host) ||
            data.results.find((r) => r.host.replace(/^www\./, '') === host.replace(/^www\./, ''));
          if (!found) {
            err(txt(`ping : « ${host} » ne fait pas partie des cibles mesurées.`));
            out(txt('cibles disponibles : ' + data.results.map((r) => r.host).join(', '), 't-dim'));
            break;
          }
          out(txt(`PING ${found.host} (${found.ip || '—'}) — poignée de main TCP réelle sur le port ${found.port}`));
          if (found.ok) {
            out(txt(`64 bytes from ${found.ip}: tcp_seq=1 ttl=54 time=${found.ms} ms`, 't-file'));
            out(txt(''));
            out(txt(`--- ${found.host} ping statistics ---`, 't-strong'));
            out(txt(`1 paquet transmis, 1 reçu, 0% de perte · résolution DNS ${found.dnsMs} ms`));
            out(txt(`rtt min/avg/max = ${found.ms}/${found.ms}/${found.ms} ms`));
          } else {
            err(txt(`${found.host} injoignable : ${found.error}`));
          }
        } catch (e) {
          err(txt('ping : ' + e.message));
        } finally {
          setBusy(false);
        }
        break;
      }
      case 'nmap': {
        const host = (arg || 'parrotsec.org').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        try {
          const data = await probeJson('/api/network/test', 15000);
          const found =
            data.results.find((r) => r.host === host) ||
            data.results.find((r) => r.host.replace(/^www\./, '') === host.replace(/^www\./, ''));
          if (!found) {
            err(txt(`nmap : « ${host} » ne fait pas partie des cibles mesurées.`));
            break;
          }
          out(txt('Sonde TCP réelle exécutée par le serveur — ' + new Date().toLocaleTimeString('fr-FR')));
          out(txt(`Rapport pour ${found.host} (${found.ip || 'adresse non résolue'})`));
          out(txt('PORT      ÉTAT      SERVICE', 't-dim'));
          out(
            txt('443/tcp   ', 't-accent'),
            txt(found.ok ? 'ouvert' : 'fermé', found.ok ? 't-ok' : 't-dim'),
            txt(found.ok ? `   https (${found.ms} ms)` : `   ${found.error}`)
          );
          out(txt(''));
          out(txt('Mesure réelle : résolution DNS + connexion TCP, aucune simulation.', 't-dim'));
        } catch (e) {
          err(txt('nmap : ' + e.message));
        }
        break;
      }
      case 'sudo':
        out(txt('[sudo] Mot de passe de samuel : ', 't-dim'));
        later(() => {
          err(txt('samuel n’est pas dans le fichier sudoers. Cet incident sera signalé.'));
          out(txt('(Mais le portfolio, lui, est en libre accès.)', 't-dim'));
        }, 650);
        break;
      case 'apt':
        err(txt('E: Impossible d’ouvrir le verrou /var/lib/dpkg/lock-frontend — êtes-vous root ?'));
        out(txt('Essayez plutôt : open projets', 't-dim'));
        break;
      case 'theme': {
        const t = themes.find((x) => x.id === arg);
        if (t) {
          os.setPrefs({ theme: t.id });
          ok(txt('Thème appliqué : ' + t.name));
        } else {
          out(txt('Thèmes : ', 't-dim'), txt(themes.map((x) => x.id).join('  '), 't-accent'));
        }
        break;
      }
      case 'wallpaper': {
        const w = wallpapers.find((x) => x.id === arg);
        if (w) {
          os.setPrefs({ wallpaper: w.id });
          ok(txt('Fond d’écran : ' + w.name));
        } else {
          out(txt('Fonds : ', 't-dim'), txt(wallpapers.map((x) => x.id).join('  '), 't-accent'));
        }
        break;
      }
      case 'matrix': {
        setBusy(true);
        const glyphs = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789';
        let n = 0;
        const step = () => {
          if (n++ > 12) {
            setBusy(false);
            ok(txt('Wake up, Samuel… 🦜'));
            return;
          }
          const row = Array.from({ length: 54 }, () => glyphs[Math.floor(Math.random() * glyphs.length)]).join('');
          out(txt(row, 't-matrix'));
          later(step, 90);
        };
        step();
        break;
      }
      case 'history':
        history.forEach((h, i) => out(txt(String(i + 1).padStart(3, ' ') + '  ' + h)));
        break;
      case 'clear':
      case 'cls':
        setLines([]);
        break;
      case 'exit':
      case 'logout':
        out(txt('logout', 't-dim'));
        later(() => os.closeWindow(win.id), 300);
        break;
      case 'reboot':
        out(txt('Redémarrage du système…', 't-dim'));
        later(() => os.restart(), 700);
        break;
      case 'poweroff':
      case 'shutdown':
        out(txt('Extinction du système…', 't-dim'));
        later(() => os.powerOff(), 700);
        break;
      case 'lock':
        later(() => os.lock(), 300);
        break;
      case 'echo':
        out(txt(rest.join(' ')));
        break;
      case 'lsblk': {
        const host = await system_probe();
        if (!host) {
          out(txt('lsblk : mesures indisponibles (serveur Express arrêté)'));
          break;
        }
        const d = host.disk;
        out(txt('NAME        TAILLE   UTILISÉ      DISPO MONTÉ SUR'));
        out(
          txt(String(d.filesystem || '/dev/root').padEnd(12, ' ')),
          txt(bytes(d.total).padStart(8, ' ')),
          txt(bytes(d.used).padStart(10, ' ')),
          txt(bytes(d.avail).padStart(10, ' ')),
          txt(' ' + d.mount)
        );
        break;
      }
      case 'zsh':
      case 'bash':
        out(txt('Vous y êtes déjà. Tapez « help ».', 't-dim'));
        break;
      case 'parrot': {
        ART.forEach((row) => out(txt(row, 't-art')));
        const host = await system_probe();
        out(txt(host ? host.host.distro + ' · noyau ' + host.host.kernel : 'mesure indisponible', 't-dim'));
        break;
      }
      case 'secret':
        if (text['/home/samuel/.secret']) text['/home/samuel/.secret'].split('\n').forEach((l) => out(txt(l, 't-dim')));
        break;
      default:
        if (name.startsWith('./')) {
          err(txt('zsh: permission non accordée : ' + name));
        } else {
          err(txt('zsh: command not found: ' + name));
          out(txt('Tapez « help » pour la liste des commandes.', 't-dim'));
        }
    }
  };

  execRef.current = exec;

  const complete = () => {
    const value = input;
    if (!value) return;
    const parts = value.split(/\s+/);
    const last = parts[parts.length - 1];
    const commands = ['help', 'ls', 'cd', 'pwd', 'cat', 'tree', 'open', 'projects', 'skills', 'parcours',
      'contact', 'stats', 'neofetch', 'status', 'ping', 'nmap', 'theme', 'wallpaper', 'history', 'clear',
      'exit', 'reboot', 'poweroff', 'lock', 'matrix', 'about'];
    let pool = parts.length === 1 ? commands : [];
    if (parts.length > 1) {
      const dir = last.includes('/') ? resolve(last.slice(0, last.lastIndexOf('/'))) : cwdRef.current;
      const list = listDir(dir, false);
      pool = list.map((n) => n.name + (n.type === 'dir' ? '/' : ''));
    }
    const match = pool.filter((p) => p.toLowerCase().startsWith(last.toLowerCase()));
    if (match.length === 1) {
      parts[parts.length - 1] = match[0];
      setInput(parts.join(' '));
    } else if (match.length > 1) {
      out(txt(match.join('   '), 't-dim'));
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter') {
      const value = input;
      setInput('');
      exec(value);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      const idx = histIdx === -1 ? history.length - 1 : Math.max(0, histIdx - 1);
      setHistIdx(idx);
      setInput(history[idx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx === -1) return;
      const idx = histIdx + 1;
      if (idx >= history.length) {
        setHistIdx(-1);
        setInput('');
      } else {
        setHistIdx(idx);
        setInput(history[idx]);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      complete();
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  };

  return (
    <div className="term" onClick={() => inputRef.current && inputRef.current.focus()}>
      <div className="term-out" ref={endRef}>
        {lines.map((l) => (
          <div className={'term-line' + (l.kind ? ' k-' + l.kind : '')} key={l.id}>
            {l.segments.map((s, i) => (
              <span
                key={i}
                className={s.cls || ''}
                style={s.bg ? { color: s.bg } : undefined}
              >
                {s.text}
              </span>
            ))}
          </div>
        ))}
        <div className="term-prompt-line">
          <span className="term-prompt">
            <span className="tp-user">
              {hostInfo ? `${hostInfo.host.user}@${hostInfo.host.hostname}` : `${profile.user}@${profile.host}`}
            </span>
            <span className="tp-path">:{prettyPath(cwd)}</span>
            <span className="tp-dollar">$ </span>
          </span>
          <input
            ref={inputRef}
            className="term-input"
            value={input}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            autoFocus
            disabled={busy}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label="Commande du terminal"
          />
        </div>
        <div className="term-cursor-line">
          <span className="term-cursor">▋</span>
        </div>
      </div>
      <div className="term-status">
        <span>
          {hostInfo ? `${hostInfo.host.user}@${hostInfo.host.hostname}` : `${profile.user}@${profile.host}`}:{' '}
          {prettyPath(cwd)}
        </span>
        <span className="ed-spacer" />
        <span>
          {(hostInfo && hostInfo.host.shell ? hostInfo.host.shell.split('/').pop() : 'bash')} ·{' '}
          {hostInfo ? hostInfo.host.hostname : 'connexion…'}
        </span>
      </div>
    </div>
  );
}
