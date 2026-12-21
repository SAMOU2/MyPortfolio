import { useSyncExternalStore } from 'react';

/* ==========================================================================
   Langue de l'interface — français (par défaut) ou anglais.
   • Chaque texte français sert de clé : `t('Paramètres')` renvoie « Settings »
     en anglais, et le texte d'origine si la traduction manque.
   • Le choix est mémorisé (localStorage) et partagé par tous les composants.
   ========================================================================== */

const KEY = 'samuel-os:lang';
const subs = new Set();
let current = readLang();

function readLang() {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'fr';
  } catch {
    return 'fr';
  }
}

export function getLang() {
  return current;
}

export function setLang(next) {
  current = next === 'en' ? 'en' : 'fr';
  try {
    localStorage.setItem(KEY, current);
  } catch {
    /* stockage indisponible */
  }
  try {
    document.documentElement.lang = current;
  } catch {
    /* pas de document */
  }
  subs.forEach((fn) => fn());
}

function subscribe(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}

const snapshot = () => current;

/* Lexique anglais. La clé est le texte français tel qu'il apparaît à l'écran. */
const EN = {
  /* --- bureau / panneaux --- */
  Applications: 'Applications',
  Places: 'Places',
  Système: 'System',
  'Menu principal': 'Main menu',
  'Centre de contrôle': 'Control center',
  'Aucune fenêtre ouverte': 'No open window',
  'Espace de travail': 'Workspace',
  'Nouvel espace de travail': 'New workspace',
  'Espace de travail suivant': 'Next workspace',
  Fenêtres: 'Windows',
  Bureau: 'Desktop',
  'Tout réduire': 'Minimize all',
  'Tout afficher': 'Show all',
  'Fermer toutes les fenêtres': 'Close all windows',
  'Changer de fond…': 'Change wallpaper…',
  'Ouvrir un terminal': 'Open a terminal',
  'Terminal ici': 'Terminal here',
  'Nouveau dossier': 'New folder',
  'Nouveau fichier': 'New file',
  'Coller': 'Paste',
  'Actualiser': 'Refresh',
  'Retour au bureau': 'Back to desktop',
  Oui: 'Yes',
  Non: 'No',
  Annuler: 'Cancel',
  Fermer: 'Close',
  Ouvrir: 'Open',
  Enregistrer: 'Save',
  Supprimer: 'Delete',
  Restaurer: 'Restore',
  'Supprimer définitivement': 'Delete permanently',
  'Vider la corbeille': 'Empty trash',
  'Déplacer vers la corbeille': 'Move to trash',
  'Élément restauré': 'Item restored',
  'Restauration impossible': 'Restore failed',
  'Corbeille vidée': 'Trash emptied',

  /* --- icônes et applications --- */
  'Dossier personnel': 'Home folder',
  Ordinateur: 'Computer',
  Projets: 'Projects',
  Navigateur: 'Browser',
  Terminal: 'Terminal',
  Contact: 'Contact',
  Réseau: 'Network',
  Corbeille: 'Trash',
  Fichiers: 'Files',
  CV: 'CV',
  'Éditeur de texte': 'Text editor',
  'Visionneuse d’images': 'Image viewer',
  'Assistant Samuel': 'Samuel assistant',
  'Moniteur système': 'System monitor',
  Paramètres: 'Settings',
  'À propos': 'About',
  'Lecteur multimédia': 'Media player',
  Accueil: 'Home',
  Accessoires: 'Accessories',
  Portfolio: 'Portfolio',

  /* --- connexion / démarrage --- */
  Prénom: 'First name',
  'Se connecter': 'Log in',
  'Votre prénom': 'Your first name',
  'Appuyer sur Entrée pour continuer': 'Press Enter to continue',
  'Verrouiller': 'Lock',
  'Verrouiller la session': 'Lock session',
  'Éteindre': 'Shut down',
  'Redémarrer': 'Restart',
  'Session': 'Session',
  'Mot de passe': 'Password',

  /* --- fichiers --- */
  'Dossier parent': 'Parent folder',
  'Afficher les fichiers cachés': 'Show hidden files',
  'Importer une image, un son ou une vidéo': 'Import an image, sound or video',
  'Importer un média': 'Import media',
  'Rechercher dans ce dossier…': 'Search this folder…',
  'Ce dossier est vide': 'This folder is empty',
  'La corbeille est vide': 'Trash is empty',
  Images: 'Images',
  Musique: 'Music',
  Vidéos: 'Videos',
  Documents: 'Documents',
  Téléchargements: 'Downloads',
  'Système de fichiers': 'File system',
  Périphériques: 'Devices',
  dossiers: 'folders',
  fichiers: 'files',
  dossier: 'folder',
  fichier: 'file',
  'Nom copié': 'Name copied',
  Propriétés: 'Properties',
  'Copier le nom': 'Copy name',

  /* --- navigateur --- */
  'Rechercher sur le Web ou saisir une adresse…': 'Search the web or type an address…',
  'Adresse ou recherche web': 'Address or web search',
  'Les pages s’ouvrent dans un véritable onglet du navigateur : les sites réels refusent l’affichage dans un cadre. Rien n’est simulé ici — adresses et recherches sont réelles.':
    'Pages open in a real browser tab: live sites refuse to be framed. Nothing is simulated here — addresses and searches are real.',
  'Portfolio': 'Portfolio',
  'CV (PDF)': 'CV (PDF)',
  'Ouvrir': 'Open',

  /* --- projets --- */
  'Rechercher un projet…': 'Search a project…',
  'Retirer': 'Remove',
  'Ajouter un projet': 'Add a project',
  'Tous': 'All',
  'Fiche': 'Sheet',
  'Voir le site': 'Visit site',
  'Toutes les catégories': 'All categories',

  /* --- contact --- */
  'Votre nom': 'Your name',
  'Votre e-mail': 'Your email',
  'Votre message': 'Your message',
  'Envoyer': 'Send',
  'Envoyé': 'Sent',
  Nom: 'Name',
  'E-mail': 'Email',
  Message: 'Message',
  'Message envoyé': 'Message sent',

  /* --- assistant --- */
  'Posez votre question…': 'Ask your question…',
  Envoyer2: 'Send',
  'Effacer la conversation': 'Clear conversation',
  'Assistant': 'Assistant',

  /* --- paramètres --- */
  Apparence: 'Appearance',
  'Fond d’écran': 'Wallpaper',
  Thème: 'Theme',
  'Thème global': 'Global theme',
  Son: 'Sound',
  'Langue': 'Language',
  'Langue de l’interface': 'Interface language',
  'Français': 'French',
  'English': 'English',
  'Réinitialiser': 'Reset',
  'Importer un fond': 'Import a wallpaper',
  'Fonds restaurés': 'Wallpapers restored',
  'Bureau et barres': 'Desktop and panels',
  'Les thèmes changent couleurs, accent et typographie de tout le bureau.':
    'Themes change the colours, accent and typography of the whole desktop.',

  /* --- moniteur / réseau / à propos --- */
  'Charge CPU': 'CPU load',
  Mémoire: 'Memory',
  Disque: 'Disk',
  Processeur: 'Processor',
  'Noyau': 'Kernel',
  'Noyau Linux': 'Linux kernel',
  'Hôte': 'Host',
  'Serveur (hôte)': 'Server (host)',
  'Votre machine (visiteur)': 'Your machine (visitor)',
  'Utilisateur': 'User',
  'Navigateur web': 'Web browser',
  'Écran': 'Screen',
  'Cœurs logiques': 'Logical cores',
  'Fuseau': 'Time zone',
  'Langues': 'Languages',
  'Interfaces': 'Interfaces',
  'Services': 'Services',
  'Tester les connexions': 'Test connections',
  'Hors ligne': 'Offline',

  /* --- compléments --- */
  'Accès rapide': 'Quick access',
  'Actualiser le bureau': 'Refresh desktop',
  'Afficher le bureau': 'Show desktop',
  'Bienvenue dans mon portfolio': 'Welcome to my portfolio',
  'Choisissez la langue de tout le bureau : menus, applications et messages.':
    'Choose the language of the whole desktop: menus, applications and messages.',
  'Déverrouiller': 'Unlock',
  'Entrer': 'Enter',
  'Envoyer un message': 'Send a message',
  'Fond d’écran et apparence…': 'Wallpaper and appearance…',
  'Ouverture de la session…': 'Opening the session…',
  'Ouvrir les fichiers': 'Open files',
  'Ouvrir un terminal ici': 'Open a terminal here',
  'Panneau': 'Panel',
  'Quel est votre nom ?': 'What is your name?',
  'Rechercher un projet': 'Search a project',
  'Rechercher une application…': 'Search an application…',
  'Session verrouillée': 'Session locked',
  'Volume': 'Volume',
  'double-clic pour ouvrir': 'double-click to open',
  'À propos de Samou Megharba': 'About Samou Megharba',
  'Écrivez votre message…': 'Type your message…',
  'Rechercher un projet…': 'Search a project…',
  'Votre prénom': 'Your first name',
  'Envoyer un message': 'Send a message',
  'Calendrier': 'Calendar',
  'Notifications': 'Notifications',

  /* --- divers --- */
  'Rechercher': 'Search',
  'Précédent': 'Back',
  'Suivant': 'Next',
  'Réduire': 'Minimize',
  'Agrandir': 'Maximize',
  'Fermer la fenêtre': 'Close window',
  'Notifications': 'Notifications',
  'Calendrier': 'Calendar',
  'Heure': 'Time',
  'Date': 'Date'
};

