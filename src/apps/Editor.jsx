import React, { useEffect } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { prettyPath, text } from '../os/data.js';

export default function Editor({ win }) {
  const os = useOS();
  const path = win.args?.path || 'Sans titre';
  const name = path.split('/').pop();
  const content = text[path] != null ? text[path] : win.args?.content || '';
  const lines = content.replace(/\n$/, '').split('\n');

  useEffect(() => {
    os.setWindowTitle(win.id, name + ' — Éditeur de texte');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  return (
    <div className="ed">
      <div className="ed-toolbar">
        <span className="ed-file">
          <span className={'ed-file-ico t-md'}><Icon name={name.endsWith('.md') ? 'md' : 'text'} /></span>
          {name}
        </span>
        <span className="ed-path">{prettyPath(path)}</span>
        <span className="ed-spacer" />
        <button className="btn btn-sm" onClick={() => os.toast('Fichier enregistré', prettyPath(path), 'check')}>
          <Icon name="check" /> Enregistrer
        </button>
        <button className="btn btn-sm btn-ghost" onClick={() => os.closeWindow(win.id)}>Fermer</button>
      </div>
      <div className="ed-view">
        <pre className="ed-code">
          {lines.map((line, i) => (
            <div className="ed-line" key={i}>
              <span className="ed-ln">{i + 1}</span>
              <span className="ed-lc">{line || ' '}</span>
            </div>
          ))}
        </pre>
      </div>
      <div className="ed-status">
        <span>{lines.length} lignes</span>
        <span>UTF-8</span>
        <span>Texte brut</span>
        <span className="ed-spacer" />
        <span>Ln 1, Col 1</span>
      </div>
    </div>
  );
}
