import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UserCircle2, History, Star, Ticket, LogOut, Pencil, Check, X,
  CalendarDays, Coins, Crown, ChevronRight, Camera,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n.jsx';

const TABS = [
  { id: 'profile', icon: UserCircle2, key: 'profile.tabProfile' },
  { id: 'points', icon: History, key: 'profile.tabPoints' },
  { id: 'reviews', icon: Star, key: 'profile.tabReviews' },
  { id: 'coupons', icon: Ticket, key: 'profile.tabCoupons' },
];

function Stars({ value }) {
  return (
    <span className="profile-stars" aria-label={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={14} fill={n <= value ? 'currentColor' : 'none'} className={n <= value ? 'on' : ''} />)}
    </span>
  );
}

export default function Profile() {
  const { user, loading: authLoading, logout, refreshUser } = useAuth();
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('profile');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // 资料编辑
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({});
  const fileRef = useRef(null);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2500); };

  const load = () => api.profile().then(setData).catch((e) => setError(e.message));
  useEffect(() => { if (user) load(); }, [user]);

  useEffect(() => {
    if (data?.profile) setDraft({
      nickname: data.profile.nickname || '',
      gender: data.profile.gender || '',
      birthday: data.profile.birthday || '',
      email: data.profile.email || '',
      phone: data.profile.phone || '',
      address: data.profile.address || '',
    });
  }, [data]);

  const save = async () => {
    try {
      await api.updateProfile(draft);
      await load();
      await refreshUser();
      setEditing(false);
      showToast(t('profile.saved'));
    } catch (e) { showToast(e.message); }
  };

  const onAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await api.uploadAvatar({ data: reader.result });
        await load();
        await refreshUser();
        showToast(t('profile.avatarSaved'));
      } catch (err) { showToast(err.message); }
    };
    reader.readAsDataURL(file);
  };

  if (authLoading || (user && !data && !error)) return <div className="container empty-state">{t('common.loading')}</div>;
  if (!user) return (
    <div className="container narrow section">
      <div className="panel success-card">
        <UserCircle2 style={{ width: 42, height: 42, color: 'var(--violet)', margin: '0 auto 16px' }} />
        <h2>{t('profile.loginTitle')}</h2>
        <p>{t('profile.loginSub')}</p>
        <Link to="/login" className="btn btn-primary">{t('my.goLogin')}</Link>
      </div>
    </div>
  );

  const profile = data?.profile || {};
  const stats = data?.stats || {};
  const pointLogs = data?.pointLogs || [];
  const reviews = data?.userReviews || [];
  const coupons = data?.coupons || [];
  const couponGroups = {
    available: coupons.filter((c) => c.status === 'available'),
    used: coupons.filter((c) => c.status === 'used'),
    expired: coupons.filter((c) => c.status === 'expired'),
  };

  return (
    <div className="profile-page">
      <div className="profile-head container">
        <div className="profile-head-icon"><UserCircle2 size={30} /></div>
        <h1>{t('profile.title')} <small>PROFILE</small></h1>
        <p>{t('profile.sub')}</p>
      </div>

      <div className="container">
        <div className="profile-card">
          <div className="profile-tabs">
            {TABS.map(({ id, icon: Icon, key }) => (
              <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
                <Icon size={16} /> {t(key)}
              </button>
            ))}
            <button className="profile-logout" onClick={() => { logout(); }}><LogOut size={16} /> {t('common.logout')}</button>
          </div>

          {error && <div className="empty-state">{error}</div>}

          {/* 个人资料 */}
          {tab === 'profile' && !error && (
            <div className="profile-panel">
              <div className="profile-identity">
                <div className="profile-avatar-wrap">
                  {profile.avatar ? <img className="profile-avatar" src={profile.avatar} alt="" /> : <UserRoundIcon />}
                  <button className="profile-avatar-cam" onClick={() => fileRef.current?.click()} title={t('profile.uploadAvatar')}><Camera size={14} /></button>
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={onAvatar} />
                </div>
                <div className="profile-identity-info">
                  <h3>{profile.nickname || profile.name}</h3>
                  <p>{t('profile.account')}: {profile.username}</p>
                  <span className="profile-level-badge">{stats.level || t('profile.normalMember')}</span>
                </div>
                <div className="profile-identity-edit">
                  {editing ? (
                    <>
                      <button className="btn btn-primary btn-sm" onClick={save}><Check size={14} /> {t('common.save')}</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}><X size={14} /> {t('common.cancel')}</button>
                    </>
                  ) : (
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}><Pencil size={14} /> {t('profile.edit')}</button>
                  )}
                </div>
              </div>

              <div className="profile-fields">
                <Field label={t('profile.nickname')} value={editing ? draft.nickname : (profile.nickname || profile.name)} editing={editing} onChange={(v) => setDraft({ ...draft, nickname: v })} />
                <Field label={t('profile.account')} value={profile.username} />
                <label className="profile-field">
                  <span>{t('profile.gender')}</span>
                  {editing ? (
                    <select className="pf-input" value={draft.gender} onChange={(e) => setDraft({ ...draft, gender: e.target.value })}>
                      <option value="">{t('profile.select')}</option>
                      <option value="male">{t('profile.male')}</option>
                      <option value="female">{t('profile.female')}</option>
                      <option value="other">{t('profile.other')}</option>
                    </select>
                  ) : <div className="pf-value">{profile.gender ? t(`profile.gender_${profile.gender}`) : '—'}</div>}
                </label>
                <Field label={t('profile.birthday')} value={editing ? draft.birthday : (profile.birthday || '—')} editing={editing} onChange={(v) => setDraft({ ...draft, birthday: v })} placeholder="YYYY-MM-DD" />
                <Field label={t('profile.email')} value={editing ? draft.email : (profile.email || '—')} editing={editing} onChange={(v) => setDraft({ ...draft, email: v })} />
                <Field label={t('profile.phone')} value={editing ? draft.phone : (profile.phone || '—')} editing={editing} onChange={(v) => setDraft({ ...draft, phone: v })} />
                <Field label={t('profile.address')} value={editing ? draft.address : (profile.address || '—')} editing={editing} onChange={(v) => setDraft({ ...draft, address: v })} wide />
              </div>

              <div className="profile-stats">
                <div className="profile-stat"><CalendarDays size={18} /><span>{t('profile.memberSince')}</span><strong>{stats.memberSince || '—'}</strong></div>
                <div className="profile-stat"><Coins size={18} /><span>{t('profile.points')}</span><strong>{stats.points ?? 0}</strong></div>
                <div className="profile-stat"><Crown size={18} /><span>{t('profile.level')}</span><strong>{stats.level || t('profile.normalMember')}</strong></div>
                <div className="profile-stat"><Crown size={18} /><span>{t('profile.growth')}</span><strong>{Number(stats.growth || 0).toLocaleString()}</strong></div>
                <div className="profile-stat profile-stat-vip">
                  <Crown size={18} /><span>{t('profile.vipProgress')}</span>
                  <div className="vip-bar"><i style={{ width: `${Math.min(100, Math.round(((stats.growth || 0) / (stats.vipTarget || 1000)) * 100))}%` }} /></div>
                  <small>{t('profile.growthHint', { n: Math.max(0, (stats.vipTarget || 1000) - (stats.growth || 0)).toLocaleString() })}</small>
                  <small>×{stats.pointMultiplier ?? 1} · {t('profile.maxDeduct')} {stats.maxDeductPercent ?? 0}%</small>
                </div>
              </div>
            </div>
          )}

          {/* 积分明细 */}
          {tab === 'points' && !error && (
            <div className="profile-panel">
              <div className="profile-panel-head"><div><h3>{t('profile.tabPoints')}</h3><p>{t('profile.pointsSub')}</p></div><span className="profile-points-pill"><Coins size={15} /> {stats.points ?? 0}</span></div>
              {stats.expiringSoon > 0 && (
                <div className="demo-hint" style={{ marginBottom: 12 }}>{t('profile.expiringSoon', { n: stats.expiringSoon.toLocaleString() })}</div>
              )}
              {stats.inviteCode && (
                <div className="demo-hint" style={{ marginBottom: 12 }}>
                  {t('profile.inviteCode')}：<strong>{stats.inviteCode}</strong>
                  <span style={{ display: 'block', marginTop: 4 }}>{t('profile.inviteTip')}</span>
                </div>
              )}
              <div className="profile-table">
                <div className="pt-row pt-head"><span>{t('profile.colTime')}</span><span>{t('profile.colType')}</span><span>{t('profile.colDesc')}</span><span>{t('profile.colExpire')}</span><span>{t('profile.colChange')}</span></div>
                {pointLogs.length ? pointLogs.map((p) => (
                  <div className="pt-row" key={p.id}>
                    <span>{p.time}</span>
                    <span><i className="pt-dot" />{p.type === 'refund' ? t('profile.typeRefund') : p.type === 'expire' ? t('profile.typeExpire') : p.type === 'spend' ? t('profile.spent') : t('profile.earned')}</span>
                    <span>{p.ref}</span>
                    <span>{p.type === 'earn' ? (p.expireAt ? String(p.expireAt).slice(0, 10) : t('profile.neverExpire')) : '—'}</span>
                    <span className={`pt-change${Number(p.change) < 0 ? ' minus' : ''}`}>{Number(p.change) >= 0 ? '+' : ''}{p.change}</span>
                  </div>
                )) : <div className="empty-state">{t('profile.noPoints')}</div>}
              </div>
            </div>
          )}

          {/* 我的评价 */}
          {tab === 'reviews' && !error && (
            <div className="profile-panel">
              <div className="profile-panel-head"><div><h3>{t('profile.tabReviews')}</h3><p>{t('profile.reviewsSub')}</p></div></div>
              {reviews.length ? <div className="profile-review-list">
                {reviews.map((r) => (
                  <div className="profile-review" key={r.id}>
                    {r.targetImage ? <img src={r.targetImage} alt="" /> : <UserRoundIcon />}
                    <div className="pr-main">
                      <div className="pr-top"><strong>{r.target}</strong><Stars value={r.rating} /><b>{(r.rating || 0).toFixed(1)} {t('profile.score')}</b><span className="pr-tag">{r.tag}</span></div>
                      <p>{r.text}</p>
                      <small>{t('profile.reviewedOn', { date: r.date })} · {r.orderId}</small>
                    </div>
                  </div>
                ))}
              </div> : <div className="empty-state">{t('profile.noReviews')}</div>}
            </div>
          )}

          {/* 优惠券 */}
          {tab === 'coupons' && !error && (
            <div className="profile-panel">
              <div className="profile-panel-head"><div><h3>{t('profile.tabCoupons')}</h3><p>{t('profile.couponsSub')}</p></div><Link to="/places" className="link">{t('profile.more')} <ChevronRight size={14} /></Link></div>
              <CouponGroup coupons={couponGroups.available} t={t} kind="available" />
              <CouponGroup coupons={couponGroups.used} t={t} kind="used" />
              <CouponGroup coupons={couponGroups.expired} t={t} kind="expired" />
            </div>
          )}
        </div>
      </div>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function Field({ label, value, editing, onChange, placeholder }) {
  return (
    <label className="profile-field">
      <span>{label}</span>
      {editing ? <input value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || label} />
        : <div className="pf-value">{value || '—'}</div>}
    </label>
  );
}

