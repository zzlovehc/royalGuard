import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Ticket, Send, Search, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n } from '../i18n.jsx';

const emptyTemplate = () => ({ id: '', title: '', amount: 0, condition: '', validDays: 30, pointsPrice: 0, note: '', active: true });

export default function AdminCoupons({ notify }) {
  const { t } = useI18n();
  const [tab, setTab] = useState('templates');
  const [templates, setTemplates] = useState(null);
  const [issued, setIssued] = useState(null);
  const [users, setUsers] = useState([]);
  const [draft, setDraft] = useState(null);
  const [issue, setIssue] = useState(null);
  const [draftQ, setDraftQ] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.couponTemplates().then(setTemplates).catch((e) => notify(e.message));
    adminApi.users().then((d) => setUsers(d.items || [])).catch((e) => notify(e.message));
  }, [notify]);

  const loadIssued = useCallback(() => {
    adminApi.issuedCoupons({ q: query, status }).then(setIssued).catch((e) => notify(e.message));
  }, [query, status, notify]);
  useEffect(() => { loadIssued(); }, [loadIssued]);

  const saveTemplate = async () => {
    if (!String(draft.title || '').trim()) { notify(t('admin.cpTitleRequired')); return; }
    setBusy(true);
    try {
      const payload = {
        ...draft,
        amount: Math.max(0, Number(draft.amount) || 0),
        validDays: Math.max(1, Number(draft.validDays) || 30),
        pointsPrice: Math.max(0, Number(draft.pointsPrice) || 0),
      };
      if (payload.id) await adminApi.updateCouponTemplate(payload.id, payload);
      else await adminApi.addCouponTemplate(payload);
      notify(t('common.save'));
      setDraft(null);
      setTemplates(await adminApi.couponTemplates());
    } catch (e) { notify(e.message); } finally { setBusy(false); }
  };

  const removeTemplate = async (tpl) => {
    if (!window.confirm(t('admin.cpTemplateDeleteAsk', { title: tpl.title }))) return;
    try {
      await adminApi.deleteCouponTemplate(tpl.id);
      notify(t('common.delete'));
      setTemplates(await adminApi.couponTemplates());
    } catch (e) { notify(e.message); }
  };

  const submitIssue = async () => {
    if (!issue.templateId) { notify(t('admin.cpSelectTpl')); return; }
    if (!issue.all && !(issue.userIds || []).length) { notify(t('admin.cpSelectUser')); return; }
    setBusy(true);
    try {
      const res = await adminApi.issueCoupons({ templateId: issue.templateId, all: !!issue.all, userIds: issue.userIds || [] });
      notify(t('admin.cpIssued', { n: res.issued }));
      setIssue(null);
      loadIssued();
    } catch (e) { notify(e.message); } finally { setBusy(false); }
  };

  const changeCouponStatus = async (coupon, next) => {
    try {
      await adminApi.updateCoupon(coupon.id, { status: next });
      notify(t('common.save'));
      loadIssued();
    } catch (e) { notify(e.message); }
  };

  const removeCoupon = async (coupon) => {
    if (!window.confirm(t('admin.cpCouponDeleteAsk'))) return;
    try {
      await adminApi.deleteCoupon(coupon.id);
      notify(t('common.delete'));
      loadIssued();
    } catch (e) { notify(e.message); }
  };

  const tplItems = templates?.items || [];
  const couponItems = issued?.items || [];
  const available = couponItems.filter((c) => c.status === 'available').length;

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card"><span>{t('admin.cpTemplates')}</span><strong className="accent">{tplItems.length}</strong></div>
        <div className="stat-card"><span>{t('admin.cpIssuedTotal')}</span><strong>{issued?.total ?? 0}</strong></div>
        <div className="stat-card"><span>{t('profile.coupon_available')}</span><strong>{available}</strong></div>
        <div className="stat-card"><span>{t('admin.cpTemplateOff')}</span><strong>{tplItems.filter((x) => x.active === false).length}</strong></div>
      </div>

      <div className="panel">
        <div className="ops-head">
          <div><h3><Ticket size={17} /> {t('admin.cpTitle')}</h3><p>{t('admin.cpSub')}</p></div>
          <button className="btn btn-primary btn-sm" onClick={() => setTab(tab === 'templates' ? 'issued' : 'templates')}>
            {tab === 'templates' ? t('admin.cpIssuedTotal') : t('admin.cpTemplates')}
          </button>
        </div>
        <div className="ud-tabs" style={{ padding: 0, marginBottom: 16 }}>
          <button className={tab === 'templates' ? 'active' : ''} onClick={() => setTab('templates')}>{t('admin.cpTemplates')}</button>
          <button className={tab === 'issued' ? 'active' : ''} onClick={() => setTab('issued')}>{t('admin.cpIssuedTotal')}</button>
        </div>

        {tab === 'templates' && (
          <>
            <div className="ops-head" style={{ marginBottom: 12 }}>
              <div><h4>{t('admin.cpTemplates')}</h4></div>
              <button className="btn btn-primary btn-sm" onClick={() => setDraft(emptyTemplate())}><Plus size={14} /> {t('admin.cpAddTemplate')}</button>
            </div>
            {!templates ? <div className="empty-state">{t('common.loading')}</div> : tplItems.length === 0 ? (
              <div className="empty-state">{t('admin.cpNoTemplates')}</div>
            ) : (
              <div className="table-wrap"><table>
                <thead><tr>
                  <th>{t('admin.cpTplTitle')}</th><th>{t('admin.cpAmount')}</th><th>{t('admin.cpCondition')}</th>
                  <th>{t('admin.cpValidDays')}</th><th>{t('admin.cpPointsPrice')}</th><th>{t('admin.thStatus')}</th><th>{t('admin.thAction')}</th>
                </tr></thead>
                <tbody>
                  {tplItems.map((tpl) => (
                    <tr key={tpl.id}>
                      <td><strong>{tpl.title}</strong><br /><span style={{ fontSize: 11, color: 'var(--muted)' }}>{tpl.id}</span>{tpl.note && <small style={{ display: 'block', color: 'var(--muted)' }}>{tpl.note}</small>}</td>
                      <td className="ops-money">₩{Number(tpl.amount || 0).toLocaleString()}</td>
                      <td style={{ fontSize: 12 }}>{tpl.condition || '—'}</td>
                      <td>{tpl.validDays || 30} {t('admin.cpDays')}</td>
                      <td>{Number(tpl.pointsPrice || 0) > 0 ? <strong>{Number(tpl.pointsPrice).toLocaleString()} P</strong> : '—'}</td>
                      <td><span className={`status status-${tpl.active !== false ? 'confirmed' : 'cancelled'}`}>{tpl.active !== false ? t('admin.lvEnabled') : t('admin.lvDisabled')}</span></td>
                      <td><div style={{ display: 'flex', gap: 5 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => setIssue({ templateId: tpl.id, all: false, userIds: [] })} title={t('admin.cpIssue')}><Send size={13} /></button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setDraft({ ...tpl })} title={t('admin.pfEditTitle')}><Pencil size={13} /></button>
                        <button className="btn btn-ghost btn-sm" onClick={() => removeTemplate(tpl)} title={t('common.delete')}><Trash2 size={13} /></button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
          </>
        )}

        {tab === 'issued' && (
          <>
            <form className="admin-filter" onSubmit={(e) => { e.preventDefault(); setQuery(draftQ); }}>
              <div className="admin-filter-field">
                <Search size={15} />
                <input className="input" value={draftQ} onChange={(e) => setDraftQ(e.target.value)} placeholder={t('admin.cpSearchPlaceholder')} />
              </div>
              <select className="select-input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('admin.thStatus')}>
                <option value="">{t('admin.allStatuses')}</option>
                <option value="available">{t('profile.coupon_available')}</option>
                <option value="used">{t('profile.coupon_used')}</option>
                <option value="expired">{t('profile.coupon_expired')}</option>
              </select>
              <button type="submit" className="btn btn-primary btn-sm"><Search size={14} /> {t('places.search')}</button>
            </form>
            {!issued ? <div className="empty-state">{t('common.loading')}</div> : couponItems.length === 0 ? (
              <div className="empty-state">{t('admin.cpNoCoupons')}</div>
            ) : (
              <div className="table-wrap"><table>
                <thead><tr>
                  <th>{t('admin.thUser')}</th><th>{t('admin.cpTplTitle')}</th><th>{t('admin.cpAmount')}</th>
                  <th>{t('profile.validTo')}</th><th>{t('admin.thStatus')}</th><th>{t('admin.thAction')}</th>
                </tr></thead>
                <tbody>
                  {couponItems.map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.userName || '—'}</strong><br /><span style={{ fontSize: 11, color: 'var(--muted)' }}>@{c.userUsername || c.userId}</span></td>
                      <td><strong>{c.title}</strong><br /><small style={{ color: 'var(--muted)' }}>{c.condition}</small></td>
                      <td className="ops-money">₩{Number(c.amount || 0).toLocaleString()}</td>
                      <td style={{ fontSize: 12 }}>{c.validTo}</td>
                      <td><select className="select-input" value={c.status} onChange={(e) => changeCouponStatus(c, e.target.value)}>
                        <option value="available">{t('profile.coupon_available')}</option>
                        <option value="used">{t('profile.coupon_used')}</option>
                        <option value="expired">{t('profile.coupon_expired')}</option>
                      </select></td>
                      <td><button className="btn btn-ghost btn-sm" onClick={() => removeCoupon(c)} title={t('common.delete')}><Trash2 size={13} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
          </>
        )}
      </div>

      {draft && (
        <div className="modal-mask" onClick={() => setDraft(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{draft.id ? t('admin.cpEditTemplate') : t('admin.cpAddTemplate')}</h3>
            <div className="form-group"><label>{t('admin.cpTplTitle')}</label>
              <input className="input" value={draft.title || ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group"><label>{t('admin.cpAmount')}</label>
                <input className="input" type="number" min="0" value={draft.amount ?? 0} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} />
              </div>
              <div className="form-group"><label>{t('admin.cpValidDays')}</label>
                <input className="input" type="number" min="1" value={draft.validDays ?? 30} onChange={(e) => setDraft({ ...draft, validDays: e.target.value })} />
              </div>
            </div>
            <div className="form-group"><label>{t('admin.cpPointsPrice')}</label>
              <input className="input" type="number" min="0" value={draft.pointsPrice ?? 0} onChange={(e) => setDraft({ ...draft, pointsPrice: e.target.value })} />
            </div>
            <div className="form-group"><label>{t('admin.cpCondition')}</label>
              <input className="input" value={draft.condition || ''} onChange={(e) => setDraft({ ...draft, condition: e.target.value })} placeholder="满 ₩30,000 可用" />
            </div>
            <div className="form-group"><label>{t('admin.cpNote')}</label>
              <input className="input" value={draft.note || ''} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
            </div>
            <label className="ops-check"><input type="checkbox" checked={draft.active !== false} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> {t('admin.lvEnabled')}</label>
            <div className="ops-modal-actions">
              <button className="btn btn-ghost" onClick={() => setDraft(null)}>{t('common.cancel')}</button>
              <button className="btn btn-primary" disabled={busy} onClick={saveTemplate}><CheckCircle2 size={15} /> {t('common.save')}</button>
            </div>
          </div>
        </div>
      )}

      {issue && (
        <div className="modal-mask" onClick={() => setIssue(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{t('admin.cpIssue')}</h3>
            <div className="form-group"><label>{t('admin.cpTemplate')}</label>
              <select className="select-input" style={{ width: '100%' }} value={issue.templateId} onChange={(e) => setIssue({ ...issue, templateId: e.target.value })}>
                <option value="">{t('admin.cpSelectTpl')}</option>
                {tplItems.filter((x) => x.active !== false).map((tpl) => <option key={tpl.id} value={tpl.id}>{tpl.title} · ₩{Number(tpl.amount || 0).toLocaleString()}</option>)}
              </select>
            </div>
            <label className="ops-check"><input type="checkbox" checked={!!issue.all} onChange={(e) => setIssue({ ...issue, all: e.target.checked, userIds: [] })} /> {t('admin.cpIssueAll')}</label>
            {!issue.all && (
              <div className="ops-issue-list">
                {users.map((u) => {
                  const checked = (issue.userIds || []).includes(u.id);
                  return (
                    <label key={u.id} className={`ops-issue-user${checked ? ' checked' : ''}`}>
                      <input type="checkbox" checked={checked} onChange={(e) => setIssue({ ...issue, userIds: e.target.checked ? [...(issue.userIds || []), u.id] : (issue.userIds || []).filter((id) => id !== u.id) })} />
                      <span>{u.name} <small>@{u.username}</small></span>
                    </label>
                  );
                })}
              </div>
            )}
            <div className="ops-modal-actions">
              <button className="btn btn-ghost" onClick={() => setIssue(null)}>{t('common.cancel')}</button>
              <button className="btn btn-primary" disabled={busy} onClick={submitIssue}><Send size={15} /> {t('admin.cpIssue')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
