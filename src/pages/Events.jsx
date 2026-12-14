import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Gift, ChevronRight } from 'lucide-react';
import { api } from '../api.js';
import { useI18n } from '../i18n.jsx';
import EventPoster from '../components/EventPoster.jsx';

export default function Events() {
  const { t, lx } = useI18n();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('all');
  const [error, setError] = useState('');

  useEffect(() => {
    api.events()
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  const list = tab === 'ongoing' ? data?.ongoing || [] : tab === 'ended' ? data?.ended || [] : data?.items || [];

  return (
    <>
      <div className="page-head"><div className="container">
        <div className="breadcrumb">{t('common.home')} / {t('events.breadcrumb')}</div>
        <h1>{t('events.title')}</h1>
        <p>{t('events.sub')}</p>
      </div></div>

      <div className="container section events-page">
        <div className="events-intro">
          <div className="events-intro-icon"><Gift size={22} /></div>
          <div className="events-tabs">
            <button className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>{t('events.tabAll')}</button>
            <button className={tab === 'ongoing' ? 'active' : ''} onClick={() => setTab('ongoing')}>{t('events.tabOngoing')}</button>
            <button className={tab === 'ended' ? 'active' : ''} onClick={() => setTab('ended')}>{t('events.tabEnded')}</button>
          </div>
          <p className="events-public-note">{t('events.publicNote')}</p>
        </div>

        {error && <div className="empty-state">{error}</div>}
        {!data && !error && <div className="empty-state">{t('common.loading')}</div>}
        {data && !list.length && (
          <div className="empty-state">{tab === 'ongoing' ? t('events.noOngoing') : tab === 'ended' ? t('events.noEnded') : t('events.noEvents')}</div>
        )}

        <div className="events-grid">
          {list.map((event) => (
            <Link className="event-tile" to={`/events/${event.id}`} key={event.id}>
              <div className="event-tile-poster">
                <EventPoster event={event} compact lx={lx} />
              </div>
              <div className="event-tile-body">
                <span className="event-tile-badge">{event.status === 'ended' ? t('events.ended') : lx(event.badge, t('events.ongoing'))}</span>
                <h3>{lx(event.title, '')}</h3>
                <p>{lx(event.summary, '')}</p>
                <div className="event-tile-date"><CalendarDays size={14} /> {lx(event.dateNote, lx(event.dateText, ''))}</div>
                <span className="event-tile-link">{t('events.viewDetail')} <ChevronRight size={14} /></span>
              </div>
            </Link>
          ))}
        </div>

        <div className="cta-band" style={{ marginTop: 40 }}>
          <div><h3>{t('home.ctaTitle')}</h3><p>{t('home.ctaSub')}</p></div>
          <Link to="/places" className="btn btn-light">{t('events.join')} <ArrowRight /></Link>
        </div>
      </div>
    </>
  );
}
