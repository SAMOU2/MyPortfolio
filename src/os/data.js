/* ==========================================================================
   Samuel OS — données partagées (interface et service local)
   Toutes les informations du portfolio d'origine sont centralisées ici.
   ========================================================================== */

export const profile = {
  fullName: 'MEGHARBA SAMOU',
  display: 'Samuel',
  user: 'samuel',
  host: 'parrot',
  title: 'Ingénieur en Génie Logiciel',
  subtitle: 'Cybersécurité · OSINT · Développement',
  tagline:
    'Je conçois des logiciels sûrs, des outils d’analyse et des interfaces qui donnent vie aux données.',
  bio: "Étudiant ingénieur en génie logiciel à l’université Abderrahmane Mira de Béjaïa, je construis des applications complètes — de la base de données à l’interface — et j’explore la cybersécurité offensive : scanners de vulnérabilités, recherche OSINT et analyse d’exploits. J’aime les systèmes propres, les architectures MVC bien découpées et les outils qui font gagner du temps.",
  location: 'Tazmalt, Béjaïa — Algérie',
  email: 'samoumegharba76@gmail.com',
  email2: 'samoumegharba210@gmail.com',
  phone: '+213 774 37 13 79',
  phoneRaw: '+213774371379',
  university: 'Université Abderrahmane Mira — Béjaïa',
  github: 'https://github.com/samou2',
  githubUser: 'samou2',
  linkedin: 'https://www.linkedin.com/in/samou-megharba',
  facebook: 'https://www.facebook.com/search/top?q=Bert%20Rand',
  meet: 'https://meet.google.com/aew-euvh-cex',
  photo: '/assets/samuel.jpg',
  startDate: '2023-09-01',
  website: 'samou2.github.io'
};

export const system = {
  name: 'Samuel OS',
  distro: 'ParrotOS 7.5 (Echo)',
  base: 'Debian 13.6 “Trixie”',
  kernel: '7.2.11-parrot1-amd64',
  desktop: 'KDE Plasma 6.8',
  wm: 'KWin · Wayland',
  shell: 'zsh 5.9',
  terminal: 'kitty',
  cpu: 'Intel Core i7-1165G7 @ 2.80 GHz × 8',
  gpu: 'Mesa Intel Iris Xe Graphics',
  ram: '16 Gio',
  disk: '512 Gio SSD NVMe',
  arch: 'x86_64',
  packages: 3271,
  version: '7.5 “Echo”',
  stack: 'Interface web · service local'
};

export const themes = [
  { id: 'echo', name: 'Echo', desc: 'ParrotOS 7.5 · cyan', accent: '#22d3ee', accent2: '#ff4fd8', bg: '#0a0a18' },
  { id: 'breeze', name: 'Breeze', desc: 'Clair · bleu océan', accent: '#2c9ad6', accent2: '#63d0ff', bg: '#0e1720' },
  { id: 'breeze-dark', name: 'Breeze Dark', desc: 'Sombre · acier', accent: '#3daee9', accent2: '#9de0ff', bg: '#0b1016' },
  { id: 'twilight', name: 'Breeze Twilight', desc: 'Nuit · violet', accent: '#c06ee6', accent2: '#7a9dff', bg: '#130f1c' },
  { id: 'amber', name: 'Amber', desc: 'Parrot · ambre', accent: '#f5a524', accent2: '#ffd166', bg: '#171208' },
  { id: 'nord', name: 'Nord', desc: 'Arctique · glacé', accent: '#88c0d0', accent2: '#8fbcbb', bg: '#0f161c' }
];

