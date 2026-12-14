import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Pencil, Trash2, ShoppingBag, ImageUp, CheckCircle2, Search } from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n, locales } from '../i18n.jsx';

const CATEGORIES = ['featured', 'hot', 'cash', 'new'];
const blank = () => ({
  id: '', name: { zh: '', ko: '', ja: '' }, badge: { zh: '', ko: '', ja: '' }, description: { zh: '', ko: '', ja: '' },
  category: 'featured', price: 1000, stock: 100, sold: 0, image: '', status: 'active', order: 1,
});
const toDraft = (p) => ({
  ...blank(),
  ...p,
  id: p?.id || '',
  name: { ...blank().name, ...(p?.name || {}) },
  badge: { ...blank().badge, ...(p?.badge || {}) },
  description: { ...blank().description, ...(p?.description || {}) },
});

export default function AdminMallProducts({ notify }) {
  const { t, lx } = useI18n();
  const [items, setItems] = useState(null);
  const [draft, setDraft] = useState(null);
  const [lang, setLang] = useState('zh');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState('');
  const fileRef = useRef(null);

  const load = useCallback(() => {
    adminApi.mallProducts().then((d) => setItems(d.items || [])).catch((e) => notify(e.message));
  }, [notify]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      if (draft.id) await adminApi.updateMallProduct(draft.id, draft);
      else await adminApi.addMallProduct(draft);
      notify(t('common.save'));
      setDraft(null);
      load();
    } catch (e) { notify(e.message); }
    finally { setSaving(false); }
  };
  const toggle = async (p) => {
    try {
      await adminApi.updateMallProduct(p.id, { status: p.status === 'off' ? 'active' : 'off' });
      notify(t('common.save'));
      load();
    } catch (e) { notify(e.message); }
  };
  const doDelete = async () => {
    if (!pendingDelete) return;
    try {
      await adminApi.deleteMallProduct(pendingDelete.id);
      notify(t('common.delete'));
      setPendingDelete(null);
      load();
    } catch (e) { notify(e.message); }
  };
  const setI18n = (field, value) => setDraft((d) => ({ ...d, [field]: { ...d[field], [lang]: value } }));
  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { notify(t('admin.pfImageTooLarge')); return; }
    setUploading(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error(t('admin.pfUploadFail')));
        reader.readAsDataURL(file);
      });
      const result = await adminApi.uploadImage(dataUrl);
      setDraft((d) => ({ ...d, image: result.url }));
      notify(t('common.save'));
    } catch (err) { notify(err.message); }
    finally { setUploading(false); }
  };

  const visible = (items || []).filter((p) => {
    const q = query.trim().toLowerCase();
    return !q || [p.id, p.name?.zh, p.name?.ko, p.name?.ja].join(' ').toLowerCase().includes(q);
  });
  const activeCount = (items || []).filter((p) => p.status !== 'off').length;
  const soldOutCount = (items || []).filter((p) => (p.stock || 0) <= 0).length;
  const redeemed = (items || []).reduce((sum, p) => sum + (p.sold || 0), 0);

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card"><span>{t('admin.mpTotal')}</span><strong>{items?.length ?? 0}</strong></div>
        <div className="stat-card"><span>{t('admin.mpActive')}</span><strong className="accent">{activeCount}</strong></div>
        <div className="stat-card"><span>{t('admin.mpOffShelf')}</span><strong>{(items?.length ?? 0) - activeCount}</strong></div>
        <div className="stat-card"><span>{t('admin.mpSold')}</span><strong>{redeemed}</strong></div>
      </div>

      <div className="panel">
        <div className="ops-head">
          <div><h3><ShoppingBag size={17} /> {t('admin.mpTitle')}</h3><p>{t('admin.mpSub')}</p></div>
          <button className="btn btn-primary btn-sm" onClick={() => { setDraft(toDraft(null)); setLang('zh'); }}><Plus size={14} /> {t('admin.mpAdd')}</button>
        </div>
        <form className="admin-filter" onSubmit={(e) => { e.preventDefault(); }}>
          <div className="admin-filter-field">
            <Search size={15} />
            <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('admin.mpSearch')} />
          </div>
        </form>
        {!items ? <div className="empty-state">{t('common.loading')}</div> : !visible.length ? (
          <div className="empty-state">{t('admin.mpEmpty')}</div>
        ) : (
          <div className="table-wrap"><table>
            <thead><tr>
              <th>{t('admin.mpName')}</th><th>{t('admin.mpCategory')}</th><th>{t('admin.mpPrice')}</th>
              <th>{t('admin.mpStock')}</th><th>{t('admin.mpSold')}</th><th>{t('admin.thStatus')}</th><th>{t('admin.thAction')}</th>
            </tr></thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.id}>
                  <td><div className="mp-product-cell">
                    <span className="mp-thumb">{p.image ? <img src={p.image} alt="" /> : <ShoppingBag size={17} />}</span>
                    <div><strong>{lx(p.name, p.id)}</strong><br /><small>{p.id}</small></div>
                  </div></td>
                  <td><span className="mp-cat">{t(`admin.mpCategory${p.category[0].toUpperCase()}${p.category.slice(1)}`)}</span></td>
                  <td><strong className="accent">{p.price || 0} P</strong></td>
                  <td className={(p.stock || 0) <= 0 ? 'ud-minus' : ''}>{p.stock ?? 0}</td>
                  <td>{p.sold || 0}</td>
                  <td><span className={`mall-status status-${p.status === 'off' ? 'cancelled' : 'completed'}`}>{p.status === 'off' ? t('admin.mpOffShelf') : t('admin.lvEnabled')}</span></td>
                  <td><div className="mp-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => toggle(p)}>{p.status === 'off' ? t('admin.lvEnabled') : t('admin.mpOffShelf')}</button>
                    <button className="icon-btn" title={t('admin.mpEdit')} onClick={() => { setDraft(toDraft(p)); setLang('zh'); }}><Pencil size={14} /></button>
                    <button className="icon-btn danger" title={t('common.delete')} onClick={() => setPendingDelete(p)}><Trash2 size={14} /></button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        {soldOutCount > 0 && <p className="ops-field-hint">{t('admin.mpSoldOutHint', { n: soldOutCount })}</p>}
      </div>

      {draft && (
        <div className="modal-mask" onClick={() => setDraft(null)}>
          <div className="modal mp-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{draft.id ? t('admin.mpEdit') : t('admin.mpAdd')}</h3>
            <div className="lang-switch mp-lang" role="group" aria-label="Language">
              {locales.map((l) => <button key={l.id} type="button" className={`lang-chip${lang === l.id ? ' active' : ''}`} onClick={() => setLang(l.id)}>{l.short}</button>)}
            </div>
            <div className="ops-form-grid">
              <div className="form-group"><label>{t('admin.mpName')} · {lang.toUpperCase()}</label>
                <input className="input" value={draft.name?.[lang] || ''} onChange={(e) => setI18n('name', e.target.value)} />
              </div>
              <div className="form-group"><label>{t('admin.mpBadge')} · {lang.toUpperCase()}</label>
                <input className="input" value={draft.badge?.[lang] || ''} onChange={(e) => setI18n('badge', e.target.value)} />
              </div>
              <div className="form-group"><label>{t('admin.mpCategory')}</label>
                <select className="select-input" style={{ width: '100%' }} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{t(`admin.mpCategory${c[0].toUpperCase()}${c.slice(1)}`)}</option>)}
                </select>
              </div>
            </div>
            <div className="form-group"><label>{t('admin.mpDesc')} · {lang.toUpperCase()}</label>
              <input className="input" value={draft.description?.[lang] || ''} onChange={(e) => setI18n('description', e.target.value)} />
            </div>
            <div className="ops-form-grid">
              <div className="form-group"><label>{t('admin.mpPrice')}</label>
                <input className="input" type="number" min="0" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
              </div>
              <div className="form-group"><label>{t('admin.mpStock')}</label>
                <input className="input" type="number" min="0" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} />
              </div>
              <div className="form-group"><label>{t('admin.mpOrder')}</label>
                <input className="input" type="number" min="1" value={draft.order} onChange={(e) => setDraft({ ...draft, order: e.target.value })} />
              </div>
            </div>
            <div className="form-group"><label>{t('admin.mpStatus')}</label>
              <select className="select-input" style={{ width: '100%' }} value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
                <option value="active">{t('admin.lvEnabled')}</option>
                <option value="off">{t('admin.mpOffShelf')}</option>
              </select>
            </div>
            <div className="form-group"><label>{t('admin.mpImage')}</label>
              <div className="mp-image-row">
                <input className="input" value={draft.image || ''} onChange={(e) => setDraft({ ...draft, image: e.target.value })} placeholder="/uploads/..." />
                <button className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()} disabled={uploading}><ImageUp size={14} /> {uploading ? t('common.loading') : t('admin.mpUpload')}</button>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={upload} />
              </div>
              {draft.image && <div className="mp-image-preview"><img src={draft.image} alt="" /></div>}
            </div>
            <div className="ops-modal-actions">
              <button className="btn btn-ghost" onClick={() => setDraft(null)}>{t('common.cancel')}</button>
              <button className="btn btn-primary" onClick={save} disabled={saving}><CheckCircle2 size={15} /> {t('common.save')}</button>
            </div>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div className="modal-mask" onClick={() => setPendingDelete(null)}>
          <div className="modal menu-delete-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{t('common.delete')}</h3>
            <p className="menu-delete-text">{t('admin.mpDeleteAsk', { name: lx(pendingDelete.name, pendingDelete.id) })}</p>
            <div className="ops-modal-actions">
              <button className="btn btn-ghost" onClick={() => setPendingDelete(null)}>{t('common.cancel')}</button>
              <button className="btn btn-primary" onClick={doDelete}><Trash2 size={14} /> {t('common.delete')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
