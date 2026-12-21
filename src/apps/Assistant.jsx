import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { daysSince, education, languages, profile, skills } from '../os/data.js';
import { bytes, duration } from '../os/sysinfo.js';
import { getClient } from '../os/client.js';
import { useLang } from '../os/i18n.js';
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

/* Recherche générique d'un projet : le nom et l'identifiant pèsent plus lourd
   que la techno ou la catégorie, pour éviter les faux positifs (« java »). */
function findProject(list, input) {
  const words = (normalize(input).match(WORD) || []).filter((w) => w.length >= 3);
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
  files: ['fichier', 'fichiers', 'dossier', 'dossiers', 'explorateur'],
  projects: ['projet', 'projets'],
  cv: ['cv', 'curriculum'],
  contact: ['contact', 'formulaire'],
  browser: ['navigateur', 'internet', 'web'],
  terminal: ['terminal', 'console', 'shell'],
  system: ['moniteur', 'ressources', 'performance'],
  network: ['reseau', 'network', 'wifi'],
  settings: ['parametre', 'parametres', 'reglage', 'reglages', 'fond', 'theme'],
  media: ['musique', 'media', 'medias', 'video', 'photos'],
  about: ['a propos', 'apropos'],
  certifications: ['certification', 'certifications', 'certificat', 'badge'],
  editor: ['editeur', 'texte'],
  image: ['visionneuse', 'image']
};