export const wallpapers = [
  {
    id: 'sharingan-live',
    name: 'Sharingan · Rinnegan animé',
    animated: true,
    thumb: '/assets/wallpaper-sharingan.jpg',
    css: "url('/assets/wallpaper-sharingan.jpg') center / cover no-repeat, #05030a"
  },
  {
    id: 'sharingan',
    name: 'Sharingan · Rinnegan (image)',
    thumb: '/assets/wallpaper-sharingan.jpg',
    css: "url('/assets/wallpaper-sharingan.jpg') center / cover no-repeat, #05030a"
  },
  {
    id: 'parrot75',
    name: 'ParrotOS 7.5',
    thumb: '/assets/wallpaper-75.jpg',
    css: "url('/assets/wallpaper-75.jpg') center / cover no-repeat, #06060f"
  },
  {
    id: 'neon',
    name: 'Neon Parrot',
    thumb: '/assets/wallpaper.jpg',
    css: "url('/assets/wallpaper.jpg') center / cover no-repeat, #060b0e"
  },
  {
    id: 'aurora',
    name: 'Aurore boréale',
    css: 'radial-gradient(1200px 700px at 75% 20%, rgba(61,220,132,.30), transparent 60%), radial-gradient(900px 600px at 20% 80%, rgba(0,210,255,.24), transparent 60%), linear-gradient(160deg, #04131a, #02070a 70%)'
  },
  {
    id: 'carbon',
    name: 'Carbone',
    css: 'repeating-linear-gradient(135deg, #0b1116 0 14px, #0e151b 14px 28px)'
  },
  {
    id: 'emerald',
    name: 'Émeraude',
    css: 'radial-gradient(900px 900px at 80% 100%, rgba(61,220,132,.35), transparent 65%), radial-gradient(700px 500px at 0% 0%, rgba(0,210,255,.18), transparent 60%), linear-gradient(200deg, #071410, #030806)'
  },
  {
    id: 'void',
    name: 'Void',
    css: 'linear-gradient(180deg, #05080b, #0a0f14 55%, #060a0d)'
  }
];