/* Les libellés déjà identiques en anglais n'ont pas besoin d'entrée : la
   fonction renvoie le texte français tel quel. */
export function translate(lang, text, vars) {
  let out = lang === 'en' ? EN[text] || text : text;
  if (vars) {
    Object.keys(vars).forEach((k) => {
      out = out.split('{' + k + '}').join(String(vars[k]));
    });
  }
  return out;
}

export function useLang() {
  const lang = useSyncExternalStore(subscribe, snapshot, snapshot);
  return { lang, setLang, t: (text, vars) => translate(lang, text, vars) };
}

/* hors composant (assistant, calculs) */
export function t(text, vars) {
  return translate(current, text, vars);
}

/* --- navigateur : résultats de recherche dans la fenêtre --- */
EN['Rechercher'] = 'Search';
EN['Recherche de « {q} »…'] = 'Searching for “{q}”…';
EN['{n} résultats pour « {q} »'] = '{n} results for “{q}”';
EN['Aucun résultat pour « {q} ».'] = 'No result for “{q}”.';
EN['via {s}'] = 'via {s}';
EN['Le moteur n’a renvoyé de résultat.'] = 'The search engine returned no result.';
EN['Moteur de recherche injoignable.'] = 'Search engine unreachable.';
EN['Notifications (ne pas déranger)'] = 'Notifications (do not disturb)';
EN['Moteurs essayés : {list}'] = 'Engines tried: {list}';
EN['Raccourcis'] = 'Shortcuts';
EN['Réessayer'] = 'Try again';
EN['Résultats affichés ici, sans ouvrir d’onglet — un clic ouvre la page réelle.'] =
  'Results shown here, no tab opened — a click opens the real page.';

