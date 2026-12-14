import { useCallback, useEffect, useState } from 'react';
import { Search, PackageCheck, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n } from '../i18n.jsx';

const STATUSES = ['pending', 'processing', 'completed', 'cancelled'];

export default function AdminMallRedemptions({ notify }) {
  const { t, lx } = useI18n();
  const [items, setItems] = useState(null);
  const [draftQ, setDraftQ] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    adminApi.mallRedemptions({ q: query, status }).then((d) => setItems(d.items || [])).catch((e) => notify(e.message));
  }, [query, status, notify]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      await adminApi.updateMallRedemption(editing.id, { status: editing.status, note: editing.note });
      notify(t('common.save'));
      setEditing(null);
      load();
    } catch (e) { notify(e.message); }
    finally { setSaving(false); }
  };

  const count = (s) => (items || []).filter((r) => r.status === s).length;

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card"><span>{t('admin.mrTotal')}</span><strong>{items?.length ?? 0}</strong></div>
        <div className="stat-card"><span>{t('mall.statusPending')}</span><strong>{count('pending')}</strong></div>
        <div className="stat-card"><span>{t('mall.statusProcessing')}</span><strong className="accent">{count('processing')}</strong></div>
        <div className="stat-card"><span>{t('mall.statusCompleted')}</span><strong>{count('completed')}</strong></div>
      </div>

      <div className="panel">
        <div className="ops-head">
          <div><h3><PackageCheck size={17} /> {t('admin.mrTitle')}</h3><p>{t('admin.mrSub')}</p></div>
        </div>
        <form className="admin-filter" onSubmit={(e) => { e.preventDefault(); setQuery(draftQ); }}>
          <div className="admin-filter-field">
            <Search size={15} />
            <input className="input" value={draftQ} onChange={(e) => setDraftQ(e.target.value)} placeholder={t('admin.mrSearch')} />
          </div>
          <select className="select-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t('admin.mrAllStatus')}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`mall.status${s[0].toUpperCase()}${s.slice(1)}`)}</option>)}
          </select>
          <button type="submit" className="btn btn-primary btn-sm"><Search size={14} /> {t('places.search')}</button>
        </form>
        {!items ? <div className="empty-state">{t('common.loading')}</div> : !items.length ? (
          <div className="empty-state">{t('admin.mrEmpty')}</div>
        ) : (
          <div className="table-wrap"><table>
            <thead><tr>
              <th>{t('admin.mrNo')}</th><th>{t('admin.mrUser')}</th><th>{t('admin.mrProduct')}</th>
              <th>{t('admin.mrPoints')}</th><th>{t('admin.mrTime')}</th><th>{t('admin.thStatus')}</th><th>{t('admin.thAction')}</th>
            </tr></thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td><small style={{ color: 'var(--muted)' }}>{r.id}</small></td>
                  <td><strong>{r.userName || '—'}</strong><br /><small>@{r.userUsername || r.userId}</small></td>
                  <td>{lx(r.productName, '—')}</td>
                  <td className="ud-minus">-{r.points || 0} P</td>
                  <td style={{ fontSize: 12 }}>{String(r.createdAt || '').slice(0, 16).replace('T', ' ')}</td>
                  <td><span className={`mall-status status-${r.status}`}>{t(`mall.status${r.status[0].toUpperCase()}${r.status.slice(1)}`)}</span></td>
                  <td><button className="btn btn-primary btn-sm" onClick={() => setEditing({ ...r })}>{t('admin.mrProcess')}</button></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      {editing && (
        <div className="modal-mask" onClick={() => setEditing(null)}>
          <div className="modal mp-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{t('admin.mrProcess')} · {editing.id}</h3>
            <p className="menu-delete-text">{lx(editing.productName, '')} · {editing.points} P · {editing.userName}</p>
            <div className="form-group"><label>{t('admin.thStatus')}</label>
              <select className="select-input" style={{ width: '100%' }} value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })} disabled={editing.status === 'cancelled'}>
                {STATUSES.map((s) => <option key={s} value={s}>{t(`mall.status${s[0].toUpperCase()}${s.slice(1)}`)}</option>)}
              </select>
            </div>
            <div className="form-group"><label>{t('admin.mrNote')}</label>
              <input className="input" value={editing.note || ''} onChange={(e) => setEditing({ ...editing, note: e.target.value })} />
            </div>
            <p className="ops-field-hint">{t('admin.mrCancelTip')}</p>
            <div className="ops-modal-actions">
              <button className="btn btn-ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</button>
              <button className="btn btn-primary" onClick={save} disabled={saving}><CheckCircle2 size={15} /> {t('common.save')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