export const projects = [
  {
    id: 'gtb',
    name: 'GTB — Gestion de Bibliothèque',
    short: 'GTB',
    cat: 'dev',
    catLabel: 'Développement',
    icon: 'book',
    stack: ['Java', 'Oracle SQL', 'JDBC', 'MVC'],
    desc: 'Application complète de gestion de bibliothèque avec carte numérique adhérent, détection automatique de vol et pénalités.',
    long: "Système complet d’automatisation des flux documentaires : gestion du catalogue, suivi des emprunts et des membres avec une architecture MVC garantissant la sécurité et l’intégrité des données sous Oracle SQL. Une carte numérique adhérent et un module de détection des vols avec calcul automatique des pénalités complètent l’ensemble.",
    features: [
      'Catalogue complet des ouvrages et des adhérents',
      'Carte numérique adhérent',
      'Détection automatique des vols et pénalités',
      'Base Oracle SQL distante',
      'Architecture MVC'
    ],
    links: { site: 'https://samou2.github.io/GTB/', repo: 'https://github.com/SAMOU2/GTB' },
    progress: 100,
    version: 'v1.0',
    date: '2026-03-21',
    feed: [
      ['16:20', 'Catalogue et carte adhérent finalisés'],
      ['14:05', 'Module de pénalités validé'],
      ['09:30', 'Déploiement de la base Oracle']
    ]
  },
  {
    id: 'dorkls',
    name: 'Dork Searcher Ultimate (DorkLS)',
    short: 'DorkLS',
    cat: 'cyber',
    catLabel: 'Cybersécurité',
    icon: 'search',
    stack: ['Java', 'Multithreading', 'Pentesting'],
    desc: 'Scanner automatisé haute performance identifiant des vulnérabilités web via les moteurs de recherche.',
    long: "Scanner automatisé haute performance utilisant le multithreading pour identifier des vulnérabilités web à partir de moteurs de recherche. Conçu pour le scanning de données massives, avec gestion des doublons, export des résultats et journalisation en direct.",
    features: [
      'Scan multi-threadé à grande échelle',
      'Génération dynamique de dorks',
      'Détection d’expositions sensibles',
      'Export des résultats',
      'Live log intégré'
    ],
    links: { site: 'https://samou2.github.io/DorkLS/', repo: 'https://github.com/samou2/DorkLS' },
    progress: 90,
    version: 'v0.9',
    date: '2026-03-17',
    feed: [
      ['16:20', 'Optimisation du moteur de recherche'],
      ['15:05', 'Nouveau système de multithreading'],
      ['13:30', 'Scan 30 % plus rapide']
    ]
  },
  {
    id: 'sqli',
    name: 'SQLI Scanner',
    short: 'SQLIS',
    cat: 'cyber',
    catLabel: 'Cybersécurité',
    icon: 'bug',
    stack: ['Java', 'Multithreading', 'WAF Bypass'],
    desc: 'L’outil ultime pour détecter et exploiter les vulnérabilités SQL injection. Multi-threadé, contournement WAF, live log.',
    long: "Outil de détection et d’exploitation des vulnérabilités SQL injection : scan multi-threadé, gestion SSL avancée, obfuscation de payloads pour contourner les WAF, live log intégré et export des résultats. La version 2.0.0 apporte un moteur de payloads plus large et un meilleur taux de détection.",
    features: [
      'Moteur multi-threadé',
      'Contournement de WAF par obfuscation',
      'Gestion SSL avancée',
      'Journalisation en temps réel',
      'Export PDF / JSON'
    ],
    links: { site: 'https://samou2.github.io/SQLIS/', repo: 'https://github.com/samou2/SQLIS' },
    progress: 100,
    version: 'v2.0.0',
    date: '2026-03-18',
    feed: [
      ['17:10', 'Ajout de 50 nouveaux payloads'],
      ['16:25', 'Contournement WAF amélioré'],
      ['14:50', 'Export PDF disponible']
    ]
  },
  {
    id: 'stockvison',
    name: 'StockVison',
    short: 'StockVison',
    cat: 'ai',
    catLabel: 'Intelligence artificielle',
    icon: 'box',
    stack: ['Java', 'JavaFX', 'MySQL (Aiven)', 'DeepSeek AI'],
    desc: 'Gestion de stock pour supermarchés avec assistant DeepSeek : dialoguez avec votre stock et anticipez les ruptures.',
    long: "Gestion de stock intelligente pour supermarchés propulsée par DeepSeek. Dialoguez en langage naturel avec votre stock, anticipez les ruptures, analysez les ventes et détectez les produits en fin de vie. Authentification à deux niveaux (Admin / Employé) et base de données distante MySQL hébergée sur Aiven.",
    features: [
      'Assistant IA en langage naturel',
      'Prévision des ruptures de stock',
      'Analyse des ventes et produits dormants',
      'Double authentification Admin / Employé',
      'Base MySQL distante (Aiven)'
    ],
    links: { site: 'https://samou2.github.io/StockVison/', repo: 'https://github.com/samou2/StockVison' },
    progress: 80,
    version: 'v1.0',
    date: '2025-03-15',
    feed: [
      ['10:15', 'Assistant DeepSeek initialisé'],
      ['10:16', 'Analyse des produits rentables'],
      ['09:45', 'Nouvel import JSON effectué']
    ]
  },
  {
    id: 'ms17',
    name: 'Recherche vulnérabilité MS17-010',
    short: 'MS17-010',
    cat: 'cyber',
    catLabel: 'Cybersécurité',
    icon: 'shield',
    stack: ['Cybersécurité', 'EternalBlue', 'Windows'],
    desc: 'Analyse approfondie de l’exploit EternalBlue sur réseaux locaux et rédaction de rapports de sécurisation.',
    long: "Analyse approfondie de l’exploit EternalBlue sur des réseaux locaux. Simulation d’attaques en environnement contrôlé, étude des variantes modernes du SMBv1 et rédaction de rapports de sécurisation contre les ransomwares.",
    features: [
      'Étude du protocole SMBv1',
      'Simulation en laboratoire isolé',
      'Détection des variantes modernes',
      'Rapports de sécurisation'
    ],
    links: { site: null, repo: null },
    progress: 75,
    version: 'recherche',
    date: '2026-03-16',
    feed: [
      ['15:45', 'Nouvelle variante détectée'],
      ['14:20', 'Publication d’un article technique'],
      ['11:10', 'Correctif en cours d’analyse']
    ]
  },
  {
    id: 'phpcompiler',
    name: 'PHP Compiler',
    short: 'PHPCompiler',
    cat: 'compiler',
    catLabel: 'Compilateur',
    icon: 'code',
    stack: ['Java', 'JavaFX', 'Analyse lexicale', 'Regex'],
    desc: 'Compilateur minimaliste pour PHP : tokenisation en temps réel, validation de la grammaire et détection d’erreurs instantanée.',
    long: "Compilateur minimaliste pour PHP : tokenisation en temps réel, validation de la grammaire, détection d’erreurs instantanée, table des tokens et statistiques de code (lignes, commentaires, fonctions, classes). Interface moderne avec documentation intégrée, mode plein écran et gestion de projets (ouverture de dossiers entiers).",
    features: [
      'Analyse lexicale et syntaxique',
      'Tokenisation en temps réel',
      'Table des tokens et statistiques',
      'Documentation intégrée',
      'Gestion de projets entiers'
    ],
    links: {
      site: 'https://samou2.github.io/PHPCompiler/',
      repo: 'https://github.com/samou2/PHPCompiler'
    },
    progress: 100,
    version: 'v1.0',
    date: '2026-03-23',
    feed: [
      ['12:40', 'Statistiques de code ajoutées'],
      ['11:15', 'Mode plein écran'],
      ['09:05', 'Détection d’erreurs améliorée']
    ]
  },
  {
    id: 'covid',
    name: 'Analyse statistique COVID-19',
    short: 'Analyse-COVID19',
    cat: 'data',
    catLabel: 'Données',
    icon: 'chart',
    stack: ['C', 'Arbres binaires', 'Structures de données'],
    desc: 'Simulation épidémiologique en C avec arbres binaires de recherche, agrégation par pays et par tranche d’âge.',
    long: "Simulation épidémiologique en langage C générant aléatoirement des patients (nom, prénom, âge, résultat) pour 10 pays. Organisation par pays, tri global par âge et construction d’un arbre binaire de recherche (ABR) indexé par l’âge pour des analyses rapides. Les pourcentages de décès et de guérison par tranche d’âge sont calculés via des parcours de l’ABR, et l’arbre est exporté dans un fichier texte.",
    features: [
      'Génération aléatoire de patients sur 10 pays',
      'Organisation et tri par âge',
      'Arbre binaire de recherche indexé',
      'Pourcentages par tranche d’âge',
      'Export de l’arbre en fichier texte'
    ],
    links: {
      site: 'https://samou2.github.io/Gestion-et-analyse-statistique-de-donn-es-COVID-19-par-pays-et-tranches-d-ge-/',
      repo: 'https://github.com/samou2/Gestion-et-analyse-statistique-de-donn-es-COVID-19-par-pays-et-tranches-d-ge-'
    },
    progress: 100,
    version: 'v1.0',
    date: '2026-03-23',
    feed: [
      ['18:00', 'Export de l’arbre finalisé'],
      ['16:30', 'Calculs par tranche d’âge'],
      ['14:10', 'Jeu de données étendu à 10 pays']
    ]
  }
];