/* --- barre du haut : luminosité --- */
EN['Luminosité'] = 'Brightness';
EN['Veilleuse'] = 'Night light';
EN['Activée'] = 'On';
EN['Désactivée'] = 'Off';
EN['secteur'] = 'AC';

/* --- animations des fenêtres (« génie ») --- */
EN['Animations'] = 'Animations';
EN['Réduction animée : la fenêtre entière rétrécit vers son bouton de la barre inférieure, avec un léger fondu, puis revient en place à la restauration.'] =
  'Animated minimise: the whole window shrinks toward its bottom-bar button with a light fade, then returns to its place when restored.';
EN['Réduction et restauration'] = 'Minimise and restore';
EN['Réduction animée'] = 'Animated minimise';
EN['Réduire une fenêtre la fait rétrécir vers son bouton de la barre inférieure, sans jamais la découper ; la restaurer rejoue l’inverse.'] =
  'Minimising a window shrinks it toward its bottom-bar button, never clipping it; restoring plays it backwards.';
EN['Durée'] = 'Duration';
EN['Temps de la réduction et de la restauration.'] = 'Time taken by the minimise and the restore.';
EN['Fermeture'] = 'Close';
EN['Fermeture animée'] = 'Animated close';
EN['La fenêtre s’effondre vers un bord de l’écran quand on la ferme.'] =
  'The window collapses toward a screen edge when closed.';
