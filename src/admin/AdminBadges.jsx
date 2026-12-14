import { useEffect, useState } from 'react';
import { Save, Trash2, ArrowUp, ArrowDown, Plus } from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n, locales } from '../i18n.jsx';

const TONES = ['hot', 'late', 'new', 'star', 'purple', 'green', 'blue', 'orange'];

function blankBadge() {
  return {
    id: `badge-${Date.now().toString(36)}`,
    label: { zh: '', ko: '', ja: '' },
    tone: 'hot',
    visible: true,
    order: 99,
  };
}

export default function AdminBadges({ notify }) {
  const { t } = useI18n();
  const [badges, setBadges] = useState(null);
  const [lang, setLang] = useState('zh');

  useEffect(() => {
    adminApi.badges().then(setBadges).catch((e) => notify(e.message));
  }, []);

  if (!badges) return <div className="empty-state">{t('common.loading')}</div>;

  const patch = (idx, next) => setBadges((list) => list.map((b, i) => (i === idx ? { ...b, ...next } : b)));
  const patchLang = (idx, value) => {
    const item = badges[idx];
    patch(idx, { label: { ...(item.label || {}), [lang]: value } });
  };
  const move = (idx, dir) => {
    const list = [...badges];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    setBadges(list);
  };
  const remove = (idx) => {
    if (!window.confirm(t('menuDeleteAsk'))) return;
    setBadges((list) => list.filter((_, i) => i !== idx));
  };
  const add = () => {
    const item = blankBadge();
    item.label = { zh: t('menuNewItem'), ko: t('menuNewItem'), ja: t('menuNewItem') };
    setBadges((list) => [...list, item]);
  };
  const save = async () => {
    try {
      const saved = await adminApi.saveBadges(badges);
      setBadges(saved);
      notify(t('admin.menuSaved'));
    } catch (e) { notify(e.message); }
  };

  return (
    <div className="admin-content menu-manage">
      <div className="menu-toolbar">
        <div>
          <h2>{t('admin.tabBadges')}</h2>
          <p>{t('badgeSub')}</p>
        </div>
        <div className="menu-toolbar-actions">
          <div className="lang-switch" role="group" aria-label="Language">
            {locales.map((l) => (
              <button key={l.id} type="button" className={`lang-chip${lang === l.id ? ' active' : ''}`} onClick={() => setLang(l.id)}>{l.short}</button>
            ))}
          </div>
          <button className="btn btn-primary btn-sm" onClick={save}><Save size={14} /> {t('common.save')}</button>
        </div>
      </div>

      <div className="panel menu-group">
        <div className="menu-group-body badge-list-body">
          {badges.length === 0 && <p className="pf-list-empty">{t('badgeEmpty')}</p>}
          {badges.map((item, idx) => (
            <div className="menu-item badge-item" key={item.id || idx}>
              <div className="menu-item-head">
                <span className="menu-item-idx">{idx + 1}</span>
                <span className={`place-badge ${item.tone || 'hot'}`}>{item.label?.[lang] || item.id}</span>
                <code className="menu-item-id">{item.id}</code>
                <label className="menu-visible">
                  <input type="checkbox" checked={item.visible !== false} onChange={(e) => patch(idx, { visible: e.target.checked })} />
                  {t('menuVisible')}
                </label>
                <span className="menu-item-spacer" />
                <button className="icon-btn" type="button" title={t('menuUp')} onClick={() => move(idx, -1)}><ArrowUp size={14} /></button>
                <button className="icon-btn" type="button" title={t('menuDown')} onClick={() => move(idx, 1)}><ArrowDown size={14} /></button>
                <button className="icon-btn danger" type="button" title={t('common.delete')} onClick={() => remove(idx)}><Trash2 size={14} /></button>
              </div>
              <div className="menu-fields">
                <label className="menu-field"><span>ID</span>
                  <input value={item.id} onChange={(e) => patch(idx, { id: e.target.value })} />
                </label>
                <label className="menu-lang">
                  <span>{t('menuField.label')} · <small>{locales.find((l) => l.id === lang)?.short}</small></span>
                  <input value={item.label?.[lang] || ''} onChange={(e) => patchLang(idx, e.target.value)} placeholder={t('menuField.label')} />
                </label>
                <label className="menu-field"><span>{t('badgeTone')}</span>
                  <select value={item.tone || 'hot'} onChange={(e) => patch(idx, { tone: e.target.value })}>
                    {TONES.map((tone) => <option key={tone} value={tone}>{t(`badgeTone.${tone}`)}</option>)}
                  </select>
                </label>
                <label className="menu-field"><span>{t('menuOrder')}</span>
                  <input type="number" value={item.order ?? 99} onChange={(e) => patch(idx, { order: Number(e.target.value) || 0 })} />
                </label>
              </div>
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" onClick={add}><Plus size={14} /> {t('menuAdd')}</button>
        </div>
      </div>
      <div className="menu-save-bar"><button className="btn btn-primary" onClick={save}><Save size={15} /> {t('common.save')}</button></div>
    </div>
  );
}