export const categories = [
  { id: 'all', label: 'Tous' },
  { id: 'dev', label: 'Développement' },
  { id: 'cyber', label: 'Cybersécurité' },
  { id: 'ai', label: 'IA' },
  { id: 'compiler', label: 'Compilateur' },
  { id: 'data', label: 'Données' }
];

export const techChart = [
  { label: 'Java', value: 34, color: '#e5a13c' },
  { label: 'Python', value: 18, color: '#3d9be0' },
  { label: 'C', value: 14, color: '#8f9bb3' },
  { label: 'JavaScript', value: 13, color: '#f2d24b' },
  { label: 'SQL', value: 12, color: '#47c78b' },
  { label: 'PHP', value: 9, color: '#a97bd6' }
];

export const skills = {
  dev: ['Java', 'Python', 'C', 'JavaScript', 'SQL', 'PHP', 'Assembleur'],
  tools: ['Cybersécurité', 'Oracle DB', 'Linux', 'Git', 'Three.js', 'WiX Toolset', 'DeepSeek']
};

export const education = [
  {
    year: '2023 — présent',
    title: 'Diplôme d’ingénieur en Informatique — Génie Logiciel',
    place: 'Université Abderrahmane Mira — Béjaïa',
    desc: 'Spécialisation en génie logiciel, bases de données, architectures applicatives et sécurité des systèmes.'
  },
  {
    year: 'Baccalauréat',
    title: 'Baccalauréat Mathématiques — moyenne 15,05 / 20',
    place: 'Lycée Mohamed Boudiaf — Tazmalt',
    desc: 'Série mathématiques, mention obtenue avec une moyenne de 15,05.'
  }
];

