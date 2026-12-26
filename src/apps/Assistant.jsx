import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { daysSince, education, languages, profile, skills } from '../os/data.js';
import { bytes, duration } from '../os/sysinfo.js';
import { getClient } from '../os/client.js';
import { getLang, useLang, t as tr } from '../os/i18n.js';
import { getUserName } from '../os/session.js';

const normalize = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

let msgSeq = 0;

/* ==========================================================================
   Réponses calculées, jamais inventées.
   • portfolio  : src/os/data.js (profil, projets, compétences, parcours)
   • visiteur   : src/os/client.js (API du navigateur) + nom saisi à la connexion
   • machine    : /api/system (mesures live du serveur Express)
   L’assistant suit la langue du bureau : les phrases sont passées à `tr()`
   (français = clé, anglais dans src/os/i18n.js) et les mots-clés des deux
   langues sont reconnus.
   ========================================================================== */

const WORD = /[a-z0-9+#]{3,}/g;

async function liveSystem() {
  try {
    const res = await fetch('/api/system', { headers: { Accept: 'application/json' } });
    const data = await res.json().catch(() => null);
    return res.ok && data && data.ok !== false ? data : null;
  } catch {
    return null;
  }
}

/* mots outils ignorés par la recherche de projet : « est », « son » ou « who »
   ne doivent pas faire croire à un nom de projet (faux positifs) */
const STOPWORDS = new Set([
  'est', 'son', 'ses', 'que', 'qui', 'quel', 'quelle', 'quels', 'quelles', 'des', 'les',
  'une', 'pour', 'avec', 'dans', 'sur', 'par', 'plus', 'vous', 'votre', 'moi', 'mon',
  'ma', 'mes', 'il', 'elle', 'ils', 'elles', 'nous', 'ont', 'aux', 'peux', 'peut',
  'the', 'and', 'are', 'you', 'your', 'can', 'how', 'what', 'who', 'his', 'her',
  'has', 'have', 'does', 'did', 'tell', 'give', 'about', 'some', 'any', 'all', 'with'
]);

/* Recherche générique d'un projet : le nom et l'identifiant pèsent plus lourd
   que la techno ou la catégorie, pour éviter les faux positifs (« java »). */
function findProject(list, input) {
  const words = (normalize(input).match(WORD) || []).filter(
    (w) => w.length >= 3 && !STOPWORDS.has(w)
  );
  if (!words.length) return null;
  let best = null;
  let bestScore = 0;
  for (const p of list) {
    const title = normalize([p.id, p.name, p.short].join(' '));
    const rest = normalize([p.catLabel, ...(p.stack || [])].join(' '));
    let score = 0;
    for (const w of words) {
      if (title.includes(w)) score += 3;
      else if (rest.includes(w)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return bestScore >= 3 ? best : null;
}

const APP_WORDS = {
  files: ['fichier', 'fichiers', 'dossier', 'dossiers', 'explorateur', 'file', 'files', 'folder', 'explorer'],
  projects: ['projet', 'projets', 'project', 'projects'],
  cv: ['cv', 'curriculum', 'resume', 'résumé'],
  contact: ['contact', 'formulaire', 'form'],
  browser: ['navigateur', 'internet', 'web', 'browser'],
  terminal: ['terminal', 'console', 'shell'],
  system: ['moniteur', 'ressources', 'performance', 'monitor', 'resources'],
  network: ['reseau', 'network', 'wifi'],
  settings: [
    'parametre',
    'parametres',
    'reglage',
    'reglages',
    'fond',
    'theme',
    'settings',
    'setting',
    'wallpaper',
    'preferences'
  ],
  media: ['musique', 'media', 'medias', 'video', 'photos', 'music', 'pictures'],
  about: ['a propos', 'apropos', 'about'],
  certifications: ['certification', 'certifications', 'certificat', 'badge', 'certificate'],
  editor: ['editeur', 'texte', 'editor', 'text'],
  image: ['visionneuse', 'image', 'viewer']
};

export async function answer(input, os) {
  const q = normalize(input);
  const tokens = q.match(/[a-z0-9]+/g) || [];
  /* un terme court (« moi », « cv », « ram ») ne compte que comme mot entier */
  const has = (...terms) =>
    terms.some((term) => {
      const n = normalize(term);
      if (n.includes(' ')) return q.includes(n);
      if (n.length <= 4) return tokens.includes(n);
      return q.includes(n);
    });
  const projects = os.projects || [];
  const visitor = (getUserName() || profile.display).trim();
  const en = getLang() === 'en';
  const locale = en ? 'en-GB' : 'fr-FR';
  const OR = en ? ' or ' : ' ou ';
  /* les suggestions suivent la langue : le libellé et la question envoyée */
  const suggestions = () => [
    { label: tr('Ses projets'), app: 'projects' },
    { label: tr('Ses compétences'), prompt: tr('Quelles sont ses compétences ?') },
    { label: tr('Le contacter'), app: 'contact' }
  ];

  /* --- politesse ------------------------------------------------------- */
  if (
    has(
      'bonjour',
      'salut',
      'hello',
      'hey',
      'hi',
      'coucou',
      'bonsoir',
      'good morning',
      'good afternoon',
      'good evening'
    )
  ) {
    return {
      text: tr(
        'Bonjour {name} 👋 Je peux vous parler des projets de Samou, de ses compétences, de son parcours, de ses coordonnées, ou vous donner les mesures réelles de la machine et de votre propre appareil.',
        { name: visitor }
      ),
      actions: suggestions()
    };
  }
  if (has('merci', 'super', 'parfait', 'thanks', 'thank you', 'perfect', 'great')) {
    return {
      text: tr(
        'Avec plaisir. Une autre question sur le portfolio, son parcours ou ses projets ?'
      )
    };
  }
  if (
    has(
      'aide',
      'que sais',
      'que peux',
      'comment ca marche',
      'options',
      'help',
      'what can you',
      'what do you know',
      'how does it work'
    )
  ) {
    return {
      text: tr(
        'Je réponds à partir des données réelles du site : projets (recherche par nom ou techno), compétences, parcours, langues, coordonnées, mesures du serveur (/api/system), informations de votre appareil (navigateur, écran, cœur, fuseau) et nom saisi à la connexion. Je peux aussi ouvrir une application pour vous.'
      ),
      actions: suggestions()
    };
  }

  /* --- date et heure de l'appareil ------------------------------------- */
  if (
    has(
      'heure',
      'quelle heure',
      'date',
      'aujourd',
      'quel jour',
      'time',
      'what time',
      'today',
      'what day'
    )
  ) {
    const now = new Date();
    return {
      text: tr('Il est {time} le {date} — heure de votre appareil.', {
        time: now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
        date: now.toLocaleDateString(locale, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        })
      })
    };
  }

  /* --- ouverture d'une application ------------------------------------- */
  if (
    has(
      'ouvre',
      'ouvrir',
      'lance',
      'lancer',
      'affiche',
      'va sur',
      'montre',
      'open',
      'launch',
      'show',
      'go to',
      'display'
    )
  ) {
    const key = Object.keys(APP_WORDS).find((id) =>
      APP_WORDS[id].some((w) => q.includes(normalize(w)))
    );
    if (key) {
      os.openApp(key);
      return {
        text: tr('J’ouvre {app}.', {
          app: tr(os.registry[key] ? os.registry[key].title : key)
        })
      };
    }
  }

  /* --- mesures réelles du serveur -------------------------------------- */
  if (
    has(
      'memoire',
      'ram',
      'cpu',
      'processeur',
      'charge',
      'disque',
      'stockage',
      'uptime',
      'allume',
      'serveur',
      'systeme',
      'mesure',
      'memory',
      'processor',
      'disk',
      'storage',
      'server',
      'measure',
      'load',
      'system'
    )
  ) {
    const sys = await liveSystem();
    if (!sys) {
      return {
        text: tr(
          'Les mesures du serveur ne répondent pas pour l’instant : l’API /api/system est injoignable depuis ce navigateur, donc je n’affiche aucun chiffre plutôt que d’en inventer un.'
        ),
        actions: [{ label: tr('Moniteur système'), app: 'system' }]
      };
    }
    const bits = [];
    const mem = sys.memory;
    const cpu = sys.cpu;
    const host = sys.host;
    if (mem && has('memoire', 'ram', 'mesure', 'systeme', 'memory', 'measure', 'system')) {
      bits.push(
        tr('Mémoire : {used} utilisés sur {total} ({p} %)', {
          used: bytes(mem.used),
          total: bytes(mem.total),
          p: mem.percent
        })
      );
    }
    if (cpu && has('cpu', 'processeur', 'charge', 'mesure', 'systeme', 'processor', 'load', 'measure', 'system')) {
      bits.push(
        tr('Processeur : {model} · {cores} cœurs · charge {load}', {
          model: cpu.model,
          cores: cpu.cores,
          load: cpu.load.join(' / ')
        })
      );
    }
    if (sys.disk && has('disque', 'stockage', 'mesure', 'systeme', 'disk', 'storage', 'measure', 'system')) {
      bits.push(
        tr('Disque : {used} sur {total} ({p} %)', {
          used: bytes(sys.disk.used),
          total: bytes(sys.disk.total),
          p: sys.disk.percent
        })
      );
    }
    if (host && has('uptime', 'allume', 'demarre', 'serveur', 'systeme', 'mesure', 'server', 'system', 'measure')) {
      bits.push(
        tr('Serveur : {distro} · noyau {kernel} · allumé depuis {uptime}', {
          distro: host.distro,
          kernel: host.kernel,
          uptime: duration(host.uptime)
        })
      );
    }
    return {
      text:
        (bits.length
          ? bits
          : [
              tr('Machines mesurées : {distro}, {cores} cœurs, {total} de mémoire.', {
                distro: host.distro,
                cores: cpu.cores,
                total: bytes(mem.total)
              })
            ]
        ).join('. ') + '.',
      actions: [
        { label: tr('Moniteur système'), app: 'system' },
        { label: tr('Voir le réseau'), app: 'network' }
      ]
    };
  }

  /* --- le visiteur lui-même -------------------------------------------- */
  if (
    has(
      'mon nom',
      'qui suis',
      'utilisateur',
      'mon appareil',
      'mon navigateur',
      'mon ecran',
      'ma machine',
      'mon systeme',
      'mon telephone',
      'my name',
      'who am i',
      'user',
      'my device',
      'my browser',
      'my screen',
      'my machine',
      'my system',
      'my phone'
    )
  ) {
    const client = await getClient().catch(() => null);
    const device = client
      ? `${client.os}${client.osVersion ? ' ' + client.osVersion : ''} · ${client.browser}${client.browserVersion ? ' ' + client.browserVersion : ''}${client.screen ? ` · ${tr('écran {w}×{h}', { w: client.screen.width, h: client.screen.height })}` : ''}${client.cores ? ` · ${tr('{n} cœurs', { n: client.cores })}` : ''}${client.timezone ? ` · ${client.timezone}` : ''}`
      : tr('informations indisponibles dans ce navigateur');
    return {
      text: tr(
        'Vous êtes connecté sous le nom « {name} ». Votre appareil : {device}. Ces valeurs sont lues directement dans votre navigateur, pas sur le serveur.',
        { name: visitor, device }
      ),
      actions: [{ label: tr('Moniteur système'), app: 'system' }]
    };
  }

  /* --- coordonnées ------------------------------------------------------ */
  if (
    has(
      'contact',
      'mail',
      'e-mail',
      'email',
      'telephone',
      'numero',
      'joindre',
      'joignable',
      'linkedin',
      'github',
      'adresse',
      'phone',
      'mail',
      'call',
      'address',
      'reach',
      'reachable'
    )
  ) {
    const mails = [profile.email, profile.email2].filter(Boolean).join(OR);
    return {
      text: tr(
        'Vous pouvez joindre Samou par e-mail à {mail}, par téléphone au {phone}. Il est à {city}. GitHub : {github}, LinkedIn : samou-megharba.',
        { mail: mails, phone: profile.phone, city: profile.location, github: profile.githubUser }
      ),
      actions: [
        { label: tr('Formulaire de contact'), app: 'contact' },
        { label: tr('Écrire un e-mail'), external: 'mailto:' + profile.email },
        { label: 'GitHub', external: profile.github }
      ]
    };
  }

  /* --- projets : recherche générique (nom, identifiant, techno) --------- */
  const project = findProject(projects, input);
  if (project) {
    const links = project.links || {};
    const actions = [];
    if (links.site) actions.push({ label: tr('Site du projet'), external: links.site });
    if (links.repo) actions.push({ label: tr('Dépôt GitHub'), external: links.repo });
    if (!actions.length) {
      actions.push({
        label: tr('Fiche {name}', { name: tr(project.short || project.name) }),
        app: 'projects',
        args: { project: project.id }
      });
    }
    return {
      text: tr(
        '{name} — {cat}, {stack}. {desc} Version {version}, avancement {progress} %.',
        {
          name: tr(project.name),
          cat: tr(project.catLabel),
          stack: project.stack.join(', '),
          desc: tr(project.desc),
          version: project.version,
          progress: project.progress
        }
      ),
      actions
    };
  }

  /* « quels projets en java ? » : recherche par technologie */
  const tech = tokens.find((w) =>
    projects.some((p) => (p.stack || []).some((t) => normalize(t) === w))
  );
  if (tech) {
    const list = projects.filter((p) => (p.stack || []).some((t) => normalize(t) === tech));
    if (list.length) {
      return {
        text: tr('Projets en {tech} : {list}.', {
          tech,
          list: list.map((p) => `${tr(p.short || p.name)} (${tr(p.catLabel)})`).join(', ')
        }),
        actions: [{ label: tr('Tous les projets'), app: 'projects' }]
      };
    }
  }

  /* --- compétences ------------------------------------------------------ */
  if (
    has(
      'competence',
      'competences',
      'skill',
      'skills',
      'techno',
      'technologie',
      'technology',
      'langage',
      'outil',
      'tools',
      'maitrise',
      'sait faire',
      'know',
      'stack',
      'framework'
    )
  ) {
    return {
      text: tr(
        'Développement : {dev}. Outils : {tools}. Il travaille aussi sur la sécurité offensive et défensive (OSINT, analyse réseau, smart contracts Solidity).',
        { dev: skills.dev.join(', '), tools: skills.tools.join(', ') }
      ),
      actions: [
        { label: tr('Ses projets'), app: 'projects' },
        { label: tr('Son CV'), app: 'cv' }
      ]
    };
  }

  /* --- parcours --------------------------------------------------------- */
  if (
    has(
      'etude',
      'etudes',
      'formation',
      'parcours',
      'diplome',
      'universite',
      'bac',
      'ecole',
      'experience',
      'stage',
      'study',
      'studies',
      'education',
      'school',
      'degree',
      'university',
      'diploma',
      'internship',
      'background',
      'training'
    )
  ) {
    const rows = education
      .map((e) => `${tr(e.title)} (${tr(e.place)}, ${e.year})`)
      .join(' ; ');
    return {
      text: tr(
        '{name} est {title} — {subtitle}. Parcours : {rows}. Cela fait {days} jours depuis le début de ses études supérieures.',
        {
          name: profile.fullName,
          title: tr(profile.title).toLowerCase(),
          subtitle: tr(profile.subtitle),
          rows,
          days: daysSince(profile.startDate)
        }
      ),
      actions: [{ label: tr('Son CV'), app: 'cv' }]
    };
  }

  /* --- langues ---------------------------------------------------------- */
  if (
    has(
      'langue',
      'langues',
      'parle-t-il',
      'parlez-vous',
      'language',
      'languages',
      'speak',
      'spoken'
    )
  ) {
    return {
      text: tr('Langues : {list}.', {
        list: languages
          .map(([name, level]) => `${tr(name)} (${tr(level).toLowerCase()})`)
          .join(', ')
      }),
      actions: [{ label: tr('Son CV'), app: 'cv' }]
    };
  }

  /* --- qui est Samuel --------------------------------------------------- */
  if (
    has(
      'qui est',
      'samuel',
      'samou',
      'profil',
      'presente',
      'biographie',
      'bio',
      'who is',
      'profile',
      'introduce',
      'biography'
    )
  ) {
    return {
      text: tr('{name} — {title}, {subtitle}. {bio}', {
        name: profile.fullName,
        title: tr(profile.title),
        subtitle: tr(profile.subtitle),
        bio: tr(profile.bio)
      }),
      actions: [
        { label: tr('Ses certifications'), app: 'certifications' },
        { label: tr('Ses projets'), app: 'projects' }
      ]
    };
  }

  /* « quels sont ses projets ? », « combien de projets ? » : la liste */
  if (
    has(
      'combien',
      'nombre de projet',
      'tous les projets',
      'liste des projets',
      'projet',
      'projets',
      'how many',
      'all projects',
      'list of projects',
      'project',
      'projects'
    )
  ) {
    return {
      text: tr('Ce portfolio présente {n} projets : {list}.', {
        n: projects.length,
        list: projects.map((p) => tr(p.short || p.name)).join(', ')
      }),
      actions: [{ label: tr('Tous les projets'), app: 'projects' }]
    };
  }

  /* --- repli honnête ---------------------------------------------------- */
  return {
    text: tr(
      'Je n’ai pas de réponse exacte à « {q} ». Je réponds uniquement à partir des données réelles du site : projets, compétences, parcours, coordonnées, mesures du serveur et informations de votre navigateur.',
      { q: input.trim() }
    ),
    actions: suggestions()
  };
}

const GREETING =
  'Bonjour 👋 Je suis l’assistant de Samou Megharba. Mes réponses sont calculées à partir des données réelles du portfolio, des mesures du serveur et des informations de votre navigateur. Posez votre question.';

export default function Assistant({ win }) {
  const os = useOS();
  const { t } = useLang();
  const depthAiEnabled = Boolean(os.prefs.aiDepth);
  /* le message d’accueil est marqué : il est rendu à la langue courante, donc
     il change dès qu’on bascule le bureau en anglais */
  const [messages, setMessages] = useState([{ id: 'm0', from: 'bot', greet: true }]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const endRef = useRef(null);
  const timers = useRef([]);

  useEffect(() => {
    os.setWindowTitle(win.id, t('Assistant Samuel'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (endRef.current) endRef.current.scrollTop = endRef.current.scrollHeight;
  }, [messages, typing]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const send = (text) => {
    const value = (text != null ? text : input).trim();
    if (!value) return;
    setInput('');
    setMessages((m) => [...m, { id: 'm' + ++msgSeq, from: 'user', text: value }]);
    setTyping(true);
    timers.current.push(
      setTimeout(async () => {
        let reply;
        try {
          reply = await answer(value, os);
        } catch (err) {
          reply = { text: t('Je n’ai pas pu répondre : {msg}', { msg: err.message }) };
        }
        setTyping(false);
        setMessages((m) => [
          ...m,
          { id: 'm' + ++msgSeq, from: 'bot', text: reply.text, actions: reply.actions }
        ]);
      }, 350 + Math.random() * 300)
    );
  };

  const runAction = (a) => {
    if (a.prompt) send(a.prompt);
    else if (a.external) {
      if (a.external.startsWith('mailto:')) window.location.href = a.external;
      else os.openExternal(a.external);
    } else if (a.app) os.openApp(a.app, a.args || {});
  };

  return (
    <div className="ai">
      <header className="ai-head">
        <span className="ai-avatar">
          <img src="/assets/assistant-orb.png" alt="" />
        </span>
        <div>
          <b>{t('Assistant Samuel')}</b>
          <span
            className={'ai-depth-badge ' + (depthAiEnabled ? 'on' : 'off')}
            role="status"
            aria-live="polite"
            title={t('Réglage Profondeur IA de Photo 3D')}
          >
            <Icon name={depthAiEnabled ? 'check' : 'close'} />
            {t(depthAiEnabled ? 'Profondeur IA activée' : 'Profondeur IA désactivée')}
          </span>
        </div>
      </header>

      <div className="ai-messages" ref={endRef}>
        {messages.map((m) => (
          <div className={'ai-msg ' + m.from} key={m.id}>
            {m.from === 'bot' && (
              <span className="ai-mini">
                <img src="/assets/assistant-orb.png" alt="" />
              </span>
            )}
            <div className="ai-bubble">
              <p>{m.greet ? t(GREETING) : m.text}</p>
              {m.actions && (
                <div className="ai-actions">
                  {m.actions.map((a, i) => (
                    <button key={i} onClick={() => runAction(a)}>
                      {a.label}
                      {a.external && !a.external.startsWith('mailto:') ? ' ↗' : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {typing && (
          <div className="ai-msg bot">
            <span className="ai-mini">
              <img src="/assets/assistant-orb.png" alt="" />
            </span>
            <div className="ai-bubble typing">
              <i />
              <i />
              <i />
            </div>
          </div>
        )}
      </div>

      <form
        className="ai-input"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('Écrivez votre message…')}
          aria-label={t('Message')}
        />
        <button type="submit" className="btn btn-primary" disabled={!input.trim()}>
          <Icon name="forward" /> {t('Envoyer')}
        </button>
      </form>
    </div>
  );
}
