import React, { useEffect } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { education, languages, profile, projects, skills, stats } from '../os/data.js';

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
        <span className="cv-file"><Icon name="pdf" /> CV_MEGHARBA_SAMOU.pdf</span>
        <span className="ed-spacer" />
        <button className="btn btn-sm" onClick={print}>
          <Icon name="download" /> Imprimer / PDF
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
              <p className="cv-role">Ingénieur en Génie Logiciel · Cybersécurité &amp; OSINT</p>
            </div>
            <div className="cv-contact">
              <span>{profile.location}</span>
              <span>{profile.phone}</span>
              <span>{profile.email}</span>
              <span>github.com/{profile.githubUser}</span>
              <span>linkedin.com/in/samou-megharba</span>
            </div>
          </header>

          <section className="cv-section">
            <h2>Profil</h2>
            <p>
              Étudiant ingénieur en informatique (génie logiciel) à l’université Abderrahmane Mira de
              Béjaïa, spécialisé dans le développement d’applications complètes et la sécurité
              offensive. {stats.projects} projets publics — applications Java/JavaFX, outils de
              pentest, compilateur et analyse de données en C.
            </p>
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
                <p>{e.desc}</p>
              </div>
            ))}
          </section>

          <section className="cv-section">
            <h2>Projets sélectionnés</h2>
            {projects.slice(0, 5).map((p) => (
              <div className="cv-item" key={p.id}>
                <div className="cv-item-head">
                  <b>{p.name}</b>
                  <span>{p.version} · {p.progress} %</span>
                </div>
                <div className="cv-item-sub">{p.stack.join(' · ')}</div>
                <p>{p.desc}</p>
              </div>
            ))}
          </section>

          <div className="cv-cols">
            <section className="cv-section">
              <h2>Compétences</h2>
              <p><b>Langages</b></p>
              <div className="cv-tags">
                {skills.dev.map((s) => <span key={s}>{s}</span>)}
              </div>
              <p style={{ marginTop: '8px' }}><b>Expertise &amp; outils</b></p>
              <div className="cv-tags">
                {skills.tools.map((s) => <span key={s}>{s}</span>)}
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
              <h2 style={{ marginTop: '12px' }}>Centres d’intérêt</h2>
              <ul className="cv-list">
                <li>Cybersécurité &amp; OSINT</li>
                <li>Architecture logicielle</li>
                <li>CTF et laboratoires d’entraînement</li>
              </ul>
            </section>
          </div>

          <footer className="cv-foot">
            <span>Portfolio : samou2.github.io</span>
            <span>Samuel OS · React + Express</span>
          </footer>
        </article>
      </div>
    </div>
  );
}