export const languages = [
  ['Arabe', 'Langue maternelle'],
  ['Kabyle', 'Langue maternelle'],
  ['Français', 'Courant'],
  ['Anglais', 'Professionnel']
];

export const stats = { projects: 7, years: 3, pulls: 100 };

export const initialNotifications = [
  {
    id: 'n0',
    icon: 'star',
    title: 'ParrotOS 7.5 est disponible',
    body: 'Noyau 7.2.11, KDE Plasma 6.8 et outils de sécurité à jour. Votre système est à jour.',
    time: 'à l’instant'
  },
  {
    id: 'n1',
    icon: 'shield',
    title: 'Pare-feu actif',
    body: 'Toutes les connexions entrantes sont filtrées.',
    time: 'à l’instant'
  },
  {
    id: 'n2',
    icon: 'check',
    title: 'GTB v1.0 publiée',
    body: 'Le site officiel du projet est disponible.',
    time: 'il y a 2 h'
  },
  {
    id: 'n3',
    icon: 'terminal',
    title: 'Astuce',
    body: 'Tapez « neofetch » dans le terminal pour le résumé système.',
    time: 'il y a 3 h'
  }
];

/* ------------------------------------------------------------------ textes */
export const text = {};

text['/home/samuel/README.md'] = `# MEGHARBA SAMOU
### Ingénieur en Génie Logiciel · Cybersécurité & OSINT

Bienvenue dans mon portfolio, présenté comme un système Parrot GNU/Linux.
Tout ce que vous voyez est navigable : icônes, dossiers, terminal, applications.

## Pour commencer
  • Double-cliquez sur les icônes du bureau (un simple appui sur mobile)
  • Ouvrez le Terminal et tapez « help »
  • Menu Applications → Projets / CV / Contact / Moniteur système

## Contenu du dossier personnel
  ~/Documents/Projets     mes 7 projets (Java, C, Python, PHP)
  ~/Documents/Parcours    formation universitaire
  ~/Documents/Competences mes compétences techniques
  ~/Images                photo et fonds d’écran
  ~/CV.pdf                curriculum vitae
  ~/.secret               ??

## Contact
  Email    : samoumegharba76@gmail.com
  Téléphone: +213 774 37 13 79
  GitHub   : github.com/samou2
  LinkedIn : linkedin.com/in/samou-megharba
  Adresse  : Tazmalt, Béjaïa — Algérie

« La sécurité n’est pas un produit, c’est un processus. »
`;

text['/home/samuel/notes.txt'] = `notes.txt — pense-bête
==============================

[GTB]
- Migration Oracle → PostgreSQL à l'étude
- Ajouter un export CSV du catalogue
- Revoir les index sur la table emprunts

[DorkLS]
- Limiter les requêtes par moteur (rate limit)
- Ajouter un mode "stealth" avec proxy rotatif

[SQLI Scanner]
- Payloads encodés en double URL-encoding
- Tester la détection sur les WAF Cloudflare

[StockVison]
- Affiner le prompt DeepSeek pour les prévisions
- Ajouter un graphique des ventes 30 jours

[Idées]
- Un tableau de bord OSINT auto-hébergé
- Un mini OS portfolio ? → c'est fait ;)
`;

text['/home/samuel/Documents/Parcours/parcours.md'] = `# Parcours académique

## 2023 — présent · Diplôme d’ingénieur en Informatique
### Génie Logiciel — Université Abderrahmane Mira, Béjaïa
Spécialisation : génie logiciel, bases de données, architectures applicatives,
sécurité des systèmes et programmation système.

Modules marquants : structures de données (C), bases de données avancées (Oracle),
génie logiciel, compilation, réseaux et sécurité informatique.

## Baccalauréat Mathématiques — 15,05 / 20
### Lycée Mohamed Boudiaf — Tazmalt, Béjaïa
Série mathématiques.
`;

