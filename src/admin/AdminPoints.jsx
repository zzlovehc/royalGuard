import { useCallback, useEffect, useState } from 'react';
import { Search, SlidersHorizontal, Plus, Coins, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n } from '../i18n.jsx';

const num = (v) => Math.max(0, Number(v) || 0);

// 数字输入框：统一处理空值与范围
function NumField({ label, value, onChange, hint, max = 1000000, step = 1 }) {
  return (
    <div className="form-group">
      <label>{label}</label>
      <input className="input" type="number" min="0" max={max} step={step} value={value ?? 0} onChange={(e) => onChange(e.target.value)} />
      {hint && <p className="ops-field-hint">{hint}</p>}
    </div>
  );
}

export default function AdminPoints({ notify }) {
  const { t } = useI18n();
  const [rules, setRules] = useState(null);
  const [logs, setLogs] = useState(null);
  const [draftQ, setDraftQ] = useState('');
  const [query, setQuery] = useState('');
  const [adjust, setAdjust] = useState(null);
  const [users, setUsers] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.pointRules().then(setRules).catch((e) => notify(e.message));
    adminApi.users().then((d) => setUsers(d.items || [])).catch((e) => notify(e.message));
  }, [notify]);

  const loadLogs = useCallback(() => {
    adminApi.pointLogs({ q: query }).then(setLogs).catch((e) => notify(e.message));
  }, [query, notify]);
  useEffect(() => { loadLogs(); }, [loadLogs]);

  const set = (patch) => setRules((prev) => ({ ...prev, ...patch }));

  const saveRules = async () => {
    setSaving(true);
    try {
      const payload = {
        ...rules,
        expireNotifyDays: Array.isArray(rules.expireNotifyDays)
          ? rules.expireNotifyDays
          : String(rules.expireNotifyDays || '').split(/[,，\s]/).map((n) => num(n)).filter((n) => n > 0),
      };
      const saved = await adminApi.savePointRules(payload);
      setRules(saved);
      notify(t('common.save'));
    } catch (e) { notify(e.message); } finally { setSaving(false); }
  };

  const submitAdjust = async () => {
    const value = Math.abs(Number(adjust.amount) || 0);
    const amount = adjust.type === 'spend' ? -value : value;
    if (!adjust.userId) { notify(t('admin.ptSelectUser')); return; }
    if (!amount) { notify(t('admin.ptAmountRequired')); return; }
    setSaving(true);
    try {
      await adminApi.adjustPoints({ userId: adjust.userId, amount, reason: adjust.reason || 'admin_adjust' });
      notify(t('common.save'));
      setAdjust(null);
      loadLogs();
    } catch (e) { notify(e.message); } finally { setSaving(false); }
  };

  const items = logs?.items || [];
  const typeLabel = (type) => {
    if (type === 'refund') return t('admin.ptTypeRefund');
    if (type === 'expire') return t('admin.ptTypeExpire');
    return type === 'earn' ? t('profile.earned') : t('admin.udSpend');
  };

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card"><span>{t('admin.ptRules')}</span><strong className="accent">{rules?.enabled === false ? t('admin.lvDisabled') : t('admin.lvEnabled')}</strong></div>
        <div className="stat-card"><span>{t('admin.ptSignIn')}</span><strong>{rules?.signIn ?? 0} P</strong></div>
        <div className="stat-card"><span>{t('admin.ptBookingRate')}</span><strong>{rules?.bookingRate ?? 0}%</strong></div>
        <div className="stat-card"><span>{t('admin.ptMonthlyCap')}</span><strong>{num(rules?.monthlyCap).toLocaleString()} P</strong></div>
        <div className="stat-card"><span>{t('admin.ptLogCount')}</span><strong>{logs?.total ?? 0}</strong></div>
      </div>

      <div className="panel ops-panel">
        <div className="ops-head">
          <div><h3><SlidersHorizontal size={17} /> {t('admin.ptRules')}</h3><p>{t('admin.ptRulesSub')}</p></div>
          <button className="btn btn-primary btn-sm" onClick={saveRules} disabled={!rules || saving}><CheckCircle2 size={14} /> {t('common.save')}</button>
        </div>
        {!rules ? <div className="empty-state">{t('common.loading')}</div> : (
          <>
            <label className="ops-check"><input type="checkbox" checked={rules.enabled !== false} onChange={(e) => set({ enabled: e.target.checked })} /> {t('admin.ptRulesOn')}</label>
            <p className="ops-field-hint">{t('admin.ptValueAnchor')}</p>

            <h4 className="ops-group-title">{t('admin.ptGroupEarn')}</h4>
            <div className="ops-form-grid">
              <NumField label={t('admin.ptSignIn')} value={rules.signIn} onChange={(v) => set({ signIn: v })} max={10000} />
              <NumField label={t('admin.ptSignInStreakDays')} value={rules.signInStreakDays} onChange={(v) => set({ signInStreakDays: v })} max={365} />
              <NumField label={t('admin.ptSignInStreakBonus')} value={rules.signInStreakBonus} onChange={(v) => set({ signInStreakBonus: v })} max={10000} />
              <NumField label={t('admin.ptReview')} value={rules.review} onChange={(v) => set({ review: v })} max={10000} />
              <NumField label={t('admin.ptReviewWithImage')} value={rules.reviewWithImage} onChange={(v) => set({ reviewWithImage: v })} max={10000} />
              <div className="form-group">
                <label>{t('admin.ptReviewRequireOrder')}</label>
                <label className="ops-check"><input type="checkbox" checked={rules.reviewRequireOrder !== false} onChange={(e) => set({ reviewRequireOrder: e.target.checked })} /> {t('admin.lvEnabled')}</label>
              </div>
              <NumField label={t('admin.ptBookingRate')} value={rules.bookingRate} onChange={(v) => set({ bookingRate: v })} max={100} step="0.1" hint={t('admin.ptBookingHint')} />
              <NumField label={t('admin.ptBookingFixed')} value={rules.booking} onChange={(v) => set({ booking: v })} max={100000} />
              <NumField label={t('admin.ptBookingMin')} value={rules.bookingMinPoints} onChange={(v) => set({ bookingMinPoints: v })} max={100000} />
              <NumField label={t('admin.ptFirstBooking')} value={rules.firstBooking} onChange={(v) => set({ firstBooking: v })} max={100000} />
              <NumField label={t('admin.ptProfileComplete')} value={rules.profileComplete} onChange={(v) => set({ profileComplete: v })} max={10000} />
              <NumField label={t('admin.ptInvite')} value={rules.invite} onChange={(v) => set({ invite: v })} max={100000} />
              <NumField label={t('admin.ptInviteMinOrder')} value={rules.inviteMinOrderAmount} onChange={(v) => set({ inviteMinOrderAmount: v })} max={10000000} />
              <NumField label={t('admin.ptBirthday')} value={rules.birthday} onChange={(v) => set({ birthday: v })} max={100000} />
              <NumField label={t('admin.ptMemberDay')} value={rules.memberDay} onChange={(v) => set({ memberDay: v })} max={31} />
              <div className="form-group">
                <label>{t('admin.ptMemberDayDouble')}</label>
                <label className="ops-check"><input type="checkbox" checked={rules.memberDayDouble !== false} onChange={(e) => set({ memberDayDouble: e.target.checked })} /> {t('admin.lvEnabled')}</label>
              </div>
            </div>

            <h4 className="ops-group-title">{t('admin.ptGroupCap')}</h4>
            <div className="ops-form-grid">
              <NumField label={t('admin.ptMonthlyCap')} value={rules.monthlyCap} onChange={(v) => set({ monthlyCap: v })} max={1000000} />
              <NumField label={t('admin.ptDailyThreshold')} value={rules.dailyReviewThreshold} onChange={(v) => set({ dailyReviewThreshold: v })} max={1000000} />
            </div>

            <h4 className="ops-group-title">{t('admin.ptGroupExpire')}</h4>
            <div className="ops-form-grid">
              <div className="form-group">
                <label>{t('admin.ptExpireMode')}</label>
                <select className="select-input" style={{ width: '100%' }} value={rules.expireMode || 'yearEnd'} onChange={(e) => set({ expireMode: e.target.value })}>
                  <option value="yearEnd">{t('admin.ptExpireYearEnd')}</option>
                  <option value="days">{t('admin.ptExpireDaysMode')}</option>
                </select>
              </div>
              {rules.expireMode === 'days' && (
                <NumField label={t('admin.ptExpireDays')} value={rules.expireDays} onChange={(v) => set({ expireDays: v })} max={3650} />
              )}
              <NumField label={t('admin.ptActivityDays')} value={rules.activityExpireDays} onChange={(v) => set({ activityExpireDays: v })} max={3650} />
              <div className="form-group">
                <label>{t('admin.ptNotifyDays')}</label>
                <input
                  className="input"
                  value={Array.isArray(rules.expireNotifyDays) ? rules.expireNotifyDays.join(', ') : (rules.expireNotifyDays || '')}
                  onChange={(e) => set({ expireNotifyDays: e.target.value })}
                  placeholder="30, 7, 1"
                />
              </div>
              <NumField label={t('admin.ptRevivePercent')} value={rules.revivePercent} onChange={(v) => set({ revivePercent: v })} max={100} />
              <NumField label={t('admin.ptReviveLimit')} value={rules.reviveLimit} onChange={(v) => set({ reviveLimit: v })} max={10} />
            </div>

            <h4 className="ops-group-title">{t('admin.ptGroupSpend')}</h4>
            <div className="ops-form-grid">
              <div className="form-group">
                <label>{t('admin.ptDeductOn')}</label>
                <label className="ops-check"><input type="checkbox" checked={rules.deductEnabled !== false} onChange={(e) => set({ deductEnabled: e.target.checked })} /> {t('admin.lvEnabled')}</label>
              </div>
              <NumField label={t('admin.ptDeductRate')} value={rules.deductRate} onChange={(v) => set({ deductRate: v })} max={10000} />
              <NumField label={t('admin.ptMaxDeduct')} value={rules.maxDeductPercent} onChange={(v) => set({ maxDeductPercent: v })} max={100} />
              <div className="form-group">
                <label>{t('admin.ptCouponExchange')}</label>
                <label className="ops-check"><input type="checkbox" checked={rules.couponExchangeEnabled !== false} onChange={(e) => set({ couponExchangeEnabled: e.target.checked })} /> {t('admin.lvEnabled')}</label>
              </div>
            </div>

            <div className="form-group"><label>{t('admin.ptNote')}</label>
              <input className="input" value={rules.note || ''} onChange={(e) => set({ note: e.target.value })} />
            </div>
          </>
        )}
      </div>

      <div className="panel">
        <div className="ops-head">
          <div><h3><Coins size={17} /> {t('admin.ptLogs')}</h3><p>{t('admin.ptLogsSub')}</p></div>
          <button className="btn btn-primary btn-sm" onClick={() => setAdjust({ userId: '', type: 'earn', amount: 100, reason: '' })}>
            <Plus size={14} /> {t('admin.ptAdjust')}
          </button>
        </div>
        <form className="admin-filter" onSubmit={(e) => { e.preventDefault(); setQuery(draftQ); }}>
          <div className="admin-filter-field">
            <Search size={15} />
            <input className="input" value={draftQ} onChange={(e) => setDraftQ(e.target.value)} placeholder={t('admin.ptSearchPlaceholder')} />
          </div>
          <button type="submit" className="btn btn-primary btn-sm"><Search size={14} /> {t('places.search')}</button>
        </form>
        {!logs ? <div className="empty-state">{t('common.loading')}</div> : items.length === 0 ? (
          <div className="empty-state">{t('admin.ptNoLogs')}</div>
        ) : (
          <div className="table-wrap"><table>
            <thead><tr>
              <th>{t('admin.thUser')}</th><th>{t('profile.colTime')}</th><th>{t('profile.colType')}</th>
              <th>{t('profile.colDesc')}</th><th>{t('profile.colChange')}</th><th>{t('admin.ptColExpire')}</th><th>{t('admin.ptOperator')}</th>
            </tr></thead>
            <tbody>
              {items.map((log) => (
                <tr key={log.id}>
                  <td><strong>{log.userName || '—'}</strong><br /><span style={{ fontSize: 11, color: 'var(--muted)' }}>@{log.userUsername || log.userId}</span></td>
                  <td style={{ fontSize: 12 }}>{log.time}</td>
                  <td>{typeLabel(log.type)}</td>
                  <td style={{ fontSize: 12 }}>{log.ref}</td>
                  <td className={Number(log.change) >= 0 ? 'ud-plus' : 'ud-minus'}>{Number(log.change) >= 0 ? '+' : ''}{log.change}</td>
                  <td style={{ fontSize: 12, color: log.expired ? 'var(--muted)' : 'inherit' }}>
                    {log.type === 'earn' && log.expireAt ? `${String(log.expireAt).slice(0, 10)}${log.expired ? ' ✓' : ''}` : '—'}
                  </td>
                  <td style={{ fontSize: 12 }}>{log.admin || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      {adjust && (
        <div className="modal-mask" onClick={() => setAdjust(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{t('admin.ptAdjust')}</h3>
            <div className="form-group"><label>{t('admin.thUser')}</label>
              <select className="select-input" style={{ width: '100%' }} value={adjust.userId} onChange={(e) => setAdjust({ ...adjust, userId: e.target.value })}>
                <option value="">{t('admin.ptSelectUser')}</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name} (@{u.username}) · {u.points ?? 0} P</option>)}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group"><label>{t('profile.colType')}</label>
                <select className="select-input" style={{ width: '100%' }} value={adjust.type} onChange={(e) => setAdjust({ ...adjust, type: e.target.value })}>
                  <option value="earn">{t('admin.ptIncrease')}</option>
                  <option value="spend">{t('admin.ptDecrease')}</option>
                </select>
              </div>
              <div className="form-group"><label>{t('admin.ptAmount')}</label>
                <input className="input" type="number" min="0" value={adjust.amount} onChange={(e) => setAdjust({ ...adjust, amount: e.target.value })} />
              </div>
            </div>
            <div className="form-group"><label>{t('admin.ptReason')}</label>
              <input className="input" value={adjust.reason} onChange={(e) => setAdjust({ ...adjust, reason: e.target.value })} placeholder="admin_adjust" />
            </div>
            <div className="ops-modal-actions">
              <button className="btn btn-ghost" onClick={() => setAdjust(null)}>{t('common.cancel')}</button>
              <button className="btn btn-primary" disabled={saving} onClick={submitAdjust}><CheckCircle2 size={15} /> {t('common.save')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