function CouponGroup({ coupons, t, kind }) {
  const [open, setOpen] = useState(kind === 'available');
  return (
    <div className="coupon-group">
      <button className={`coupon-group-head${open ? ' open' : ''}`} onClick={() => setOpen((v) => !v)}>
        <span>{t(`profile.coupon_${kind}`)} <b>({coupons.length})</b></span><ChevronRight size={16} />
      </button>
      {open && (coupons.length ? <div className="coupon-list">
        {coupons.map((c) => (
          <div className={`coupon${kind !== 'available' ? ' muted' : ''}`} key={c.id}>
            <div className="coupon-amount"><small>₩</small>{Number(c.amount || 0).toLocaleString()}</div>
            <div className="coupon-info"><strong>{c.title}</strong><span>{c.condition}</span><small>{t('profile.validTo')} {c.validTo}</small>{c.note && <small>{c.note}</small>}</div>
            {kind === 'available' && <span className="coupon-use">{t('profile.useNow')}</span>}
          </div>
        ))}
      </div> : <div className="coupon-empty">{t('profile.noCoupons')} <Link to="/places">{t('profile.goGet')}</Link></div>)}
    </div>
  );
}

function UserRoundIcon() {
  return <div className="profile-avatar avatar-placeholder"><UserCircle2 size={44} /></div>;
}
