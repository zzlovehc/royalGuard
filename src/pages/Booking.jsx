import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Wallet, ShieldCheck } from 'lucide-react';
import { api, formatKRW } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n.jsx';
import { localizedPlace } from '../placeI18n.js';

export default function Booking() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const [place, setPlace] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const [agree, setAgree] = useState(false);
  const [form, setForm] = useState({
    date: location.state?.date || new Date(Date.now() + 864e5).toISOString().slice(0, 10),
    time: location.state?.time || '20:00',
    people: location.state?.people || 2,
    packageId: location.state?.packageId || '',
    contactName: user?.name || '',
    contactPhone: '',
    note: '',
  });

  useEffect(() => { api.place(id).then((r) => {
    setPlace(r.place);
    if (!form.packageId) setForm((f) => ({ ...f, packageId: r.place.packages[0]?.id || '' }));
  }).catch((e) => setError(e.message)); }, [id]);

  const p = localizedPlace(place, locale);
  const pkg = p?.packages.find((x) => x.id === form.packageId) || p?.packages[0];

  const submit = async (e) => {
    e.preventDefault();
    if (!agree) { setError(t('booking.submitError')); return; }
    try {
      const booking = await api.createBooking({ ...form, placeId: id, userId: user?.id });
      setDone(booking); setError('');
    } catch (err) { setError(err.message); }
  };

  if (!place) return <div className="container empty-state">{t('common.loading')}</div>;

  if (done) return (
    <div className="container narrow section">
      <div className="panel success-card">
        <div className="success-icon"><CheckCircle2 /></div>
        <h2>{t('booking.successTitle')}</h2>
        <p>{t('booking.successSub')}</p>
        <div className="summary-box" style={{ textAlign: 'left' }}>
          <div className="summary-row"><span>{t('booking.no')}</span><strong>{done.id}</strong></div>
          <div className="summary-row"><span>{t('booking.place')}</span><strong>{p.name}</strong></div>
          <div className="summary-row"><span>{t('booking.date')} / {t('booking.time')}</span><strong>{done.date} {done.time}</strong></div>
          <div className="summary-row"><span>{t('detail.people')} / {t('booking.pkg')}</span><strong>{done.people} {t('common.people')} · {t('booking.pkg')}</strong></div>
          <div className="summary-row total"><span>{t('booking.total')}</span><span>{formatKRW(done.price)}</span></div>
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <Link to="/my-bookings" className="btn btn-primary">{t('booking.goMy')}</Link>
          <Link to="/" className="btn btn-ghost">{t('booking.goHome')}</Link>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="page-head">
        <div className="container">
          <div className="breadcrumb"><Link to="/places">{t('common.navDiscover')}</Link> / <Link to={`/places/${id}`}>{p.name}</Link> / {t('booking.breadcrumb')}</div>
          <h1>{t('booking.title')}</h1>
          <p>{t('booking.sub')}</p>
        </div>
      </div>
      <div className="container narrow section">
        <div className="panel">
          <div className="summary-box">
            <h4>{t('booking.info')}</h4>
            <div className="summary-row"><span>{t('booking.place')}</span><strong>{p.name} · {p.district}</strong></div>
            <div className="summary-row"><span>{t('booking.pkg')}</span><strong>{pkg?.name}</strong></div>
            <div className="summary-row"><span>{t('booking.hours')}</span><strong>{p.hours}</strong></div>
          </div>
          <form onSubmit={submit}>
            <div className="form-row">
              <div className="form-group"><label>{t('booking.date')} *</label>
                <input className="input" type="date" min={new Date().toISOString().slice(0, 10)} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
              </div>
              <div className="form-group"><label>{t('booking.time')} *</label>
                <select className="select-input wide" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })}>
                  {['18:00','19:00','20:00','20:30','21:00','21:30','22:00','23:00'].map((x) => <option key={x}>{x}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>{t('detail.people')} *</label>
                <input className="input" type="number" min="1" max="30" value={form.people} onChange={(e) => setForm({ ...form, people: e.target.value })} required />
              </div>
              <div className="form-group"><label>{t('booking.pkg')} *</label>
                <select className="select-input wide" value={form.packageId} onChange={(e) => setForm({ ...form, packageId: e.target.value })}>
                  {p.packages.map((x) => <option key={x.id} value={x.id}>{x.name} · {formatKRW(x.price)}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>{t('booking.name')} *</label><input className="input" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} placeholder={t('booking.name')} required /></div>
              <div className="form-group"><label>{t('booking.contact')} *</label><input className="input" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} placeholder={t('booking.contactPlaceholder')} required /></div>
            </div>
            <div className="form-group"><label>{t('booking.note')}</label><textarea className="textarea" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={t('booking.notePlaceholder')} /></div>
            {pkg && <div className="summary-box">
              <h4><Wallet size={15} style={{ display: 'inline', verticalAlign: -3, marginRight: 5 }} />{t('booking.fee')}</h4>
              <div className="summary-row"><span>{pkg.name}</span><span>{formatKRW(pkg.price)}</span></div>
              <div className="summary-row"><span>{pkg.duration} · {pkg.capacity}</span><span>{t('common.from')}</span></div>
              <div className="summary-row total"><span>{t('booking.total')}</span><span>{formatKRW(pkg.price)}</span></div>
            </div>}
            <label className="checkbox-row"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>{t('booking.agree')}</span>
            </label>
            {error && <div className="demo-hint" style={{ color: 'var(--red)', background: '#fff0f1', marginBottom: 12 }}>{error}</div>}
            <button className="btn btn-primary btn-block" type="submit" style={{ padding: 14 }}>{t('booking.submit')}</button>
          </form>
        </div>
        <div className="panel" style={{ marginTop: 18 }}>
          <h3 style={{ fontSize: 16 }}><ShieldCheck size={17} style={{ display: 'inline', verticalAlign: -3, marginRight: 6 }} />{t('booking.whatTitle')}</h3>
          <p style={{ marginTop: 10 }}>{t('booking.whatText')}</p>
        </div>
      </div>
    </>
  );
}
