import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';
import {
  BUILTIN_CERTIFICATIONS,
  CERT_ACCEPT,
  deleteCertification,
  formatDate,
  formatSize,
  listCertifications,
  uploadCertification
} from '../os/certifications.js';

/* Certifications — application à part entière du bureau.
   Les fichiers sont réellement enregistrés sur le serveur : ils réapparaissent
   au rechargement, depuis un autre navigateur et après un redémarrage. */
export default function Certifications({ win }) {
  const os = useOS();
  const { t } = useLang();

  const [certs, setCerts] = useState(BUILTIN_CERTIFICATIONS);
  const [state, setState] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState(null);

  useEffect(() => {
    os.setWindowTitle(win.id, `Certifications — ${certs.length}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certs.length]);

  useEffect(() => {
    let alive = true;
    listCertifications()
      .then((data) => {
        if (!alive) return;
        /* les fichiers du dépôt restent visibles même si le serveur ne
           conserve rien (Vercel) : ils sont livrés avec le site */
        setCerts([...data.items, ...BUILTIN_CERTIFICATIONS]);
        setState('ready');
        setError('');
      })
      .catch((err) => {
        if (!alive) return;
        /* serveur muet : on garde les certificats livrés avec le site */
        setCerts(BUILTIN_CERTIFICATIONS);
        setState('ready');
        setError(err.message || 'Certificats illisibles.');
      });
    return () => {
      alive = false;
    };
  }, []);

  /* Échap ferme l'aperçu */
  useEffect(() => {
    if (!viewing) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setViewing(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewing]);

  const importCerts = async (files) => {
    const list = Array.from(files || []);
    if (!list.length) {
      os.toast(t('Import impossible'), t('Aucun fichier sélectionné.'), 'warning');
      return;
    }
    setBusy(true);
    const added = [];
    const failed = [];
    for (const file of list) {
      try {
        added.push(await uploadCertification(file));
      } catch (err) {
        failed.push(`${file.name} — ${err.message}`);
      }
    }
    if (added.length) {
      setCerts((prev) => [...added, ...prev]);
      setState('ready');
      setError('');
      os.toast(
        t('Certificat enregistré'),
        t('{n} fichier écrit sur le serveur.', { n: added.length }),
        'check'
      );
    }
    if (failed.length) os.toast(t('Import impossible'), failed[0], 'warning');
    setBusy(false);
  };

  const removeCert = async (cert) => {
    if (!window.confirm(t('Supprimer « {t} » ? Le fichier sera effacé du serveur.', { t: cert.title }))) return;
    try {
      await deleteCertification(cert);
      setCerts((prev) => prev.filter((c) => c.id !== cert.id));
      os.toast(t('Certificat supprimé'), t('{t} a été effacé du serveur.', { t: cert.title }), 'trash');
    } catch (err) {
      os.toast(t('Suppression impossible'), err.message, 'warning');
    }
  };

  return (
    <div className="cert-app">
      <header className="cert-head">
        <div>
          <h2>{t('Certifications')}</h2>
          <p className="muted">
            {state === 'loading'
              ? t('Lecture des certificats enregistrés…')
              : t(
                  '{n} certificat(s) — dont {b} livré(s) avec le portfolio, visible(s) par tous les visiteurs.',
                  { n: certs.length, b: BUILTIN_CERTIFICATIONS.length }
                )}
          </p>
        </div>
        <label className={'btn btn-sm btn-primary cert-add' + (busy ? ' busy' : '')}>
          <Icon name="upload" /> {busy ? t('Import…') : t('Importer')}
          <input
            type="file"
            className="cert-file"
            accept={CERT_ACCEPT}
            multiple
            aria-label={t('Importer')}
            onChange={(e) => {
              /* on copie la sélection AVANT de vider le champ : dans un vrai
                 navigateur, `value = ''` vide aussi la FileList (sinon rien
                 n'était importé) */
              const files = Array.from(e.target.files || []);
              e.target.value = '';
              importCerts(files);
            }}
          />
        </label>
      </header>

      {state === 'ready' && certs.length === 0 && (
        <p className="cert-empty">
          <Icon name="pdf" />
          <span>
            {t(
              'Aucun certificat pour l’instant. « Importer » accepte un PDF ou une image (PNG, JPEG, WebP, 25 Mo maximum) : le fichier est écrit sur le serveur et reste là au rechargement.'
            )}
          </span>
        </p>
      )}

      <div className="cert-grid">
        {certs.map((c) => (
          <article className="cert-card" key={c.id}>
            <button
              type="button"
              className="cert-open"
              onClick={() => setViewing(c)}
              title={`${t('Ouvrir')} ${c.title}`}
            >
              <span className={'cert-thumb ' + c.kind}>
                {c.kind === 'pdf' ? <Icon name="pdf" /> : <img src={c.url} alt="" loading="lazy" />}
              </span>
              <span className="cert-txt">
                <b>{c.title}</b>
                <small>
                  {c.kind === 'pdf' ? 'PDF' : c.kind.toUpperCase()} · {formatSize(c.size)}
                </small>
                <small className="cert-date">{formatDate(c.at)}</small>
              </span>
            </button>
            {c.bundled ? (
              <span className="cert-del cert-del-bundled" title={t('Livré avec le portfolio')}>
                <Icon name="check" />
              </span>
            ) : (
              <button
                type="button"
                className="cert-del"
                onClick={() => removeCert(c)}
                title={t('Supprimer ce certificat')}
              >
                <Icon name="trash" />
              </button>
            )}
          </article>
        ))}
      </div>

      {viewing && (
        <div
          className="cert-view-layer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewing(null);
          }}
        >
          <div className="cert-view" role="dialog" aria-modal="true" aria-label={viewing.title}>
            <header className="cert-view-head">
              <h3>{viewing.title}</h3>
              <div className="cert-view-actions">
                <a className="btn btn-sm btn-ghost" href={viewing.url} target="_blank" rel="noreferrer">
                  <Icon name="external" /> {t('Nouvel onglet')}
                </a>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setViewing(null)}>
                  <Icon name="close" /> {t('Fermer')}
                </button>
              </div>
            </header>
            {viewing.kind === 'pdf' ? (
              <iframe className="cert-frame" src={viewing.url} title={viewing.title} />
            ) : (
              <img className="cert-img" src={viewing.url} alt={viewing.title} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
