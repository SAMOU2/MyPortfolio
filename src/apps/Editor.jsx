import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { prettyPath } from '../os/data.js';
import { readText, saveText } from '../os/files.js';
import { useLang } from '../os/i18n.js';

export default function Editor({ win }) {
  const { t } = useLang();
  const os = useOS();
  const path = win.args?.path || 'Sans titre';
  const name = path.split('/').pop();
  const initial = readText(path) != null ? readText(path) : win.args?.content || '';
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  const areaRef = useRef(null);
  const dirty = value !== saved;

  useEffect(() => {
    os.setWindowTitle(win.id, name + ' — Éditeur de texte' + (dirty ? ' •' : ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, dirty]);

  const save = () => {
    saveText(path, value);
    setSaved(value);
    os.toast('Fichier enregistré', prettyPath(path), 'check');
  };

  const saveRef = useRef(save);
  saveRef.current = save;

  /* « Enregistrer » depuis le menu Fichier ou Ctrl+S */
  useEffect(() => {
    const onSave = (e) => {
      if (e.detail?.id !== win.id) return;
      saveRef.current();
    };
    window.addEventListener('samuel:editor-save', onSave);
    return () => window.removeEventListener('samuel:editor-save', onSave);
  }, [win.id]);

  const syncCursor = () => {
    const el = areaRef.current;
    if (!el) return;
    const upto = el.value.slice(0, el.selectionStart);
    const lines = upto.split('\n');
    setCursor({ line: lines.length, col: lines[lines.length - 1].length + 1 });
  };

  return (
    <div className="ed">
      <div className="ed-toolbar">
        <span className="ed-file">
          <span className={'ed-file-ico t-md'}><Icon name={name.endsWith('.md') ? 'md' : 'text'} /></span>
          {name}
          {dirty && <span className="ed-dirty" title={t('Modifications non enregistrées')}>•</span>}
        </span>
        <span className="ed-path">{prettyPath(path)}</span>
        <span className="ed-spacer" />
        <button className="btn btn-sm" onClick={save} disabled={!dirty}>
          <Icon name="check" /> Enregistrer
        </button>
        <button className="btn btn-sm btn-ghost" onClick={() => os.closeWindow(win.id)}>{t('Fermer')}</button>
      </div>
      <div className="ed-view">
        <textarea
          ref={areaRef}
          className="ed-input"
          value={value}
          spellCheck={false}
          onChange={(e) => {
            setValue(e.target.value);
            syncCursor();
          }}
          onSelect={syncCursor}
          onClick={syncCursor}
          onKeyUp={syncCursor}
          aria-label={'Contenu de ' + name}
        />
      </div>
      <div className="ed-status">
        <span>{value.split('\n').length} lignes</span>
        <span>UTF-8</span>
        <span>{dirty ? 'Modifié' : 'Enregistré'}</span>
        <span className="ed-spacer" />
        <span>Ln {cursor.line}, Col {cursor.col}</span>
      </div>
    </div>
  );
}
