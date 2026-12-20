import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { profile, system } from '../os/data.js';
import { getUserName, setUserName } from '../os/session.js';

function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export default function Login({ onLogin, locked = false }) {
  const [name, setName] = useState(() => getUserName());
  const [busy, setBusy] = useState(false);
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
    const clean = name.trim().replace(/\s+/g, ' ').slice(0, 24);
    if (!locked && clean.length < 2) {
      setShake(true);
      setTimeout(() => setShake(false), 420);
      inputRef.current && inputRef.current.focus();
      return;
    }
    setBusy(true);
    setTimeout(() => {
      setBusy(false);
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('samuel-os:booted', '1');
      if (!locked) setUserName(clean);
      onLogin(locked ? null : clean);
    }, 700);
  };

  const time = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className={'login' + (locked ? ' locked' : '')}>
      <div className="login-bg" />
      <div className="login-scrim" />

      <header className="login-top">
        <span className="login-os">
          <img src="/assets/sharingan.png" alt="" /> ParrotOS 7.5 (Echo) · KDE Plasma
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
        <h1>{locked ? 'Session verrouillée' : 'Quel est votre nom ?'}</h1>
        {locked ? (
          <div className="login-user">
            {getUserName() || profile.display} <span>@{profile.user}</span>
          </div>
        ) : (
          <p className="login-sub">Votre prénom s’affichera à l’ouverture de la session.</p>
        )}

        <form onSubmit={submit}>
          {!locked && (
            <label className="login-field">
              <Icon name="user" />
              <input
                ref={inputRef}
                className="login-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Votre prénom"
                aria-label="Votre prénom"
                autoComplete="given-name"
                maxLength={24}
                spellCheck="false"
              />
            </label>
          )}
          <button type="submit" className="login-submit" disabled={busy}>
            {busy ? 'Ouverture de la session…' : locked ? 'Déverrouiller' : 'Entrer'}
          </button>
        </form>

        <p className="login-hint">
          {locked
            ? 'Aucun mot de passe n’est requis — appuyez sur Entrée pour revenir sur le bureau.'
            : 'Aucun mot de passe n’est requis — votre prénom suffit pour cette démonstration.'}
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
