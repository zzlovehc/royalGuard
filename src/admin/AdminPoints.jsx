import { useCallback, useEffect, useState } from 'react';
import { Search, SlidersHorizontal, Plus, Coins, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n } from '../i18n.jsx';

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

  const saveRules = async () => {
    try {
      await adminApi.savePointRules(rules);
      notify(t('common.save'));
    } catch (e) { notify(e.message); }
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

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card"><span>{t('admin.ptRules')}</span><strong className="accent">{rules?.enabled === false ? t('admin.lvDisabled') : t('admin.lvEnabled')}</strong></div>
        <div className="stat-card"><span>{t('admin.ptSignIn')}</span><strong>{rules?.signIn ?? 0} P</strong></div>
        <div className="stat-card"><span>{t('admin.ptReview')}</span><strong>{rules?.review ?? 0} P</strong></div>
        <div className="stat-card"><span>{t('admin.ptLogCount')}</span><strong>{logs?.total ?? 0}</strong></div>
      </div>

      <div className="panel ops-panel">
        <div className="ops-head">
          <div><h3><SlidersHorizontal size={17} /> {t('admin.ptRules')}</h3><p>{t('admin.ptRulesSub')}</p></div>
          <button className="btn btn-primary btn-sm" onClick={saveRules} disabled={!rules}><CheckCircle2 size={14} /> {t('common.save')}</button>
        </div>
        {!rules ? <div className="empty-state">{t('common.loading')}</div> : (
          <>
            <label className="ops-check"><input type="checkbox" checked={rules.enabled !== false} onChange={(e) => setRules({ ...rules, enabled: e.target.checked })} /> {t('admin.ptRulesOn')}</label>
            <div className="ops-form-grid">
              <div className="form-group"><label>{t('admin.ptSignIn')}</label>
                <input className="input" type="number" min="0" value={rules.signIn ?? 0} onChange={(e) => setRules({ ...rules, signIn: e.target.value })} />
              </div>
              <div className="form-group"><label>{t('admin.ptReview')}</label>
                <input className="input" type="number" min="0" value={rules.review ?? 0} onChange={(e) => setRules({ ...rules, review: e.target.value })} />
              </div>
              <div className="form-group"><label>{t('admin.ptBooking')}</label>
                <input className="input" type="number" min="0" value={rules.booking ?? 0} onChange={(e) => setRules({ ...rules, booking: e.target.value })} />
                <p className="ops-field-hint">{t('admin.ptBookingHint')}</p>
              </div>
            </div>
            <div className="form-group"><label>{t('admin.ptNote')}</label>
              <input className="input" value={rules.note || ''} onChange={(e) => setRules({ ...rules, note: e.target.value })} />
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
              <th>{t('profile.colDesc')}</th><th>{t('profile.colChange')}</th><th>{t('admin.ptOperator')}</th>
            </tr></thead>
            <tbody>
              {items.map((log) => (
                <tr key={log.id}>
                  <td><strong>{log.userName || '—'}</strong><br /><span style={{ fontSize: 11, color: 'var(--muted)' }}>@{log.userUsername || log.userId}</span></td>
                  <td style={{ fontSize: 12 }}>{log.time}</td>
                  <td>{log.type === 'earn' ? t('profile.earned') : t('admin.udSpend')}</td>
                  <td style={{ fontSize: 12 }}>{log.ref}</td>
                  <td className={Number(log.change) >= 0 ? 'ud-plus' : 'ud-minus'}>{Number(log.change) >= 0 ? '+' : ''}{log.change}</td>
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
