import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { daysSince, education, profile, projects, skills, stats } from '../os/data.js';

const normalize = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const SUGGESTIONS = ['Quels sont tes projets ?', 'Comment te contacter ?', 'Montre-moi ton CV', 'Quelles sont tes compétences ?'];

let msgSeq = 0;

function answer(input, os) {
  const q = normalize(input);
  const has = (...words) => words.some((w) => q.includes(normalize(w)));

  if (has('bonjour', 'salut', 'hello', 'hey', 'coucou')) {
    return {
      text: `Bonjour 👋 Je suis l’assistant de Samuel OS. Je peux vous parler de ses projets, de ses compétences, de son parcours ou de ses coordonnées. Que souhaitez-vous savoir ?`,
      actions: [
        { label: 'Projets', app: 'projects' },
        { label: 'CV', app: 'cv' }
      ]
    };
  }

  if (has('gtb', 'bibliotheque')) {
    const p = projects.find((x) => x.id === 'gtb');
    return {
      text: `GTB est une application de gestion de bibliothèque en ${p.stack.join(', ')} : catalogue, emprunts, carte numérique adhérent et détection automatique des vols avec pénalités. Version ${p.version}, avancement ${p.progress} %.`,
      actions: [
        { label: 'Fiche GTB', app: 'browser', args: { project: 'gtb' } },
        { label: 'GitHub', external: (p.links && p.links.repo) || profile.github }
      ]
    };
  }

  if (has('dork', 'dorkls')) {
    return {
      text: 'DorkLS (Dork Searcher Ultimate) est un scanner Java multi-threadé qui identifie des vulnérabilités web à partir de moteurs de recherche. Il est conçu pour le scanning massif, avec export des résultats et live log.',
      actions: [
        { label: 'Fiche DorkLS', app: 'browser', args: { project: 'dorkls' } },
        { label: 'Site officiel', external: 'https://samou2.github.io/DorkLS/' }
      ]
    };
  }

  if (has('sql', 'sqli', 'injection')) {
    return {
      text: 'SQLI Scanner détecte et exploite les injections SQL : scan multi-threadé, contournement de WAF par obfuscation, gestion SSL, export PDF/JSON. Version 2.0.0.',
      actions: [
        { label: 'Fiche SQLI Scanner', app: 'browser', args: { project: 'sqli' } },
        { label: 'GitHub', external: 'https://github.com/samou2/SQLIS' }
      ]
    };
  }

  if (has('stock', 'stockvison')) {
    return {
      text: 'StockVison est une gestion de stock pour supermarchés propulsée par DeepSeek : dialogue en langage naturel avec le stock, prévision des ruptures et analyse des ventes. JavaFX + MySQL sur Aiven.',
      actions: [{ label: 'Fiche StockVison', app: 'browser', args: { project: 'stockvison' } }]
    };
  }

  if (has('compilateur', 'compiler', 'php')) {
    return {
      text: 'Le PHP Compiler est un analyseur lexical et syntaxique en JavaFX : tokenisation en temps réel, table des tokens, statistiques de code et documentation intégrée.',
      actions: [{ label: 'Fiche compilateur', app: 'browser', args: { project: 'phpcompiler' } }]
    };
  }

  if (has('covid', 'arbre binaire', 'statistique')) {
    return {
      text: 'Le projet COVID-19 est une simulation épidémiologique en C : génération de patients sur 10 pays, tri par âge et arbre binaire de recherche pour calculer les pourcentages de décès et guérison par tranche d’âge.',
      actions: [{ label: 'Fiche COVID-19', app: 'browser', args: { project: 'covid' } }]
    };
  }

  if (has('ms17', 'eternalblue', 'smb')) {
    return {
      text: 'MS17-010 est un travail de recherche sur EternalBlue : analyse du protocole SMBv1, simulations en laboratoire isolé et rapports de sécurisation contre les ransomwares.',
      actions: [{ label: 'Fiche MS17-010', app: 'browser', args: { project: 'ms17' } }]
    };
  }

  if (has('projet', 'realisation', 'portfolio', 'travaux')) {
    return {
      text: `Samuel a réalisé ${projects.length} projets : ${projects.map((p) => p.short).join(', ')}. Le plus simple est d’ouvrir l’application Projets ou son dossier Documents/Projets.`,
      actions: [
        { label: 'Voir les projets', app: 'projects' },
        { label: 'Dossier Projets', app: 'files', args: { path: '/home/samuel/Documents/Projets' } }
      ]
    };
  }

  if (has('contact', 'email', 'mail', 'telephone', 'numéro', 'joindre', 'ecrire')) {
    return {
      text: `Vous pouvez joindre Samuel par e-mail (${profile.email}), par téléphone (${profile.phone}) ou via le formulaire de contact. Il est basé à ${profile.location}.`,
      actions: [
        { label: 'Formulaire de contact', app: 'contact' },
        { label: 'Envoyer un e-mail', external: 'mailto:' + profile.email }
      ]
    };
  }

  if (has('cv', 'curriculum', 'resume')) {
    return {
      text: 'Le CV complet est disponible dans l’application CV : formation, projets, compétences et langues. Il peut être imprimé ou exporté en PDF depuis la fenêtre.',
      actions: [{ label: 'Ouvrir le CV', app: 'cv' }]
    };
  }

  if (has('competence', 'skill', 'technologie', 'langage', 'stack')) {
    return {
      text: `Développement : ${skills.dev.join(', ')}. Outils et expertise : ${skills.tools.join(', ')}.`,
      actions: [
        { label: 'Fichier compétences', app: 'editor', args: { path: '/home/samuel/Documents/Competences/competences.md' } },
        { label: 'CV', app: 'cv' }
      ]
    };
  }

  if (has('parcours', 'formation', 'etude', 'universite', 'diplome', 'bac')) {
    return {
      text: `Samuel est en ${education[0].year} en ${education[0].title} à ${education[0].place}. Il a auparavant obtenu son ${education[1].title}.`,
      actions: [
        { label: 'Parcours détaillé', app: 'editor', args: { path: '/home/samuel/Documents/Parcours/parcours.md' } }
      ]
    };
  }

  if (has('cyber', 'securite', 'osint', 'pentest', 'hacking')) {
    return {
      text: 'La cybersécurité est au cœur du profil de Samuel : scanners de vulnérabilités (DorkLS, SQLI Scanner), recherche OSINT, analyse d’EternalBlue et pratique de l’environnement Parrot/Kali.',
      actions: [{ label: 'Projets cybersécurité', app: 'projects' }]
    };
  }

  if (has('stage', 'alternance', 'emploi', 'recrut', 'disponible', 'embauche')) {
    return {
      text: `Samuel est ouvert aux stages, alternances et opportunités en développement logiciel ou cybersécurité. ${daysSince(profile.startDate)} jours de pratique, ${stats.projects} projets publics. Le formulaire de contact est le plus direct.`,
      actions: [
        { label: 'Le contacter', app: 'contact' },
        { label: 'CV', app: 'cv' }
      ]
    };
  }

  if (has('qui es', 'qui est samuel', 'presente', 'bio', 'profil')) {
    return {
      text: `${profile.fullName}, ${profile.title.toLowerCase()} — ${profile.subtitle}. ${profile.bio}`,
      actions: [{ label: 'À propos', app: 'about' }]
    };
  }

  if (has('merci', 'thanks')) {
    return { text: 'Avec plaisir 🙂 Bonne visite dans Samuel OS !' };
  }

  if (has('aide', 'help', 'commande', 'terminal', 'fonctionne')) {
    return {
      text: 'Astuce : tout ce bureau est navigable. Double-cliquez sur les icônes, ouvrez le terminal et tapez « help », ou utilisez le menu Applications. Vous pouvez aussi changer de thème dans Paramètres.',
      actions: [
        { label: 'Ouvrir le terminal', app: 'terminal' },
        { label: 'Paramètres', app: 'settings' }
      ]
    };
  }

  return {
    text: `Je ne suis qu’un assistant de démonstration, mais je connais bien le portfolio : essayez « projets », « compétences », « CV », « contact » ou « parcours ».`,
    actions: [
      { label: 'Projets', app: 'projects' },
      { label: 'Contact', app: 'contact' }
    ]
  };
}