text['/home/samuel/Documents/Competences/competences.md'] = `# Compétences techniques

## Développement
  Java           ████████████████████░░  90 %
  Python         ████████████████░░░░░░  75 %
  C              ███████████████░░░░░░░  70 %
  JavaScript     ██████████████░░░░░░░░  68 %
  SQL (Oracle)   █████████████████░░░░░  82 %
  PHP            ████████████░░░░░░░░░░  60 %
  Assembleur     █████████░░░░░░░░░░░░░  45 %

## Expertise & outils
  Cybersécurité · Pentesting · OSINT
  Oracle Database · MySQL (Aiven) · JDBC
  Linux (Parrot, Debian, Kali) · Bash / Zsh
  Git & GitHub · Three.js · WiX Toolset
  DeepSeek API · JavaFX · MVC · Git & GitHub

## Langues
  Arabe (maternel) · Kabyle (maternel) · Français (courant) · Anglais (professionnel)
`;

text['/home/samuel/Documents/Contact/contact.vcf'] = `BEGIN:VCARD
VERSION:3.0
N:MEGHARBA;SAMOU;;;
FN:MEGHARBA SAMOU
TITLE:Ingénieur en Génie Logiciel
ORG:Université Abderrahmane Mira — Béjaïa
TEL;TYPE=CELL:+213774371379
EMAIL;TYPE=INTERNET:samoumegharba76@gmail.com
EMAIL;TYPE=INTERNET;PREF:samoumegharba210@gmail.com
URL:https://github.com/samou2
URL:https://www.linkedin.com/in/samou-megharba
ADR:;;Tazmalt;Béjaïa;;;Algérie
END:VCARD
`;

text['/home/samuel/.zshrc'] = `# ~/.zshrc — Samuel OS (Parrot)
export EDITOR="nvim"
export BROWSER="firefox"

alias ll="ls -lah"
alias projets="open projets"
alias cv="open cv"
alias scan="nmap -sV"
alias update="sudo apt update && sudo apt full-upgrade"

PROMPT='%F{green}samuel@parrot%f:%F{cyan}%~%f$ '
`;

text['/home/samuel/.bashrc'] = `# ~/.bashrc — Samuel OS
PS1='\\[\\e[1;32m\\]samuel@parrot\\[\\e[0m\\]:\\[\\e[1;36m\\]\\w\\[\\e[0m\\]$ '
alias ll='ls -lah'
alias projets='open projets'
`;

text['/home/samuel/.secret'] = `./secret — accès autorisé

Aucun mot de passe ici, mais si vous cherchez un ingénieur
motivé, rigoureux et curieux : je suis disponible.

  samoumegharba76@gmail.com
  +213 774 37 13 79
  github.com/samou2

Astuce : tapez « matrix » dans le terminal.
`;

text['/home/samuel/Documents/Projets/projets.md'] = `# Mes projets

  1. GTB — Gestion de Bibliothèque      Java · Oracle SQL · MVC
  2. Dork Searcher Ultimate (DorkLS)    Java · Multithreading
  3. SQLI Scanner                       Java · WAF Bypass
  4. StockVison                         Java · JavaFX · DeepSeek
  5. MS17-010 — EternalBlue             Recherche sécurité
  6. PHP Compiler                       Java · JavaFX
  7. Analyse statistique COVID-19       C · Arbres binaires

Chaque dossier contient un README.md détaillé et les liens utiles.
`;

text['/etc/ssh/sshd_config'] = `# Configuration SSH — Samuel OS
Port 22
PermitRootLogin no
PasswordAuthentication yes
AllowUsers samuel
X11Forwarding no
`;

