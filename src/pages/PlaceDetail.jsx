import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Star, MapPin, Clock3, ShieldCheck, Check, AlertCircle, CalendarDays,
  UsersRound, Send, ChevronRight,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n.jsx';
import { localizedPlace } from '../placeI18n.js';
import { regionLabel } from '../regions.js';
import { useSite } from '../context/SiteContext.jsx';
import { useCurrency } from '../context/CurrencyContext.jsx';
import PlaceCard from '../components/PlaceCard.jsx';
import GalleryCarousel from '../components/GalleryCarousel.jsx';

export default function PlaceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, lx, locale } = useI18n();
  const { data: siteData } = useSite();
  const { format } = useCurrency();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(0);
  const [date, setDate] = useState(() => new Date(Date.now() + 864e5).toISOString().slice(0, 10));
  const [time, setTime] = useState('20:00');
  const [people, setPeople] = useState(2);
  const [reviewText, setReviewText] = useState('');
  const [rating, setRating] = useState(5);
  const [toast, setToast] = useState('');

  useEffect(() => {
    api.place(id).then((r) => { setData(r); setSelected(0); }).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="container empty-state"><h2>{error}</h2><Link to="/places" className="btn btn-primary" style={{ marginTop: 16 }}>{t('detail.back')}</Link></div>;
  if (!data) return <div className="container empty-state">{t('common.loading')}</div>;

  const raw = data.place;
  const place = localizedPlace(raw, locale);
  const reviews = data.reviews;
  const related = data.related;
  const pkg = place.packages[selected];

  const submitReview = async (e) => {
    e.preventDefault();
    if (!user) { navigate('/login'); return; }
    try {
      await api.addReview({ placeId: place.id, rating, text: reviewText });
      setData(await api.place(id)); setReviewText(''); setToast(t('detail.reviewDone'));
      setTimeout(() => setToast(''), 2500);
    } catch (err) { setToast(err.message); setTimeout(() => setToast(''), 2500); }
  };

  return (
    <>
      <div className="container" style={{ paddingTop: 26 }}>
        <Link to="/places" className="link" style={{ fontSize: 13 }}><ArrowLeft size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 5 }} /> {t('detail.back')}</Link>
      </div>
      <div className="container section-tight">
        <div className="detail-grid">
          <div>
            <GalleryCarousel images={place.images || []} settings={place.imageSettings || []} name={place.name} />
            <div className="detail-info" style={{ marginTop: 22 }}>
              <div className="place-cat">{lx(siteData?.categories?.find(c=>c.id===place.category)?.label, t(`category.${place.category}`))} · {place.district}</div>
              <h1>{place.name}</h1>
              <div className="ko">{raw.nameKo}</div>
              <div className="detail-tags">
                {place.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}
              </div>
              <div className="meta-list">
                <div className="meta-item"><Star /> <strong>{place.rating.toFixed(1)}</strong> · {place.reviewCount} {t('detail.reviews')}</div>
                <div className="meta-item"><MapPin /> {regionLabel(place.region, lx, locale) || place.district}</div>
                <div className="meta-item"><MapPin /> {place.address}</div>
                <div className="meta-item"><Clock3 /> {t('detail.hours')}：{place.hours}{place.lateNight ? ` · ${t('home.openLate')}` : ''}</div>
                <div className="meta-item"><ShieldCheck /> {t('hero.meta1')} · {t('common.bookings')}</div>
              </div>
            </div>

            <div className="panel" style={{ marginTop: 22 }}>
              <h3>{t('detail.intro')}</h3>
              {place.description.map((p, i) => <p key={i} style={{ marginBottom: 12 }}>{p}</p>)}
            </div>

            <div className="panel">
              <h3>{t('detail.packages')}</h3>
              <div className="package-list">
                {place.packages.map((p, i) => (
                  <div key={p.id} className={`package-item ${selected === i ? 'selected' : ''}`} onClick={() => setSelected(i)}>
                    <div>
                      <h4>{p.name}</h4>
                      <div className="meta">{p.duration} · {p.capacity}</div>
                      <ul>{p.includes.map((x) => <li key={x}><Check /> {x}</li>)}</ul>
                    </div>
                    <div className="package-price"><strong>{format(p.price, p.prices)}</strong><small>{t('detail.perSet')}</small></div>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <h3>{t('detail.notes')}</h3>
              <ul className="notice-list">{place.notices.map((n) => <li key={n}><AlertCircle /> {n}</li>)}</ul>
              <div className="demo-hint" style={{ marginTop: 16 }}>{t('detail.noteTip')}</div>
            </div>

            <div className="panel">
              <h3>{t('detail.reviews')} <span style={{ fontSize: 13, color: 'var(--muted)', fontWeight: 500 }}>({reviews.length})</span></h3>
              {reviews.length ? reviews.map((r) => (
                <div className="review" key={r.id}>
                  <div className="review-top"><strong>{r.user}</strong><span className="stars">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span></div>
                  <p>{r.text}</p>
                  <div style={{ fontSize: 11, color: '#a29cad', marginTop: 6 }}>{r.date}</div>
                </div>
              )) : <p className="empty-state" style={{ padding: 28 }}>{t('detail.noReviews')}</p>}
              <form onSubmit={submitReview} style={{ marginTop: 18, paddingTop: 18, borderTop: '1px solid #f2eff7' }}>
                <div className="form-row">
                  <div className="form-group"><label>{t('detail.yourRating')}</label><select className="select-input wide" value={rating} onChange={(e) => setRating(Number(e.target.value))}>{[5,4,3,2,1].map((n) => <option key={n} value={n}>{n} ★</option>)}</select></div>
                  <div className="form-group"><label>{t('detail.publish')}</label><button className="btn btn-ghost btn-block" type="submit"><Send size={14} /> {t('detail.publish')}</button></div>
                </div>
                <textarea className="textarea" placeholder={t('detail.reviewPlaceholder')} value={reviewText} onChange={(e) => setReviewText(e.target.value)} required />
              </form>
            </div>
          </div>

          <aside className="booking-box">
            <div className="panel">
              <div className="price-row"><strong>{format(pkg.price, pkg.prices)}</strong><span>{t('common.from')} / {pkg.name}</span></div>
              <div className="form-group"><label>{t('detail.date')}</label><input className="input" type="date" min={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} /></div>
              <div className="form-row">
                <div className="form-group"><label>{t('detail.time')}</label>
                  <select className="select-input wide" value={time} onChange={(e) => setTime(e.target.value)}>
                    {['18:00','19:00','20:00','20:30','21:00','21:30','22:00','23:00'].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </div>
                <div className="form-group"><label>{t('detail.people')}</label><input className="input" type="number" min="1" max="30" value={people} onChange={(e) => setPeople(e.target.value)} /></div>
              </div>
              <div className="form-group">
                <label>{t('detail.selectPackage')}</label>
                <select className="select-input wide" value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
                  {place.packages.map((p, i) => <option key={p.id} value={i}>{p.name} · {format(p.price, p.prices)}</option>)}
                </select>
              </div>
              <button className="btn btn-primary btn-block" onClick={() => navigate(`/book/${place.id}`, { state: { date, time, people, packageId: pkg.id } })}>
                <CalendarDays /> {t('detail.bookNow')}
              </button>
              <p style={{ fontSize: 11, color: '#9c96a8', textAlign: 'center', marginTop: 12 }}>{t('detail.bookingTip')}</p>
            </div>
            <div className="panel">
              <h3 style={{ fontSize: 15 }}><UsersRound size={16} style={{ display: 'inline', verticalAlign: -3, marginRight: 6 }} />{t('detail.features')}</h3>
              <div className="tag-row">{place.features.map((f) => <span className="tag" key={f}>{f}</span>)}</div>
            </div>
            {related.length > 0 && <div className="panel"><h3 style={{ fontSize: 15 }}>{t('detail.similar')}</h3>{related.map((p) => (
              <Link to={`/places/${p.id}`} key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', fontSize: 13, borderBottom: '1px solid #f4f1f8' }}>
                {localizedPlace(p, locale).name} <ChevronRight size={14} />
              </Link>
            ))}</div>}
          </aside>
        </div>
      </div>
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
