import React, { useEffect } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import {
  certifications,
  cvProjects,
  education,
  experiences,
  languages,
  profile,
  skills
} from '../os/data.js';

const CV_CSS = `
.cv-doc {
  --ink: #14212b;
  --ink-soft: #4a5d69;
  --line: #d8e2e7;
  background: #ffffff;
  color: var(--ink);
  width: 210mm;
  max-width: 100%;
  min-height: 297mm;
  margin: 0 auto;
  padding: 16mm 15mm;
  box-sizing: border-box;
  font-family: Ubuntu, 'Segoe UI', system-ui, sans-serif;
  font-size: 10.6pt;
  line-height: 1.5;
  box-shadow: 0 18px 40px rgba(0,0,0,.35);
}
.cv-doc * { box-sizing: border-box; }
.cv-head { display: flex; justify-content: space-between; gap: 18px; align-items: flex-start;
  border-bottom: 2.5px solid #0f766e; padding-bottom: 12px; }
.cv-head h1 { margin: 0; font-size: 23pt; letter-spacing: .06em; line-height: 1.1; color: #0b1d26; }
.cv-role { margin: 6px 0 0; color: #0f766e; font-weight: 500; font-size: 11pt; }
.cv-contact { text-align: right; font-size: 8.9pt; color: var(--ink-soft); line-height: 1.65; }
.cv-contact span { display: block; }
.cv-section { margin-top: 15px; }
.cv-section h2 { font-size: 10.5pt; letter-spacing: .16em; text-transform: uppercase;
  color: #0f766e; margin: 0 0 7px; padding-bottom: 3px; border-bottom: 1px solid var(--line); }
.cv-section p { margin: 0 0 6px; color: #2a3c46; }
.cv-item { margin-bottom: 9px; }
.cv-item-head { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
.cv-item-head b { font-size: 10.8pt; color: #0b1d26; }
.cv-item-head span { font-size: 8.8pt; color: #58707c; white-space: nowrap; }
.cv-item-sub { color: #0f766e; font-size: 9.4pt; margin-top: 1px; }
.cv-item p { margin: 2px 0 0; font-size: 9.6pt; color: #3d515c; }
.cv-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
.cv-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.cv-tags span { font-size: 8.6pt; padding: 2px 7px; border-radius: 20px;
  background: #e8f3f1; color: #0b5c56; }
.cv-list { margin: 0; padding-left: 16px; font-size: 9.8pt; color: #33474f; }
.cv-list li { margin-bottom: 2px; }
.cv-langs { width: 100%; border-collapse: collapse; font-size: 9.6pt; }
.cv-langs td { padding: 2px 0; color: #3d515c; }
.cv-langs td:last-child { text-align: right; color: #58707c; }
.cv-toolbar a.btn { text-decoration: none; }
.cv-item { break-inside: avoid; }
.cv-foot { margin-top: 18px; padding-top: 8px; border-top: 1px solid var(--line);
  display: flex; justify-content: space-between; font-size: 8.4pt; color: #6b818c; }
@media print {
  .cv-doc { box-shadow: none; width: auto; min-height: 0; padding: 12mm; }
}
`;

