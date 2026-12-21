/* ==========================================================================
   Samou Megharba — données partagées (interface et service local)
   Toutes les informations du portfolio d'origine sont centralisées ici.
   ========================================================================== */

export const profile = {
  fullName: 'MEGHARBA SAMOU',
  display: 'Samuel',
  user: 'samuel',
  host: 'parrot',
  title: 'Étudiant en génie logiciel',
  subtitle: 'Cybersécurité · Blockchain · OSINT',
  tagline:
    'Je construis mes propres outils pour relier la théorie à la pratique de la sécurité — Red et Blue Teaming.',
  bio: "Étudiant en génie logiciel à l’université Abderrahmane Mira de Béjaïa, passionné par la cybersécurité, l’OSINT et le développement d’outils de sécurité. Je pratique le développement multithread, la conception d’algorithmes cryptographiques, les smart contracts Solidity et l’analyse réseau — en construisant mes propres solutions pour relier la théorie à la pratique de la sécurité (Blue/Red Teaming).",
  location: 'Tazmalt, Béjaïa — Algérie',
  email: 'samoumegharba76@gmail.com',
  email2: 'samoumegharba210@gmail.com',
  phone: '+213 799 655 134',
  phoneRaw: '+213799655134',
  credly: 'https://www.credly.com/users/megharba-samou',
  university: 'Université Abderrahmane Mira — Béjaïa',
  github: 'https://github.com/samou2',
  githubUser: 'samou2',
  linkedin: 'https://www.linkedin.com/in/samou-megharba',
  facebook: 'https://www.facebook.com/search/top?q=Bert%20Rand',
  meet: 'https://meet.google.com/aew-euvh-cex',
  photo: '/assets/samuel.jpg',
  startDate: '2023-09-01',
  domain: 'samoumegharba.com',
  website: 'samoumegharba.vercel.app'
};

export const themes = [
  { id: 'echo', name: 'Cyan', desc: 'Cyan · sombre', accent: '#22d3ee', accent2: '#ff4fd8', bg: '#0a0a18' },
  { id: 'breeze', name: 'Breeze', desc: 'Clair · bleu océan', accent: '#2c9ad6', accent2: '#63d0ff', bg: '#0e1720' },
  { id: 'breeze-dark', name: 'Breeze Dark', desc: 'Sombre · acier', accent: '#3daee9', accent2: '#9de0ff', bg: '#0b1016' },
  { id: 'twilight', name: 'Breeze Twilight', desc: 'Nuit · violet', accent: '#c06ee6', accent2: '#7a9dff', bg: '#130f1c' },
  { id: 'amber', name: 'Amber', desc: 'Parrot · ambre', accent: '#f5a524', accent2: '#ffd166', bg: '#171208' },
  { id: 'nord', name: 'Nord', desc: 'Arctique · glacé', accent: '#88c0d0', accent2: '#8fbcbb', bg: '#0f161c' }
];

