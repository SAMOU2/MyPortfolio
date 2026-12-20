import React, { useState } from 'react';
import Icon from '../os/icons.jsx';
import { isMobile, useOS } from '../os/os.jsx';

const ITEMS = [
  { id: 'home', label: 'Dossier personnel', icon: 'folder', app: 'files', args: { path: '/home/samuel' }, tint: 'dir' },
  { id: 'computer', label: 'Ordinateur', icon: 'monitor', app: 'files', args: { path: '/' }, tint: 'sys' },
  { id: 'projects', label: 'Projets', icon: 'projects', app: 'projects', tint: 'proj' },
  { id: 'browser', label: 'Navigateur', icon: 'globe', app: 'browser', tint: 'web' },
  { id: 'terminal', label: 'Terminal', icon: 'terminal', app: 'terminal', tint: 'term' },
  { id: 'cv', label: 'CV.pdf', icon: 'pdf', app: 'cv', tint: 'pdf' },
  { id: 'contact', label: 'Contact', icon: 'contact', app: 'contact', tint: 'contact' },
  { id: 'readme', label: 'README.md', icon: 'md', app: 'editor', args: { path: '/home/samuel/README.md' }, tint: 'md' },
  { id: 'network', label: 'Réseau', icon: 'network', app: 'network', tint: 'net' },
  { id: 'trash', label: 'Corbeille', icon: 'trash', app: 'files', args: { path: '/corbeille' }, tint: 'trash' }
];

export default function DesktopIcons() {
  const os = useOS();
  const [selected, setSelected] = useState(null);

  const open = (item) => {
    os.openApp(item.app, item.args || {});
  };

  return (
    <div className="desktop-icons" aria-label="Icônes du bureau">
      {ITEMS.map((item) => (
        <button
          key={item.id}
          className={'dicon' + (selected === item.id ? ' sel' : '')}
          onClick={() => {
            setSelected(item.id);
            if (isMobile()) open(item);
          }}
          onDoubleClick={() => open(item)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') open(item);
          }}
          title={item.label + ' — double-clic pour ouvrir'}
        >
          <span className={'dicon-tile tint-' + item.tint}>
            <Icon name={item.icon} />
          </span>
          <span className="dicon-label">{item.label}</span>
        </button>
      ))}
    </div>
  );
}