/* README générés pour chaque projet */
projects.forEach((p) => {
  const path = '/home/samuel/Documents/Projets/' + p.short + '/README.md';
  let t = '# ' + p.name + '\n\n';
  t += '**Stack : ' + p.stack.join(' · ') + '**\n';
  t += 'Version : ' + p.version + '  |  Avancement : ' + p.progress + ' %  |  Mise à jour : ' + p.date + '\n\n';
  t += p.long + '\n\n';
  t += '## Fonctionnalités\n' + p.features.map((f) => '  • ' + f).join('\n') + '\n\n';
  t += '## Liens\n';
  t += '  Site officiel : ' + (p.links.site || '—') + '\n';
  t += '  Dépôt GitHub  : ' + (p.links.repo || 'privé / non publié') + '\n\n';
  t += '## Journal\n' + p.feed.map((f) => '  [' + f[0] + '] ' + f[1]).join('\n') + '\n';
  text[path] = t;
});

/* --------------------------------------------------------------- arborescence */
export const home = '/home/samuel';

const dir = (name, children = [], extra = {}) => ({ name, type: 'dir', children, ...extra });
const file = (name, extra = {}) => ({ name, type: 'file', ...extra });
const textFile = (name, path, extra = {}) =>
  file(name, { kind: 'text', path, open: { app: 'editor', args: { path } }, ...extra });
const urlFile = (name, url) =>
  file(name, { kind: 'url', url, open: { app: 'browser', args: { remote: url } } });
const projectDir = (p) =>
  dir(p.short, [
    textFile('README.md', home + '/Documents/Projets/' + p.short + '/README.md', { icon: 'md' }),
    ...(p.links.site ? [urlFile('site-officiel.url', p.links.site)] : []),
    ...(p.links.repo ? [urlFile('github.url', p.links.repo)] : [])
  ]);

export const fsTree = dir('/', [
  dir('bin', [], { sys: true }),
  dir('boot', [file('vmlinuz-7.2.11-parrot1-amd64', { kind: 'binary', size: '11,4 Mio' })], { sys: true }),
  dir('dev', [], { sys: true }),
  dir('etc', [
    dir('parrot', [file('parrot-release', { kind: 'binary', size: '62 o' })]),
    dir('ssh', [textFile('sshd_config', '/etc/ssh/sshd_config')]),
    dir('apt', [file('sources.list', { kind: 'binary', size: '1,2 Kio' })])
  ], { sys: true }),
  dir('home', [
    dir('samuel', [
      dir('Bureau', [
        file('Terminal.desktop', { kind: 'app', app: 'terminal', icon: 'terminal' }),
        file('Projets.desktop', { kind: 'app', app: 'projects', icon: 'projects' }),
        file('CV.pdf', { kind: 'pdf', open: { app: 'cv' }, icon: 'pdf' })
      ]),
      dir('Documents', [
        dir('Projets', [...projects.map(projectDir), textFile('projets.md', home + '/Documents/Projets/projets.md', { icon: 'md' })]),
        dir('Parcours', [textFile('parcours.md', home + '/Documents/Parcours/parcours.md', { icon: 'md' })]),
        dir('Competences', [textFile('competences.md', home + '/Documents/Competences/competences.md', { icon: 'md' })]),
        dir('Contact', [textFile('contact.vcf', home + '/Documents/Contact/contact.vcf', { icon: 'contact' })])
      ]),
      dir('Images', [
        file('samuel.jpg', {
          kind: 'image', src: '/assets/samuel.jpg', size: '187 Kio', icon: 'image',
          open: { app: 'image', args: { src: '/assets/samuel.jpg', title: 'samuel.jpg' } }
        }),
        file('wallpaper-sharingan.jpg', {
          kind: 'image', src: '/assets/wallpaper.jpg', size: '95 Kio', icon: 'image',
          open: { app: 'image', args: { src: '/assets/wallpaper-sharingan.jpg', title: 'wallpaper-sharingan.jpg' } }
        })
      ]),
      dir('Téléchargements', [
        file('GTB-1.0-setup.msi', { kind: 'archive', size: '18,2 Mio', toast: 'Installeur Windows généré avec WiX Toolset — démonstration.' }),
        file('dorkls_v3_linux_x64.tar.gz', { kind: 'archive', size: '7,4 Mio', toast: 'Archive DorkLS — voir le dépôt GitHub pour les sources.' }),
        file('CV.pdf', { kind: 'pdf', open: { app: 'cv' }, icon: 'pdf' })
      ]),
      dir('Musique', [
        file('focus-mix.ogg', {
          kind: 'media',
          size: '3,1 Mio',
          open: { app: 'media', args: { demoName: 'focus-mix.ogg' } }
        })
      ]),
      dir('Vidéos', [
        file('demo-gtb.mp4', {
          kind: 'media',
          size: '24,6 Mio',
          open: { app: 'media', args: { demoName: 'demo-gtb.mp4' } }
        })
      ]),
      dir('Public', []),
      dir('Modèles', []),
      textFile('README.md', home + '/README.md', { icon: 'md' }),
      textFile('notes.txt', home + '/notes.txt', { icon: 'text' }),
      file('CV.pdf', { kind: 'pdf', open: { app: 'cv' }, icon: 'pdf', size: '214 Kio' }),
      textFile('.zshrc', home + '/.zshrc', { hidden: true, icon: 'config' }),
      textFile('.bashrc', home + '/.bashrc', { hidden: true, icon: 'config' }),
      textFile('.secret', home + '/.secret', { hidden: true, icon: 'lock' })
    ])
  ]),
  dir('lib', [], { sys: true }),
  dir('media', [], { sys: true }),
  dir('mnt', [], { sys: true }),
  dir('opt', [], { sys: true }),
  dir('proc', [], { sys: true }),
  dir('root', [file('flag.txt', { kind: 'binary', size: '0 o' })], { sys: true }),
  dir('run', [], { sys: true }),
  dir('sbin', [], { sys: true }),
  dir('srv', [], { sys: true }),
  dir('sys', [], { sys: true }),
  dir('tmp', [], { sys: true }),
  dir('usr', [dir('share', [dir('samuel', [file('sharingan.svg', { kind: 'image', size: '4,5 Kio' })])])], { sys: true }),
  dir('var', [dir('log', [file('syslog', { kind: 'binary', size: '1,4 Mio' })])], { sys: true })
]);