export const wallpapers = [
  {
    /* fond par défaut : la photo de profil, affichée EN ENTIÈRE (contain) sur un
       flou d'elle-même — jamais recadrée ni étirée */
    id: 'samuel-photo',
    name: 'Ma photo',
    thumb: '/assets/samuel.jpg',
    fit: true,
    css: "url('/assets/samuel.jpg') center / cover no-repeat, #05080a"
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
    stack: ['Java', 'Multithreading', 'OSINT'],
    desc: 'Scanner automatisé haute performance identifiant des vulnérabilités web via les moteurs de recherche.',
    long: "Scanner automatisé haute performance utilisant le multithreading pour identifier des vulnérabilités web à partir de moteurs de recherche. Architecture multithread fluide traitant plus de 50 000 requêtes, listes noires de domaines, tableau de bord en temps réel et export des résultats. Un module de station satellite virtuelle détecte et collecte du renseignement sur les zones touchées par une menace.",
    features: [
      'Architecture multithread fluide',
      'Plus de 50 000 requêtes traitées',
      'Listes noires de domaines',
      'Tableau de bord en temps réel',
      'Station satellite virtuelle (OSINT)',
      'Export des résultats'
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
    long: "Gestion de stock intelligente pour supermarchés propulsée par DeepSeek. Dialoguez en langage naturel avec votre stock, anticipez les ruptures, analysez les ventes et détectez les produits en fin de vie. Authentification à deux niveaux (Admin / Employé) et base de données distante MySQL hébergée sur Aiven. Projet mené en tant que chef d’équipe d’un groupe de 5 personnes, avec des algorithmes optimisés et une assistance IA intégrée.",
    features: [
      'Chef d’équipe d’un groupe de 5 personnes',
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
    stack: ['C', 'Assembleur (Emu8086)', 'Arbres binaires'],
    desc: 'Simulation épidémiologique en C avec arbres binaires de recherche, agrégation par pays et par tranche d’âge.',
    long: "Simulation épidémiologique en langage C générant aléatoirement des patients (nom, prénom, âge, résultat) pour 10 pays. Organisation par pays, tri global par âge et construction d’un arbre binaire de recherche (ABR) indexé par l’âge pour des analyses rapides. Les pourcentages de décès et de guérison par tranche d’âge sont calculés via des parcours de l’ABR, et l’arbre est exporté dans un fichier texte. Le projet comprend aussi des programmes bas niveau écrits en assembleur (Emu8086).",
    features: [
      'Programmes bas niveau en Emu8086',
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
  },

  {
    id: 'ms-transformer',
    name: 'MS-Transformer Zero-Day',
    short: 'ms-transformer',
    cat: 'ai',
    catLabel: 'IA & Cybersécurité',
    icon: 'bot',
    stack: ['Python', 'Transformer', 'CICIDS2017', 'Streamlit'],
    desc: 'Détection d’attaques réseau jamais vues à l’entraînement par un Transformer bi-modal (trafic + journaux système).',
    long: "Détection d’attaques réseau jamais vues pendant l’entraînement sur le jeu CICIDS2017, avec un encodeur Transformer à deux modalités (trafic réseau et journaux système) comparé à neuf méthodes de détection. Résultats mesurés : 93,12 % de rappel pour 9,03 % de fausses alertes, soit 5 117 attaques détectées sur 5 495. Une interface Streamlit permet de rejouer des lots de trafic.",
    features: [
      'Encodeur Transformer bi-modal (trafic + journaux)',
      'Détection zero-day : classes absentes de l’entraînement',
      'Comparaison avec neuf méthodes de détection',
      '93,12 % de rappel · 9,03 % de fausses alertes',
      '5 117 attaques détectées sur 5 495',
      'Interface Streamlit de rejeu de trafic'
    ],
    links: { site: null, repo: 'https://github.com/SAMOU2/ms-transformer-Zday' }
  },
  {
    id: 'soc',
    name: 'Security Operations Center (SOC)',
    short: 'SOC',
    cat: 'cyber',
    catLabel: 'Cybersécurité',
    icon: 'shield',
    stack: ['Docker', 'Microservices', 'Surveillance', 'Incidents'],
    desc: 'SOC conteneurisé sur une architecture de trois microservices Docker pour la supervision et la gestion d’incidents.',
    long: "Centre opérationnel de sécurité (SOC) conteneurisé, bâti sur une architecture de trois microservices exécutés sous Docker, pour la supervision centralisée de la sécurité et la gestion des incidents.",
    features: [
      'Architecture de 3 microservices',
      'Conteneurisation Docker',
      'Supervision centralisée de la sécurité',
      'Gestion des incidents'
    ],
    links: { site: null, repo: null }
  },
  {
    id: 'ghidra-ai',
    name: 'Ghidra AI — rétro-ingénierie assistée',
    short: 'GhidraAI',
    cat: 'cyber',
    catLabel: 'Rétro-ingénierie',
    icon: 'code',
    stack: ['Ghidra (NSA)', 'IA', 'Rétro-ingénierie'],
    desc: 'Outil pour Ghidra qui s’appuie sur l’IA pour retrouver et reconstruire le code source d’exécutables compilés.',
    long: "Outil et extension pour Ghidra (NSA) intégrant de l’IA afin d’aider à retrouver et reconstruire le code source à partir d’exécutables compilés.",
    features: [
      'Extension pour Ghidra (NSA)',
      'Reconstruction du code aidée par l’IA',
      'Analyse d’exécutables compilés'
    ],
    links: { site: null, repo: null }
  },
  {
    id: 'solidity-contracts',
    name: 'Contrats Solidity — Vote & Time-Lock Vault',
    short: 'Solidity',
    cat: 'blockchain',
    catLabel: 'Blockchain',
    icon: 'lock',
    stack: ['Solidity', 'Remix IDE', 'Ethereum'],
    desc: 'Système de vote décentralisé et coffre temporel (Time-Lock Vault) conçus et déployés sur Remix IDE.',
    long: "Conception et déploiement sur Remix IDE de deux contrats : un système de vote décentralisé (Polling System) et un coffre temporel (Time-Lock Vault). Le vote impose des restrictions de temps, empêche le double vote grâce aux mappings et désigne automatiquement le gagnant ; le coffre gère les dépôts et retraits d’Ether et de jetons, soumis à block.timestamp.",
    features: [
      'Vote décentralisé (Polling System)',
      'Restrictions de temps sur le scrutin',
      'Double vote bloqué par mappings',
      'Gagnant déterminé automatiquement',
      'Time-Lock Vault : dépôts et retraits d’Ether / jetons',
      'Retraits conditionnés par block.timestamp'
    ],
    links: { site: null, repo: null }
  },
  {
    id: 'rgb-timecrypt',
    name: 'RGB-TimeCrypt',
    short: 'RGB-TimeCrypt',
    cat: 'cyber',
    catLabel: 'Cryptographie',
    icon: 'lock',
    stack: ['AES-256-GCM', 'TOTP / HOTP', 'Stéganographie RGBA'],
    desc: 'Chiffrement temporel symétrique à clés éphémères (TOTP/HOTP) et encodage par stéganographie RGBA, protégé contre le rejeu.',
    long: "Algorithme de chiffrement temporel symétrique (AES-256-GCM) reposant sur des clés éphémères dérivées de TOTP/HOTP, avec un encodage par stéganographie RGBA. La clé n’est valable que pendant sa fenêtre temporelle, ce qui bloque les attaques par rejeu.",
    features: [
      'Chiffrement AES-256-GCM',
      'Clés éphémères TOTP / HOTP',
      'Stéganographie RGBA',
      'Protection contre les attaques par rejeu'
    ],
    links: { site: null, repo: null }
  },
  {
    id: 'ddos-lab',
    name: 'DDoS Lab',
    short: 'DDoS-Lab',
    cat: 'cyber',
    catLabel: 'Cybersécurité',
    icon: 'network',
    stack: ['HTTP GET flood', 'Bots', 'Nmap', 'Whois'],
    desc: 'Simulateur pédagogique de charge réseau : interface terminal rétro, supervision en temps réel et outils de reconnaissance.',
    long: "Laboratoire de test de charge réseau à but pédagogique : simulation de floods HTTP GET et de bots, interface terminal rétro, supervision en temps réel et outils de reconnaissance intégrés (Nmap, Ping, Traceroute, Whois).",
    features: [
      'Flood HTTP GET et bots',
      'Interface terminal rétro',
      'Supervision en temps réel',
      'Reconnaissance : Nmap, Ping, Traceroute, Whois'
    ],
    links: { site: null, repo: null }
  },
  {
    id: 'cryptosteganopro',
    name: 'CryptoSteganoPro',
    short: 'CryptoSteganoPro',
    cat: 'dev',
    catLabel: 'Développement',
    icon: 'keyboard',
    stack: ['Windows', 'Cryptographie', 'Stéganographie'],
    desc: 'Application de bureau Windows dédiée aux opérations cryptographiques.',
    long: "Conception et développement d’une application de bureau Windows dédiée aux opérations cryptographiques.",
    features: [
      'Application de bureau Windows',
      'Opérations cryptographiques'
    ],
    links: { site: null, repo: null }
  }
];

export const categories = [
  { id: 'all', label: 'Tous' },
  { id: 'dev', label: 'Développement' },
  { id: 'cyber', label: 'Cybersécurité' },
  { id: 'ai', label: 'IA' },
  { id: 'compiler', label: 'Compilateur' },
  { id: 'data', label: 'Données' },
  { id: 'blockchain', label: 'Blockchain' }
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
  dev: ['Solidity', 'Python', 'C', 'Java', 'JavaScript', 'PHP', 'SQL', 'HTML', 'CSS', 'Assembleur (Emu8086)'],
  tools: [
    'Docker',
    'Ghidra (NSA)',
    'Remix IDE',
    'Windows',
    'Linux',
    'APIs réseau',
    'Scapy',
    'Snort',
    'Suricata'
  ]
};

export const education = [
  {
    year: '2023 — présent',
    title: 'Diplôme d’ingénieur en informatique — Génie logiciel',
    place: 'Université Abderrahmane Mira — Béjaïa',
    desc: 'Software Engineering : bases de données, architectures applicatives, cryptographie et sécurité des systèmes.'
  },
  {
    year: '2023',
    title: 'Baccalauréat Mathématiques — moyenne 15,05 / 20',
    place: 'Lycée Mohamed Boudiaf — Tazmalt',
    desc: 'Série mathématiques, mention obtenue avec une moyenne de 15,05 / 20.'
  }
];

export const languages = [
  ['Arabe', 'Langue maternelle'],
  ['Kabyle', 'Langue maternelle'],
  ['Français', 'Courant'],
  ['Anglais', 'Professionnel']
];

export const stats = { projects: projects.length, years: 3, pulls: 100 };

export const initialNotifications = [
  {
    id: 'n0',
    icon: 'check',
    title: 'GTB v1.0 publiée',
    body: 'Le site officiel du projet est disponible.',
    time: 'il y a 2 h'
  },
  {
    id: 'n1',
    icon: 'terminal',
    title: 'Astuce',
    body: 'Tapez « neofetch » dans le terminal pour le résumé système.',
    time: 'il y a 3 h'
  }
];

/* ------------------------------------------------------------------ textes */
export const text = {};

text['/home/samuel/README.md'] = `# MEGHARBA SAMOU
### Étudiant en génie logiciel · Cybersécurité & Blockchain

Bienvenue dans mon portfolio, présenté comme un système Parrot GNU/Linux.
Tout ce que vous voyez est navigable : icônes, dossiers, terminal, applications.

## Pour commencer
  • Double-cliquez sur les icônes du bureau (un simple appui sur mobile)
  • Ouvrez le Terminal et tapez « help »
  • Menu Applications → Projets / CV / Contact / Moniteur système

## Contenu du dossier personnel
  ~/Documents/Projets     mes projets (Java, Python, C, Solidity)
  ~/Documents/Parcours    formation universitaire
  ~/Documents/Competences mes compétences techniques
  ~/Images                photo et fonds d’écran
  ~/CV.pdf                curriculum vitae
  ~/.secret               ??

## Contact
  Email    : samoumegharba76@gmail.com
  Téléphone: +213 799 655 134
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

## Langages
  Solidity · Python · C · Java · JavaScript · PHP · SQL · HTML · CSS
  Assembleur (Emu8086)

## Outils & systèmes
  Docker · Ghidra (NSA) · Remix IDE
  Windows · Linux · APIs réseau
  Scapy · Snort · Suricata

## Expertise
  Cybersécurité · Smart Contracts & Blockchain · Blue/Red Teaming
  OSINT · Reverse Engineering · Microservices
  Cryptographie · Analyse réseau

## Langues
  Arabe (maternel) · Kabyle (maternel) · Français (courant) · Anglais (professionnel)
`;

text['/home/samuel/Documents/Contact/contact.vcf'] = `BEGIN:VCARD
VERSION:3.0
N:MEGHARBA;SAMOU;;;
FN:MEGHARBA SAMOU
TITLE:Étudiant en génie logiciel — Cybersécurité & Blockchain
ORG:Université Abderrahmane Mira — Béjaïa
TEL;TYPE=CELL:+213799655134
EMAIL;TYPE=INTERNET:samoumegharba76@gmail.com
EMAIL;TYPE=INTERNET;PREF:samoumegharba210@gmail.com
URL:https://github.com/samou2
URL:https://www.linkedin.com/in/samou-megharba
ADR:;;Tazmalt;Béjaïa;;;Algérie
END:VCARD
`;

text['/home/samuel/.zshrc'] = `# ~/.zshrc — Samou Megharba
export EDITOR="nvim"
export BROWSER="firefox"

alias ll="ls -lah"
alias projets="open projets"
alias cv="open cv"
alias scan="nmap -sV"
alias update="sudo apt update && sudo apt full-upgrade"

PROMPT='%F{green}samuel@parrot%f:%F{cyan}%~%f$ '
`;

text['/home/samuel/.bashrc'] = `# ~/.bashrc — Samou Megharba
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

  1. MS-Transformer Zero-Day            IA · Transformer · CICIDS2017
  2. Security Operations Center (SOC)   3 microservices · Docker
  3. DorkLS                             OSINT · multithreading
  4. Ghidra AI                          Reverse engineering · NSA Ghidra
  5. Smart contracts Solidity           Blockchain · Remix IDE
  6. RGB-TimeCrypt                      AES-256-GCM · TOTP/HOTP · stéganographie
  7. DDoS Lab                           Réseau · Nmap · supervision
  8. MS17-010 — EternalBlue             Recherche sécurité
  9. CryptoSteganoPro                   Cryptographie · Windows
 10. Gestion de stock & chatbot         Équipe de 5 · IA
 11. C & Assembleur                     COVID-19 · Emu8086

Projets maison (hors CV) :

 12. GTB                               Java · Oracle SQL · MVC
 13. SQLI Scanner                      Java · multithreading · WAF
 14. PHP Compiler                      Java · JavaFX · analyse lexicale

Ces 14 projets sont détaillés dans l'application Projets ; les 11 premiers
correspondent à la rubrique PROJECTS du CV (PDF d'origine inclus).
`;

text['/etc/ssh/sshd_config'] = `# Configuration SSH — Samou Megharba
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
  const meta = [];
  if (p.version) meta.push('Version : ' + p.version);
  if (p.progress != null) meta.push('Avancement : ' + p.progress + ' %');
  if (p.date) meta.push('Mise à jour : ' + p.date);
  if (meta.length) t += meta.join('  |  ') + '\n\n';
  else t += '\n';
  t += p.long + '\n\n';
  t += '## Fonctionnalités\n' + p.features.map((f) => '  • ' + f).join('\n') + '\n\n';
  t += '## Liens\n';
  t += '  Site officiel : ' + (p.links.site || '—') + '\n';
  t += '  Dépôt GitHub  : ' + (p.links.repo || 'privé / non publié') + '\n';
  if (p.feed && p.feed.length) {
    t += '\n## Journal\n' + p.feed.map((f) => '  [' + f[0] + '] ' + f[1]).join('\n') + '\n';
  }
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
          kind: 'image', src: '/assets/samuel.jpg', size: '212 Kio', icon: 'image',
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
