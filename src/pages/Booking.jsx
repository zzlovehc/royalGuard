import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Wallet, ShieldCheck, Coins } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n.jsx';
import { localizedPlace } from '../placeI18n.js';
import { useCurrency } from '../context/CurrencyContext.jsx';

export default function Booking() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const { format } = useCurrency();
  const [place, setPlace] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const [agree, setAgree] = useState(false);
  const [deduct, setDeduct] = useState(null);
  const [pointsUsed, setPointsUsed] = useState(0);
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

  // 登录用户按所选套餐查询本单可用的积分抵扣额度
  useEffect(() => {
    if (!user || !pkg?.price) { setDeduct(null); setPointsUsed(0); return; }
    let alive = true;
    api.deductInfo(pkg.price).then((info) => {
      if (!alive) return;
      setDeduct(info);
      setPointsUsed((cur) => Math.min(cur, info.maxPoints || 0));
    }).catch(() => { if (alive) setDeduct(null); });
    return () => { alive = false; };
  }, [user, pkg?.price]);

  const discount = deduct ? Math.floor(pointsUsed * (deduct.rate || 100) / 100) : 0;
  const payable = Math.max(0, (pkg?.price || 0) - discount);

  const submit = async (e) => {
    e.preventDefault();
    if (!agree) { setError(t('booking.submitError')); return; }
    try {
      const booking = await api.createBooking({ ...form, placeId: id, userId: user?.id, pointsUsed });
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
          <div className="summary-row total"><span>{done.discount > 0 ? t('booking.payable') : t('booking.total')}</span><span>{format(done.discount > 0 ? done.payable : done.price)}</span></div>
          {done.discount > 0 && <div className="summary-row"><span>{t('booking.deductAmount')}</span><span>-{format(done.discount)}（{done.pointsUsed} P）</span></div>}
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
                  {p.packages.map((x) => <option key={x.id} value={x.id}>{x.name} · {format(x.price, x.prices)}</option>)}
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
              <div className="summary-row"><span>{pkg.name}</span><span>{format(pkg.price, pkg.prices)}</span></div>
              <div className="summary-row"><span>{pkg.duration} · {pkg.capacity}</span><span>{t('common.from')}</span></div>
              {discount > 0 && <div className="summary-row" style={{ color: 'var(--violet)' }}><span>{t('booking.deductAmount')}</span><span>-{format(discount)}</span></div>}
              <div className="summary-row total"><span>{discount > 0 ? t('booking.payable') : t('booking.total')}</span><span>{format(payable)}</span></div>
            </div>}
            {user && deduct && deduct.maxPoints > 0 && (
              <div className="summary-box deduct-box">
                <h4><Coins size={15} style={{ display: 'inline', verticalAlign: -3, marginRight: 5 }} />{t('booking.deductTitle')}</h4>
                <div className="summary-row"><span>{t('booking.deductAvailable')}</span><strong>{deduct.available.toLocaleString()} P</strong></div>
                <div className="summary-row"><span>{t('booking.deductMax')}（{deduct.level} {deduct.percent}%）</span><strong>{deduct.maxPoints.toLocaleString()} P</strong></div>
                <div className="form-group" style={{ marginTop: 10 }}>
                  <label>{t('booking.deductUse')}</label>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max={deduct.maxPoints}
                    step="100"
                    value={pointsUsed}
                    onChange={(e) => setPointsUsed(Math.max(0, Math.min(deduct.maxPoints, Number(e.target.value) || 0)))}
                  />
                  <input
                    type="range"
                    min="0"
                    max={deduct.maxPoints}
                    step="100"
                    value={pointsUsed}
                    onChange={(e) => setPointsUsed(Number(e.target.value) || 0)}
                    style={{ width: '100%', marginTop: 8 }}
                  />
                  <p className="ops-field-hint">{t('booking.deductHint')}</p>
                </div>
              </div>
            )}
            {user && deduct && deduct.maxPoints <= 0 && deduct.available > 0 && (
              <p className="ops-field-hint" style={{ marginBottom: 12 }}>{t('booking.deductLogin')}</p>
            )}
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
