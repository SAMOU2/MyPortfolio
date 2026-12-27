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

/* --- interface : reste des applications et composants --------------- */
EN['Fermer'] = 'Close';
EN['Corbeille'] = 'Trash';
EN['État du système : mémoire, charge et uptime (graphe)'] = 'System state: memory, load and uptime (graph)';
EN['Date, heure et calendrier'] = 'Date, time and calendar';
EN['Tout effacer'] = 'Clear all';
EN['Aucune notification.'] = 'No notification.';
EN['Hôtes joignables'] = 'Reachable hosts';
EN['Ouvrir Réseau'] = 'Open Network';
EN['Écouter le volume'] = 'Listen to the volume';
EN['S’applique réellement aux médias lus dans le bureau (Lecteur multimédia).'] = 'Really applies to media played in the desktop (Media player).';
EN['Ne pas déranger'] = 'Do not disturb';
EN['Profil d’alimentation'] = 'Power profile';
EN['Plus de réglages'] = 'More settings';
EN['Espaces de travail'] = 'Workspaces';
EN['Toutes les commandes du panneau'] = 'All panel commands';
EN['Ouvrir le détail du réseau'] = 'Open the network details';
EN['État réel du Bluetooth'] = 'Real Bluetooth state';
EN['Ouvrir le moniteur système'] = 'Open the system monitor';
EN['Ouvrir les paramètres'] = 'Open the settings';
EN['Écouter le volume actuel'] = 'Listen to the current volume';
EN['Rythme des relevés du moniteur'] = 'Monitor reading interval';
EN['Système arrêté'] = 'System halted';
EN['Merci de votre visite. Il est maintenant possible de fermer cet onglet.'] = 'Thanks for visiting. You can close this tab now.';
EN['Cliquez n’importe où pour réveiller la session.'] = 'Click anywhere to wake the session.';
EN['Chargement'] = 'Loading';
EN['Assistant Samuel — posez votre question'] = 'Samuel assistant — ask your question';
EN['Ouvrir l’assistant'] = 'Open the assistant';
EN['Démarrage du système'] = 'System boot';
EN['+ Nouvel événement'] = '+ New event';
EN['Aucun événement.'] = 'No event.';
EN['Mois précédent'] = 'Previous month';
EN['Mois suivant'] = 'Next month';
EN['Aujourd’hui'] = 'Today';
EN['Supprimer'] = 'Delete';
EN['Titre de l’événement'] = 'Event title';
EN['Icônes du bureau'] = 'Desktop icons';
EN['Répartition des technologies'] = 'Technology breakdown';
EN['Rejouer le démarrage'] = 'Replay the boot';
EN['Informations système'] = 'System information';
EN['Photo de Samou Megharba'] = 'Photo of Samou Megharba';
EN['Ouvrir dans un onglet'] = 'Open in a tab';
EN['Me contacter'] = 'Contact me';
EN['Le CV ne s’affiche pas ?'] = 'The CV does not show?';
EN['Ouvrez le PDF'] = 'Open the PDF';
EN['CV de MEGHARBA SAMOU'] = 'MEGHARBA SAMOU’s CV';
EN['Photo de profil · Samuel'] = 'Profile photo · Samuel';
EN['Modifications non enregistrées'] = 'Unsaved changes';
EN['Restons en contact'] = 'Let’s stay in touch';
EN['Une question, une idée de projet ou une opportunité ? Écrivez-moi : je réponds rapidement.'] = 'A question, a project idea or an opportunity? Write to me: I answer quickly.';
EN['Entretien à distance'] = 'Remote interview';
EN['Disponible pour des échanges en visioconférence via Google Meet.'] = 'Available for video calls through Google Meet.';
EN['Rejoindre le salon'] = 'Join the meeting';
EN['Nouveau message'] = 'New message';
EN['Le message a été transmis au service de Samou Megharba.'] = 'The message was sent to Samou Megharba’s service.';
EN['Ou par e-mail'] = 'Or by email';
EN['vous@exemple.com'] = 'you@example.com';
EN['Essayez Documents → Projets.'] = 'Try Documents → Projects.';
EN['Déposez pour importer'] = 'Drop to import';
EN['Restaurer la sélection'] = 'Restore selection';
EN['Chargement de la médiathèque…'] = 'Loading the media library…';
EN['Lecture impossible dans ce navigateur'] = 'Playback not possible in this browser';
EN['Import en cours…'] = 'Importing…';
EN['Vos imports apparaîtront ici.'] = 'Your imports will appear here.';
EN['Service de mesure indisponible'] = 'Measurement service unavailable';
EN['pour obtenir les informations de la machine.'] = 'to get the machine information.';
EN['Adresse MAC'] = 'MAC address';
EN['Mesuré à'] = 'Measured at';
EN['État mesuré'] = 'Measured state';
EN['Interface réseau'] = 'Network interface';
EN['Résolveurs DNS'] = 'DNS resolvers';
EN['Latence moyenne'] = 'Average latency';
EN['Me joindre'] = 'Contact me';
EN['Terminal réseau (ip, ping, nmap)'] = 'Network terminal (ip, ping, nmap)';
EN['Logiciels & projets majeurs'] = 'Software & major projects';
EN['Détails & journal'] = 'Details & log';
EN['Aucun projet ne correspond à cette recherche.'] = 'No project matches this search.';
EN['Nom du projet *'] = 'Project name *';
EN['Technologies (séparées par des virgules)'] = 'Technologies (comma separated)';
EN['Description courte *'] = 'Short description *';
EN['Fonctionnalités (une par ligne)'] = 'Features (one per line)';
EN['Site (URL)'] = 'Site (URL)';
EN['Dépôt GitHub (URL)'] = 'GitHub repository (URL)';
EN['Ajouter le projet'] = 'Add the project';
EN['Ajouter un projet à la collection'] = 'Add a project to the collection';
EN['Modifier'] = 'Edit';
EN['Modifier ce projet'] = 'Edit this project';
EN['Modifier le projet'] = 'Edit project';
EN['Enregistrer les modifications'] = 'Save changes';
EN['Projet modifié'] = 'Project updated';
EN['{name} a été mis à jour.'] = '{name} has been updated.';
EN['Retirer ce projet de la collection'] = 'Remove this project from the collection';
EN['Nouveau projet'] = 'New project';
EN['Ex. Scanner de ports'] = 'E.g. Port scanner';
EN['Ce que fait le projet, en une phrase'] = 'What the project does, in one sentence';
EN['Contexte, architecture, résultats…'] = 'Context, architecture, results…';
EN['Choisissez l’apparence du bureau. Le thème s’applique immédiatement.'] = 'Choose the desktop appearance. The theme applies immediately.';
EN['Couleurs d’accent'] = 'Accent colours';
EN['Accent principal'] = 'Main accent';
EN['Accent secondaire'] = 'Secondary accent';
EN['Sélectionnez un fond pour le bureau, ou importez votre propre image.'] = 'Pick a wallpaper for the desktop, or import your own image.';
EN['Image ou vidéo (MP4, WebM) — votre fond est conservé et rangé dans vos médias.'] = 'Image or video (MP4, WebM) — your wallpaper is kept and filed in your media.';
EN['Un fond importé s’applique tout de suite ; ce bouton remet celui d’avant.'] = 'An imported wallpaper applies right away; this button puts the previous one back.';
EN['Plus aucun fond d’écran. Importez une image ou restaurez les fonds intégrés.'] = 'No wallpaper left. Import an image or restore the built-in ones.';
EN['Restaurer les fonds supprimés'] = 'Restore deleted wallpapers';
EN['Comportement de la session.'] = 'Session behaviour.';
EN['Afficher les raccourcis sur le fond d’écran'] = 'Show the shortcuts on the wallpaper';
EN['Transitions des fenêtres et effets visuels'] = 'Window transitions and visual effects';
EN['Effet de flou'] = 'Blur effect';
EN['Transparence floutée des panneaux et fenêtres'] = 'Blurred transparency of panels and windows';
EN['Horloge 24 heures'] = '24-hour clock';
EN['Format de l’heure dans la barre supérieure'] = 'Time format in the top bar';
EN['Restaure tous les réglages par défaut de la session.'] = 'Restores every default setting of the session.';
EN['Tout réinitialiser'] = 'Reset everything';
EN['Informations sur la session et sur ce portfolio.'] = 'Information about the session and this portfolio.';
EN['Ouvrir « À propos de Samou Megharba »'] = 'Open “About Samou Megharba”';
EN['Années d’étude'] = 'Years of study';
EN['Jours d’expérience'] = 'Days of experience';
EN['Ressources mesurées'] = 'Measured resources';
EN['Technologies utilisées'] = 'Technologies used';
EN['Node du serveur'] = 'Server node';
EN['Uptime serveur'] = 'Server uptime';
EN['Messages reçus'] = 'Messages received';
EN['Actualiser les mesures'] = 'Refresh the measurements';
EN['Mémoire (navigateur)'] = 'Memory (browser)';
EN['Fuseau horaire'] = 'Time zone';
EN['État de la session'] = 'Session state';
EN['Mesures système'] = 'System measurements';
EN['API du portfolio'] = 'Portfolio API';
EN['Connexions sortantes'] = 'Outgoing connections';
EN['Commande du terminal'] = 'Terminal command';

