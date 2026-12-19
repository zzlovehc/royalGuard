import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Check, X, Pencil } from 'lucide-react';
import { formatKRW } from '../api.js';
import { adminApi } from '../adminApi.js';
import { useI18n } from '../i18n.jsx';
import AdminUsers from '../admin/AdminUsers.jsx';
import AdminSupport from '../admin/AdminSupport.jsx';
import AdminPlaceForm from '../admin/AdminPlaceForm.jsx';
import AdminMenus from '../admin/AdminMenus.jsx';
import AdminBadges from '../admin/AdminBadges.jsx';
import AdminBanner from '../admin/AdminBanner.jsx';
import AdminAppDownload from '../admin/AdminAppDownload.jsx';
import AdminEvents from '../admin/AdminEvents.jsx';
import AdminLevels from '../admin/AdminLevels.jsx';
import AdminPoints from '../admin/AdminPoints.jsx';
import AdminCoupons from '../admin/AdminCoupons.jsx';
import AdminMallProducts from '../admin/AdminMallProducts.jsx';
import AdminMallRedemptions from '../admin/AdminMallRedemptions.jsx';
import AdminCurrencies from '../admin/AdminCurrencies.jsx';

export default function Admin({ tab }) {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const activeTab = tab || 'bookings';
  const [toast, setToast] = useState('');
  const [placeForm, setPlaceForm] = useState(null); // null | { place: null|object }
  const [promo, setPromo] = useState(null);
  const [promoLang, setPromoLang] = useState('zh');

  const load = () => {
    adminApi.overview().then(setData).catch((e) => setToast(e.message));
    adminApi.promo().then(setPromo).catch((e) => setToast(e.message));
  };
  useEffect(() => { load(); }, []);

  const notify = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2500); };
  const setStatus = async (id, status) => {
    try { await adminApi.updateBookingStatus(id, status); notify(t('common.save')); load(); } catch (e) { notify(e.message); }
  };
  const savePlace = async (payload) => {
    try {
      if (payload.id) await adminApi.updatePlace(payload.id, payload);
      else await adminApi.addPlace(payload);
      notify(t('common.save'));
      setPlaceForm(null);
      load();
    } catch (err) { notify(err.message); }
  };
  const setPromoField = (field, value) => {
    setPromo((prev) => ({ ...prev, [field]: typeof prev[field] === 'object' && prev[field] ? { ...prev[field], [promoLang]: value } : value }));
  };
  const savePromo = async () => {
    try {
      await adminApi.updatePromo(promo);
      notify(t('admin.promoSaved'));
      sessionStorage.removeItem('promo_dismissed');
      try { localStorage.removeItem('promo_state'); } catch { /* ignore */ }
    } catch (e) { notify(e.message); }
  };
  const removePlace = async (id) => {
    if (!window.confirm(t('my.cancelAsk'))) return;
    try { await adminApi.deletePlace(id); notify(t('common.delete')); load(); } catch (e) { notify(e.message); }
  };

  if (activeTab === 'menus') {
    return <><AdminMenus notify={notify} />{toast && <div className="toast">{toast}</div>}</>;
  }
  if (activeTab === 'badges') {
    return <><AdminBadges notify={notify} />{toast && <div className="toast">{toast}</div>}</>;
  }
  if (activeTab === 'banner') {
    return <><AdminBanner notify={notify} />{toast && <div className="toast">{toast}</div>}</>;
  }
  if (activeTab === 'currencies') {
    return <><AdminCurrencies notify={notify} />{toast && <div className="toast">{toast}</div>}</>;
  }
  if (activeTab === 'app-download') {
    return <><AdminAppDownload notify={notify} />{toast && <div className="toast">{toast}</div>}</>;
  }
  if (activeTab === 'events') {
    return <><AdminEvents notify={notify} />{toast && <div className="toast">{toast}</div>}</>;
  }
  if (['levels', 'points', 'coupons', 'mall-products', 'mall-redemptions'].includes(activeTab)) {
    const OpsPanel = activeTab === 'levels' ? AdminLevels
      : activeTab === 'points' ? AdminPoints
        : activeTab === 'coupons' ? AdminCoupons
          : activeTab === 'mall-products' ? AdminMallProducts : AdminMallRedemptions;
    return (
      <div className="admin-content">
        <OpsPanel notify={notify} />
        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  if (!data || !promo) return <div className="empty-state">{t('common.loading')}</div>;

  const { stats, bookings, places, reviews } = data;

  if (activeTab === 'users' || activeTab === 'support') {
    const PanelComponent = activeTab === 'users' ? AdminUsers : AdminSupport;
    return (
      <div className="admin-content">
        <PanelComponent stats={stats} notify={notify} />
        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  return (
    <>
      <div className="admin-content">
        <div className="stat-grid">
          <div className="stat-card"><span>{t('admin.statBookings')}</span><strong className="accent">{stats.bookings}</strong></div>
          <div className="stat-card"><span>{t('admin.statPending')}</span><strong>{stats.pending}</strong></div>
          <div className="stat-card"><span>{t('admin.statConfirmed')}</span><strong>{stats.confirmed}</strong></div>
          <div className="stat-card"><span>{t('admin.statRevenue')}</span><strong style={{ fontSize: 21 }}>{formatKRW(stats.revenue)}</strong></div>
        </div>
        <div className="panel">
          {activeTab === 'bookings' && <div className="table-wrap"><table>
            <thead><tr><th>{t('admin.thNo')}</th><th>{t('admin.thPlace')}</th><th>{t('admin.thDate')}</th><th>{t('admin.thContact')}</th><th>{t('admin.thPrice')}</th><th>{t('admin.thStatus')}</th><th>{t('admin.thAction')}</th></tr></thead>
            <tbody>{bookings.map((b) => <tr key={b.id}>
              <td style={{ fontSize: 11, color: '#9c96a8' }}>{b.id}</td>
              <td><strong>{b.placeName}</strong><br /><span style={{ fontSize: 11, color: '#9c96a8' }}>{b.packageName} · {b.people} {t('common.people')}</span></td>
              <td>{b.date}<br /><span style={{ fontSize: 11, color: '#9c96a8' }}>{b.time}</span></td>
              <td>{b.contactName}<br /><span style={{ fontSize: 11, color: '#9c96a8' }}>{b.contactPhone}</span></td>
              <td>{formatKRW(b.price)}</td>
              <td><span className={`status status-${b.status}`}>{t(`status.${b.status}`)}</span></td>
              <td><div style={{ display: 'flex', gap: 4 }}>
                {b.status === 'pending' && <button className="btn btn-primary btn-sm" onClick={() => setStatus(b.id, 'confirmed')} title={t('admin.confirm')}><Check /></button>}
                {b.status === 'confirmed' && <button className="btn btn-ghost btn-sm" onClick={() => setStatus(b.id, 'completed')}>{t('admin.complete')}</button>}
                {!['cancelled', 'completed'].includes(b.status) && <button className="btn btn-ghost btn-sm" onClick={() => setStatus(b.id, 'cancelled')} title={t('common.cancel')}><X /></button>}
              </div></td>
            </tr>)}</tbody>
          </table></div>}

          {activeTab === 'places' && <>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
              <button className="btn btn-primary btn-sm" onClick={() => setPlaceForm({ place: null })}><Plus /> {t('admin.addPlace')}</button>
            </div>
            <div className="table-wrap"><table>
              <thead><tr><th>{t('admin.thPlace')}</th><th>{t('admin.thType')}</th><th>{t('admin.thArea')}</th><th>{t('admin.thPriceFrom')}</th><th>{t('admin.thStatus')}</th><th>{t('admin.thAction')}</th></tr></thead>
              <tbody>{places.map((p) => <tr key={p.id}>
                <td><strong>{p.name}</strong><br /><span style={{ fontSize: 11, color: '#9c96a8' }}>{p.id}</span></td>
                <td>{t(`category.${p.category}`)}</td><td>{p.district}</td><td>{formatKRW(p.priceFrom)}</td>
                <td><span className={`status status-${p.status === 'active' ? 'confirmed' : 'cancelled'}`}>{p.status === 'active' ? t('admin.onShelf') : t('admin.offShelf')}</span></td>
                <td><div style={{ display: 'flex', gap: 5 }}>
                  <Link className="btn btn-ghost btn-sm" to={`/places/${p.id}`}>{t('common.view')}</Link>
                  <button className="btn btn-ghost btn-sm" onClick={() => setPlaceForm({ place: p })} title={t('admin.pfEditTitle')}><Pencil size={13} /></button>
                  <button className="btn btn-ghost btn-sm" onClick={() => removePlace(p.id)}><Trash2 size={13} /></button>
                </div></td>
              </tr>)}</tbody>
            </table></div>
          </>}

          {activeTab === 'promo' && <div style={{ padding: '18px 4px 4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
              <div><h3 style={{ margin: 0, fontSize: 17 }}>{t('admin.promoTitle')}</h3><p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--muted)' }}>{t('admin.promoSub')}</p></div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700 }}>
                <input type="checkbox" checked={promo.enabled} onChange={(e) => setPromo({ ...promo, enabled: e.target.checked })} /> {t('admin.promoEnabled')}
              </label>
            </div>
            <div className="form-group"><label>{t('admin.promoFrequency')}</label>
              <select className="input" value={promo.frequency || 'daily'} onChange={(e) => setPromo({ ...promo, frequency: e.target.value })}>
                <option value="always">{t('admin.promoFreqAlways')}</option>
                <option value="daily">{t('admin.promoFreqDaily')}</option>
                <option value="weekly">{t('admin.promoFreqWeekly')}</option>
                <option value="once">{t('admin.promoFreqOnce')}</option>
              </select>
              <small style={{ color: 'var(--muted)', fontSize: 11 }}>{t('admin.promoFreqHint')}</small>
            </div>
            <div className="form-group"><label>{t('admin.promoVideoUrl')}</label>
              <input className="input" value={promo.videoUrl || ''} onChange={(e) => setPromo({ ...promo, videoUrl: e.target.value })} placeholder="/promo.mp4" />
              <small style={{ color: 'var(--muted)', fontSize: 11 }}>{t('admin.promoVideoHint')}</small>
            </div>
            <div className="form-group"><label>{t('admin.promoLang')}</label>
              <div className="lang-switch" role="group">
                {[{ id: 'zh', label: '中文' }, { id: 'ko', label: '한국어' }, { id: 'ja', label: '日本語' }].map((l) => (
                  <button key={l.id} type="button" className={`lang-chip${promoLang === l.id ? ' active' : ''}`} onClick={() => setPromoLang(l.id)}>{l.label}</button>
                ))}
              </div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>{t('admin.promoHeadline')}</label><input className="input" value={promo.title?.[promoLang] || ''} onChange={(e) => setPromoField('title', e.target.value)} /></div>
              <div className="form-group"><label>{t('admin.promoCaption')}</label><input className="input" value={promo.caption?.[promoLang] || ''} onChange={(e) => setPromoField('caption', e.target.value)} /></div>
            </div>
            <div className="form-group"><label>{t('admin.promoEyebrow')}</label><input className="input" value={promo.eyebrow?.[promoLang] || ''} onChange={(e) => setPromoField('eyebrow', e.target.value)} /></div>
            <div className="form-row">
              <div className="form-group"><label>{t('admin.promoSkip')}</label><input className="input" value={promo.skip?.[promoLang] || ''} onChange={(e) => setPromoField('skip', e.target.value)} /></div>
              <div className="form-group"><label>{t('admin.promoEnter')}</label><input className="input" value={promo.enter?.[promoLang] || ''} onChange={(e) => setPromoField('enter', e.target.value)} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>{t('admin.promoPlay')}</label><input className="input" value={promo.play?.[promoLang] || ''} onChange={(e) => setPromoField('play', e.target.value)} /></div>
              <div className="form-group"><label>{t('admin.promoPause')}</label><input className="input" value={promo.pause?.[promoLang] || ''} onChange={(e) => setPromoField('pause', e.target.value)} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>{t('admin.promoSoundOn')}</label><input className="input" value={promo.soundOn?.[promoLang] || ''} onChange={(e) => setPromoField('soundOn', e.target.value)} /></div>
              <div className="form-group"><label>{t('admin.promoSoundOff')}</label><input className="input" value={promo.soundOff?.[promoLang] || ''} onChange={(e) => setPromoField('soundOff', e.target.value)} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn btn-primary" onClick={savePromo}><Check size={15} /> {t('common.save')}</button>
            </div>
          </div>}

          {activeTab === 'reviews' && <div className="table-wrap"><table>
            <thead><tr><th>{t('admin.thUser')}</th><th>{t('admin.thPlace')}</th><th>{t('admin.thRating')}</th><th>{t('admin.thContent')}</th><th>{t('admin.thDateOnly')}</th></tr></thead>
            <tbody>{reviews.map((r) => <tr key={r.id}>
              <td><strong>{r.user}</strong></td><td>{places.find((p) => p.id === r.placeId)?.name || r.placeId}</td>
              <td className="stars">{'★'.repeat(r.rating)}</td><td style={{ maxWidth: 420 }}>{r.text}</td><td>{r.date}</td>
            </tr>)}</tbody>
          </table></div>}
        </div>
      </div>

      {placeForm && <AdminPlaceForm place={placeForm.place} onSave={savePlace} onClose={() => setPlaceForm(null)} />}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
