import React, { useState } from 'react';
import Icon from '../os/icons.jsx';
import { isMobile, useOS } from '../os/os.jsx';
import ContextMenu from './ContextMenu.jsx';
import { useLang } from '../os/i18n.js';

const ITEMS = [
  { id: 'home', label: 'Dossier personnel', icon: 'folder', app: 'files', args: { path: '/home/samuel' }, tint: 'dir' },
  { id: 'computer', label: 'Ordinateur', icon: 'monitor', app: 'files', args: { path: '/' }, tint: 'sys' },
  { id: 'projects', label: 'Projets', icon: 'projects', app: 'projects', tint: 'proj' },
  { id: 'certifications', label: 'Certifications', icon: 'award', app: 'certifications', tint: 'cert' },
  { id: 'browser', label: 'Navigateur', icon: 'globe', app: 'browser', tint: 'web' },
  { id: 'terminal', label: 'Terminal', icon: 'terminal', app: 'terminal', tint: 'term' },
  { id: 'cv', label: 'CV.pdf', icon: 'pdf', app: 'cv', tint: 'pdf' },
  { id: 'contact', label: 'Contact', icon: 'contact', app: 'contact', tint: 'contact' },
  { id: 'photo3d', label: 'Photo 3D', icon: 'box', app: 'photo3d', tint: 'contact' },
  { id: 'network', label: 'Réseau', icon: 'network', app: 'network', tint: 'net' },
  { id: 'trash', label: 'Corbeille', icon: 'trash', app: 'files', args: { path: '/corbeille' }, tint: 'trash' }
];

export default function DesktopIcons() {
  const os = useOS();
  const { t } = useLang();
  const [selected, setSelected] = useState(null);
  const [menu, setMenu] = useState(null);

  const open = (item) => {
    os.openApp(item.app, item.args || {});
  };

  return (
    <div className="desktop-icons" aria-label={t('Icônes du bureau')}>
      {ITEMS.map((item) => (
        <button
          key={item.id}
          className={'dicon' + (selected === item.id ? ' sel' : '')}
          onClick={() => {
            setSelected(item.id);
            if (isMobile()) open(item);
          }}
          onDoubleClick={() => open(item)}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setSelected(item.id);
            setMenu({ x: e.clientX, y: e.clientY, item });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') open(item);
          }}
          title={t(item.label) + ' — ' + t('double-clic pour ouvrir')}
        >
          <span className={'dicon-tile tint-' + item.tint}>
            <Icon name={item.icon} />
          </span>
          <span className="dicon-label">{t(item.label)}</span>
        </button>
      ))}

      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            { label: t('Ouvrir'), icon: menu.item.icon, onClick: () => open(menu.item) },
            menu.item.args?.path && {
              label: t('Afficher dans Fichiers'),
              icon: 'folder',
              onClick: () => os.openApp('files', menu.item.args)
            },
            { sep: true },
            {
              label: t('Propriétés'),
              icon: 'info',
              onClick: () =>
                os.toast(menu.item.label, 'Raccourci du bureau — double-clic pour ouvrir.', 'info')
            }
          ]}
        />
      )}
    </div>
  );
}
