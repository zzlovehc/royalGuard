import { useEffect, useState } from 'react';
import { Save, Trash2, ArrowUp, ArrowDown, Plus, ChevronDown, ChevronRight } from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n, locales } from '../i18n.jsx';

const GROUPS = [
  { key: 'nav', fields: ['label'], hasPath: true, hasIcon: true, title: 'menuNav' },
  { key: 'categories', fields: ['label', 'short'], hasIcon: true, title: 'menuCategories' },
  { key: 'guides', fields: ['label', 'desc', 'tag'], hasIcon: true, hasRead: true, title: 'menuGuides' },
  { key: 'sections', fields: ['label'], title: 'menuSections' },
];

const ICONS = ['compass', 'book', 'calendar', 'shield', 'crown', 'target', 'sparkles', 'crosshair', 'gamepad', 'globe', 'map', 'building', 'mic', 'gift', 'coins'];

// 顶部导航可选页面：括号中是中文说明，方便后台配置时识别
const PATH_OPTIONS = [
  { value: '/', label: '/（首页）' },
  { value: '/places', label: '/places（发现陪玩）' },
  { value: '/events', label: '/events（活动与福利）' },
  { value: '/points-mall', label: '/points-mall（积分商城）' },
  { value: '/app-download', label: '/app-download（APP下载）' },
  { value: '/guides', label: '/guides（使用指南）' },
  { value: '/my-bookings', label: '/my-bookings（我的预约）' },
  { value: '/support', label: '/support（在线咨询）' },
];

function blankItem(groupKey) {
  const base = { id: '', label: { zh: '', ko: '', ja: '' }, visible: true };
  if (groupKey === 'nav') { base.path = ''; base.icon = 'compass'; }
  if (groupKey === 'categories') { base.short = { zh: '', ko: '', ja: '' }; base.icon = 'shield'; }
  if (groupKey === 'guides') {
    base.desc = { zh: '', ko: '', ja: '' };
    base.tag = { zh: '', ko: '', ja: '' };
    base.icon = 'globe';
    base.read = 5;
  }
  return base;
}

