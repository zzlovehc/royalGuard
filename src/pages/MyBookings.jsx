import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock3, UsersRound, Ticket } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n.jsx';
import { useCurrency } from '../context/CurrencyContext.jsx';

export default function MyBookings() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useI18n();
  const { format } = useCurrency();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const load = () => api.myBookings().then(setBookings).catch(console.error).finally(() => setLoading(false));
  useEffect(() => { if (user) load(); else setLoading(false); }, [user]);

  const cancel = async (id) => {
    if (!window.confirm(t('my.cancelAsk'))) return;
    try {
      await api.cancelBooking(id);
      setToast(t('my.cancelled'));
      load();
    } catch (e) { setToast(e.message); }
    setTimeout(() => setToast(''), 2500);
  };

  if (authLoading || loading) return <div className="container empty-state">{t('common.loading')}</div>;
  if (!user) return (
    <div className="container narrow section">
      <div className="panel success-card">
        <Ticket style={{ width: 42, height: 42, color: 'var(--violet)', margin: '0 auto 16px' }} />
        <h2>{t('my.loginTitle')}</h2>
        <p>{t('my.loginSub')}</p>
        <Link to="/login" className="btn btn-primary">{t('my.goLogin')}</Link>
      </div>
    </div>
  );

  return (
    <>
      <div className="page-head"><div className="container">
        <div className="breadcrumb">{t('common.home')} / {t('my.breadcrumb')}</div>
        <h1>{t('my.title')}</h1>
        <p>{t('my.sub', { n: bookings.length })}</p>
      </div></div>
      <div className="container section">
        {bookings.length ? <div className="booking-list">{bookings.map((b) => (
          <div className="booking-row" key={b.id}>
            <img src={b.placeImage} alt={b.placeName} />
            <div>
              <h4>{b.placeName}</h4>
              <p><CalendarDays size={12} style={{ display: 'inline', verticalAlign: -2 }} /> {b.date} <Clock3 size={12} style={{ display: 'inline', verticalAlign: -2, marginLeft: 8 }} /> {b.time} · <UsersRound size={12} style={{ display: 'inline', verticalAlign: -2 }} /> {b.people} {t('common.people')}</p>
              <p>{b.packageName} · {t('common.from')} {format(b.price)}</p>
              <p style={{ color: '#a29cad' }}>{t('my.no')} {b.id}</p>
              {b.note && <p>{t('my.noteLabel')}{b.note}</p>}
            </div>
            <div className="right">
              <span className={`status status-${b.status}`}>{t(`status.${b.status}`)}</span>
              <div style={{ marginTop: 12, display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                <Link className="btn btn-ghost btn-sm" to={`/places/${b.placeId}`}>{t('my.viewPlace')}</Link>
                {['pending', 'confirmed'].includes(b.status) && <button className="btn btn-ghost btn-sm" onClick={() => cancel(b.id)}>{t('my.cancelBtn')}</button>}
              </div>
            </div>
          </div>
        ))}</div> : (
          <div className="empty-state"><CalendarDays /><h3>{t('my.emptyTitle')}</h3><p style={{ marginTop: 8 }}>{t('my.emptySub')}</p><Link to="/places" className="btn btn-primary" style={{ marginTop: 18 }}>{t('my.goDiscover')}</Link></div>
        )}
      </div>
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