EN['Logiciels & projets majeurs'] = 'Software & major projects';
EN['Détails & journal'] = 'Details & log';

/* --- contenus éditoriaux : profil, projets, parcours --------------------- */
EN['Développement'] = 'Development';
EN['Application complète de gestion de bibliothèque avec carte numérique adhérent, détection automatique de vol et pénalités.'] = 'Complete library management application with a digital member card, automatic theft detection and penalties.';
EN['Système complet d’automatisation des flux documentaires : gestion du catalogue, suivi des emprunts et des membres avec une architecture MVC garantissant la sécurité et l’intégrité des données sous Oracle SQL. Une carte numérique adhérent et un module de détection des vols avec calcul automatique des pénalités complètent l’ensemble.'] = 'A complete document-flow automation system: catalogue management, loan and member tracking with an MVC architecture that guarantees data security and integrity on Oracle SQL. A digital member card and a theft-detection module with automatic penalty calculation complete the set.';
EN['Catalogue complet des ouvrages et des adhérents'] = 'Full catalogue of books and members';
EN['Carte numérique adhérent'] = 'Digital member card';
EN['Détection automatique des vols et pénalités'] = 'Automatic theft detection and penalties';
EN['Base Oracle SQL distante'] = 'Remote Oracle SQL database';
EN['Architecture MVC'] = 'MVC architecture';
EN['Cybersécurité'] = 'Cybersecurity';
EN['Scanner automatisé haute performance identifiant des vulnérabilités web via les moteurs de recherche.'] = 'High-performance automated scanner identifying web vulnerabilities through search engines.';
EN['Scanner automatisé haute performance utilisant le multithreading pour identifier des vulnérabilités web à partir de moteurs de recherche. Architecture multithread fluide traitant plus de 50 000 requêtes, listes noires de domaines, tableau de bord en temps réel et export des résultats. Un module de station satellite virtuelle détecte et collecte du renseignement sur les zones touchées par une menace.'] = 'High-performance automated scanner using multithreading to identify web vulnerabilities from search engines. A fluid multithreaded architecture handling over 50,000 requests, domain blacklists, a real-time dashboard and result export. A virtual satellite-station module detects and collects intelligence on areas hit by a threat.';
EN['Architecture multithread fluide'] = 'Fluid multithreaded architecture';
EN['Plus de 50 000 requêtes traitées'] = 'Over 50,000 requests processed';
EN['Listes noires de domaines'] = 'Domain blacklists';
EN['Tableau de bord en temps réel'] = 'Real-time dashboard';
EN['Station satellite virtuelle (OSINT)'] = 'Virtual satellite station (OSINT)';
EN['Export des résultats'] = 'Result export';
EN['L’outil ultime pour détecter et exploiter les vulnérabilités SQL injection. Multi-threadé, contournement WAF, live log.'] = 'The ultimate tool to detect and exploit SQL injection vulnerabilities. Multi-threaded, WAF bypass, live log.';
EN['Outil de détection et d’exploitation des vulnérabilités SQL injection : scan multi-threadé, gestion SSL avancée, obfuscation de payloads pour contourner les WAF, live log intégré et export des résultats. La version 2.0.0 apporte un moteur de payloads plus large et un meilleur taux de détection.'] = 'Detection and exploitation tool for SQL injection vulnerabilities: multi-threaded scanning, advanced SSL handling, payload obfuscation to bypass WAFs, built-in live log and result export. Version 2.0.0 brings a wider payload engine and a better detection rate.';
EN['Moteur multi-threadé'] = 'Multi-threaded engine';
EN['Contournement de WAF par obfuscation'] = 'WAF bypass through obfuscation';
EN['Gestion SSL avancée'] = 'Advanced SSL handling';
EN['Journalisation en temps réel'] = 'Real-time logging';
EN['Export PDF / JSON'] = 'PDF / JSON export';
EN['Intelligence artificielle'] = 'Artificial intelligence';
EN['Gestion de stock pour supermarchés avec assistant DeepSeek : dialoguez avec votre stock et anticipez les ruptures.'] = 'Stock management for supermarkets with a DeepSeek assistant: talk with your stock and anticipate shortages.';
EN['Gestion de stock intelligente pour supermarchés propulsée par DeepSeek. Dialoguez en langage naturel avec votre stock, anticipez les ruptures, analysez les ventes et détectez les produits en fin de vie. Authentification à deux niveaux (Admin / Employé) et base de données distante MySQL hébergée sur Aiven. Projet mené en tant que chef d’équipe d’un groupe de 5 personnes, avec des algorithmes optimisés et une assistance IA intégrée.'] = 'Smart stock management for supermarkets powered by DeepSeek. Talk to your stock in natural language, anticipate shortages, analyse sales and spot end-of-life products. Two-level authentication (Admin / Employee) and a remote MySQL database hosted on Aiven. Project led as team leader of a group of 5, with optimised algorithms and built-in AI assistance.';
EN['Chef d’équipe d’un groupe de 5 personnes'] = 'Team leader of a group of 5';
EN['Assistant IA en langage naturel'] = 'Natural-language AI assistant';
EN['Prévision des ruptures de stock'] = 'Stock-shortage forecasting';
EN['Analyse des ventes et produits dormants'] = 'Sales and dormant-product analysis';
EN['Double authentification Admin / Employé'] = 'Admin / Employee two-factor sign-in';
EN['Base MySQL distante (Aiven)'] = 'Remote MySQL database (Aiven)';
EN['Analyse approfondie de l’exploit EternalBlue sur réseaux locaux et rédaction de rapports de sécurisation.'] = 'In-depth analysis of the EternalBlue exploit on local networks and writing of hardening reports.';
EN['Analyse approfondie de l’exploit EternalBlue sur des réseaux locaux. Simulation d’attaques en environnement contrôlé, étude des variantes modernes du SMBv1 et rédaction de rapports de sécurisation contre les ransomwares.'] = 'In-depth analysis of the EternalBlue exploit on local networks. Attack simulation in a controlled environment, study of modern SMBv1 variants and writing of hardening reports against ransomware.';
EN['Étude du protocole SMBv1'] = 'Study of the SMBv1 protocol';
EN['Simulation en laboratoire isolé'] = 'Simulation in an isolated lab';
EN['Détection des variantes modernes'] = 'Detection of modern variants';
EN['Rapports de sécurisation'] = 'Hardening reports';
EN['Compilateur'] = 'Compiler';
EN['Compilateur minimaliste pour PHP : tokenisation en temps réel, validation de la grammaire et détection d’erreurs instantanée.'] = 'Minimalist PHP compiler: real-time tokenisation, grammar validation and instant error detection.';
EN['Compilateur minimaliste pour PHP : tokenisation en temps réel, validation de la grammaire, détection d’erreurs instantanée, table des tokens et statistiques de code (lignes, commentaires, fonctions, classes). Interface moderne avec documentation intégrée, mode plein écran et gestion de projets (ouverture de dossiers entiers).'] = 'Minimalist PHP compiler: real-time tokenisation, grammar validation, instant error detection, token table and code statistics (lines, comments, functions, classes). Modern interface with built-in documentation, full-screen mode and project handling (opening whole folders).';
EN['Analyse lexicale et syntaxique'] = 'Lexical and syntax analysis';
EN['Tokenisation en temps réel'] = 'Real-time tokenisation';
EN['Table des tokens et statistiques'] = 'Token table and statistics';
EN['Documentation intégrée'] = 'Built-in documentation';
EN['Gestion de projets entiers'] = 'Whole-project handling';
EN['Données'] = 'Data';
EN['Simulation épidémiologique en C avec arbres binaires de recherche, agrégation par pays et par tranche d’âge.'] = 'Epidemiological simulation in C with binary search trees, aggregation by country and by age group.';
EN['Simulation épidémiologique en langage C générant aléatoirement des patients (nom, prénom, âge, résultat) pour 10 pays. Organisation par pays, tri global par âge et construction d’un arbre binaire de recherche (ABR) indexé par l’âge pour des analyses rapides. Les pourcentages de décès et de guérison par tranche d’âge sont calculés via des parcours de l’ABR, et l’arbre est exporté dans un fichier texte. Le projet comprend aussi des programmes bas niveau écrits en assembleur (Emu8086).'] = 'Epidemiological simulation in C randomly generating patients (name, surname, age, result) for 10 countries. Grouping by country, global sorting by age and building of a binary search tree (BST) indexed by age for fast analyses. Death and recovery percentages per age group are computed through BST traversals, and the tree is exported to a text file. The project also includes low-level programs written in assembly (Emu8086).';
EN['Programmes bas niveau en Emu8086'] = 'Low-level programs in Emu8086';
EN['Génération aléatoire de patients sur 10 pays'] = 'Random generation of patients across 10 countries';
EN['Organisation et tri par âge'] = 'Grouping and sorting by age';
EN['Arbre binaire de recherche indexé'] = 'Indexed binary search tree';
EN['Pourcentages par tranche d’âge'] = 'Percentages per age group';
EN['Export de l’arbre en fichier texte'] = 'Tree export to a text file';
EN['IA & Cybersécurité'] = 'AI & Cybersecurity';
EN['Détection d’attaques réseau jamais vues à l’entraînement par un Transformer bi-modal (trafic + journaux système).'] = 'Detection of network attacks never seen during training by a bi-modal Transformer (traffic + system logs).';
EN['Détection d’attaques réseau jamais vues pendant l’entraînement sur le jeu CICIDS2017, avec un encodeur Transformer à deux modalités (trafic réseau et journaux système) comparé à neuf méthodes de détection. Résultats mesurés : 93,12 % de rappel pour 9,03 % de fausses alertes, soit 5 117 attaques détectées sur 5 495. Une interface Streamlit permet de rejouer des lots de trafic.'] = 'Detection of network attacks never seen during training on the CICIDS2017 dataset, with a Transformer encoder over two modalities (network traffic and system logs) compared with nine detection methods. Measured results: 93.12 % recall for 9.03 % false alerts, i.e. 5,117 attacks detected out of 5,495. A Streamlit interface can replay batches of traffic.';
EN['Encodeur Transformer bi-modal (trafic + journaux)'] = 'Bi-modal Transformer encoder (traffic + logs)';
EN['Détection zero-day : classes absentes de l’entraînement'] = 'Zero-day detection: classes absent from training';
EN['Comparaison avec neuf méthodes de détection'] = 'Comparison with nine detection methods';
EN['93,12 % de rappel · 9,03 % de fausses alertes'] = '93.12 % recall · 9.03 % false alerts';
EN['5 117 attaques détectées sur 5 495'] = '5,117 attacks detected out of 5,495';
EN['Interface Streamlit de rejeu de trafic'] = 'Streamlit traffic-replay interface';
EN['SOC conteneurisé sur une architecture de trois microservices Docker pour la supervision et la gestion d’incidents.'] = 'Containerised SOC on a three-microservice Docker architecture for monitoring and incident handling.';
EN['Centre opérationnel de sécurité (SOC) conteneurisé, bâti sur une architecture de trois microservices exécutés sous Docker, pour la supervision centralisée de la sécurité et la gestion des incidents.'] = 'Containerised Security Operations Centre (SOC), built on an architecture of three microservices running under Docker, for centralised security monitoring and incident handling.';
EN['Architecture de 3 microservices'] = '3-microservice architecture';
EN['Conteneurisation Docker'] = 'Docker containerisation';
EN['Supervision centralisée de la sécurité'] = 'Centralised security monitoring';
EN['Gestion des incidents'] = 'Incident handling';
EN['Rétro-ingénierie'] = 'Reverse engineering';
EN['Outil pour Ghidra qui s’appuie sur l’IA pour retrouver et reconstruire le code source d’exécutables compilés.'] = 'Tool for Ghidra that relies on AI to recover and rebuild the source code of compiled executables.';
EN['Outil et extension pour Ghidra (NSA) intégrant de l’IA afin d’aider à retrouver et reconstruire le code source à partir d’exécutables compilés.'] = 'Tool and extension for Ghidra (NSA) embedding AI to help recover and rebuild source code from compiled executables.';
EN['Extension pour Ghidra (NSA)'] = 'Extension for Ghidra (NSA)';
EN['Reconstruction du code aidée par l’IA'] = 'AI-assisted code reconstruction';
EN['Analyse d’exécutables compilés'] = 'Analysis of compiled executables';
EN['Blockchain'] = 'Blockchain';
EN['Système de vote décentralisé et coffre temporel (Time-Lock Vault) conçus et déployés sur Remix IDE.'] = 'Decentralised voting system and time-lock vault designed and deployed on Remix IDE.';
EN['Conception et déploiement sur Remix IDE de deux contrats : un système de vote décentralisé (Polling System) et un coffre temporel (Time-Lock Vault). Le vote impose des restrictions de temps, empêche le double vote grâce aux mappings et désigne automatiquement le gagnant ; le coffre gère les dépôts et retraits d’Ether et de jetons, soumis à block.timestamp.'] = 'Design and deployment on Remix IDE of two contracts: a decentralised voting system (Polling System) and a time-lock vault (Time-Lock Vault). Voting enforces time restrictions, prevents double voting through mappings and automatically designates the winner; the vault handles Ether and token deposits and withdrawals, bound to block.timestamp.';
EN['Vote décentralisé (Polling System)'] = 'Decentralised voting (Polling System)';
EN['Restrictions de temps sur le scrutin'] = 'Time restrictions on the ballot';
EN['Double vote bloqué par mappings'] = 'Double voting blocked by mappings';
EN['Gagnant déterminé automatiquement'] = 'Winner determined automatically';
EN['Time-Lock Vault : dépôts et retraits d’Ether / jetons'] = 'Time-Lock Vault: Ether / token deposits and withdrawals';
EN['Retraits conditionnés par block.timestamp'] = 'Withdrawals bound to block.timestamp';
EN['Cryptographie'] = 'Cryptography';
EN['Chiffrement temporel symétrique à clés éphémères (TOTP/HOTP) et encodage par stéganographie RGBA, protégé contre le rejeu.'] = 'Symmetric time-based encryption with ephemeral keys (TOTP/HOTP) and RGBA steganography encoding, protected against replay.';
EN['Algorithme de chiffrement temporel symétrique (AES-256-GCM) reposant sur des clés éphémères dérivées de TOTP/HOTP, avec un encodage par stéganographie RGBA. La clé n’est valable que pendant sa fenêtre temporelle, ce qui bloque les attaques par rejeu.'] = 'Symmetric time-based encryption algorithm (AES-256-GCM) relying on ephemeral keys derived from TOTP/HOTP, with RGBA steganography encoding. The key is valid only during its time window, which blocks replay attacks.';
EN['Chiffrement AES-256-GCM'] = 'AES-256-GCM encryption';
EN['Clés éphémères TOTP / HOTP'] = 'Ephemeral TOTP / HOTP keys';
EN['Stéganographie RGBA'] = 'RGBA steganography';
EN['Protection contre les attaques par rejeu'] = 'Protection against replay attacks';
EN['Simulateur pédagogique de charge réseau : interface terminal rétro, supervision en temps réel et outils de reconnaissance.'] = 'Educational network-load simulator: retro terminal interface, real-time monitoring and reconnaissance tools.';
EN['Laboratoire de test de charge réseau à but pédagogique : simulation de floods HTTP GET et de bots, interface terminal rétro, supervision en temps réel et outils de reconnaissance intégrés (Nmap, Ping, Traceroute, Whois).'] = 'Network load-testing lab for educational purposes: simulation of HTTP GET floods and bots, retro terminal interface, real-time monitoring and built-in reconnaissance tools (Nmap, Ping, Traceroute, Whois).';
EN['Flood HTTP GET et bots'] = 'HTTP GET flood and bots';
EN['Interface terminal rétro'] = 'Retro terminal interface';
EN['Supervision en temps réel'] = 'Real-time monitoring';
EN['Reconnaissance : Nmap, Ping, Traceroute, Whois'] = 'Reconnaissance: Nmap, Ping, Traceroute, Whois';
EN['Application de bureau Windows dédiée aux opérations cryptographiques.'] = 'Windows desktop application dedicated to cryptographic operations.';
EN['Conception et développement d’une application de bureau Windows dédiée aux opérations cryptographiques.'] = 'Design and development of a Windows desktop application dedicated to cryptographic operations.';
EN['Application de bureau Windows'] = 'Windows desktop application';
EN['Opérations cryptographiques'] = 'Cryptographic operations';
EN['Étudiant en génie logiciel à l’université Abderrahmane Mira de Béjaïa, passionné par la cybersécurité, l’OSINT et le développement d’outils de sécurité. Je pratique le développement multithread, la conception d’algorithmes cryptographiques, les smart contracts Solidity et l’analyse réseau — en construisant mes propres solutions pour relier la théorie à la pratique de la sécurité (Blue/Red Teaming).'] = 'Software engineering student at Abderrahmane Mira University of Béjaïa, passionate about cybersecurity, OSINT and building security tools. I practise multithreaded development, cryptographic algorithm design, Solidity smart contracts and network analysis — building my own solutions to link theory with security practice (Blue/Red Teaming).';
EN['Je construis mes propres outils pour relier la théorie à la pratique de la sécurité — Red et Blue Teaming.'] = 'I build my own tools to link theory with security practice — Red and Blue Teaming.';
EN['Cybersécurité · Blockchain · OSINT'] = 'Cybersecurity · Blockchain · OSINT';
EN['Étudiant en génie logiciel'] = 'Software engineering student';
EN['Diplôme d’ingénieur en informatique — Génie logiciel'] = 'Engineering degree in computer science — Software engineering';
EN['Université Abderrahmane Mira — Béjaïa'] = 'Abderrahmane Mira University — Béjaïa';
EN['Baccalauréat Mathématiques — moyenne 15,05 / 20'] = 'Baccalaureate in Mathematics — average 15.05 / 20';
EN['Lycée Mohamed Boudiaf — Tazmalt'] = 'Mohamed Boudiaf High School — Tazmalt';
EN['L’auteur'] = 'The author';
EN['Noyau'] = 'Kernel';
EN['Hôte'] = 'Host';
EN['Processeur'] = 'CPU';
EN['{title} — {subtitle}. Software engineering student at {uni}, passionate about building complete applications and about offensive security. Complete applications, analysis tools and a lot of coffee.'] =
  '{title} — {subtitle}. Software engineering student at {uni}, passionate about building complete applications and about offensive security. Complete applications, analysis tools and a lot of coffee.';
