import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Gift, Sparkles, ChevronRight, ArrowRight } from 'lucide-react';
import { api } from '../api.js';
import { useI18n } from '../i18n.jsx';
import EventPoster from '../components/EventPoster.jsx';

export default function EventDetail() {
  const { id } = useParams();
  const { t, locale, lx } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.event(id)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="container section"><div className="empty-state">{error}<div style={{ marginTop: 16 }}><Link to="/events" className="btn btn-primary">{t('events.backList')}</Link></div></div></div>;
  if (!data) return <div className="container section"><div className="empty-state">{t('common.loading')}</div></div>;

  const { event, others } = data;
  const ended = event.status === 'ended';
  const title = lx(event.title, '');
  const localeName = { zh: '简体中文', ko: '한국어', ja: '日本語' }[locale] || '简体中文';

  return (
    <div className="container section event-detail-page">
      <Link to="/events" className="back-link"><ArrowLeft size={15} /> {t('events.backList')}</Link>

      <div className="event-detail-head">
        <span className="event-detail-badge">{lx(event.badge, '')}</span>
        <h1>{title}</h1>
      </div>

      <div className="event-detail-layout">
        <div className="event-detail-main">
          <div className="event-detail-poster">
            <EventPoster event={event} lx={lx} />
          </div>

          <div className="event-detail-copy">
            <div className="event-detail-locale">【{localeName} | {title}】</div>
            <p className="event-detail-summary">{lx(event.summary, '')}</p>

            {(event.highlights || []).length > 0 && (
              <div className="event-detail-block">
                <h3><Sparkles size={16} /> {t('events.highlights')}</h3>
                <ul className="event-highlight-list">
                  {event.highlights.map((h, i) => <li key={i}>{lx(h, '')}</li>)}
                </ul>
              </div>
            )}

            <div className="event-detail-block">
              <h3><Gift size={16} /> {t('events.intro')}</h3>
              {(event.details || []).map((d, i) => <p key={i}>{lx(d, '')}</p>)}
              {ended && <p className="event-ended-tip">{t('events.endedTip')}</p>}
            </div>

            <div className="event-detail-actions">
              <Link className="btn btn-primary" to={event.ctaLink || '/places'}>
                {lx(event.ctaText, t('events.join'))} <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>

        <aside className="event-detail-side">
          <div className="panel event-info-card">
            <h3><CalendarDays size={16} /> {t('events.date')}</h3>
            <p>{lx(event.dateNote, lx(event.dateText, ''))}</p>
            <span className={`status ${ended ? 'status-cancelled' : 'status-confirmed'}`}>
              {ended ? t('events.ended') : t('events.ongoing')}
            </span>
          </div>

          {others.length > 0 && (
            <div className="panel event-related-card">
              <h3>{t('events.related')}</h3>
              {others.map((o) => (
                <Link to={`/events/${o.id}`} key={o.id}>
                  <span>{lx(o.title, '')}</span><ChevronRight size={14} />
                </Link>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