/* --------------------------------------------------------------- utilitaires */
export function resolvePath(path) {
  if (!path || path === '/') return fsTree;
  const parts = String(path).split('/').filter(Boolean);
  let node = fsTree;
  for (const part of parts) {
    if (!node.children) return null;
    node = node.children.find((c) => c.name === part);
    if (!node) return null;
  }
  return node;
}

export function listDir(path, showHidden = false) {
  const node = resolvePath(path);
  if (!node || !node.children) return [];
  return node.children.filter((c) => showHidden || !c.hidden);
}

export function parentPath(path) {
  if (!path || path === '/') return '/';
  const parts = String(path).replace(/\/+$/, '').split('/');
  parts.pop();
  return parts.join('/') || '/';
}

export function joinPath(path, name) {
  return (path === '/' ? '' : String(path).replace(/\/+$/, '')) + '/' + name;
}

export function prettyPath(path) {
  if (!path) return '~';
  if (path === home) return '~';
  if (path.startsWith(home + '/')) return '~' + path.slice(home.length);
  return path;
}

export function humanSize(node) {
  if (!node) return '—';
  if (node.type === 'dir') return '—';
  if (node.kind === 'text' && text[node.path]) {
    const bytes = new TextEncoder().encode(text[node.path]).length;
    return bytes < 1024 ? bytes + ' o' : (bytes / 1024).toFixed(1).replace('.', ',') + ' Kio';
  }
  return node.size || '12,4 Kio';
}

export function daysSince(dateStr) {
  const start = new Date(dateStr + 'T00:00:00');
  return Math.max(0, Math.floor((Date.now() - start.getTime()) / 86400000));
}

export function findProjectByUrl(url) {
  if (!url) return null;
  return (
    projects.find(
      (p) => (p.links.site && url.startsWith(p.links.site)) || (p.links.repo && url.startsWith(p.links.repo))
    ) || null
  );
}
