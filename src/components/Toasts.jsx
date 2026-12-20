import React from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';

export default function Toasts() {
  const { toasts } = useOS();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>
          <span className="toast-ico">
            <Icon name={t.icon || 'info'} />
          </span>
          <span className="toast-txt">
            <b>{t.title}</b>
            {t.body && <span>{t.body}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}