EN['Direction de fermeture'] = 'Close direction';
EN['Bord vers lequel la fenêtre s’effondre.'] = 'Edge the window collapses toward.';
EN['Haut'] = 'Up';
EN['Bas'] = 'Down';
EN['Gauche'] = 'Left';
EN['Droite'] = 'Right';
EN['Mouvement réduit'] = 'Reduced motion';
EN['Si le système demande moins de mouvement (prefers-reduced-motion), ou si les animations sont coupées dans « Bureau », les fenêtres se réduisent instantanément.'] =
  'If the system asks for less motion (prefers-reduced-motion), or animations are turned off in “Desktop”, windows minimise instantly.';

/* --- fenêtre « Bienvenue » : tout est traduit, y compris les tuiles --- */
EN['Bonjour'] = 'Hello';
EN['Ouvrir le terminal'] = 'Open the terminal';
EN['Étudiant en génie logiciel'] = 'Software engineering student';
EN['Cybersécurité'] = 'Cybersecurity';
EN['Blockchain'] = 'Blockchain';
EN['OSINT'] = 'OSINT';
EN['Je construis mes propres outils pour relier la théorie à la pratique de la sécurité — Red et Blue Teaming.'] =
  'I build my own tools to connect the theory with the practice of security — Red and Blue Teaming.';
EN['Formulaire'] = 'Form';

/* --- certifications (fenêtre Projets) --- */
EN['Certifications'] = 'Certifications';
EN['Importer'] = 'Import';
EN['Import…'] = 'Importing…';
EN['Lecture des certificats enregistrés…'] = 'Reading saved certificates…';
EN['Certificats indisponibles : {e}'] = 'Certificates unavailable: {e}';
EN['{n} certificat enregistré sur le serveur — conservé d’une visite à l’autre.'] =
  '{n} certificate saved on the server — kept between visits.';
EN['{n} certificats enregistrés sur le serveur — conservés d’une visite à l’autre.'] =
  '{n} certificates saved on the server — kept between visits.';
EN['Aucun certificat pour l’instant. « Importer » accepte un PDF ou une image (PNG, JPEG, WebP, 25 Mo maximum) : le fichier est écrit sur le serveur et reste là au rechargement.'] =
  'No certificate yet. “Import” accepts a PDF or an image (PNG, JPEG, WebP, 25 MB maximum): the file is written on the server and stays there after a reload.';
EN['Supprimer ce certificat'] = 'Delete this certificate';
EN['Nouvel onglet'] = 'New tab';
EN['Certificat enregistré'] = 'Certificate saved';
EN['{n} fichier écrit sur le serveur.'] = '{n} file written on the server.';
EN['Import impossible'] = 'Import failed';
EN['Supprimer « {t} » ? Le fichier sera effacé du serveur.'] =
  'Delete “{t}”? The file will be erased from the server.';
EN['Certificat supprimé'] = 'Certificate deleted';
EN['{t} a été effacé du serveur.'] = '{t} has been erased from the server.';
EN['Suppression impossible'] = 'Delete failed';

EN['Aucun fichier sélectionné.'] = 'No file selected.';

/* --- assistant : toutes les phrases calculées, dans les deux langues ------ */
EN['données réelles · mesures live'] = 'real data · live readings';
EN['Bonjour 👋 Je suis l’assistant de Samou Megharba. Mes réponses sont calculées à partir des données réelles du portfolio, des mesures du serveur et des informations de votre navigateur. Posez votre question.'] =
  'Hello 👋 I am Samou Megharba’s assistant. My answers are computed from the real data of the portfolio, from the server measurements and from information about your browser. Ask your question.';
EN['Bonjour {name} 👋 Je peux vous parler des projets de Samou, de ses compétences, de son parcours, de ses coordonnées, ou vous donner les mesures réelles de la machine et de votre propre appareil.'] =
  'Hello {name} 👋 I can tell you about Samou’s projects, his skills, his background, his contact details, or give you the real measurements of the machine and of your own device.';
EN['Avec plaisir. Une autre question sur le portfolio, son parcours ou ses projets ?'] =
  'You’re welcome. Any other question about the portfolio, his background or his projects?';
EN['Il est {time} le {date} — heure de votre appareil.'] = 'It is {time} on {date} — your device’s time.';
EN['J’ouvre {app}.'] = 'Opening {app}.';
EN['Les mesures du serveur ne répondent pas pour l’instant : l’API /api/system est injoignable depuis ce navigateur, donc je n’affiche aucun chiffre plutôt que d’en inventer un.'] =
  'The server measurements are not answering right now: /api/system is unreachable from this browser, so I show no figure rather than invent one.';
