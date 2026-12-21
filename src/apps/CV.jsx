import React, { useEffect } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';

/* Le CV est le PDF d'origine, affiché tel quel : aucune reconstruction HTML. */
const CV_FILE = '/assets/CV_Megharba_Samou.pdf';

export default function CV({ win }) {
  const { t } = useLang();
  const os = useOS();

  useEffect(() => {
    os.setWindowTitle(win.id, 'CV — MEGHARBA SAMOU');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="cv">
      <div className="cv-toolbar">
        <span className="cv-file">
          <Icon name="pdf" /> CV_Megharba_Samou.pdf
        </span>
        <span className="ed-spacer" />
        <a className="btn btn-sm btn-ghost" href={CV_FILE} download>
          <Icon name="download" /> Télécharger
        </a>
        <a className="btn btn-sm btn-ghost" href={CV_FILE} target="_blank" rel="noreferrer">
          <Icon name="external" />{t('Ouvrir dans un onglet')}</a>
        <button className="btn btn-sm" onClick={() => os.openApp('contact')}>
          <Icon name="mail" />{t('Me contacter')}</button>
      </div>

      <div className="cv-frame">
        <iframe src={CV_FILE + '#view=FitH'} title={t('CV de MEGHARBA SAMOU')} />
        <p className="cv-fallback">{t('Le CV ne s’affiche pas ?')}<a href={CV_FILE} target="_blank" rel="noreferrer">{t('Ouvrez le PDF')}</a>.
        </p>
      </div>
    </div>
  );
}
