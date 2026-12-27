# Samou Megharba — portfolio présenté comme un système d'exploitation

Le portfolio n'est plus une page qui défile : c'est un **système d'exploitation simulé**
qui démarre, demande une session, puis laisse explorer le parcours, les projets et le CV
comme on fouille un vrai disque dur — avec un terminal, un gestionnaire de fichiers et un
navigateur qui affiche le site.

- **Interface et contenu en français**, habillage ParrotOS ; **les informations système affichées
  (distribution, noyau, hôte, IP, disque, mémoire, uptime, latences) sont mesurées sur la machine
  qui héberge le serveur**, jamais écrites en dur.
- Dossier personnel simulé `/home/samuel` ; le nom d'hôte affiché est le vrai (`user@hôte`).
- **Frontend React 18 + Vite**, **backend Express** (API + service des fichiers compilés).
- **Zéro CDN** : icônes SVG maison, polices système, images locales — l'expérience fonctionne hors ligne.
- Repères visuels repris de Parrot GNU/Linux : panneau translucide avec pager 1–4, contrôles de
  fenêtre à droite, fonds sombres ; **identité visuelle : la photo de Samuel, cadrée en cercle**
  (favicon 32/180/192/512, barre du haut, fenêtre À propos, écran d'extinction) et fonds d'écran
  ParrotOS / Neon / Aurore (les anciens fonds Sharingan·Rinnegan ont été retirés de la galerie).

---

## Démarrage

```bash
npm install        # dépendances
npm run dev        # API :4000 + Vite :5173 (proxy /api)
npm run build      # compile l'interface dans dist/
npm start          # Express sert dist/ et l'API sur :4000
npm test           # test de fumée jsdom : boot, login, 14 apps, terminal, mobile
```

En production, une seule commande suffit : `npm run preview` (build + serveur).
Pour arriver directement au bureau sans attendre le démarrage : `?boot=0`.

## Le bureau

| Étape | Ce qui se passe |
| --- | --- |
| **Démarrage** | Console **bash plein écran** (pas de fenêtre) : ligne noyau, puis `uname -srm`, `hostname`, `/etc/os-release`, `ip -4 -o addr`, `df -h /`, `free -h`, `uptime -p` — les sorties viennent du serveur, puis écran de connexion. |
| **Connexion** | Le visiteur saisit son **prénom**, puis un « **Bonjour <prénom>** » s'écrit lettre par lettre et se dissout. Vient ensuite un **écran de chargement silencieux** (`src/components/Skeleton.jsx`, 900 ms) : **seulement** un anneau qui tourne aux couleurs du thème — aucun mot, aucun bloc gris — avant que l'interface réelle n'apparaisse sans transition. |
| **Barre du haut** | L'**icône soleil** ouvre un panneau **Luminosité** seul (curseur 20–100 % appliqué au bureau via `--screen-dim`, réglage de la veilleuse, lien vers le centre de contrôle) ; la **pastille d'énergie** ouvre le centre de contrôle complet et, quand aucune batterie n'est exposée, n'affiche qu'un **tiret** — plus d'icône d'extinction à côté du vrai bouton Éteindre. |
| **Bureau** | Fonds d'écran, 9 icônes, panneau KDE en haut (pager 1–4, pastille d'état, extinction), barre du bas avec la date et l'heure, **alignées sur la même ligne que les autres boutons** (hauteur 24 px, centrage vertical : plus de texte collé en haut). Les **deux barres sont transparentes** (fond d'écran visible dessous, aucun trait de séparation, texte ombré pour rester lisible) ; la **zone de notification** et la **pastille mémoire · uptime** sont également invisibles au repos et n'apparaissent qu'au survol, au focus ou quand un de leurs menus est ouvert. |

- **Barre d'état groupée** (façon panneau KDE) : une seule pastille translucide avec centre de
  contrôle, réseau, volume, batterie ou secteur, notifications (badge), extinction, corbeille et
  un chevron qui ouvre toutes les commandes du panneau — rien n'est hors d'atteinte, même quand
  la place manque.
- **Panneau haut** : menu Applications (recherche + 14 apps), Places, Système, notifications,
  réseau, volume, assistant et extinction.
- **Centre de contrôle réel** : tuiles Wi‑Fi (interface et adresse), Bluetooth (état lu par
  `bluetoothctl`), « ne pas déranger » et veilleuse (icônes qui suivent l'état), quatre raccourcis (Terminal, Fichiers,
  Moniteur, Réglages), curseurs **Affichage** et **Son** avec icône intégrée, périphérique de
  sortie audio lu dans le navigateur, état d'énergie et profil d'alimentation du serveur.
- **Calendrier** : ouvert par la **date de la barre du bas**, mois navigable, jour sélectionnable,
  **événements créables et supprimables** (conservés dans les préférences), heure et date réelles.
- **Barre du bas** : liste des fenêtres (clic = réduire/restaurer, × = fermer), corbeille,
  et la **date et l'heure réelles** (clic = calendrier).
- **Ascenseurs** : un seul style dans **toutes** les zones qui défilent (fenêtres, menus,
  fichiers, terminal, moniteur, site, calendrier) — fin, translucide, arrondi, cyan au survol,
  sans flèches ; chaque zone retient son propre défilement (`overscroll-behavior: contain`).
- **Fenêtres** : déplacement, redimensionnement, réduire / agrandir / fermer, menus
  (Fichier, Édition, Affichage…) selon l'application, titre dynamique, **recalage
  automatique** quand la fenêtre du navigateur change de taille.
- **Bureau libre** : les icônes se glissent à la souris ou au toucher, leurs positions sont
  mémorisées dans `samuel-os:desktop-icon-positions` et recadrées après redimensionnement ;
  les fenêtres restent déplaçables par leur barre de titre. Un clic ou un toucher sur la barre
  du haut : le survol à la souris ou le contact tactile déclenche une rafale de neige CSS
  (`Snowfall`), sans clic requis, sans intercepter les contrôles et avec une alternative pour
  `prefers-reduced-motion`.