EN['Mémoire : {used} utilisés sur {total} ({p} %)'] = 'Memory: {used} used out of {total} ({p} %)';
EN['Processeur : {model} · {cores} cœurs · charge {load}'] = 'CPU: {model} · {cores} cores · load {load}';
EN['Disque : {used} sur {total} ({p} %)'] = 'Disk: {used} out of {total} ({p} %)';
EN['Serveur : {distro} · noyau {kernel} · allumé depuis {uptime}'] =
  'Server: {distro} · kernel {kernel} · up for {uptime}';
EN['Machines mesurées : {distro}, {cores} cœurs, {total} de mémoire.'] =
  'Measured machine: {distro}, {cores} cores, {total} of memory.';
EN['Vous êtes connecté sous le nom « {name} ». Votre appareil : {device}. Ces valeurs sont lues directement dans votre navigateur, pas sur le serveur.'] =
  'You are signed in as “{name}”. Your device: {device}. These values are read straight from your browser, not from the server.';
EN['écran {w}×{h}'] = 'screen {w}×{h}';
EN['{n} cœurs'] = '{n} cores';
EN['informations indisponibles dans ce navigateur'] = 'information unavailable in this browser';
EN['Vous pouvez joindre Samou par e-mail à {mail}, par téléphone au {phone}. Il est à {city}. GitHub : {github}, LinkedIn : samou-megharba.'] =
  'You can reach Samou by email at {mail}, by phone at {phone}. He is in {city}. GitHub: {github}, LinkedIn: samou-megharba.';
EN['{name} — {cat}, {stack}. {desc} Version {version}, avancement {progress} %.'] =
  '{name} — {cat}, {stack}. {desc} Version {version}, progress {progress} %.';
EN['Projets en {tech} : {list}.'] = 'Projects using {tech}: {list}.';
EN['Développement : {dev}. Outils : {tools}. Il travaille aussi sur la sécurité offensive et défensive (OSINT, analyse réseau, smart contracts Solidity).'] =
  'Development: {dev}. Tools: {tools}. He also works on offensive and defensive security (OSINT, network analysis, Solidity smart contracts).';
EN['{name} est {title} — {subtitle}. Parcours : {rows}. Cela fait {days} jours depuis le début de ses études supérieures.'] =
  '{name} is a {title} — {subtitle}. Background: {rows}. That is {days} days since he started higher education.';
EN['Langues : {list}.'] = 'Languages: {list}.';
EN['{name} — {title}, {subtitle}. {bio}'] = '{name} — {title}, {subtitle}. {bio}';
EN['Ce portfolio présente {n} projets : {list}.'] = 'This portfolio presents {n} projects: {list}.';
EN['Je n’ai pas de réponse exacte à « {q} ». Je réponds uniquement à partir des données réelles du site : projets, compétences, parcours, coordonnées, mesures du serveur et informations de votre navigateur.'] =
  'I have no exact answer to “{q}”. I only answer from the real data of the site: projects, skills, background, contact details, server measurements and information about your browser.';
EN['Je n’ai pas pu répondre : {msg}'] = 'I could not answer: {msg}';
/* libellés et questions proposées par l’assistant */
EN['Ses projets'] = 'His projects';
EN['Ses compétences'] = 'His skills';
EN['Le contacter'] = 'Contact him';
EN['Quelles sont ses compétences ?'] = 'What are his skills?';
EN['Voir le réseau'] = 'See the network';
EN['Tous les projets'] = 'All projects';
EN['Son CV'] = 'His CV';
EN['Ses certifications'] = 'His certifications';
EN['Formulaire de contact'] = 'Contact form';
EN['Écrire un e-mail'] = 'Write an email';
EN['Site du projet'] = 'Project site';
EN['Dépôt GitHub'] = 'GitHub repository';
EN['Fiche {name}'] = '{name} details';
/* données reprises dans les réponses */
EN['Langue maternelle'] = 'Native language';
EN['Courant'] = 'Fluent';
EN['Professionnel'] = 'Professional';
EN['Arabe'] = 'Arabic';
EN['Kabyle'] = 'Kabyle';
EN['Anglais'] = 'English';

export const LANGUAGES = [
  { id: 'fr', label: 'Français', flag: 'FR' },
  { id: 'en', label: 'English', flag: 'EN' }
];