export default function AdminMenus({ notify }) {
  const { t } = useI18n();
  const [menus, setMenus] = useState(null);
  const [lang, setLang] = useState('zh');
  const [open, setOpen] = useState('nav');
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    adminApi.menus().then(setMenus).catch((e) => notify(e.message));
  }, []);

  if (!menus) return <div className="empty-state">{t('common.loading')}</div>;

  const updateList = (key, list) => setMenus((m) => ({ ...m, [key]: list }));
  const patchItem = (key, idx, patch) =>
    updateList(key, menus[key].map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const patchLan = (key, idx, field, value) => {
    const item = menus[key][idx];
    patchItem(key, idx, { [field]: { ...(item[field] || {}), [lang]: value } });
  };
  const move = (key, idx, dir) => {
    const list = [...menus[key]];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    updateList(key, list);
  };
  const persist = async (next) => {
    try {
      await adminApi.saveMenus(next);
      setMenus(next);
      notify(t('admin.menuSaved'));
      return true;
    } catch (e) { notify(e.message); return false; }
  };
  const remove = (key, idx) => setPendingDelete({ key, idx });
  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const { key, idx } = pendingDelete;
    const next = { ...menus, [key]: menus[key].filter((_, i) => i !== idx) };
    if (await persist(next)) setPendingDelete(null);
  };
  const add = (key) => {
    const item = blankItem(key);
    item.id = `${key}-${Date.now().toString(36)}`;
    item.label = { zh: t('admin.menuNewItem'), ko: t('admin.menuNewItem'), ja: t('admin.menuNewItem') };
    updateList(key, [...menus[key], item]);
  };
  const save = async () => {
    try {
      await adminApi.saveMenus(menus);
      notify(t('admin.menuSaved'));
    } catch (e) { notify(e.message); }
  };

  return (
    <div className="admin-content menu-manage">
      <div className="menu-toolbar">
        <div>
          <h2>{t('admin.tabMenus')}</h2>
          <p>{t('admin.menuSub')}</p>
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

      {GROUPS.map((group) => {
        const list = menus[group.key] || [];
        const isOpen = open === group.key;
        return (
          <div className="panel menu-group" key={group.key}>
            <button className="menu-group-head" onClick={() => setOpen(isOpen ? '' : group.key)}>
              <span className="menu-group-title">
                {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                {t(`admin.${group.title}`)} <em>{list.length}</em>
              </span>
            </button>
            {isOpen && <div className="menu-group-body">
              {list.map((item, idx) => (
                <div className="menu-item" key={item.id || idx}>
                  <div className="menu-item-head">
                    <span className="menu-item-idx">{idx + 1}</span>
                    <code className="menu-item-id">{item.id}</code>
                    <label className="menu-visible">
                      <input type="checkbox" checked={item.visible !== false} onChange={(e) => patchItem(group.key, idx, { visible: e.target.checked })} />
                      {t('admin.menuVisible')}
                    </label>
                    <span className="menu-item-spacer" />
                    <button className="icon-btn" type="button" title={t('admin.menuUp')} onClick={() => move(group.key, idx, -1)}><ArrowUp size={14} /></button>
                    <button className="icon-btn" type="button" title={t('admin.menuDown')} onClick={() => move(group.key, idx, 1)}><ArrowDown size={14} /></button>
                    <button className="icon-btn danger" type="button" title={t('common.delete')} onClick={() => remove(group.key, idx)}><Trash2 size={14} /></button>
                  </div>
                  <div className="menu-fields">
                    <label className="menu-field"><span>ID</span>
                      <input value={item.id} onChange={(e) => patchItem(group.key, idx, { id: e.target.value })} />
                    </label>
                    {group.fields.map((f) => (
                      <label className="menu-lang" key={`${group.key}-${f}`}>
                        <span>{t(`admin.menuField.${f}`)} · <small>{locales.find((l) => l.id === lang)?.short}</small></span>
                        <input value={item[f]?.[lang] || ''} onChange={(e) => patchLan(group.key, idx, f, e.target.value)} placeholder={t(`admin.menuField.${f}`)} />
                      </label>
                    ))}
                    {group.hasPath && (() => {
                      const currentPath = item.path || '';
                      const options = PATH_OPTIONS.some((o) => o.value === currentPath)
                        ? PATH_OPTIONS
                        : currentPath
                          ? [{ value: currentPath, label: `${currentPath}（当前配置）` }, ...PATH_OPTIONS]
                          : [{ value: '', label: '请选择页面' }, ...PATH_OPTIONS];
                      return (
                        <label className="menu-field">
                          <span>{t('admin.menuField.path')}</span>
                          <select value={currentPath} onChange={(e) => patchItem(group.key, idx, { path: e.target.value })}>
                            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        </label>
                      );
                    })()}
                    {group.hasIcon && <label className="menu-field"><span>{t('admin.menuIcon')}</span>
                      <select value={item.icon || ''} onChange={(e) => patchItem(group.key, idx, { icon: e.target.value })}>
                        {ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
                      </select>
                    </label>}
                    {group.hasRead && <label className="menu-field"><span>{t('admin.menuRead')}</span>
                      <input type="number" min={1} value={item.read ?? 5} onChange={(e) => patchItem(group.key, idx, { read: Number(e.target.value) || 5 })} />
                    </label>}
                  </div>
                </div>
              ))}
              <button className="btn btn-ghost btn-sm" onClick={() => add(group.key)}><Plus size={14} /> {t('admin.menuAdd')}</button>
            </div>}
          </div>
        );
      })}
      <div className="menu-save-bar"><button className="btn btn-primary" onClick={save}><Save size={15} /> {t('common.save')}</button></div>

      {pendingDelete && (
        <div className="modal-mask" onClick={() => setPendingDelete(null)}>
          <div className="modal menu-delete-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{t('common.delete')}</h3>
            <p className="menu-delete-text">{t('admin.menuDeleteAsk')}</p>
            <div className="ops-modal-actions">
              <button className="btn btn-ghost" onClick={() => setPendingDelete(null)}>{t('common.cancel')}</button>
              <button className="btn btn-primary" onClick={confirmDelete}><Trash2 size={14} /> {t('common.delete')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
