import Files from './Files.jsx';
import Editor from './Editor.jsx';
import ImageViewer from './ImageViewer.jsx';
import Projects from './Projects.jsx';
import Browser from './Browser.jsx';
import Contact from './Contact.jsx';
import SystemApp from './System.jsx';
import Settings from './Settings.jsx';
import About from './About.jsx';
import CV from './CV.jsx';
import Certifications from './Certifications.jsx';
import Assistant from './Assistant.jsx';
import Network from './Network.jsx';
import Media from './Media.jsx';
import Terminal from './Terminal.jsx';
import Photo3D from './Photo3D.jsx';

const goTo = (win, path) =>
  window.dispatchEvent(new CustomEvent('samuel:files-goto', { detail: { id: win.id, path } }));

const filesMenus = (os, win) => [
  {
    label: 'Fichier',
    items: [
      { label: 'Nouvelle fenêtre', shortcut: 'Ctrl+N', run: () => os.openApp('files', { path: win.args?.path || '/home/samuel' }, { fresh: true }) },
      {
        label: 'Importer un média…',
        shortcut: 'Ctrl+I',
        run: () => window.dispatchEvent(new CustomEvent('samuel:files-import', { detail: { id: win.id } }))
      },
      { label: 'Ouvrir dans un terminal', shortcut: 'F4', run: () => window.dispatchEvent(new CustomEvent('samuel:files-terminal', { detail: { id: win.id } })) },
      { sep: true },
      { label: 'Fermer', shortcut: 'Ctrl+W', action: 'close' }
    ]
  },
  {
    label: 'Affichage',
    items: [
      { label: 'Agrandir', shortcut: 'F11', action: 'max' },
      { label: 'Réduire', action: 'min' },
      { label: 'Afficher les fichiers cachés', shortcut: 'Ctrl+H', run: () => window.dispatchEvent(new CustomEvent('samuel:files-hidden', { detail: { id: win.id } })) }
    ]
  },
  {
    label: 'Aller',
    items: [
      { label: 'Dossier personnel', run: () => goTo(win, '/home/samuel') },
      { label: 'Documents', run: () => goTo(win, '/home/samuel/Documents') },
      { label: 'Projets', run: () => goTo(win, '/home/samuel/Documents/Projets') },
      { label: 'Images', run: () => goTo(win, '/home/samuel/Images') },
      { label: 'Système de fichiers', run: () => goTo(win, '/') },
      { label: 'Corbeille', run: () => goTo(win, '/corbeille') }
    ]
  }
];

const terminalMenus = (os, win) => [
  {
    label: 'Fichier',
    items: [
      { label: 'Nouvelle fenêtre', shortcut: 'Ctrl+Shift+N', run: () => os.openApp('terminal', { cwd: '/home/samuel' }, { fresh: true }) },
      { sep: true },
      { label: 'Fermer', shortcut: 'Ctrl+W', action: 'close' }
    ]
  },
  {
    label: 'Édition',
    items: [
      { label: 'Effacer le terminal', shortcut: 'Ctrl+L', run: () => window.dispatchEvent(new CustomEvent('samuel:term-clear', { detail: { id: win.id } })) },
      {
        label: 'Copier la sélection',
        shortcut: 'Ctrl+Shift+C',
        run: () => window.dispatchEvent(new CustomEvent('samuel:term-copy', { detail: { id: win.id } }))
      },
      {
        label: 'Copier l’adresse réseau',
        run: async () => {
          try {
            const res = await fetch('/api/network');
            const data = await res.json();
            const ip = data.primary ? `${data.primary.name} ${data.primary.ip}/${data.primary.prefix}` : 'aucune interface';
            await navigator.clipboard.writeText(ip);
            os.toast('Réseau copié', ip, 'copy');
          } catch {
            os.toast('Copie impossible', 'Mesures réseau indisponibles.', 'warning');
          }
        }
      }
    ]
  },
  {
    label: 'Affichage',
    items: [
      { label: 'Agrandir', shortcut: 'F11', action: 'max' },
      { label: 'Réduire', action: 'min' }
    ]
  },
  {
    label: 'Aide',
    items: [
      { label: 'Commandes disponibles', run: () => window.dispatchEvent(new CustomEvent('samuel:term-help', { detail: { id: win.id } })) },
      { label: 'À propos de Samou Megharba', run: () => os.openApp('about') }
    ]
  }
];

