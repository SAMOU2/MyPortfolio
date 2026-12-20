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
  system,
  projects,
  skills,
  education,
  themes,
  wallpapers,
  humanSize,
  daysSince
} from '../os/data.js';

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
  ['status', 'état de l’API Express'],
  ['ping <hôte>, nmap <hôte>', 'outils réseau (démo)'],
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
    window.addEventListener('samuel:term-clear', onClear);
    window.addEventListener('samuel:term-help', onHelp);
    return () => {
      window.removeEventListener('samuel:term-clear', onClear);
      window.removeEventListener('samuel:term-help', onHelp);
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

  /* bannière d'accueil */
  useEffect(() => {
    const banner = [
      [txt('Parrot GNU/Linux 6.2 (Lorikeet) — noyau ' + system.kernel, 't-accent')],
      [txt('Samuel OS · portfolio de ' + profile.fullName, 't-strong')],
      [txt('Dernière connexion : aujourd’hui sur tty1', 't-dim')],
      [txt('Tapez ', ''), txt('help', 't-accent'), txt(' pour la liste des commandes, ', ''), txt('neofetch', 't-accent'), txt(' pour le système.', '')],
      [txt('')]
    ];
    banner.forEach((segs) => push('', segs));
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

  const neofetch = () => {
    const uptimeMin = 1 + Math.floor((Date.now() / 1000) % 180);
    const info = [
      ['OS', system.distro + ' x86_64'],
      ['Hôte', profile.fullName + ' — portfolio'],
      ['Noyau', system.kernel],
      ['Uptime', Math.floor(uptimeMin / 60) + ' h, ' + (uptimeMin % 60) + ' min'],
      ['Packages', system.packages + ' (dpkg)'],
      ['Shell', system.shell],
      ['Résolution', window.innerWidth + 'x' + window.innerHeight],
      ['DE', system.desktop],
      ['WM', system.wm],
      ['Thème', 'Echo [GTK3] · ' + os.prefs.theme],
      ['Terminal', system.terminal],
      ['CPU', system.cpu],
      ['GPU', system.gpu],
      ['Mémoire', '3,2 Gio / 16 Gio'],
      ['Projets', projects.length + ' · ' + daysSince(profile.startDate) + ' jours d’expérience']
    ];
    ART.forEach((row) => out(txt(row, 't-art')));
    out(txt(''));
    out(txt(profile.user + '@' + profile.host, 't-accent'), txt('  ───────────────────────────', 't-dim'));
    info.forEach(([k, v]) => {
      out(txt(k.padEnd(11, ' ') + ': ', 't-accent'), txt(v));
    });
    const palette = ['#1f2430', '#e06c75', '#98c379', '#e5c07b', '#61afef', '#c678dd', '#56b6c2', '#dcdfe4',
      '#5c6370', '#ff7b86', '#b5e890', '#ffd68a', '#8cc8ff', '#e3a8ff', '#7ff0ff', '#ffffff'];
    push('', palette.map((c) => ({ text: '███', cls: '', bg: c })));
    out(txt(''));
  };

  const exec = (raw) => {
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
      case 'hostname':
        out(txt(profile.host));
        break;
      case 'id':
        out(txt('uid=1000(samuel) gid=1000(samuel) groupes=1000(samuel),27(sudo),100(users)'));
        break;
      case 'uname':
        out(txt(rest.includes('-a') ? 'Linux parrot 6.8.0-45parrot1-amd64 #1 SMP PREEMPT_DYNAMIC Parrot 6.2 x86_64 GNU/Linux' : 'Linux'));
        break;
      case 'date':
        out(txt(new Date().toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'medium' })));
        break;
      case 'uptime':
        out(txt(' ' + new Date().toLocaleTimeString('fr-FR') + ' up 3:42, 1 user, load average: 0,08, 0,12, 0,10'));
        break;
      case 'ps':
        out(txt('    PID TTY          TIME CMD'));
        out(txt('   1201 tty1     00:00:00 zsh'));
        out(txt('   1277 tty1     00:00:00 express'));
        out(txt('   1302 tty1     00:00:02 mate-terminal'));
        break;
      case 'free':
        out(txt('               total        used        free      shared  buff/cache'));
        out(txt('Mem:           15Gi       3,2Gi        10Gi       218Mi       2,1Gi'));
        out(txt('Swap:         2,0Gi          0B       2,0Gi'));
        break;
      case 'df':
        out(txt('Sys. de fichiers  Taille Utilisé Dispo Uti% Monté sur'));
        out(txt('/dev/nvme0n1p2     512G    186G   300G  39% /'));
        break;
      case 'neofetch':
      case 'screenfetch':
      case 'fastfetch':
      case 'fetch':
        neofetch();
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
        out(txt('Samuel OS 1.0 — portfolio interactif de ' + profile.fullName, 't-strong'));
        out(txt('Frontend React 18 + Vite · API Express · inspiré de Parrot GNU/Linux.', 't-dim'));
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
          .catch(() => err(txt('API Express injoignable (lancez « npm start »).')));
        break;
      }
      case 'ping': {
        const host = arg || 'parrotsec.org';
        const target = host === 'github.com' ? '140.82.121.4' : host === 'samou2.github.io' ? '185.199.108.153' : '1.1.1.1';
        out(txt('PING ' + host + ' (' + target + ') 56(84) bytes of data.'));
        setBusy(true);
        [0, 1, 2, 3].forEach((i) => {
          later(() => {
            const ms = (12 + Math.random() * 9).toFixed(1);
            out(
              txt('64 bytes from ' + target + ': icmp_seq=' + (i + 1) + ' ttl=54 time=' + ms + ' ms', 't-file')
            );
          }, 500 * (i + 1));
        });
        later(() => {
          out(txt(''));
          out(txt('--- ' + host + ' ping statistics ---', 't-strong'));
          out(txt('4 packets transmitted, 4 received, 0% packet loss, time 3004ms'));
          out(txt('rtt min/avg/max/mdev = 12.1/16.4/20.9/3.2 ms'));
          setBusy(false);
        }, 2600);
        break;
      }
      case 'nmap': {
        const host = arg || 'parrotsec.org';
        out(txt('Starting Nmap 7.94SVN ( https://nmap.org ) at ' + new Date().toLocaleTimeString('fr-FR')));
        out(txt('Nmap scan report for ' + host + ' (185.199.108.153)'));
        out(txt('Not shown: 996 filtered tcp ports (no-response)'));
        [
          ['22/tcp', 'open', 'ssh'],
          ['80/tcp', 'open', 'http'],
          ['443/tcp', 'open', 'https'],
          ['8080/tcp', 'closed', 'http-proxy']
        ].forEach(([port, state, svc]) => {
          out(txt(port.padEnd(9, ' '), 't-accent'), txt(state.padEnd(9, ' '), state === 'open' ? 't-ok' : 't-dim'), txt(svc));
        });
        out(txt(''));
        out(txt('Nmap done: 1 IP address (1 host up) scanned in 6.42 seconds', 't-dim'));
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
      case 'lsblk':
        out(txt('NAME        MAJ:MIN RM   SIZE RO TYPE MOUNTPOINTS'));
        out(txt('nvme0n1     259:0    0   512G  0 disk'));
        out(txt('├─nvme0n1p1 259:1    0   512M  0 part /boot/efi'));
        out(txt('└─nvme0n1p2 259:2    0 511,5G  0 part /'));
        break;
      case 'zsh':
      case 'bash':
        out(txt('Vous y êtes déjà. Tapez « help ».', 't-dim'));
        break;
      case 'parrot':
        ART.forEach((row) => out(txt(row, 't-art')));
        out(txt('Parrot OS — ' + system.distro, 't-dim'));
        break;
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
            <span className="tp-user">{profile.user}@{profile.host}</span>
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
        <span>samuel@parrot: {prettyPath(cwd)}</span>
        <span className="ed-spacer" />
        <span>zsh · {system.terminal}</span>
      </div>
    </div>
  );
}
