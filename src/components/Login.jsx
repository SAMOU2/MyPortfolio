import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { profile, system } from '../os/data.js';

function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export default function Login({ onLogin, locked = false }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [shake, setShake] = useState(false);
  const inputRef = useRef(null);
  const now = useClock();

  useEffect(() => {
    const t = setTimeout(() => inputRef.current && inputRef.current.focus(), 350);
    return () => clearTimeout(t);
  }, []);

  const submit = (e) => {
    e && e.preventDefault();
    if (busy) return;
    setBusy(true);
    setTimeout(() => {
      setBusy(false);
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('samuel-os:booted', '1');
      onLogin();
    }, 850);
  };

  const time = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className={'login' + (locked ? ' locked' : '')}>
      <div className="login-bg" />
      <div className="login-scrim" />

      <header className="login-top">
        <span className="login-os">
          <img src="/assets/parrot-75.png" alt="" /> ParrotOS 7.5 (Echo) · KDE Plasma
        </span>
        <span className="login-clock">
          {date} · {time}
        </span>
      </header>

      <main className={'login-card' + (shake ? ' shake' : '')}>
        <div className="login-avatar">
          <img src={profile.photo} alt={profile.display} />
          <span className="login-status" />
        </div>
        <h1>{locked ? 'Session verrouillée' : 'Bienvenue'}</h1>
        <div className="login-user">
          {profile.display} <span>@{profile.user}</span>
        </div>

        <form onSubmit={submit}>
          <label className="login-field">
            <Icon name="lock" />
            <input
              ref={inputRef}
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={locked ? 'Mot de passe' : 'Mot de passe (ou Entrée)'}
              aria-label="Mot de passe"
              autoComplete="current-password"
            />
            <button
              type="button"
              className="login-reveal"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Masquer' : 'Afficher'}
              title={show ? 'Masquer' : 'Afficher'}
            >
              <Icon name="eye" />
            </button>
          </label>
          <button type="submit" className="login-submit" disabled={busy}>
            {busy ? 'Authentification…' : locked ? 'Déverrouiller' : 'Se connecter'}
          </button>
        </form>

        <p className="login-hint">
          Aucun mot de passe n’est requis — appuyez sur <kbd>Entrée</kbd> pour {locked ? 'revenir sur le bureau' : 'démarrer la session'}.
        </p>

        <div className="login-meta">
          <span>
            <Icon name="monitor" /> Session : Plasma (Wayland)
          </span>
          <span>
            <Icon name="shield" /> {system.distro}
          </span>
        </div>
      </main>

      <footer className="login-bottom">
        <button
          className="login-power"
          onClick={() => {
            setShake(true);
            setTimeout(() => setShake(false), 400);
          }}
          title="Éteindre (démo)"
        >
          <Icon name="power" />
        </button>
        <span className="login-credit">Portfolio de {profile.fullName}</span>
      </footer>
    </div>
  );
}