export default function CV({ win }) {
  const os = useOS();

  useEffect(() => {
    os.setWindowTitle(win.id, 'CV — MEGHARBA SAMOU');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const print = () => {
    const node = document.querySelector('.cv-doc');
    if (!node) return;
    const popup = window.open('', '_blank');
    if (!popup) {
      os.toast('Impression bloquée', 'Autorisez les fenêtres pop-up pour imprimer le CV.', 'warning');
      return;
    }
    popup.document.write(
      '<!doctype html><html lang="fr"><head><meta charset="utf-8">' +
        '<title>CV — ' + profile.fullName + '</title>' +
        '<link href="https://fonts.googleapis.com/css2?family=Ubuntu:wght@300;400;500;700&display=swap" rel="stylesheet">' +
        '<style>' + CV_CSS + 'body{margin:0;background:#fff}</style></head>' +
        '<body>' + node.outerHTML + '</body></html>'
    );
    popup.document.close();
    popup.focus();
    setTimeout(() => popup.print(), 600);
  };

  return (
    <div className="cv">
      <style>{CV_CSS}</style>
      <div className="cv-toolbar">
        <span className="cv-file"><Icon name="pdf" /> CV_Megharba_Samou.pdf</span>
        <span className="ed-spacer" />
        <a className="btn btn-sm btn-ghost" href="/assets/CV_Megharba_Samou.pdf" download>
          <Icon name="download" /> Télécharger le PDF
        </a>
        <button className="btn btn-sm" onClick={print}>
          <Icon name="text" /> Imprimer
        </button>
        <button className="btn btn-sm btn-ghost" onClick={() => os.openApp('contact')}>
          <Icon name="mail" /> Me contacter
        </button>
      </div>

      <div className="cv-scroll">
        <article className="cv-doc">
          <header className="cv-head">
            <div>
              <h1>{profile.fullName}</h1>
              <p className="cv-role">Étudiant en génie logiciel · Cybersécurité &amp; Blockchain</p>
            </div>
            <div className="cv-contact">
              <span>{profile.email}</span>
              <span>{profile.phone}</span>
              <span>{profile.location}</span>
              <span>{profile.website}</span>
              <span>credly.com/users/megharba-samou</span>
            </div>
          </header>

          <section className="cv-section">
            <h2>Profil</h2>
            <p>{profile.bio}</p>
          </section>

          <section className="cv-section">
            <h2>Formation</h2>
            {education.map((e) => (
              <div className="cv-item" key={e.title}>
                <div className="cv-item-head">
                  <b>{e.title}</b>
                  <span>{e.year}</span>
                </div>
                <div className="cv-item-sub">{e.place}</div>
              </div>
            ))}
          </section>

          <section className="cv-section">
            <h2>Expérience</h2>
            {experiences.map((x) => (
              <div className="cv-item" key={x.role + x.org}>
                <div className="cv-item-head">
                  <b>{x.role}</b>
                  <span>{x.year}</span>
                </div>
                <div className="cv-item-sub">{x.org} — {x.place}</div>
                <ul className="cv-list">
                  {x.bullets.map((b) => <li key={b}>{b}</li>)}
                </ul>
              </div>
            ))}
          </section>

          <section className="cv-section">
            <h2>Projets</h2>
            {cvProjects.map((pr) => (
              <div className="cv-item" key={pr.name}>
                <div className="cv-item-head">
                  <b>{pr.name}</b>
                  <span>{pr.tag}</span>
                </div>
                <p>{pr.desc}</p>
              </div>
            ))}
          </section>

          <div className="cv-cols">
            <section className="cv-section">
              <h2>Compétences</h2>
              <p><b>Langages</b></p>
              <div className="cv-tags">
                {skills.dev.map((t) => <span key={t}>{t}</span>)}
              </div>
              <p style={{ marginTop: '8px' }}><b>Outils &amp; systèmes</b></p>
              <div className="cv-tags">
                {skills.tools.map((t) => <span key={t}>{t}</span>)}
              </div>
              <p style={{ marginTop: '8px' }}><b>Expertise</b></p>
              <div className="cv-tags">
                {(skills.expertise || []).map((t) => <span key={t}>{t}</span>)}
              </div>
            </section>

            <section className="cv-section">
              <h2>Langues</h2>
              <table className="cv-langs">
                <tbody>
                  {languages.map(([lang, level]) => (
                    <tr key={lang}>
                      <td>{lang}</td>
                      <td>{level}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h2 style={{ marginTop: '12px' }}>Certifications <span style={{ textTransform: 'none', letterSpacing: 0 }}>2023 — présent</span></h2>
              {certifications.map((c) => (
                <div className="cv-item" key={c.group}>
                  <div className="cv-item-sub">{c.group}</div>
                  <ul className="cv-list">
                    {c.items.map((i) => <li key={i}>{i}</li>)}
                  </ul>
                </div>
              ))}
            </section>
          </div>

          <footer className="cv-foot">
            <span>{profile.website}</span>
            <span>Mise à jour : décembre 2026</span>
          </footer>
        </article>
      </div>
    </div>
  );
}