const editorMenus = (os, win) => [
  {
    label: 'Fichier',
    items: [
      {
        label: 'Enregistrer',
        shortcut: 'Ctrl+S',
        run: () => window.dispatchEvent(new CustomEvent('samuel:editor-save', { detail: { id: win.id } }))
      },
      { sep: true },
      { label: 'Fermer', shortcut: 'Ctrl+W', action: 'close' }
    ]
  },
  {
    label: 'Affichage',
    items: [
      { label: 'Agrandir', action: 'max' },
      { label: 'Réduire', action: 'min' }
    ]
  }
];

const imageMenus = (os, win) => [
  {
    label: 'Image',
    items: [
      { label: 'Ouvrir dans un onglet', shortcut: 'Ctrl+O', run: () => os.openExternal(win.args?.src || '/assets/samuel.jpg') },
      { sep: true },
      { label: 'Fermer', action: 'close' }
    ]
  },
  {
    label: 'Affichage',
    items: [
      { label: 'Agrandir', action: 'max' },
      { label: 'Réduire', action: 'min' }
    ]
  }
];

const apps = {
  certifications: {
    title: 'Certifications', icon: 'award', width: 880, height: 620, group: 'Portfolio',
    component: Certifications
  },
  files: {
    title: 'Fichiers', icon: 'folder-open', width: 1000, height: 620, group: 'Système',
    component: Files, menus: filesMenus
  },
  terminal: {
    title: 'Terminal', icon: 'terminal', width: 900, height: 560, group: 'Système',
    component: Terminal, menus: terminalMenus
  },
  projects: {
    title: 'Projets', icon: 'projects', width: 1000, height: 660, group: 'Portfolio',
    component: Projects
  },
  browser: {
    title: 'Navigateur', icon: 'globe', width: 1040, height: 680, group: 'Portfolio',
    component: Browser, keyOf: () => 'browser'
  },
  cv: {
    title: 'CV', icon: 'pdf', width: 840, height: 660, group: 'Portfolio',
    component: CV
  },
  contact: {
    title: 'Contact', icon: 'contact', width: 960, height: 640, group: 'Portfolio',
    component: Contact
  },
  photo3d: {
    title: 'Photo 3D', icon: 'box', width: 980, height: 700, group: 'Portfolio',
    component: Photo3D
  },
  editor: {
    title: 'Éditeur de texte', icon: 'text', width: 780, height: 600, group: 'Accessoires',
    component: Editor, keyOf: (args) => 'editor:' + ((args && args.path) || 'sans-titre'), menus: editorMenus
  },
  image: {
    title: 'Visionneuse d’images', icon: 'image', width: 740, height: 600, group: 'Accessoires',
    component: ImageViewer, keyOf: (args) => 'image:' + ((args && args.src) || 'default'), menus: imageMenus
  },
  assistant: {
    title: 'Assistant Samuel', icon: 'bot', width: 470, height: 640, group: 'Accessoires',
    component: Assistant
  },
  system: {
    title: 'Moniteur système', icon: 'chart', width: 980, height: 660, group: 'Système',
    component: SystemApp
  },
  settings: {
    title: 'Paramètres', icon: 'palette', width: 920, height: 640, group: 'Système',
    component: Settings
  },
  about: {
    title: 'À propos', icon: 'info', width: 900, height: 640, group: 'Système',
    component: About
  },
  network: {
    title: 'Réseau', icon: 'network', width: 800, height: 640, group: 'Système',
    component: Network
  },
  media: {
    title: 'Lecteur multimédia', icon: 'play', width: 940, height: 640, group: 'Accessoires',
    component: Media, keyOf: (args) => 'media:' + ((args && args.id) || 'default')
  }
};

export default apps;