/* --- menus, dossiers et contextes --------------------------------------- */
EN['Bureau'] = 'Desktop';
EN['Documents'] = 'Documents';
EN['Images'] = 'Pictures';
EN['Musique'] = 'Music';
EN['Vidéos'] = 'Videos';
EN['Ordinateur'] = 'Computer';
EN['Projets'] = 'Projects';
EN['Navigateur'] = 'Browser';
EN['Réseau'] = 'Network';
EN['Ouvrir un aperçu'] = 'Open a preview';
EN['Restaurer'] = 'Restore';
EN['Propriétés'] = 'Properties';
EN['Ouvrir dans le lecteur'] = 'Open in the player';
EN['Fichier'] = 'File';
EN['Nouvelle fenêtre'] = 'New window';
EN['Importer un média…'] = 'Import media…';
EN['Ouvrir dans un terminal'] = 'Open in a terminal';
EN['Affichage'] = 'View';
EN['Aller'] = 'Go';
EN['Édition'] = 'Edit';
EN['Effacer le terminal'] = 'Clear the terminal';
EN['Copier la sélection'] = 'Copy the selection';
EN['Copier l’adresse réseau'] = 'Copy the network address';
EN['Aide'] = 'Help';
EN['Commandes disponibles'] = 'Available commands';
EN['Enregistrer'] = 'Save';
EN['Image'] = 'Image';
EN['{n} certificat(s) — dont {b} livré(s) avec le portfolio, visible(s) par tous les visiteurs.'] =
  '{n} certificate(s) — {b} shipped with the portfolio, visible to every visitor.';
