import { useCallback, useEffect, useState } from 'react';
import {
  Search, ShieldCheck, ShieldOff, StickyNote, UserRound, Share2,
  Eye, X, Coins, Crown, Ticket, CalendarDays,
} from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n } from '../i18n.jsx';

const SOURCE_KEYS = { password: 'sourcePassword', kakao: 'sourceKakao', line: 'sourceLine' };
const DETAIL_TABS = [
  { id: 'overview', key: 'admin.udTabOverview' },
  { id: 'points', key: 'admin.udTabPoints' },
  { id: 'coupons', key: 'admin.udTabCoupons' },
  { id: 'bookings', key: 'admin.udTabBookings' },
];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
}

function won(value) {
  return `₩${Number(value || 0).toLocaleString()}`;
}

export default function AdminUsers({ stats, notify }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState({ q: '', source: '', status: '' });
  const [filters, setFilters] = useState({ q: '', source: '', status: '' });
  const [data, setData] = useState(null);
  const [noteUser, setNoteUser] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [busyId, setBusyId] = useState('');
  const [detailUser, setDetailUser] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState('');
  const [detailTab, setDetailTab] = useState('overview');

  const load = useCallback(() => {
    adminApi.users(filters).then(setData).catch((e) => notify(e.message));
  }, [filters, notify]);

  useEffect(() => { load(); }, [load]);

  const applyFilters = (event) => {
    event.preventDefault();
    setFilters({ ...draft });
  };

  const toggleStatus = async (user) => {
    const next = user.status === 'active' ? 'disabled' : 'active';
    if (!window.confirm(t(next === 'disabled' ? 'admin.userDisableAsk' : 'admin.userEnableAsk'))) return;
    setBusyId(user.id);
    try {
      await adminApi.updateUser(user.id, { status: next });
      notify(t('common.save'));
      load();
    } catch (e) {
      notify(e.message);
    } finally {
      setBusyId('');
    }
  };

  const openNote = (user) => {
    setNoteUser(user);
    setNoteText(user.note || '');
  };

  const saveNote = async () => {
    if (!noteUser) return;
    try {
      await adminApi.updateUser(noteUser.id, { note: noteText });
      notify(t('common.save'));
      setNoteUser(null);
      load();
    } catch (e) {
      notify(e.message);
    }
  };

  const openDetail = async (user, tab = 'overview') => {
    setDetailUser(user);
    setDetail(null);
    setDetailError('');
    setDetailTab(tab);
    try {
      setDetail(await adminApi.userDetail(user.id));
    } catch (e) {
      setDetailError(e.message);
    }
  };

  const closeDetail = () => {
    setDetailUser(null);
    setDetail(null);
    setDetailError('');
  };

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card"><span>{t('admin.userTotal')}</span><strong className="accent">{stats?.users ?? 0}</strong></div>
        <div className="stat-card"><span>{t('admin.sourcePassword')}</span><strong>{stats?.usersPassword ?? 0}</strong></div>
        <div className="stat-card"><span>{t('admin.sourceSocial')}</span><strong>{stats?.usersSocial ?? 0}</strong></div>
        <div className="stat-card"><span>{t('admin.userDisabled')}</span><strong>{(stats?.users ?? 0) - (stats?.usersActive ?? 0)}</strong></div>
      </div>

      <div className="panel">
        <form className="admin-filter" onSubmit={applyFilters}>
          <div className="admin-filter-field">
            <Search size={15} />
            <input
              className="input"
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              placeholder={t('admin.userSearchPlaceholder')}
            />
          </div>
          <select
            className="select-input"
            value={draft.source}
            onChange={(e) => setDraft({ ...draft, source: e.target.value })}
            aria-label={t('admin.userSource')}
          >
            <option value="">{t('admin.allSources')}</option>
            <option value="password">{t('admin.sourcePassword')}</option>
            <option value="kakao">Kakao</option>
            <option value="line">LINE</option>
          </select>
          <select
            className="select-input"
            value={draft.status}
            onChange={(e) => setDraft({ ...draft, status: e.target.value })}
            aria-label={t('admin.thStatus')}
          >
            <option value="">{t('admin.allStatuses')}</option>
            <option value="active">{t('admin.userActive')}</option>
            <option value="disabled">{t('admin.userDisabled')}</option>
          </select>
          <button type="submit" className="btn btn-primary btn-sm"><Search size={14} /> {t('places.search')}</button>
        </form>

        {!data ? (
          <div className="empty-state">{t('common.loading')}</div>
        ) : data.items.length === 0 ? (
          <div className="empty-state">{t('admin.userEmpty')}</div>
        ) : (
          <div className="table-wrap"><table>
            <thead><tr>
              <th>{t('admin.thUser')}</th>
              <th>{t('admin.userSource')}</th>
              <th>{t('admin.userLevel')}</th>
              <th>{t('admin.userPoints')}</th>
              <th>{t('admin.userCoupons')}</th>
              <th>{t('admin.thStatus')}</th>
              <th>{t('admin.userBookings')}</th>
              <th>{t('admin.userChats')}</th>
              <th>{t('admin.userLastLogin')}</th>
              <th>{t('admin.thDateOnly')}</th>
              <th>{t('admin.thAction')}</th>
            </tr></thead>
            <tbody>
              {data.items.map((user) => {
                const source = user.source || 'password';
                const active = (user.status || 'active') === 'active';
                return (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.name}</strong>
                      <br /><span style={{ fontSize: 11, color: '#9c96a8' }}>@{user.username} · {user.id}</span>
                    </td>
                    <td>
                      <span className={`source-badge source-${source}`}>
                        {source === 'password' ? <UserRound size={12} /> : <Share2 size={12} />}
                        {t(`admin.${SOURCE_KEYS[source] || 'sourcePassword'}`)}
                      </span>
                    </td>
                    <td><span className="profile-level-badge">{user.level || t('profile.normalMember')}</span></td>
                    <td><strong>{user.points ?? 0}</strong></td>
                    <td>
                      <button className="ud-link-btn" onClick={() => openDetail(user, 'coupons')} title={t('admin.viewDetail')}>
                        {user.couponAvailableCount ?? 0} / {user.couponCount ?? 0}
                      </button>
                    </td>
                    <td><span className={`status status-${active ? 'confirmed' : 'cancelled'}`}>
                      {active ? t('admin.userActive') : t('admin.userDisabled')}
                    </span></td>
                    <td>
                      <button className="ud-link-btn" onClick={() => openDetail(user, 'bookings')} title={t('admin.viewDetail')}>
                        {user.bookingCount}
                      </button>
                    </td>
                    <td>{user.conversationCount}</td>
                    <td style={{ fontSize: 12 }}>{formatDate(user.lastLoginAt)}</td>
                    <td style={{ fontSize: 12 }}>{formatDate(user.createdAt)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openDetail(user)} title={t('admin.viewDetail')}>
                          <Eye size={13} />
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => openNote(user)} title={t('admin.userNote')}>
                          <StickyNote size={13} />
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => toggleStatus(user)}
                          disabled={busyId === user.id}
                          title={active ? t('admin.userDisable') : t('admin.userEnable')}
                        >
                          {active ? <ShieldOff size={13} /> : <ShieldCheck size={13} />}
                        </button>
                      </div>
                      {user.note && <small style={{ display: 'block', maxWidth: 180, color: 'var(--muted)', fontSize: 11, marginTop: 4 }}>{user.note}</small>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
      </div>

      {noteUser && (
        <div className="modal-mask" onClick={() => setNoteUser(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{t('admin.userNote')} · {noteUser.name}</h3>
            <div className="form-group">
              <label>{t('admin.userNotePlaceholder')}</label>
              <textarea className="textarea" rows={4} value={noteText} onChange={(e) => setNoteText(e.target.value)} />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setNoteUser(null)}>{t('common.cancel')}</button>
              <button type="button" className="btn btn-primary" onClick={saveNote}>{t('common.save')}</button>
            </div>
          </div>
        </div>
      )}

      {detailUser && (
        <UserDetailModal
          t={t}
          user={detailUser}
          detail={detail}
          error={detailError}
          tab={detailTab}
          setTab={setDetailTab}
          onClose={closeDetail}
        />
      )}
    </>
  );
}

function UserDetailModal({ t, user, detail, error, tab, setTab, onClose }) {
  const profile = detail?.profile || {};
  const stats = detail?.stats || {};
  const pointLogs = detail?.pointLogs || [];
  const coupons = detail?.coupons || [];
  const bookings = detail?.bookings || [];
  const active = (user.status || 'active') === 'active';
  const vipPercent = Math.min(100, Math.round(((stats.points || 0) / (stats.vipTarget || 1000)) * 100));

  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="modal modal-wide ud-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ud-head">
          <div className="ud-avatar">
            {profile.avatar ? <img src={profile.avatar} alt="" /> : <UserRound size={26} />}
          </div>
          <div className="ud-identity">
            <h3>{profile.nickname || profile.name || user.name}
              <span className={`status status-${active ? 'confirmed' : 'cancelled'}`}>
                {active ? t('admin.userActive') : t('admin.userDisabled')}
              </span>
            </h3>
            <p>@{profile.username || user.username} · {user.id} · {t(`admin.${SOURCE_KEYS[user.source || 'password'] || 'sourcePassword'}`)}</p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} title={t('common.cancel')}><X size={16} /></button>
        </div>

        <div className="ud-stats">
          <div><Crown size={16} /><span>{t('admin.userLevel')}</span><strong>{stats.level || t('profile.normalMember')}</strong></div>
          <div><Coins size={16} /><span>{t('admin.userPoints')}</span><strong>{stats.points ?? 0}</strong></div>
          <div><Ticket size={16} /><span>{t('admin.userCoupons')}</span><strong>{stats.couponAvailableCount ?? 0} / {stats.couponCount ?? 0}</strong></div>
          <div><CalendarDays size={16} /><span>{t('admin.userBookings')}</span><strong>{stats.bookingCount ?? 0}</strong></div>
        </div>

        <div className="ud-tabs">
          {DETAIL_TABS.map(({ id, key }) => (
            <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{t(key)}</button>
          ))}
        </div>

        <div className="ud-body">
          {error && <div className="empty-state">{error}</div>}
          {!detail && !error && <div className="empty-state">{t('common.loading')}</div>}

          {detail && tab === 'overview' && (
            <div className="ud-overview">
              <div className="ud-vip-card">
                <div className="ud-vip-title"><Crown size={20} /><strong>{stats.level || t('profile.normalMember')}</strong><span>{stats.points ?? 0} P</span></div>
                <div className="vip-bar"><i style={{ width: `${vipPercent}%` }} /></div>
                <small>{t('profile.vipHint', { n: Math.max(0, (stats.vipTarget || 1000) - (stats.points || 0)) })}</small>
              </div>
              <div className="ud-info-grid">
                <Info label={t('profile.nickname')} value={profile.nickname || profile.name} />
                <Info label={t('profile.account')} value={profile.username} />
                <Info label={t('profile.memberSince')} value={stats.memberSince} />
                <Info label={t('admin.userLastLogin')} value={formatDate(user.lastLoginAt)} />
                <Info label={t('profile.gender')} value={profile.gender ? t(`profile.gender_${profile.gender}`) : ''} />
                <Info label={t('profile.birthday')} value={profile.birthday} />
                <Info label={t('profile.email')} value={profile.email} />
                <Info label={t('profile.phone')} value={profile.phone} />
                <Info label={t('profile.address')} value={profile.address} wide />
              </div>
              {user.note && <div className="ud-note"><strong>{t('admin.userNote')}</strong><p>{user.note}</p></div>}
            </div>
          )}

          {detail && tab === 'points' && (
            <div className="table-wrap"><table className="ud-table">
              <thead><tr>
                <th>{t('profile.colTime')}</th><th>{t('profile.colType')}</th><th>{t('profile.colDesc')}</th><th>{t('profile.colChange')}</th>
              </tr></thead>
              <tbody>
                {pointLogs.length ? pointLogs.map((p) => (
                  <tr key={p.id}>
                    <td>{p.time}</td>
                    <td>{p.type === 'earn' ? t('profile.earned') : t('admin.udSpend')}</td>
                    <td>{p.ref}</td>
                    <td className={Number(p.change) >= 0 ? 'ud-plus' : 'ud-minus'}>{Number(p.change) >= 0 ? '+' : ''}{p.change}</td>
                  </tr>
                )) : <tr><td colSpan={4} className="ud-empty-cell">{t('profile.noPoints')}</td></tr>}
              </tbody>
            </table></div>
          )}

          {detail && tab === 'coupons' && (
            <div className="ud-coupon-groups">
              {['available', 'used', 'expired'].map((status) => {
                const list = coupons.filter((c) => c.status === status);
                return (
                  <div className="ud-coupon-group" key={status}>
                    <h4>{t(`profile.coupon_${status}`)} <b>({list.length})</b></h4>
                    {list.length ? (
                      <div className="coupon-list">
                        {list.map((c) => (
                          <div className={`coupon${status !== 'available' ? ' muted' : ''}`} key={c.id}>
                            <div className="coupon-amount"><small>₩</small>{Number(c.amount || 0).toLocaleString()}</div>
                            <div className="coupon-info">
                              <strong>{c.title}</strong><span>{c.condition}</span>
                              <small>{t('profile.validTo')} {c.validTo}</small>
                              {c.note && <small>{c.note}</small>}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : <div className="coupon-empty">{t('profile.noCoupons')}</div>}
                  </div>
                );
              })}
            </div>
          )}

          {detail && tab === 'bookings' && (
            <div className="table-wrap"><table className="ud-table">
              <thead><tr>
                <th>{t('admin.thNo')}</th><th>{t('admin.thPlace')}</th><th>{t('admin.thDate')}</th><th>{t('admin.thPrice')}</th><th>{t('admin.thStatus')}</th>
              </tr></thead>
              <tbody>
                {bookings.length ? bookings.map((b) => (
                  <tr key={b.id}>
                    <td>{b.id}</td>
                    <td><strong>{b.placeName || '—'}</strong><br /><span style={{ fontSize: 11, color: 'var(--muted)' }}>{b.packageName || '—'}</span></td>
                    <td>{b.date} {b.time}</td>
                    <td>{won(b.price)}</td>
                    <td><span className={`status status-${b.status || 'pending'}`}>{t(`status.${b.status || 'pending'}`)}</span></td>
                  </tr>
                )) : <tr><td colSpan={5} className="ud-empty-cell">{t('admin.udNoBookings')}</td></tr>}
              </tbody>
            </table></div>
          )}
        </div>
      </div>
    </div>
  );
}

function Info({ label, value, wide }) {
  return (
    <div className={`ud-info${wide ? ' wide' : ''}`}>
      <span>{label}</span><strong>{value || '—'}</strong>
    </div>
  );
}
