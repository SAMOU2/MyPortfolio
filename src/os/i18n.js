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
  Bienvenue: 'Welcome',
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
  'Trois façons de commencer': 'Three ways to start',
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
EN['je suis Samuel.'] = 'I’m Samuel.';
EN['Ouvrir le terminal'] = 'Open the terminal';
EN['Voir les projets'] = 'See the projects';
EN['Astuce : double-cliquez sur une icône du bureau.'] = 'Tip: double-click a desktop icon.';
EN['Étudiant en génie logiciel'] = 'Software engineering student';
EN['Cybersécurité'] = 'Cybersecurity';
EN['Blockchain'] = 'Blockchain';
EN['OSINT'] = 'OSINT';
EN['Je construis mes propres outils pour relier la théorie à la pratique de la sécurité — Red et Blue Teaming.'] =
  'I build my own tools to connect the theory with the practice of security — Red and Blue Teaming.';
EN['Vous ne visitez pas une page : vous démarrez un système. Ce bureau, son terminal et ses applications sont une façon différente de présenter mon parcours d’ingénieur en génie logiciel et ma passion pour la cybersécurité. Tout est cliquable, explorable et — je l’espère — agréable à parcourir.'] =
  'You are not visiting a page: you are booting a system. This desktop, its terminal and its applications are a different way to present my background as a software engineer and my passion for cybersecurity. Everything can be clicked, explored and — I hope — pleasant to browse.';
EN['7 réalisations'] = '7 projects';
EN['Shell interactif'] = 'Interactive shell';
EN['Recherche & liens réels'] = 'Real search & links';
EN['Imprimable'] = 'Printable';
EN['Formulaire'] = 'Form';
EN['Explorez les dossiers'] = 'Explore the folders';
EN['Double-cliquez sur « Dossier personnel » pour parcourir Documents → Projets.'] =
  'Double-click “Home folder” to browse Documents → Projects.';
EN['Utilisez le terminal'] = 'Use the terminal';
EN['Tapez « help » pour découvrir les commandes, « neofetch » pour le système.'] =
  'Type “help” to discover the commands, “neofetch” for the system.';
EN['Personnalisez le bureau'] = 'Customise the desktop';
EN['Clic droit sur le fond ou menu Système → Paramètres : 6 thèmes disponibles.'] =
  'Right-click the background or System menu → Settings: 6 themes available.';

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

export const LANGUAGES = [
  { id: 'fr', label: 'Français', flag: 'FR' },
  { id: 'en', label: 'English', flag: 'EN' }
];