EN['Livré avec le portfolio'] = 'Shipped with the portfolio';

EN['Veille'] = 'Sleep';
EN['Réveiller la session'] = 'Wake the session';
/* --- photo 3D --- */
EN['Photo 3D'] = '3D photo';
EN['Aperçu 3D de la photo'] = '3D preview of the photo';
EN['Importez une photo : sa lumière devient du relief, en 3D.'] = 'Import a photo: its light becomes relief, in 3D.';
EN['Importer une photo'] = 'Import a photo';
EN['Conversion…'] = 'Converting…';
EN['Relief'] = 'Relief';
EN['Profondeur du relief'] = 'Relief depth';
EN['Rotation auto'] = 'Auto rotation';
EN['Rotation arrêtée'] = 'Rotation stopped';
EN['Rotation automatique'] = 'Automatic rotation';
EN['Vue de départ'] = 'Starting view';
EN['Télécharger la 3D'] = 'Download the 3D';
EN['Photo convertie en 3D'] = 'Photo converted to 3D';
EN['Faites glisser pour tourner le relief.'] = 'Drag to rotate the relief.';
EN['Choisissez une image (PNG, JPEG, WebP).'] = 'Choose an image (PNG, JPEG, WebP).';
EN['Cette image ne peut pas être lue.'] = 'This image cannot be read.';
EN['Découper le sujet'] = 'Cut out the subject';
EN['Photo entière'] = 'Whole photo';
EN['Sujet découpé'] = 'Subject cut out';
EN['Masque PNG'] = 'PNG mask';
EN['Masque PNG appliqué : blanc ou opaque = sujet.'] = 'PNG mask applied: white or opaque = subject.';
EN['Masque PNG invalide ou vide — photo entière conservée.'] = 'Invalid or empty PNG mask — the whole photo is kept.';
EN['Choisissez un masque PNG.'] = 'Choose a PNG mask.';
EN['Le masque doit avoir les mêmes proportions que la photo.'] = 'The mask must have the same aspect ratio as the photo.';
EN['La photo a changé ; choisissez à nouveau le masque.'] = 'The photo has changed; choose the mask again.';
EN['Découper le sujet quand un masque fiable existe, ou conserver la photo entière.'] = 'Cut out the subject when a reliable mask exists, or keep the whole photo.';
EN['Masque PNG local : blanc ou opaque = sujet, noir ou transparent = fond.'] = 'Local PNG mask: white or opaque = subject, black or transparent = background.';
/* profondeur estimée localement (Photo 3D) */
EN['Profondeur IA'] = 'AI depth';
EN['Profondeur IA activée'] = 'AI depth enabled';
EN['Profondeur IA désactivée'] = 'AI depth disabled';
EN['Profondeur IA indisponible'] = 'AI depth unavailable';
EN['Importez une photo pour lancer l’analyse.'] = 'Import a photo to start the analysis.';
EN['Le réglage est enregistré sur cet appareil.'] = 'The setting is saved on this device.';
EN['Analyse…'] = 'Analyzing…';
EN['Chargement du modèle'] = 'Loading the model';
EN['Préparation…'] = 'Preparing…';
EN['Estimation…'] = 'Estimating…';
EN['IA indisponible'] = 'AI unavailable';
EN['Rien à analyser'] = 'Nothing to analyze';
EN['Distance réelle des objets, estimée sur votre ordinateur — rien n’est envoyé'] =
  'Real distance of the objects, estimated on your computer — nothing is sent';