const SUGGESTIONS = [
  { label: 'Ses projets', app: 'projects' },
  { label: 'Ses compétences', prompt: 'Quelles sont ses compétences ?' },
  { label: 'Le contacter', app: 'contact' }
];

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

  /* --- politesse ------------------------------------------------------- */
  if (has('bonjour', 'salut', 'hello', 'hey', 'coucou', 'bonsoir')) {
    return {
      text: `Bonjour ${visitor} 👋 Je peux vous parler des projets de Samou, de ses compétences, de son parcours, de ses coordonnées, ou vous donner les mesures réelles de la machine et de votre propre appareil.`,
      actions: SUGGESTIONS
    };
  }
  if (has('merci', 'super', 'parfait')) {
    return { text: 'Avec plaisir. Une autre question sur le portfolio, son parcours ou ses projets ?' };
  }
  if (has('aide', 'que sais', 'que peux', 'comment ca marche', 'options')) {
    return {
      text: 'Je réponds à partir des données réelles du site : projets (recherche par nom ou techno), compétences, parcours, langues, coordonnées, mesures du serveur (/api/system), informations de votre appareil (navigateur, écran, cœur, fuseau) et nom saisi à la connexion. Je peux aussi ouvrir une application pour vous.',
      actions: SUGGESTIONS
    };
  }

  /* --- date et heure de l'appareil ------------------------------------- */
  if (has('heure', 'quelle heure', 'date', 'aujourd', 'quel jour')) {
    const now = new Date();
    return {
      text: `Il est ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} le ${now.toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      })} — heure de votre appareil.`
    };
  }

  /* --- ouverture d'une application ------------------------------------- */
  if (has('ouvre', 'ouvrir', 'lance', 'lancer', 'affiche', 'va sur', 'montre')) {
    const key = Object.keys(APP_WORDS).find((id) => APP_WORDS[id].some((w) => q.includes(normalize(w))));
    if (key) {
      os.openApp(key);
      return { text: `J’ouvre ${os.registry[key] ? os.registry[key].title : key}.` };
    }
  }

  /* --- mesures réelles du serveur -------------------------------------- */
  if (has('memoire', 'ram', 'cpu', 'processeur', 'charge', 'disque', 'uptime', 'allume', 'serveur', 'systeme', 'mesure')) {
    const sys = await liveSystem();
    if (!sys) {
      return {
        text: "Les mesures du serveur ne répondent pas pour l’instant : l’API /api/system est injoignable depuis ce navigateur, donc je n’affiche aucun chiffre plutôt que d’en inventer un.",
        actions: [{ label: 'Moniteur système', app: 'system' }]
      };
    }
    const bits = [];
    const mem = sys.memory;
    const cpu = sys.cpu;
    const host = sys.host;
    if (mem && has('memoire', 'ram', 'mesure', 'systeme')) {
      bits.push(`Mémoire : ${bytes(mem.used)} utilisés sur ${bytes(mem.total)} (${mem.percent} %)`);
    }
    if (cpu && has('cpu', 'processeur', 'charge', 'mesure', 'systeme')) {
      bits.push(`Processeur : ${cpu.model} · ${cpu.cores} cœurs · charge ${cpu.load.join(' / ')}`);
    }
    if (sys.disk && has('disque', 'stockage', 'mesure', 'systeme')) {
      bits.push(`Disque : ${bytes(sys.disk.used)} sur ${bytes(sys.disk.total)} (${sys.disk.percent} %)`);
    }
    if (host && has('uptime', 'allume', 'demarre', 'serveur', 'systeme', 'mesure')) {
      bits.push(`Serveur : ${host.distro} · noyau ${host.kernel} · allumé depuis ${duration(host.uptime)}`);
    }
    return {
      text: (bits.length ? bits : [`Machines mesurées : ${host.distro}, ${cpu.cores} cœurs, ${bytes(mem.total)} de mémoire.`]).join('. ') + '.',
      actions: [{ label: 'Moniteur système', app: 'system' }, { label: 'Voir le réseau', app: 'network' }]
    };
  }

  /* --- le visiteur lui-même -------------------------------------------- */
  if (has('mon nom', 'qui suis', 'utilisateur', 'mon appareil', 'mon navigateur', 'mon ecran', 'ma machine', 'mon systeme', 'mon telephone')) {
    const client = await getClient().catch(() => null);
    const device = client
      ? `${client.os}${client.osVersion ? ' ' + client.osVersion : ''} · ${client.browser}${client.browserVersion ? ' ' + client.browserVersion : ''}${client.screen ? ` · écran ${client.screen.width}×${client.screen.height}` : ''}${client.cores ? ` · ${client.cores} cœurs` : ''}${client.timezone ? ` · ${client.timezone}` : ''}`
      : 'informations indisponibles dans ce navigateur';
    return {
      text: `Vous êtes connecté sous le nom « ${visitor} ». Votre appareil : ${device}. Ces valeurs sont lues directement dans votre navigateur, pas sur le serveur.`,
      actions: [{ label: 'Moniteur système', app: 'system' }]
    };
  }

  /* --- coordonnées ------------------------------------------------------ */
  if (has('contact', 'mail', 'e-mail', 'email', 'telephone', 'numero', 'joindre', 'linkedin', 'github', 'adresse')) {
    return {
      text: `Vous pouvez joindre Samou par e-mail à ${profile.email}${profile.email2 ? ` ou ${profile.email2}` : ''}, par téléphone au ${profile.phone}. Il est à ${profile.location}. GitHub : ${profile.githubUser}, LinkedIn : samou-megharba.`,
      actions: [
        { label: 'Formulaire de contact', app: 'contact' },
        { label: 'Écrire un e-mail', external: 'mailto:' + profile.email },
        { label: 'GitHub', external: profile.github }
      ]
    };
  }

  /* --- projets : recherche générique (nom, identifiant, techno) --------- */
  const project = findProject(projects, input);
  if (project) {
    const links = project.links || {};
    const actions = [];
    if (links.site) actions.push({ label: 'Site du projet', external: links.site });
    if (links.repo) actions.push({ label: 'Dépôt GitHub', external: links.repo });
    if (!actions.length) {
      actions.push({
        label: `Fiche ${project.short || project.name}`,
        app: 'projects',
        args: { project: project.id }
      });
    }
    return {
      text: `${project.name} — ${project.catLabel}, ${project.stack.join(', ')}. ${project.desc} Version ${project.version}, avancement ${project.progress} %.`,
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
        text: `Projets en ${tech} : ${list.map((p) => `${p.short || p.name} (${p.catLabel})`).join(', ')}.`,
        actions: [{ label: 'Tous les projets', app: 'projects' }]
      };
    }
  }

  /* --- compétences ------------------------------------------------------ */
  if (has('competence', 'competences', 'skill', 'techno', 'technologie', 'langage', 'outil', 'maitrise', 'sait faire')) {
    return {
      text: `Développement : ${skills.dev.join(', ')}. Outils : ${skills.tools.join(', ')}. Il travaille aussi sur la sécurité offensive et défensive (OSINT, analyse réseau, smart contracts Solidity).`,
      actions: [{ label: 'Ses projets', app: 'projects' }, { label: 'Son CV', app: 'cv' }]
    };
  }

  /* --- parcours --------------------------------------------------------- */
  if (has('etude', 'etudes', 'formation', 'parcours', 'diplome', 'universite', 'bac', 'ecole', 'experience', 'stage')) {
    const rows = education.map((e) => `${e.title} (${e.place}, ${e.year})`).join(' ; ');
    return {
      text: `${profile.fullName} est ${profile.title.toLowerCase()} — ${profile.subtitle}. Parcours : ${rows}. Cela fait ${daysSince(profile.startDate)} jours depuis le début de ses études supérieures.`,
      actions: [{ label: 'Son CV', app: 'cv' }]
    };
  }

  /* --- langues ---------------------------------------------------------- */
  if (has('langue', 'langues', 'parle-t-il', 'parlez-vous')) {
    return {
      text: `Langues : ${languages.map(([name, level]) => `${name} (${level.toLowerCase()})`).join(', ')}.`,
      actions: [{ label: 'Son CV', app: 'cv' }]
    };
  }

  /* --- qui est Samuel --------------------------------------------------- */
  if (has('qui est', 'samuel', 'samou', 'profil', 'presente', 'biographie', 'bio')) {
    return {
      text: `${profile.fullName} — ${profile.title}, ${profile.subtitle}. ${profile.bio}`,
      actions: [
        { label: 'Ses certifications', app: 'certifications' },
        { label: 'Ses projets', app: 'projects' }
      ]
    };
  }

  if (has('combien', 'nombre de projet', 'tous les projets', 'liste des projets')) {
    return {
      text: `Ce portfolio présente ${projects.length} projets : ${projects.map((p) => p.short || p.name).join(', ')}.`,
      actions: [{ label: 'Tous les projets', app: 'projects' }]
    };
  }

  /* --- repli honnête ---------------------------------------------------- */
  return {
    text: `Je n’ai pas de réponse exacte à « ${input.trim()} ». Je réponds uniquement à partir des données réelles du site : projets, compétences, parcours, coordonnées, mesures du serveur et informations de votre navigateur.`,
    actions: SUGGESTIONS
  };
}

