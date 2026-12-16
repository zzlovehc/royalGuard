import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, Crown, CheckCircle2, PauseCircle } from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n } from '../i18n.jsx';

const emptyLevel = () => ({ id: '', name: '', minGrowth: 0, pointMultiplier: 1, maxDeductPercent: 20, color: '#9c96a8', benefit: '', order: 1, active: true });

export default function AdminLevels({ notify }) {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    adminApi.memberLevels().then(setData).catch((e) => notify(e.message));
  }, [notify]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!String(draft.name || '').trim()) { notify(t('admin.lvNameRequired')); return; }
    setBusy(true);
    try {
      const payload = {
        ...draft,
        minGrowth: Math.max(0, Number(draft.minGrowth) || 0),
        pointMultiplier: Math.max(1, Number(draft.pointMultiplier) || 1),
        maxDeductPercent: Math.max(0, Math.min(100, Number(draft.maxDeductPercent) || 0)),
        order: Math.max(1, Number(draft.order) || 1),
      };
      if (payload.id) await adminApi.updateMemberLevel(payload.id, payload);
      else await adminApi.addMemberLevel(payload);
      notify(t('common.save'));
      setDraft(null);
      load();
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (level) => {
    if (!window.confirm(t('admin.lvDeleteAsk', { name: level.name }))) return;
    try {
      await adminApi.deleteMemberLevel(level.id);
      notify(t('common.delete'));
      load();
    } catch (e) { notify(e.message); }
  };

  const move = async (level, dir) => {
    const items = data?.items || [];
    const index = items.findIndex((x) => x.id === level.id);
    const other = items[index + dir];
    if (!other) return;
    try {
      await adminApi.updateMemberLevel(level.id, { order: other.order });
      await adminApi.updateMemberLevel(other.id, { order: level.order });
      load();
    } catch (e) { notify(e.message); }
  };

  const items = data?.items || [];
  const activeCount = items.filter((l) => l.active !== false).length;

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card"><span>{t('admin.lvTotal')}</span><strong className="accent">{items.length}</strong></div>
        <div className="stat-card"><span>{t('admin.lvActive')}</span><strong>{activeCount}</strong></div>
        <div className="stat-card"><span>{t('admin.lvThresholdMax')}</span><strong>{items.length ? Math.max(...items.map((l) => Number(l.minGrowth ?? l.minPoints ?? 0))).toLocaleString() : 0}</strong></div>
        <div className="stat-card"><span>{t('admin.lvCovered')}</span><strong>{items.reduce((s, l) => s + (l.userCount || 0), 0)}</strong></div>
      </div>

      <div className="panel">
        <div className="ops-head">
          <div><h3>{t('admin.lvTitle')}</h3><p>{t('admin.lvSub')}</p></div>
          <button className="btn btn-primary btn-sm" onClick={() => setDraft({ ...emptyLevel(), order: items.length + 1 })}>
            <Plus size={14} /> {t('admin.lvAdd')}
          </button>
        </div>
        {!data ? (
          <div className="empty-state">{t('common.loading')}</div>
        ) : items.length === 0 ? (
          <div className="empty-state">{t('admin.lvEmpty')}</div>
        ) : (
          <div className="table-wrap"><table>
            <thead><tr>
              <th>{t('admin.lvName')}</th>
              <th>{t('admin.lvMinGrowth')}</th>
              <th>{t('admin.lvMultiplier')}</th>
              <th>{t('admin.lvMaxDeduct')}</th>
              <th>{t('admin.lvBenefit')}</th>
              <th>{t('admin.lvUsers')}</th>
              <th>{t('admin.menuOrder')}</th>
              <th>{t('admin.thStatus')}</th>
              <th>{t('admin.thAction')}</th>
            </tr></thead>
            <tbody>
              {items.map((level, i) => (
                <tr key={level.id}>
                  <td><span className="ops-level-name"><i style={{ background: level.color || '#9c96a8' }} /><strong>{level.name}</strong></span></td>
                  <td><strong>{Number(level.minGrowth ?? level.minPoints ?? 0).toLocaleString()}</strong></td>
                  <td>×{Number(level.pointMultiplier ?? 1)}</td>
                  <td>{Number(level.maxDeductPercent ?? 20)}%</td>
                  <td style={{ fontSize: 12, color: 'var(--muted)', maxWidth: 260 }}>{level.benefit || '—'}</td>
                  <td>{level.userCount || 0}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 3 }}>
                      <button className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => move(level, -1)} title={t('admin.menuUp')}><ArrowUp size={13} /></button>
                      <button className="btn btn-ghost btn-sm" disabled={i === items.length - 1} onClick={() => move(level, 1)} title={t('admin.menuDown')}><ArrowDown size={13} /></button>
                    </div>
                  </td>
                  <td>
                    <span className={`status status-${level.active !== false ? 'confirmed' : 'cancelled'}`}>
                      {level.active !== false ? t('admin.lvEnabled') : t('admin.lvDisabled')}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => setDraft({ ...level })} title={t('admin.pfEditTitle')}><Pencil size={13} /></button>
                      <button className="btn btn-ghost btn-sm" onClick={() => remove(level)} title={t('common.delete')}><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      {draft && (
        <div className="modal-mask" onClick={() => setDraft(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{draft.id ? t('admin.lvEdit') : t('admin.lvAdd')}</h3>
            <p className="ops-field-hint">{t('admin.lvGrowthHint')}</p>
            <div className="form-row">
              <div className="form-group"><label>{t('admin.lvName')}</label>
                <input className="input" value={draft.name || ''} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
              <div className="form-group"><label>{t('admin.lvMinGrowth')}</label>
                <input className="input" type="number" min="0" value={draft.minGrowth ?? 0} onChange={(e) => setDraft({ ...draft, minGrowth: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>{t('admin.lvMultiplier')}</label>
                <input className="input" type="number" min="1" max="5" step="0.1" value={draft.pointMultiplier ?? 1} onChange={(e) => setDraft({ ...draft, pointMultiplier: e.target.value })} />
              </div>
              <div className="form-group"><label>{t('admin.lvMaxDeduct')}</label>
                <input className="input" type="number" min="0" max="100" value={draft.maxDeductPercent ?? 20} onChange={(e) => setDraft({ ...draft, maxDeductPercent: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>{t('admin.lvColor')}</label>
                <div className="ops-color-field">
                  <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(draft.color || '') ? draft.color : '#9c96a8'} onChange={(e) => setDraft({ ...draft, color: e.target.value })} />
                  <input className="input" value={draft.color || ''} onChange={(e) => setDraft({ ...draft, color: e.target.value })} placeholder="#9c96a8" />
                </div>
              </div>
              <div className="form-group"><label>{t('admin.menuOrder')}</label>
                <input className="input" type="number" min="1" value={draft.order ?? 1} onChange={(e) => setDraft({ ...draft, order: e.target.value })} />
              </div>
            </div>
            <div className="form-group"><label>{t('admin.lvBenefit')}</label>
              <input className="input" value={draft.benefit || ''} onChange={(e) => setDraft({ ...draft, benefit: e.target.value })} />
            </div>
            <label className="ops-check"><input type="checkbox" checked={draft.active !== false} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> {t('admin.lvEnabled')}</label>
            <div className="ops-modal-actions">
              <button className="btn btn-ghost" onClick={() => setDraft(null)}>{t('common.cancel')}</button>
              <button className="btn btn-primary" disabled={busy} onClick={save}><CheckCircle2 size={15} /> {t('common.save')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
