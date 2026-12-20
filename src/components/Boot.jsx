import React, { useEffect, useRef, useState } from 'react';
import { system, projects, profile } from '../os/data.js';

const ENTRIES = [
  { label: 'ParrotOS 7.5 « Echo »', sub: 'with Linux 7.2.11-parrot1-amd64' },
  { label: 'ParrotOS 7.5 (recovery mode)', sub: 'with Linux 7.2.11-parrot1-amd64' },
  { label: 'Memory test (memtest86+)', sub: 'test de la mémoire vive' },
  { label: 'Démarrer le portfolio (démarrage rapide)', sub: 'passer les animations', fast: true }
];

const KERNEL = [
  ['0.000000', 'Linux version 7.2.11-parrot1-amd64 (build@parrot) (gcc 14.2.0) #1 SMP PREEMPT_DYNAMIC ParrotOS 7.5'],
  ['0.000000', 'Command line: BOOT_IMAGE=/boot/vmlinuz-7.2.11-parrot1-amd64 root=UUID=9f3c-4a21 ro quiet splash'],
  ['0.024318', 'Memory: 16 GiB available · 8 CPUs activated'],
  ['0.112840', 'ACPI: Core revision 20230628 · ACPI BIOS 7.5'],
  ['0.301552', 'pci 0000:00:1f.3: audio device enabled'],
  ['0.582110', 'usb 1-1: new high-speed USB device number 2 using xhci_hcd'],
  ['0.910035', 'EXT4-fs (nvme0n1p2): mounted filesystem with ordered data mode'],
  ['1.204882', 'systemd[1]: Detected architecture x86-64.'],
  ['1.206002', 'systemd[1]: Hostname set to <parrot>.'],
  ['OK', 'Mounted /boot/efi'],
  ['OK', 'Reached target Local File Systems'],
  ['OK', 'Started D-Bus System Message Bus'],
  ['OK', 'Started Network Manager'],
  ['OK', 'Started AnonSurf — TOR transparent proxy'],
  ['OK', 'Started Parrot Updater Service'],
  ['OK', 'Started Samuel Portfolio API (Express)'],
  ['OK', 'Started React Desktop Session'],
  ['OK', 'Started SDDM Display Manager'],
  ['OK', 'Reached target Graphical Interface'],
  ['OK', 'Started Login Service']
];

const SPLASH_STEPS = [
  'Chargement du profil de Samuel…',
  'Montage de /home/samuel…',
  'Initialisation de KDE Plasma 6.8…',
  'Connexion au serveur Express…',
  'Préparation des 7 projets…',
  'Prêt.'
];

export default function Boot({ onDone }) {
  const [stage, setStage] = useState('grub');
  const [selected, setSelected] = useState(0);
  const [countdown, setCountdown] = useState(5);
  const [lines, setLines] = useState([]);
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(0);
  const logRef = useRef(null);
  const quick = useRef(typeof sessionStorage !== 'undefined' && sessionStorage.getItem('samuel-os:booted') === '1');

  const beginBoot = (fast = false) => {
    if (fast) {
      onDone();
      return;
    }
    setStage('kernel');
  };

  /* Menu GRUB : compte à rebours */
  useEffect(() => {
    if (stage !== 'grub') return;
    if (quick.current) {
      setStage('splash');
      return;
    }
    const t = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(t);
          setStage('kernel');
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [stage]);

  /* Navigation clavier dans GRUB */
  useEffect(() => {
    if (stage !== 'grub') return;
    const onKey = (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected((s) => (s + 1) % ENTRIES.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected((s) => (s - 1 + ENTRIES.length) % ENTRIES.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        beginBoot(ENTRIES[selected].fast);
      } else if (e.key === 'Escape') {
        onDone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, selected]);

  /* Journal du noyau */
  useEffect(() => {
    if (stage !== 'kernel') return;
    let index = 0;
    let cancelled = false;
    const timers = [];
    const push = () => {
      if (cancelled) return;
      if (index >= KERNEL.length) {
        timers.push(setTimeout(() => !cancelled && setStage('splash'), 600));
        return;
      }
      const [tag, message] = KERNEL[index];
      setLines((l) => [...l, { tag, message, key: index }]);
      index += 1;
      timers.push(setTimeout(push, 45 + Math.random() * 65));
    };
    push();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [stage]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [lines]);

  /* Écran de démarrage */
  useEffect(() => {
    if (stage !== 'splash') return;
    let p = 0;
    const start = Date.now();
    const duration = quick.current ? 900 : 2100;
    const timer = setInterval(() => {
      const ratio = Math.min(1, (Date.now() - start) / duration);
      p = Math.round(ratio * 100);
      setProgress(p);
      setStep(Math.min(SPLASH_STEPS.length - 1, Math.floor(ratio * SPLASH_STEPS.length)));
      if (ratio >= 1) {
        clearInterval(timer);
        setTimeout(onDone, 260);
      }
    }, 50);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  return (
    <div className="boot">
      <button className="boot-skip" onClick={onDone} title="Passer le démarrage">
        Passer ⏭
      </button>

      {stage === 'grub' && (
        <div className="grub">
          <div className="grub-head">
            <img src="/assets/parrot-75.png" alt="" className="grub-logo" />
            <div className="grub-titles">
              <strong>GNU GRUB version 2.12</strong>
              <span>ParrotOS 7.5 “Echo” — {system.kernel}</span>
            </div>
          </div>
          <ul className="grub-menu">
            {ENTRIES.map((e, i) => (
              <li key={e.label}>
                <button
                  className={'grub-entry' + (i === selected ? ' sel' : '')}
                  onMouseEnter={() => setSelected(i)}
                  onClick={() => beginBoot(e.fast)}
                >
                  <span className="grub-entry-label">{e.label}</span>
                  <span className="grub-entry-sub">{e.sub}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="grub-help">
            Utilisez les touches <kbd>↑</kbd> <kbd>↓</kbd> pour choisir, <kbd>Entrée</kbd> pour démarrer,
            <kbd>Échap</kbd> pour passer l’animation.
          </div>
          <div className="grub-count">
            Démarrage automatique dans <b>{countdown}</b> s…
          </div>
        </div>
      )}

      {stage === 'kernel' && (
        <div className="kernel">
          <pre className="kernel-log" ref={logRef}>
            {lines.map((l) =>
              l.tag === 'OK' ? (
                <div key={l.key}>
                  <span className="k-ok">[  OK  ]</span> {l.message}
                </div>
              ) : (
                <div key={l.key}>
                  <span className="k-time">[{l.tag.padStart(10, ' ')}]</span> {l.message}
                </div>
              )
            )}
            <div className="k-cursor">▋</div>
          </pre>
          <div className="kernel-hint">
            Parrot OS · noyau {system.kernel} · {system.arch}
          </div>
        </div>
      )}

      {stage === 'splash' && (
        <div className="splash">
          <div className="splash-glow" />
          <div className="splash-bird">
            <span className="splash-trail" aria-hidden="true" />
            <img src="/assets/parrot-75.png" alt="Parrot OS" className="splash-logo" />
          </div>
          <h1 className="splash-title">ParrotOS 7.5</h1>
          <p className="splash-sub">Echo · KDE Plasma 6.8 · {profile.fullName}</p>
          <div className="splash-bar">
            <span style={{ width: progress + '%' }} />
          </div>
          <div className="splash-step">
            {SPLASH_STEPS[step]} <span className="splash-count">{projects.length} projets</span>
          </div>
        </div>
      )}
    </div>
  );
}