EN['Profondeur estimée'] = 'Depth estimated';
EN['Le relief suit la distance réelle des objets.'] = 'The relief now follows real distances.';
EN['Le relief suit de nouveau la clarté de la photo.'] =
  'The relief follows the photo brightness again.';
EN['Le relief suit la distance réelle, estimée par le modèle sur votre appareil.'] =
  'The relief follows real distances, estimated by the model on your device.';
EN['Téléchargement du modèle impossible — vérifiez la connexion.'] =
  'The model could not be downloaded — check your connection.';
EN['Le moteur de calcul n’a pas pu démarrer sur ce navigateur.'] =
  'The computation engine could not start in this browser.';
EN['Mémoire insuffisante pour charger le modèle.'] =
  'Not enough memory to load the model.';
EN['Estimation de profondeur impossible.'] = 'Depth estimation failed.';
EN['Le modèle n’a rien renvoyé.'] = 'The model returned nothing.';
EN['Rien à télécharger'] = 'Nothing to download';
EN['Importez d’abord une photo.'] = 'Import a photo first.';
EN['Modèle 3D téléchargé'] = '3D model downloaded';
EN['{n} sommets, {f} facettes — fichier OBJ avec les couleurs.'] = '{n} vertices, {f} faces — OBJ file with colours.';
EN['{n} sommets · {f} facettes · glissez pour tourner, molette pour zoomer.'] = '{n} vertices · {f} faces · drag to rotate, wheel to zoom.';
EN['La photo reste sur votre appareil : rien n’est envoyé au serveur.'] = 'The photo stays on your device: nothing is sent to the server.';
EN['Photo d’origine'] = 'Source photo';
EN['Le relief suit les lumières : les zones claires ressortent, les sombres s’enfoncent.'] =
  'The relief follows the light: bright areas stand out, dark ones sink in.';

export const LANGUAGES = [
  { id: 'fr', label: 'Français', flag: 'FR' },
  { id: 'en', label: 'English', flag: 'EN' }
];
