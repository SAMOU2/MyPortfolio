import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';
import { profile } from '../os/data.js';

export default function Contact({ win }) {
  const os = useOS();
  const { t } = useLang();
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null);

  useEffect(() => {
    os.setWindowTitle(win.id, 'Contact — Samuel');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim() || !form.email.trim() || form.message.trim().length < 10) {
      setError('Merci de remplir les trois champs (message de 10 caractères minimum).');
      return;
    }
    setState('sending');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Envoi impossible.');
      setState('sent');
      setSent(data.message || 'Message reçu.');
      os.notify({
        title: 'Message envoyé',
        body: 'Merci ! Samuel a bien reçu votre message.',
        icon: 'check'
      });
      setForm({ name: '', email: '', message: '' });
    } catch (err) {
      setState('idle');
      setError(err.message || 'Impossible de joindre le serveur. Écrivez directement à ' + profile.email);
    }
  };

  return (
    <div className="ct">
      <aside className="ct-side">
        <p className="ct-kicker">DISPONIBLE POUR UN STAGE OU UN POSTE</p>
        <h2>Restons en contact</h2>
        <p className="ct-lead">
          Une question, une idée de projet ou une opportunité ? Écrivez-moi : je réponds rapidement.
        </p>

        <ul className="ct-infos">
          <li>
            <span className="ct-ico"><Icon name="mail" /></span>
            <div>
              <b>E-mail</b>
              <a href={'mailto:' + profile.email}>{profile.email}</a>
              <small>{profile.email2}</small>
            </div>
          </li>
          <li>
            <span className="ct-ico"><Icon name="phone" /></span>
            <div>
              <b>Téléphone</b>
              <a href={'tel:' + profile.phoneRaw}>{profile.phone}</a>
            </div>
          </li>
          <li>
            <span className="ct-ico"><Icon name="pin" /></span>
            <div>
              <b>Localisation</b>
              <span>{profile.location}</span>
            </div>
          </li>
          <li>
            <span className="ct-ico"><Icon name="book" /></span>
            <div>
              <b>Formation</b>
              <span>{profile.university}</span>
            </div>
          </li>
        </ul>

        <div className="ct-socials">
          <button className="btn btn-sm" onClick={() => os.openExternal(profile.github)}>
            <Icon name="github" /> GitHub
          </button>
          <button className="btn btn-sm" onClick={() => os.openExternal(profile.linkedin)}>
            <Icon name="linkedin" /> LinkedIn
          </button>
          <button className="btn btn-sm btn-ghost" onClick={() => os.openExternal(profile.facebook)}>
            <Icon name="facebook" /> Facebook
          </button>
        </div>

        <div className="ct-meet">
          <div className="ct-meet-head">
            <Icon name="camera" />
            <b>Entretien à distance</b>
          </div>
          <p>Disponible pour des échanges en visioconférence via Google Meet.</p>
          <button className="btn btn-sm" onClick={() => os.openExternal(profile.meet)}>
            <Icon name="external" /> Rejoindre le salon
          </button>
        </div>
      </aside>

      <section className="ct-form-wrap">
        {state === 'sent' ? (
          <div className="ct-success">
            <span className="ct-success-ico"><Icon name="check" /></span>
            <h3>Message envoyé</h3>
            <p>{sent}</p>
            <div className="ct-success-actions">
              <button className="btn btn-primary" onClick={() => setState('idle')}>
                Nouveau message
              </button>
              <a className="btn btn-ghost" href={'mailto:' + profile.email}>
                <Icon name="mail" /> Écrire un e-mail
              </a>
            </div>
            <small>Le message a été transmis au service de Samou Megharba.</small>
          </div>
        ) : (
          <form className="ct-form" onSubmit={submit}>
            <div className="ct-form-head">
              <h3>{t('Envoyer un message')}</h3>
              <span className="ct-api"><i /> Service du portfolio</span>
            </div>

            <label className="field">
              <span>Nom</span>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t('Votre nom')}
                autoComplete="name"
                required
              />
            </label>
            <label className="field">
              <span>E-mail</span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="vous@exemple.com"
                autoComplete="email"
                required
              />
            </label>
            <label className="field">
              <span>Message</span>
              <textarea
                rows={6}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder={t('Votre message')}
                required
              />
            </label>

            {error && (
              <p className="ct-error">
                <Icon name="warning" /> {error}
              </p>
            )}

            <div className="ct-form-foot">
              <button className="btn btn-primary" type="submit" disabled={state === 'sending'}>
                <Icon name="mail" /> {state === 'sending' ? 'Envoi…' : 'Envoyer le message'}
              </button>
              <a className="btn btn-ghost" href={'mailto:' + profile.email}>
                Ou par e-mail
              </a>
            </div>
            <p className="ct-note">
              Vos données sont uniquement transmises à Samuel via l’API du portfolio. Aucun
              traqueur, aucun cookie.
            </p>
          </form>
        )}
      </section>
    </div>
  );
}
