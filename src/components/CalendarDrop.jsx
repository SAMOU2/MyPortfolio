import React, { useEffect, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';

/* clé locale AAAA-MM-JJ (pas de décalage UTC) */
const dayKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const MONTHS_FR = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
];

/* Calendrier réel : la date affichée dans la barre du bas ouvre ce volet. */
export default function CalendarDrop({ onClose }) {
  const { t } = useLang();
  const os = useOS();
  const [now, setNow] = useState(new Date());
  const [calMonth, setCalMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => dayKey(new Date()));
  const [eventForm, setEventForm] = useState({ open: false, title: '', time: '09:00' });

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const events = Array.isArray(os.prefs.events) ? os.prefs.events : [];
  const eventsOf = (key) =>
    events.filter((e) => e.date === key).sort((a, b) => a.time.localeCompare(b.time));

  const addEvent = () => {
    const title = eventForm.title.trim();
    if (!title) {
      os.toast('Événement vide', 'Donnez un titre à votre événement.', 'warning');
      return;
    }
    const entry = { id: 'ev' + Date.now(), title, date: selectedDay, time: eventForm.time || '09:00' };
    os.setPrefs({ events: [...events, entry] });
    setEventForm({ open: false, title: '', time: '09:00' });
    os.toast('Événement ajouté', `${entry.title} · ${entry.date} à ${entry.time}`, 'calendar');
  };
  const removeEvent = (id) => os.setPrefs({ events: events.filter((e) => e.id !== id) });

  const timeStr = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: !os.prefs.clock24
  });
  const monthLabel = `${MONTHS_FR[calMonth.getMonth()]} ${calMonth.getFullYear()}`;
  const firstDay = (new Date(calMonth.getFullYear(), calMonth.getMonth(), 1).getDay() + 6) % 7;
  const daysInMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0).getDate();
  const todayKey = dayKey(now);
  const shiftMonth = (delta) => setCalMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

  return (
    <div className="panel-drop tray-drop cal-drop cal-drop-bottom">
      <div className="cal-top">
        <b className="cal-clock">{timeStr}</b>
        <span>
          {now.toLocaleDateString('fr-FR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          })}
        </span>
      </div>
      <div className="cal-head">
        <button className="cal-nav" onClick={() => shiftMonth(-1)} title={t('Mois précédent')}>
          <Icon name="back" />
        </button>
        <span>{monthLabel}</span>
        <button className="cal-nav" onClick={() => shiftMonth(1)} title={t('Mois suivant')}>
          <Icon name="forward" />
        </button>
        <button
          className="cal-nav today"
          onClick={() => {
            setCalMonth(new Date());
            setSelectedDay(todayKey);
          }}
          title={t('Aujourd’hui')}
        >
          aujourd’hui
        </button>
      </div>
      <div className="cal-grid">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
          <span className="cal-dow" key={i}>{d}</span>
        ))}
        {Array.from({ length: firstDay }).map((_, i) => (
          <span key={'b' + i} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const date = new Date(calMonth.getFullYear(), calMonth.getMonth(), i + 1);
          const key = dayKey(date);
          const has = events.some((e) => e.date === key);
          return (
            <button
              key={'d' + i}
              className={
                'cal-day' +
                (key === todayKey ? ' today' : '') +
                (key === selectedDay ? ' selected' : '') +
                (has ? ' has-events' : '')
              }
              onClick={() => setSelectedDay(key)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="cal-events">
        <div className="cal-events-head">
          <span>
            Événements,{' '}
            {new Date(selectedDay + 'T12:00:00').toLocaleDateString('fr-FR', {
              day: 'numeric',
              month: 'long'
            })}
          </span>
          <button
            className="link-btn"
            onClick={() => setEventForm((f) => ({ ...f, open: !f.open }))}
          >{t('+ Nouvel événement')}</button>
        </div>
        {eventsOf(selectedDay).length === 0 && <p className="empty-note">{t('Aucun événement.')}</p>}
        {eventsOf(selectedDay).map((e) => (
          <div className="cal-event" key={e.id}>
            <span className="cal-event-time">{e.time}</span>
            <span className="cal-event-title">{e.title}</span>
            <button className="cal-event-del" title={t('Supprimer')} onClick={() => removeEvent(e.id)}>
              <Icon name="close" />
            </button>
          </div>
        ))}
        {eventForm.open && (
          <form
            className="cal-event-form"
            onSubmit={(ev) => {
              ev.preventDefault();
              addEvent();
            }}
          >
            <input
              value={eventForm.title}
              onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))}
              placeholder={t('Titre de l’événement')}
              aria-label={t('Titre de l’événement')}
            />
            <input
              type="time"
              value={eventForm.time}
              onChange={(e) => setEventForm((f) => ({ ...f, time: e.target.value }))}
              aria-label={t('Heure')}
            />
            <button className="btn btn-sm" type="submit">Ajouter</button>
          </form>
        )}
      </div>
      <button className="cal-close" onClick={onClose} title={t('Fermer')}>
        <Icon name="close" />
      </button>
    </div>
  );
}