export default function Assistant({ win }) {
  const os = useOS();
  const { t } = useLang();
  const [messages, setMessages] = useState([
    {
      id: 'm0',
      from: 'bot',
      text: 'Bonjour 👋 Je suis l’assistant de Samou Megharba. Mes réponses sont calculées à partir des données réelles du portfolio, des mesures du serveur et des informations de votre navigateur. Posez votre question.'
    }
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const endRef = useRef(null);
  const timers = useRef([]);

  useEffect(() => {
    os.setWindowTitle(win.id, 'Assistant Samuel');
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
          reply = { text: `Je n’ai pas pu répondre : ${err.message}` };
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
        <span className="ai-avatar"><img src="/assets/assistant-orb.png" alt="" /></span>
        <div>
          <b>Assistant Samuel</b>
          <span className="ai-online"><i /> données réelles · mesures live</span>
        </div>
      </header>

      <div className="ai-messages" ref={endRef}>
        {messages.map((m) => (
          <div className={'ai-msg ' + m.from} key={m.id}>
            {m.from === 'bot' && (
              <span className="ai-mini"><img src="/assets/assistant-orb.png" alt="" /></span>
            )}
            <div className="ai-bubble">
              <p>{m.text}</p>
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
            <span className="ai-mini"><img src="/assets/assistant-orb.png" alt="" /></span>
            <div className="ai-bubble typing"><i /><i /><i /></div>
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