- **Menus de fenêtre réels** : chaque entrée agit — « Nouvelle fenêtre » ouvre une fenêtre
  supplémentaire, « Fermer » ferme, « Agrandir / Réduire » redimensionnent, « Aller » navigue —
  et chaque raccourci annoncé (`Ctrl+N`, `Ctrl+Shift+N`, `Ctrl+W`, `Ctrl+S`, `Ctrl+L`,
  `Ctrl+H`, `F4`, `F11`…) est réellement câblé sur son entrée.
- **Clic droit** : menu contextuel façon système sur le bureau, les icônes, la barre de
  titre, la barre des tâches, la liste des fichiers et le fond d'un dossier
  (ouvrir, réduire, fermer, importer, supprimer, propriétés…).
- **Personnalisation** : Paramètres → thème (Echo, Breeze, Breeze Dark, Breeze Twilight,
  Amber, Nord), fonds d'écran intégrés **tous supprimables** (bouton corbeille sur chaque
  carte + « Restaurer les fonds supprimés »), **import de fonds personnels (image ou vidéo)**,
  affichage des icônes du bureau, animations.
- **Verrouillage, veille, redémarrage, extinction** réels (avec réinitialisation de session).
- **Réglages qui agissent vraiment** : luminosité et veilleuse filtrent le bureau, le volume
  du panneau s'applique à la lecture du Lecteur multimédia, « ne pas déranger » coupe les
  bulles de notification (tout en gardant l'historique).

## Applications

| Application | Ce qu'elle contient |
| --- | --- |
| **Fichiers** | Le disque complet : `/home/samuel` (Bureau, Documents, Images, Musique, Vidéos, Téléchargements), Projets, Parcours, Compétences, Contact, CV. Fil d'Ariane, fichiers cachés, **import par glisser-déposer** avec rangement automatique. |
| **Corbeille (réelle)** | Supprimer un média ne l'efface plus : le fichier est **déplacé dans `uploads/trash`** et listé dans la corbeille (`GET /api/trash`). On peut le **restaurer** (`POST /api/trash/:id/restore`), l'**effacer définitivement** (`DELETE /api/trash/:id`) ou vider la corbeille d'un coup. Les fonds d'écran importés supprimés passent par la même corbeille. |
| **Terminal** | Shell français complet (voir plus bas), historique, tabulation, thèmes, œufs de Pâques. L'invite est la vraie zone de saisie ; le curseur ▋ décoratif qui traînait en dessous a été retiré. |
| **Navigateur** | **Un navigateur, rien d'autre** : un champ d'adresse et de recherche, et des raccourcis (Portfolio, GitHub, LinkedIn, DuckDuckGo, CV). Une adresse saisie s'ouvre **telle quelle dans un vrai onglet** ; une **recherche affiche ses résultats dans la fenêtre** (le serveur interroge DuckDuckGo, puis Bing en RSS, via `GET /api/search?q=`, 12 résultats max, cache 10 min) avec des **titres et extraits bornés à deux/trois lignes** dans une liste qui défile, des **liens de suivi Bing décodés** (le vrai domaine s'affiche, jamais `bing.com/ck/a`) et une mise en page qui se resserre sous 560 px — **aucun onglet n'est ouvert**, seul le clic sur un résultat ouvre la page réelle. Aucun site simulé, aucune page interne, ni titre ni note. |
| **Projets** | **14 projets** : les **11 du CV** (MS-Transformer Zero-Day, SOC microservices Docker, DorkLS, Ghidra AI, contrats Solidity, RGB-TimeCrypt, DDoS Lab, MS17-010, CryptoSteganoPro, StockVison, C & assembleur) + 3 projets maison (GTB, SQLI Scanner, PHP Compiler) — filtres, recherche, fiches détaillées, et **ajout d'un projet** depuis l'application (nom, catégorie, technologies, description, fonctionnalités, liens) : il rejoint la collection, apparaît dans la grille, l'Assistant et le Terminal, se retire via « Retirer » et reste après rechargement. Chaque fiche propose aussi **« Modifier »** : le formulaire est prérempli, les projets intégrés et perso sont modifiables sans doublon, et les changements sont conservés dans `projectEdits` / `customProjects` puis repris par l’Assistant et le Terminal. Sur **tablette et téléphone**, la recherche, « Nouveau projet », le formulaire et ses actions suivent **la largeur de la fenêtre Projets** (`@container win`) : une seule colonne sur téléphone, zones tactiles et défilement interne pour ne rien faire disparaître. |
| **CV** | Le **PDF d'origine affiché tel quel** dans la fenêtre (`<iframe>`), avec téléchargement et ouverture dans un onglet — aucun CV reconstruit en HTML. |
| **Éditeur** | Fichiers texte du système modifiables (README des projets…) ; `Ctrl+S` enregistre, le contenu est restauré au rechargement. |
| **Visionneuse** | Images du dossier `/home/samuel/Images`, y compris celles importées. |
| **Lecteur multimédia** | Lit les vidéos, sons et images importés (contrôles natifs, playlist, suppression). |
| **Contact** | Formulaire relié à `POST /api/contact` (validation, anti-spam, confirmation). |
| **Photo 3D** | Application du bureau **juste sous « Contact »** : on **importe une photo**, sa luminance devient un relief — **en séparant la forme de l'ombrage** : une ombre portée, un vignettage ou un ciel voilé sont des dégradés larges et doux, ils ne soulèvent plus la matière, et les pentes trop raides sont ramenées en rampes (plus de marches d'escalier) — et quand le fond est nettement distinct du sujet, la **silhouette se détache** : le sujet en relief au-dessus du **fond à plat** (le ciel ne fabrique aucune bosse), la photo reste entière — **objet façon sticker** (comme les autocollants 3D découpés au laser) : le dos est la **même surface bombée en sens inverse** autour d'un plan médian (objet gonflé façon autocollant : **6 % d'épaisseur sur le fond plat**, davantage sous le sujet, et un bombage réglé par `STICKER_DOME`), reprise dans le **même gabarit** que la face — donc aucune paroi ne peut dépasser — et une **tranche verticale ferme le pourtour** — le maillage est un **volume fermé**, donc **aucun creux ni vide** quand on le retourne, aucun panneau plat, aucun second objet. Le verso porte la **photo lisible à l'endroit** (UV retournées) mais **teintée** — dé-saturée et tiédie par `MATERIAL.backMix`, donc **pas la face clonée au pixel près** — et le **relief éclairé** (normales pointées vers l'arrière) ; la **tranche** n'est pas de la photo étirée mais une **couleur de découpe** (blanc cassé mélangé au bord réel de la photo), plus claire sur son liseré et plus sombre au fond de la coupe ; la silhouette ne dépasse jamais le cadre. Scène façon studio : **fond en dégradé**, **ombre douce** sous l'objet, **ombres de contact** qui assombrissent les creux, lumière à trois sources **et liseré de contour**, réglée par une **table `MATERIAL` unique qui génère aussi le code du shader** — le rendu WebGL (par fragment) et le rendu logiciel (par sommet) ne peuvent plus raconter deux objets différents ; le rendu logiciel **dessine toutes les facettes** et laisse la profondeur seule trier : éliminer les faces d'après la normale lissée de leurs sommets ouvrait des **bandes de fond à travers l'objet** (jusqu'à 4 508 pixels sur une vue de 300 × 200), et l'orientation réelle du triangle à l'écran n'y suffit pas non plus — la coque bombée est **auto-intersectée dans les fortes pentes**, une facette « arrière » s'y trouve donc parfois la plus proche ; coût assumé **~5 à 10 ms de plus à 900 × 600 (25 → 28-35 ms selon l'angle)** sur le seul rendu de secours — qui ne **rejette plus ses tampons** à chaque image (le même tampon est resservi, la parité avec l'appel isolé est testée) — contre un objet percé (le test compte les pixels de fond enclos : 48 avant, 10 aujourd'hui), **rotation lente automatique** (« Rotation auto »), réglage du relief, molette pour zoomer, retour à la vue de départ. Le bouton **« Profondeur IA »**
(désactivé par défaut) remplace la clarté par la **distance réelle des objets**, estimée **sur
l'appareil** par un modèle de vision — **Depth Anything V2 Small** (Vision Transformer 24,8 M de
paramètres, export ONNX quantifié int8 de **27 Mo** — **26,0 Mio** tels que l'interface les affiche — licence **Apache-2.0** ; fichier
`public/models/depth-vits-q8.onnx`, provenance et **SHA-256** vérifié dans
`public/models/NOTICE.md`) exécuté par **onnxruntime-web en WebAssembly**. Le modèle est
téléchargé **une seule fois depuis ce site** (jamais un CDN) puis gardé en cache ; compter
**quelques secondes** la première fois. Sur **appareil serré** (mémoire ≤ 4 Go, ou écran
tactile étroit — le cas de Safari et Firefox qui ne déclarent pas leur mémoire),
`src/os/depth.js::depthBudget` réduit la voilure : **un seul thread** au lieu de quatre,
entrée de **336 px** au lieu de 518, grille de maillage **144** au lieu de 256 — moins
d'arena de calcul et beaucoup moins de triangles dans la carte graphique, qui est ce qui
faisait **reprendre le contexte WebGL** quand la mémoire manquait. Le signal retenu est le
**pointeur grossier** (`matchMedia('(pointer: coarse)')`) et non la largeur de fenêtre : une
**tablette en paysage** (1 024 px et plus) se croyait desktop et se faisait prêter 4 threads. Cette reprise est
désormais écoutée (`webglcontextlost`) : l'application **bascule sur le rendu logiciel** au
lieu de piloter un contexte mort et d'afficher des lignes arrachées. L'indicateur de
téléchargement est **regroupé à un affichage par 120 ms** (`progressGate`) : le navieur
livre le fichier par milliers de morceaux, et chacun provoquait trois re-rendus. Si le téléchargement ou le calcul échoue, le relief
**revient à la luminance** et la raison est affichée (`src/os/depth.js`).
**Trois garde-fous d'affichage sur mobile**, mesurés dans `scripts/smoke-test.mjs` : le
**vertex shader déclare `precision highp float`** (sur GPU mobile, une position en
`mediump` — 10 bits de mantisse entre 1 et 2 — quantifie le profondeur et trace des arêtes
en escalier, jamais visibles sur un poste de travail) ; le tampon de dessin est **plafonné en
nombre de pixels** — **1,4 Mpx** sur écran tactile, **3,2 Mpx** sur bureau (`surfaceScale`) —
car une tablette 1 488 × 1 136 en densité 2 réclame 3,8 Mpx multi-samplés, allocation que le
pilote refuse ou rogne ; et le canvas est **rekalé sur le tampon réellement alloué**
(`syncBuffer`, qui lit `gl.drawingBufferWidth/Height`) puisque `gl.viewport` au-delà de ce
tampon laisse des **bandes non peintes** à l'écran. Le contexte est ouvert avec
**`preserveDrawingBuffer: true`** : la boucle ne redessine que sur image sale, et un
compositeur mobile rejette le tampon entre deux affichages — le canvas montre alors de la
mémoire périmée, c'est-à-dire des traits arrachés. Le bouton
**« Télécharger la 3D »** écrit un vrai fichier **OBJ** (sommets colorés + facettes triangles, **volume fermé** : face, dos bombé et tranche), lisible dans Blender, MeshLab ou Windows 3D Viewer. Rendu par la **carte graphique (WebGL)** en une passe ; si le pilote refuse de dessiner, le **même objet est rendu en JavaScript** (moins de 60 ms par image, cadencé à 50 ms) — la photo reste toujours visible. Tout est calculé dans le navigateur (`src/os/photo3d.js` : luminance **ou profondeur du modèle** →
grille → silhouette → maillage en volume clos (face + dos + tranche), caméra cadrée sur la boîte orientée de l'objet et rendu de secours ; `src/os/depth.js` : estimation
locale de la profondeur ; `src/apps/Photo3D.jsx` : shaders et studio), sans bibliothèque 3D, et **la
photo ne quitte jamais l'appareil**. Le bouton **« Profondeur IA activée/désactivée »** affiche explicitement son état (`aria-pressed`) et mémorise ce réglage sur l'appareil. |
| **Moniteur système** | Deux machines, deux sources : les relevés réels du **serveur** (`/api/system` : charge CPU, mémoire, disque, uptime, noyau, interfaces, rafraîchis toutes les 6 s) et une section **« Votre machine (visiteur) »** lue dans le navigateur (système, navigateur, écran, cœurs, mémoire, fuseau, langues) — avec le **nom saisi à la connexion** dans « Utilisateur ». |
| **Animations des fenêtres** | **Réduction animée** : la fenêtre **entière** rétrécit (mise à l'échelle homothétique, contenu non écrasé) vers son bouton de la barre inférieure, avec un **léger fondu** sur les derniers 35 % ; la restauration rejoue exactement l'inverse. **Aucun `clip-path`, aucun masque** : seule une transformation `translate + scale` est animée, donc la fenêtre n'est jamais tronquée et sa position/sa taille (déplacée ou agrandie) sont intactes à la fin — l'animation est annulée, pas laissée en place. Un seul mouvement vivant par fenêtre : réduire puis restaurer aussitôt restaure vraiment (la réduction en vol est annulée), et des clics rapides ne bloquent jamais l'état. La fenêtre **ne réapparaît jamais en grand** une fraction de seconde après la réduction : l'action de masquage s'applique *avant* le retrait de l'animation, qui conserve sa dernière image (rétrécie, transparente) jusqu'à ce que la fenêtre soit réellement cachée. Durée **300 ms** par défaut, réglable de 150 à 1200 ms ; fermeture animée optionnelle vers un bord choisi (haut par défaut, bas, gauche, droite). Réglages dans Paramètres → **Animations**. Coupé automatiquement si `prefers-reduced-motion`, si les animations sont désactivées, ou si le navigateur ne fournit pas `Element.animate` — l'action est alors immédiate. Origine de l'idée : le module Windhawk *MacOS Minimize Animation*, dont la géométrie a été abandonnée au profit de ce rétrécissement sans découpe. |
| **Paramètres** | **Langue de l'interface** (français / anglais, mémorisée), thèmes avec aperçu, fonds d'écran intégrés ou importés (image, vidéo MP4/WebM) — **chacun avec son bouton de suppression**, restauration des fonds masqués, **« Revenir au fond précédent »**, options du bureau, **animations des fenêtres** (génie, durée, fermeture), réinitialisation — les **listes déroulantes** sont dessinées par le système (chevron tracé, fond sombre, liste sombre via `color-scheme: dark`) au lieu du contrôle natif gris — sans pied de page ni note sur le stockage. Un **GIF** importé sans bloc de boucle est réparé à l'import (`src/os/gif.js` : extension `NETSCAPE2.0` insérée, trames et palette intactes) pour que l'animation ne se fige pas sur la dernière image, et un fond animé est affiché **une seule fois** (sans la copie floue doublée). Un fond importé s'affiche **entier** (jamais coupé ni étiré) sur un **flou de lui-même**, et sa suppression passe par la corbeille. Le **fond par défaut est la photo du portfolio** (`samuel-photo`, `public/assets/samuel.jpg`) : affichée **entière** (`object-fit: contain`), jamais recadrée ni étirée, sur un flou d'elle-même. Seuls les profils restés sur l'ancien fond par défaut (ParrotOS 7.5) ou sans choix passent à la photo lors de la mise à jour ; un fond choisi à la main ou importé est conservé. Le fond choisi n'est **jamais** remplacé par le système : il ne bascule sur le fond par défaut que si son identifiant n'existe plus (galerie et fonds importés confondus), et le dernier fond quitté reste accessible en un clic. |
| **Réseau** | Mesures réelles (`/api/network`) : interfaces, adresse IPv4, MAC, passerelle, DNS, Wi-Fi, et **test de connexions réel** (DNS + TCP 443 vers 5 hôtes, latences mesurées côté serveur). |
| **À propos** | Fiche système et stack. L'en-tête « Un portfolio, présenté comme un système d'exploitation », le bloc **Crédits** et la mention légale ont été retirés. |
| **Assistant Samuel** | Fenêtre en **verre dépoli** (`backdrop-filter`, halos animés, messages et bulles qui apparaissent en fondu) sur poste de travail ; sur **écran tactile étroit**, le verre devient un **plein opaque de même teinte** (`@media (pointer: coarse) and (max-width: 900px)` dans `src/styles/os.css`) — un flou recalculé à chaque image sur un contenu animé est la cause connue des bandes arrachées sur GPU mobile. Réponses **calculées** : recherche générique dans les projets (nom, identifiant, techno), compétences, parcours, langues, coordonnées, mesures live `/api/system`, informations du visiteur et nom de session ; il peut ouvrir une application. Aucune réponse n'est inventée : sans données, il le dit. Il **suit la langue du bureau** : message d'accueil, sous-titre, réponses, boutons proposés et repli passent en anglais par `t()` (les phrases françaises servent de clés), le message d'accueil se retraduit à chaud quand on change de langue, et les questions **en français comme en anglais** sont comprises (mots-clés des deux langues, dates et unités au format de la langue). Les textes **éditoriaux** (bio, CV) restent en français. L'ancienne mention « données réelles · mesures live » et le badge « Profondeur IA activée/désactivée » ont été retirés de l’Assistant. Le réglage reste accessible dans Photo 3D. |
| **Phrase d'accueil** | Au premier affichage du bureau (une fois par session), une **petite phrase** de présentation se pose en bas de l'écran — fondu + montée légère, pastille d'accent —, reste le temps de la lire (6,2 s), puis **se dissipe** (fondu + flou vers le haut) et disparaît du DOM. Un clic la renvoie aussitôt ; `prefers-reduced-motion` remplace le mouvement par un simple fondu. Il n'y a **plus de fenêtre « Bienvenue »** : le bureau s'ouvre directement. |
| **Certifications** | **Application à part entière**, ouverte par son **icône du bureau juste sous « Projets »** (menu Applications → Portfolio, terminal `open certifications`, assistant). Un certificat au moins est **livré avec le dépôt** (`public/certifications/`, listé dans `src/os/certifications.js` → `BUILTIN_CERTIFICATIONS`) : il est donc visible par **tous les visiteurs, y compris sur Vercel** où rien ne persiste, et il n'est pas supprimable (marqueur « livré avec le portfolio »). Les certificats sont **importés** (PDF, PNG, JPEG, WebP, 25 Mo max) et **réellement enregistrés sur le serveur** (`server/uploads/certifications/` + `server/data/certifications.json`) : ils réapparaissent au rechargement et après un redémarrage, se consultent dans un aperçu intégré (iframe pour un PDF, image sinon, Échap pour fermer) et se suppriment depuis la carte, fichier compris. Rien n'est simulé : si l'écriture échoue (ou sur un hébergeur sans disque persistant comme Vercel), l'import est **refusé avec le motif** au lieu d'être affiché « pour la session ». |

## Basket paramétrique dans Photo 3D

Le bouton **« Modèle basket »** charge une basket entièrement calculée localement dans
`src/os/sneaker3d.js`, sans photo ni service externe. Le modèle paramétrique comporte une
semelle noire à base plane et une semelle moyenne blanche continue, un avant-pied turquoise,
une tige bleu royal, trois bandes orange symétriques sur chaque face, une languette et des
lacets. L'ouverture du col est un vrai renfoncement avec un insert sombre et un liseré ;
les deux faces sont générées avec les mêmes profils. La texture de maille est une palette
générée sur canevas, avec des marges qui empêchent les bavures de couleurs. Le rendu WebGL
et le repli JavaScript utilisent le même maillage, et **« Télécharger la 3D »** exporte les
sommets colorés et les facettes dans un OBJ sans ajouter le fond du studio ni son ombre.
L'import d'une photo reste disponible et repasse automatiquement au relief photo classique.

## Le terminal

```
help · ls · cd · pwd · cat · tree · open · projects · skills · parcours · contact
stats · about · status · neofetch · whoami · id · uname · date · uptime · ps
free · df · ping · nmap · sudo · apt · theme · wallpaper · history · clear · exit
lock · reboot · poweroff · matrix
```

Quelques exemples :

```bash
cd Documents/Projets/GTB && cat README.md
open gtb            # ouvre la fiche du projet dans le navigateur
open cv             # ouvre le CV
theme twilight      # change de thème
wallpaper aurora    # change de fond d'écran
neofetch            # logo Parrot + configuration
ping github.com     # latence simulée
nmap -sV localhost  # clin d'œil cybersécurité
status              # interroge /api/status
```

Tabulation pour compléter les chemins et les commandes, ↑/↓ pour l'historique.

## Arborescence

```
/                       Système de fichiers
├── etc, usr, var…      entrées système (lecture)
├── home/samuel
│   ├── Bureau          raccourcis du bureau
│   ├── Documents
│   │   ├── Projets     les 14 projets, un dossier par projet (README, liens)
│   │   ├── Parcours    cursus, diplômes, certifications
│   │   ├── Competences langages, outils, domaines
│   │   └── Contact     coordonnées
│   ├── Images          avatar, logo, fonds d'écran
│   └── Téléchargements CV, archives
└── corbeille          fichiers supprimés, restaurables
```

Tous les contenus du portfolio vivent dans `src/os/data.js` ; l'arborescence
(`fsTree`) est générée à partir des mêmes données que l'API.

## API Express

| Route | Réponse |
| --- | --- |
| `GET /api/health` | État minimal du service |
| `GET /api/profile` | Identité, coordonnées, liens |
| `GET /api/projects` | Les 14 projets et leurs métadonnées |
| `GET /api/skills` | Compétences, parcours, langues, statistiques |
| `GET /api/status` | Version, nœud, uptime, nombre de messages, pile technique |
| `GET /api/system` | Système réel : hôte, distribution, noyau, CPU, mémoire, disque, réseau (lecture `/proc`, `df`, `uname`) |
| `GET /api/network` | Interfaces (`ip -j addr`), adresse, MAC, passerelle, DNS, Wi-Fi |
| `GET /api/network/test` | Test réel : résolution DNS + poignée de main TCP 443 sur 5 hôtes connus, latences en ms |
| `GET /api/search?q=…` | Recherche web réelle : `server/search.js` essaie, dans l'ordre, **DuckDuckGo en POST** (le GET renvoie `202` « anomaly » depuis un centre de données), **Bing en RSS** (`format=rss`, flux XML propre), **DuckDuckGo Lite en POST**, **Yahoo** puis **Bing HTML** ; titre, domaine, extrait, liens `uddg`/`RU=` décodés, 12 max, cache mémoire 10 min, budget total 25 s — `502` explicite **avec la liste des moteurs essayés et leur code** (`injoignable`, `202`, `500`…), affichée sous le message d'erreur |
| `POST /api/contact` | `{ name, email, message }` — validation (≥ 10 caractères), limite 20 s/IP, ajout dans `server/data/messages.jsonl` et relais vers `CONTACT_WEBHOOK` si la variable est définie |
| `GET /api/media` | Médias importés (images, sons, vidéos) + dossiers cibles |
| `POST /api/upload?name=…` | Corps binaire (image/audio/vidéo, 150 Mo max), rangement par type, métadonnées dans `server/uploads/index.json` |
| `DELETE /api/media/:id` | Supprime le fichier et son entrée |
| `GET /api/certifications` | Certificats réellement enregistrés (index `server/data/certifications.json`) |
| `POST /api/certifications?name=…&title=…` | Corps binaire **PDF, PNG, JPEG ou WebP** (25 Mo max) : signature du fichier vérifiée, écriture dans `server/uploads/certifications/` + entrée d'index — le certificat survit au rechargement **et** au redémarrage du serveur |
| `DELETE /api/certifications/:id` | Efface le fichier **et** l'entrée d'index |

Le serveur sert `dist/` avec repli SPA, et renvoie une 404 JSON pour les routes API inconnues.

## Déploiement

### Vercel (dépôt GitHub)

Le dépôt est prêt pour un import direct : `npm run build` compile le frontend dans `dist/`,
et `api/index.js` sert **toute l'API Express** comme fonction serverless — `vercel.json`
réécrit `/api/(.*)` vers cette fonction, qui reçoit le chemin d'origine.

1. `vercel.com/new` → *Import Git Repository* → `SAMOU2/MyPortfolio`
2. Framework **Vite**, build `npm run build`, dossier de sortie `dist` (déjà décrit dans `vercel.json`)
3. *Deploy* → `https://<projet>.vercel.app`

Variables d'environnement (Project → Settings → Environment Variables) :

| Variable | Effet |
| --- | --- |
| `CONTACT_WEBHOOK` | URL Formspree / Zapier / Make : chaque message du formulaire y est relayé en `POST`. Sans elle, le message n'est écrit que dans `/tmp` et disparaît. |
| `DATA_DIR` / `UPLOAD_DIR` | Force le dossier d'écriture des messages et des médias |

Ce qui change par rapport à un serveur permanent, et pourquoi :

| Sujet | Local / Render | Vercel |
| --- | --- | --- |
| API | serveur Express qui écoute en continu | même application, exécutée à la demande |
| Messages du contact | `server/data/messages.jsonl` | `/tmp` (éphémère) → `CONTACT_WEBHOOK` pour une vraie livraison |
| Corbeille | `server/uploads/trash/` + `trash.json` | `/tmp` (éphémère) : vidée au redéploiement |
| Import de médias | `server/uploads/` | refusé côté serveur (disque en lecture seule, corps limité à 4,5 Mo) ; le navigateur prend le relais, le fichier reste visible pendant la session |
| Mesures système | celles de la machine hôte | celles de la fonction Vercel (Linux, quelques secondes de vie) |
| Page 404 | `dist/404.html` renvoyée avec le code 404 | idem : Vercel sert `404.html` pour les chemins inconnus |

### Render / VPS / machine locale

```bash
npm install && npm run build && npm start
```

Le serveur écoute `0.0.0.0:4000` (`PORT` et `HOST` configurables) et sert le site **et**
l'API depuis le même processus, sans configuration supplémentaire.

## Structure du projet

```
index.html               entrée Vite (favicon = logo Parrot)
server/app.js            application Express : API + fichiers statiques (exportée)
server/index.js          lanceur local / Render : écoute le port
api/index.js             fonction serverless Vercel : la même application
vercel.json              réglages Vercel : build Vite, dist, /api/* → fonction
src/main.jsx             montage React
src/App.jsx              machine d'états boot → login → bureau (+ verrouillage/extinction)
src/os/data.js           source de vérité : profil, projets, compétences, thèmes, arborescence
src/os/os.jsx            contexte bureau : fenêtres, espaces, préférences, notifications
src/os/icons.jsx         icônes SVG (aucune dépendance)
src/components/          Boot, Login, Window, panneaux, icônes, toasts, graphiques
src/apps/                les 15 applications + registre
src/os/media.js          médiathèque : import, liste, suppression, repli local
src/styles/os.css        feuille unique (bureau + applications + responsive)
public/assets/           CV_Megharba_Samou.pdf, samuel.jpg, fonds d'écran
public/legacy/           ancienne version du site, toujours accessible
scripts/smoke-test.mjs   test de fumée jsdom
```

## Références visuelles

- Habillage repris des captures ParrotOS : panneau translucide avec pager 1–4, contrôles de
  fenêtre à droite, menu catégorisé, fonds sombres. La date et l'heure vivent dans la barre du
  bas, comme sur la capture du bureau.
- Aucun numéro de version de distribution n'est affiché en dur dans l'interface : ces libellés
  ont été retirés au profit des valeurs réelles.

## Centre de contrôle (réglages réels)

| Réglage | Effet réel | Source |
| --- | --- | --- |
| Luminosité | filtre `brightness()` appliqué au bureau, mémorisé | préférences locales |
| Veilleuse | filtre chaud `sepia()` appliqué au bureau | préférences locales |
| Son | volume appliqué aux `<video>`/`<audio>` du Lecteur, bip de contrôle | préférences locales + Web Audio |
| Ne pas déranger | supprime les bulles, garde la liste des notifications ; l'icône suit l'état (cloche normale ↔ **cloche barrée** dans la tuile et dans la barre du haut, badge de compteur masqué) | préférences locales |
| Énergie | niveau/état de batterie, secteur, gouverneur CPU | `/api/system` → `/sys/class/power_supply` |
| Mode d'énergie | Efficacité / Équilibré / Performance change la fréquence réelle des relevés `/api/system` (30 s / 6 s / 2 s) | préférences locales |
| Bluetooth | état réel du contrôleur | `bluetoothctl show` (sinon « indisponible ») |
| Calendrier | événements ajoutés/supprimés, mois navigable | préférences locales |

## Mesures réelles

- L'écran de démarrage, la connexion, le **Réseau**, le **Moniteur système** et le
  **Terminal** (`uname`, `uptime`, `free`, `df`, `ip`, `neofetch`, `ping`, `nmap`) affichent
  les valeurs de la machine qui héberge le serveur : commandes bash en **liste blanche**
  (aucune saisie utilisateur) exécutées par `server/probe.js`, puis exposées en JSON par
  Express. Si l'API n'est pas joignable, l'interface le dit au lieu d'inventer des chiffres.
- Le test de connexions n'accepte que les cinq cibles connues (pas de sonde arbitraire) et
  met ses résultats en cache 3 s.
- La **barre du bas** affiche un compteur d'état compact, juste avant l'heure : un **vrai graphe
  SVG** façon moniteur de charge de Kali/XFCE — courbe des 28 dernières mesures sur `/api/system`
  (relevé toutes les 6 s), aire dégradée sous la courbe, point courant, couleur par palier
  (vert < 60 %, orange < 85 %, rouge au-delà). L'échelle verticale se cale sur la variation
  réelle avec une marge adaptative : même une mémoire très stable reste une courbe lisible.
  Un clic ouvre le moniteur système ; si l'API ne répond pas, le compteur passe en rouge
  « hors ligne ». L'uptime s'efface sous 1100 px ; sous 760 px le compteur, l'heure et la
  corbeille se resserrent pour tenir **sur une seule ligne** (le graphe reste visible) ;
  seul le chiffre s'efface sous 330 px.
- **Identité affichée** : le panneau haut et l'invite du terminal montrent le **nom saisi à la
  connexion**, jamais `utilisateur@hôte` du serveur ; le terminal n'affiche plus le nom d'hôte.
- **Bureaux** : le sélecteur ne numérote que les bureaux **occupés** (plus celui affiché), et un
  bouton **+** crée le suivant (jusqu'à 9).
- **Assistant** : plus de bouton dans le panneau haut ni d'étiquette `samuel@parrot` — une **sphère
  flottante** est un **vrai bouton** ancré au **bord droit**, à **25 % de la hauteur**, avec une dérive
  verticale lente (désactivée si `prefers-reduced-motion`). L'image est la sphère fournie, **animée**
  (`public/assets/assistant-orb.gif` : 364×364, 48 trames, fond transparent, boucle ; même image,
  palette optimisée, 1,29 Mo) ; sur petit écran (`max-width: 760px`) un `<source>` sert la version
  fixe `assistant-orb.png` (297×307, RGBA, importée telle quelle) pour ne pas charger l'animation.
  Un clic ouvre l'assistant.
- **Photo de profil** : `public/assets/samuel.jpg` est la photo **complète** fournie
  (1083 × 1254, portrait) ; la connexion l'affiche en entier (`object-fit: contain`),
  sans recadrage carré ni vignette circulaire.
- La console de démarrage décrit **la machine du visiteur** (système, navigateur, écran, langues,
  fuseau horaire, cœurs, réseau) lue via les API du navigateur — chaque visiteur voit sa propre
  configuration, pas celle du serveur.
- Le lecteur multimédia affiche un **spectre audio réel** : le son est branché sur un
  `AnalyserNode` et les barres suivent les fréquences effectivement jouées.
- Le terminal affiche une invite `utilisateur@hôte` réelle (mesurée par la sonde), et ses commandes
  `uname`, `uptime`, `free`, `df`, `lsblk`, `ip`, `ps`, `neofetch`, `ping`, `nmap` renvoient
  des valeurs réelles ; les menus Édition savent copier la sélection ou l'adresse réseau.

## Notes

- **Persistance** : les médias importés (images, sons, vidéos) sont enregistrés côté serveur
  (`server/uploads/`, ignoré par Git) et rechargés au démarrage ; les fonds importés sont
  rangés dans les préférences locales et réappliqués après rafraîchissement. Sur un
  hébergeur serverless (Vercel), l'import reste local au navigateur : voir « Déploiement ».
- **Mobile / petites fenêtres** : les fenêtres s'ouvrent en plein écran sous 760 px ; les icônes du
  bureau passent d'une colonne (grand écran) à une **grille de 4 puis 3 colonnes** avec défilement
  interne — plus de colonnes cassées ni d'icônes sous la barre du bas ; les **menus du panneau
  défilent** horizontalement pour que la **pastille reste toujours visible** ; le pager d'espaces de
  travail, la batterie, la corbeille et l'étiquette utilisateur s'effacent au fil des paliers ;
  les menus Système/Assistant s'effacent sous 520 px ; les **menus du panneau**
  (Applications, Places, Système, centre de contrôle, notifications, calendrier) sont bornés à la
  largeur de l'écran et passent en **pleine largeur avec une seule colonne** sous 560 px.

### Langues (français / anglais)

`src/os/i18n.js` porte la langue de l'interface. Chaque texte français sert de **clé**
(`t('Paramètres')` renvoie « Settings ») : une chaîne sans traduction reste telle quelle, ce qui
permet d'enrichir le lexique sans rien casser. Le choix se fait dans **Paramètres → Langue**, il est
mémorisé (`localStorage`, clé `samuel-os:lang`) et s'applique immédiatement à tout le bureau :
panneaux, menus, applications, connexion, assistant, navigateur, fichiers…

Le **contenu éditorial** (descriptions de projets, parcours, biographie) reste dans sa langue
d'origine : c'est du contenu, pas de l'interface.

### Nom de domaine

Le nom de domaine (`samoumegharba.com`) vient de `profile.domain`, et l'adresse réellement
déployée — utilisée par le raccourci « Portfolio » du navigateur, la sonde réseau et la
documentation — de `profile.website` (`samoumegharba.vercel.app`). Les deux se changent en **une
ligne** dans `src/os/data.js`.

### Téléphones : paliers calés sur les formats réels

| Palier CSS | Formats couverts | Exemples | Ce qui change |
| --- | --- | --- | --- |
| `≤ 480 px` | tous les téléphones en portrait | 5,8" → 6,9" | zones sûres (encoche, barre gestuelle), barres de menus défilantes, menus flottants bornés, `overflow-wrap` sur les textes longs, titres en `clamp()` |
| `≤ 430 px` | grands formats et en dessous | iPhone 17 Pro Max, Galaxy S25 Ultra | grilles de contact/statistiques sur une colonne, panneau plus serré, marges de site réduites |
| `≤ 390 px` | compacts et en dessous | iPhone 16e, Galaxy S25, Pixel 8a | icônes du bureau en 3 colonnes compactes, recherche du navigateur réduite |
| `≤ 360 px` | très compacts | iPhone SE, Galaxy A0x | tuiles et boutons de panneau encore réduits, tâche 32 px |
| `hauteur ≤ 520 px` | téléphones en paysage | 844 × 390, 932 × 430 | panneaux amincis, icônes en 6 colonnes, accueil de connexion compact |

Sur iOS, les champs de saisie passent à 16 px (en dessous, le navigateur zoome et casse la mise en page)
et `text-size-adjust` empêche le redimensionnement automatique du texte. Le test de fumée rejoue le
bureau à **10 définitions d'écran** (320 → 480 px, plus deux paysages).
- **Page 404** : `public/404.html` — **juste l'illustration animée** « marche sur la Lune », version
  **15 pouces** (`public/assets/404-marche-sur-place.gif`, **1920 × 1080**, 96 images, ~1,2 Mo, boucle
  infinie), qui contient déjà le « 404 », son message et son bouton dessiné. Le GIF **remplit toute la
  fenêtre** : il est mis à l'échelle pour couvrir l'écran (`max(100vw, 100dvh × 1920 / 1080)` × 1,02,
  ratio conservé) et **centré sur les deux axes**, donc **aucun cadre, aucune marge, aucun coin
  arrondi**, le fond de page n'est jamais visible et le bouton dessiné en bas de l'illustration reste
  toujours dans l'écran (la découpe est symétrique ; sur un écran 16/9 l'image tombe pile). Le bouton
  dessiné « GO BACK TO EARTH » est **cliquable** : une zone invisible placée
  exactement dessus (mêmes pourcentages que le dessin, 37,1 % / 73,3 % / 25,7 % / 7,2 %) ramène au
  bureau via `<a href="/">`, avec un halo au survol et un contour au clavier. La page n'ajoute
  **aucun** texte visible ni pied de page (le mot « 404 » reste dans le `<title>` et pour les
  lecteurs d'écran). Elle est
  servie avec un vrai code HTTP 404 pour toute adresse inconnue : le bureau vit sur `/`, tout le
  reste est une page introuvable. En production c'est Express qui la renvoie, en développement un petit greffon de
  `vite.config.js` (`samou-404`), et les hébergeurs statiques (Vercel, GitHub Pages) l'utilisent
  aussi. **Pour la voir : ajoutez n'importe quoi à l'adresse**, par exemple `/page-inexistante`.
  Déclencheurs normaux : adresse jamais existée, page renommée ou supprimée, vieux lien,
  faute de frappe. Ce ne sont **pas** des 404 : `/` (le bureau), `/legacy/` (ancien site),
  `/assets/…` (fichiers réels), `/api/…` (l'API répond son propre JSON).
- **Sans JavaScript ou sans réseau**, l'ancien site reste disponible sur `/legacy/index.html`.
- Les messages envoyés via le formulaire sont stockés côté serveur uniquement
  (`server/data/messages.jsonl`, ignoré par Git).
- Le test de fumée démarre l'application réelle dans jsdom et vérifie le démarrage, la
  connexion, les applications, les commandes du terminal, le formulaire, les thèmes,
  le verrouillage, les fenêtres, les espaces de travail (numérotés à la demande), le navigateur
  (adresse, recherche, raccourcis réels), l'import d'un
  média, les menus contextuels, l'import/suppression/restauration d'un fond d'écran, le recalage des
  fenêtres, les mesures réelles (réseau, moniteur, terminal) et l'affichage mobile.
- L'ancien README du bureau a été retiré : le fichier reste consultable dans
  Fichiers → Dossier personnel.

## Contact

MEGHARBA SAMOU — étudiant en génie logiciel, Cybersécurité · Blockchain · OSINT
Tazmalt / Béjaïa, Algérie · [samoumegharba76@gmail.com](mailto:samoumegharba76@gmail.com)
[samoumegharba.com](https://samoumegharba.com) · [samoumegharba.vercel.app](https://samoumegharba.vercel.app) · [github.com/SAMOU2](https://github.com/SAMOU2)

### Langue : tout le bureau, pas seulement les menus

Le choix français / anglais (Paramètres → Langue) couvre **l'ensemble de l'interface et des contenus** :
menus du panneau, barre du bas, infobulles, calendrier, écran d'extinction, terminal, moniteur système,
réseau, médiathèque, éditeur, assistant, mais aussi les **textes éditoriaux** rendus par `t()` — catégories
et descriptions des 14 projets, fonctionnalités, parcours et diplômes, bio, sous-titre du profil. La
convention reste la même : **le texte français sert de clé**, l'anglais est dans `src/os/i18n.js` ; un
texte sans traduction retombe proprement sur le français. Seuls restent tels quels les documents
(le PDF du CV), les noms propres, les noms de technologies et les exemples de formulaires.