export default function Assistant({ win }) {
  const os = useOS();
  const [messages, setMessages] = useState([
    {
      id: 'm0',
      from: 'bot',
      text: 'Bonjour 👋 Je suis l’assistant de Samuel OS. Posez-moi une question sur ses projets, ses compétences, son parcours ou ses coordonnées.',
      actions: SUGGESTIONS.slice(0, 3).map((s) => ({ label: s, prompt: s }))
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
      setTimeout(() => {
        const reply = answer(value, os);
        setTyping(false);
        setMessages((m) => [
          ...m,
          { id: 'm' + ++msgSeq, from: 'bot', text: reply.text, actions: reply.actions }
        ]);
      }, 550 + Math.random() * 400)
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
        <span className="ai-avatar"><Icon name="bot" /></span>
        <div>
          <b>Assistant Samuel</b>
          <span className="ai-online"><i /> en ligne · hors ligne si vous coupez le réseau</span>
        </div>
      </header>

      <div className="ai-messages" ref={endRef}>
        {messages.map((m) => (
          <div className={'ai-msg ' + m.from} key={m.id}>
            {m.from === 'bot' && <span className="ai-mini"><Icon name="bot" /></span>}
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
            <span className="ai-mini"><Icon name="bot" /></span>
            <div className="ai-bubble typing"><i /><i /><i /></div>
          </div>
        )}
      </div>

      <div className="ai-suggestions">
        {SUGGESTIONS.map((s) => (
          <button key={s} className="chip" onClick={() => send(s)}>
            {s}
          </button>
        ))}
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
          placeholder="Écrivez votre message…"
          aria-label="Message"
        />
        <button type="submit" className="btn btn-primary" disabled={!input.trim()}>
          <Icon name="forward" /> Envoyer
        </button>
      </form>
    </div>
  );
}
