import { useEffect, useState } from 'react';
import {
  Check, Plus, Trash2, ArrowUp, ArrowDown, EyeOff, Gift, Image as ImageIcon,
  Settings2, ChevronDown,
} from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n, locales } from '../i18n.jsx';

const readAsDataURL = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

const blankEvent = (order = 1) => ({
  id: `event-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  status: 'ongoing',
  visible: true,
  order,
  badge: { zh: '活动公告', ko: '', ja: '' },
  tag: { zh: '进行中', ko: '', ja: '' },
  eyebrow: { zh: '', ko: '', ja: '' },
  title: { zh: '', ko: '', ja: '' },
  dateText: { zh: '', ko: '', ja: '' },
  dateNote: { zh: '', ko: '', ja: '' },
  poster: '',
  summary: { zh: '', ko: '', ja: '' },
  highlights: [],
  details: [],
  ctaText: { zh: '查看详情', ko: '', ja: '' },
  ctaLink: '/events',
});

export default function AdminEvents({ notify }) {
  const { t } = useI18n();
  const [events, setEvents] = useState(null);
  const [popup, setPopup] = useState(null);
  const [lang, setLang] = useState('zh');
  const [openId, setOpenId] = useState(null);
  const [uploading, setUploading] = useState('');
  const [section, setSection] = useState('events');
  const [savedIds, setSavedIds] = useState([]);

  useEffect(() => {
    Promise.all([adminApi.events(), adminApi.eventPopup()])
      .then(([list, cfg]) => {
        setEvents(list);
        setPopup(cfg);
        setSavedIds(list.map((e) => e.id));
        if (list.length) setOpenId(list[0].id);
      })
      .catch((e) => notify(e.message));
  }, []);

  if (!events || !popup) return <div className="empty-state">{t('common.loading')}</div>;

  const patchEvent = (idx, patch) => setEvents((prev) => prev.map((e, i) => (i === idx ? { ...e, ...patch } : e)));
  const patchLang = (idx, field, value) => {
    const ev = events[idx];
    patchEvent(idx, { [field]: { ...(ev[field] || {}), [lang]: value } });
  };
  const patchListLang = (idx, field, li, value) => {
    const ev = events[idx];
    const list = [...(ev[field] || [])];
    list[li] = { ...(list[li] || {}), [lang]: value };
    patchEvent(idx, { [field]: list });
  };
  const addListItem = (idx, field) => {
    const ev = events[idx];
    patchEvent(idx, { [field]: [...(ev[field] || []), { zh: '', ko: '', ja: '' }] });
  };
  const removeListItem = (idx, field, li) => {
    const ev = events[idx];
    patchEvent(idx, { [field]: (ev[field] || []).filter((_, i) => i !== li) });
  };
  const move = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= events.length) return;
    setEvents((prev) => {
      const list = [...prev];
      [list[idx], list[target]] = [list[target], list[idx]];
      return list.map((e, i) => ({ ...e, order: i + 1 }));
    });
  };
  const remove = async (idx) => {
    if (!window.confirm(t('admin.eventDeleteAsk'))) return;
    const ev = events[idx];
    try {
      if (savedIds.includes(ev.id)) await adminApi.deleteEvent(ev.id);
      setSavedIds((prev) => prev.filter((id) => id !== ev.id));
      setEvents((prev) => prev.filter((_, i) => i !== idx).map((e, i) => ({ ...e, order: i + 1 })));
      notify(t('common.delete'));
    } catch (e) { notify(e.message); }
  };
  const add = () => {
    const ev = blankEvent(events.length + 1);
    setEvents([...events, ev]);
    setOpenId(ev.id);
    setSection('events');
  };
  const upload = async (idx, file) => {
    if (!file) return;
    setUploading(events[idx].id);
    try {
      const result = await adminApi.uploadImage(await readAsDataURL(file));
      patchEvent(idx, { poster: result.url });
      notify(t('common.save'));
    } catch (e) { notify(e.message); }
    finally { setUploading(''); }
  };
  const saveEvents = async () => {
    try {
      const saved = new Set(savedIds);
      for (const ev of events) {
        const payload = { ...ev, highlights: (ev.highlights || []).filter((x) => Object.values(x || {}).some((v) => String(v || '').trim())), details: (ev.details || []).filter((x) => Object.values(x || {}).some((v) => String(v || '').trim())) };
        if (saved.has(ev.id)) await adminApi.updateEvent(ev.id, payload);
        else await adminApi.addEvent(payload);
      }
      // 删除在编辑器里移除、但后台仍存在的活动
      const currentIds = new Set(events.map((e) => e.id));
      for (const id of saved) if (!currentIds.has(id)) await adminApi.deleteEvent(id);
      const refreshed = await adminApi.events();
      setEvents(refreshed);
      setSavedIds(refreshed.map((e) => e.id));
      setOpenId((prev) => (refreshed.some((e) => e.id === prev) ? prev : refreshed[0]?.id || null));
      notify(t('admin.eventSaved'));
    } catch (e) { notify(e.message); }
  };
  const savePopup = async () => {
    try {
      await adminApi.saveEventPopup(popup);
      notify(t('admin.eventPopupSaved'));
    } catch (e) { notify(e.message); }
  };
  const patchPopup = (patch) => setPopup((prev) => ({ ...prev, ...patch }));
  const patchPopupLang = (field, value) => setPopup((prev) => ({ ...prev, [field]: { ...(prev[field] || {}), [lang]: value } }));
  const togglePopupEvent = (id) => {
    const ids = popup.eventIds || [];
    patchPopup({ eventIds: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] });
  };

  return (
    <div className="admin-content event-manage">
      <div className="menu-toolbar">
        <div><h2>{t('admin.tabEvents')}</h2><p>{t('admin.eventSub')}</p></div>
        <div className="menu-toolbar-actions">
          <div className="lang-switch" role="group" aria-label="Language">
            {locales.map((l) => (
              <button key={l.id} type="button" className={`lang-chip${lang === l.id ? ' active' : ''}`} onClick={() => setLang(l.id)}>{l.short}</button>
            ))}
          </div>
          <button className="btn btn-primary btn-sm" onClick={section === 'events' ? saveEvents : savePopup}>
            <Check size={14} /> {t('common.save')}
          </button>
        </div>
      </div>

      <div className="event-section-switch">
        <button className={section === 'events' ? 'active' : ''} onClick={() => setSection('events')}><Gift size={14} /> {t('admin.eventList')}</button>
        <button className={section === 'popup' ? 'active' : ''} onClick={() => setSection('popup')}><Settings2 size={14} /> {t('admin.eventPopupTitle')}</button>
      </div>

      {section === 'events' ? (
        <>
          {events.map((ev, idx) => {
            const isOpen = openId === ev.id;
            return (
              <div className="panel event-card" key={ev.id}>
                <div className="event-card-head" onClick={() => setOpenId(isOpen ? null : ev.id)}>
                  <span className="menu-item-idx">{idx + 1}</span>
                  <strong>{ev.title?.[lang] || ev.title?.zh || t('admin.eventUntitled')}</strong>
                  <span className={`status ${ev.status === 'ongoing' ? 'status-confirmed' : 'status-cancelled'}`}>
                    {ev.status === 'ongoing' ? t('admin.eventOngoing') : t('admin.eventEnded')}
                  </span>
                  <span className="menu-item-spacer" />
                  <label className="menu-visible" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" checked={ev.visible !== false} onChange={(e) => patchEvent(idx, { visible: e.target.checked })} />
                    {t('admin.eventVisible')}
                  </label>
                  <button className="icon-btn" title={t('menuUp')} onClick={(e) => { e.stopPropagation(); move(idx, -1); }}><ArrowUp size={14} /></button>
                  <button className="icon-btn" title={t('menuDown')} onClick={(e) => { e.stopPropagation(); move(idx, 1); }}><ArrowDown size={14} /></button>
                  <ChevronDown size={15} className={isOpen ? 'ev-chevron open' : 'ev-chevron'} />
                </div>
                {isOpen && (
                  <div className="event-card-body">
                    <div className="form-row">
                      <label className="menu-field"><span>{t('admin.eventStatus')}</span>
                        <select value={ev.status} onChange={(e) => patchEvent(idx, { status: e.target.value })}>
                          <option value="ongoing">{t('admin.eventOngoing')}</option>
                          <option value="ended">{t('admin.eventEnded')}</option>
                        </select>
                      </label>
                      <label className="menu-field"><span>{t('admin.eventCtaLink')}</span>
                        <input value={ev.ctaLink || ''} onChange={(e) => patchEvent(idx, { ctaLink: e.target.value })} placeholder="/places" />
                      </label>
                    </div>

                    <div className="event-poster-row">
                      <div className="event-poster-preview">
                        {ev.poster ? <img src={ev.poster} alt="" /> : <span>{t('admin.eventNoPoster')}</span>}
                      </div>
                      <div className="event-poster-actions">
                        <label className="menu-field"><span>{t('admin.eventPoster')}</span>
                          <input value={ev.poster || ''} onChange={(e) => patchEvent(idx, { poster: e.target.value })} placeholder="/uploads/event.jpg" />
                        </label>
                        <label className="btn btn-ghost btn-sm banner-upload">
                          <ImageIcon size={14} /> {uploading === ev.id ? t('admin.bannerUploading') : t('admin.bannerUpload')}
                          <input type="file" accept="image/*" onChange={(e) => { upload(idx, e.target.files?.[0]); e.target.value = ''; }} />
                        </label>
                      </div>
                    </div>

                    <div className="event-lang-note">{t('admin.eventEditingLang')} · {locales.find((l) => l.id === lang)?.label}</div>
                    <div className="event-fields-grid">
                      {[
                        ['badge', 'eventBadge'], ['tag', 'eventTag'], ['eyebrow', 'eventEyebrow'], ['title', 'eventTitle'],
                        ['dateText', 'eventDateText'], ['dateNote', 'eventDateNote'], ['ctaText', 'eventCtaText'],
                      ].map(([field, key]) => (
                        <label className="menu-lang" key={field}>
                          <span>{t(`admin.${key}`)}</span>
                          <input value={ev[field]?.[lang] || ''} onChange={(e) => patchLang(idx, field, e.target.value)} />
                        </label>
                      ))}
                    </div>
                    <label className="menu-lang"><span>{t('admin.eventSummary')}</span>
                      <textarea rows={3} value={ev.summary?.[lang] || ''} onChange={(e) => patchLang(idx, 'summary', e.target.value)} />
                    </label>

                    {[
                      ['highlights', 'eventHighlights'], ['details', 'eventDetails'],
                    ].map(([field, key]) => (
                      <div className="event-list-field" key={field}>
                        <div className="event-list-head"><span>{t(`admin.${key}`)}</span>
                          <button className="btn btn-ghost btn-sm" onClick={() => addListItem(idx, field)}><Plus size={12} /> {t('pfAddItem')}</button>
                        </div>
                        {(ev[field] || []).map((item, li) => (
                          <div className="event-list-item" key={li}>
                            <input value={item?.[lang] || ''} onChange={(e) => patchListLang(idx, field, li, e.target.value)} placeholder={t(`admin.${key}Placeholder`)} />
                            <button className="icon-btn danger" title={t('common.delete')} onClick={() => removeListItem(idx, field, li)}><Trash2 size={13} /></button>
                          </div>
                        ))}
                        {!(ev[field] || []).length && <div className="event-list-empty">{t('pfEmptyItem')}</div>}
                      </div>
                    ))}
                    <div className="event-card-footer">
                      <button className="btn btn-ghost btn-sm danger" onClick={() => remove(idx)}><Trash2 size={13} /> {t('common.delete')}</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <button className="btn btn-ghost btn-sm" onClick={add}><Plus size={14} /> {t('admin.eventAdd')}</button>
          <div className="menu-save-bar"><button className="btn btn-primary" onClick={saveEvents}><Check size={15} /> {t('common.save')}</button></div>
        </>
      ) : (
        <div className="panel event-popup-settings">
          <h3>{t('admin.eventPopupTitle')}</h3>
          <p className="event-popup-sub">{t('admin.eventPopupSub')}</p>
          <label className="banner-toggle">
            <input type="checkbox" checked={popup.enabled !== false} onChange={(e) => patchPopup({ enabled: e.target.checked })} />
            {t('admin.eventPopupEnabled')}
          </label>
          <div className="form-row">
            <label className="menu-field"><span>{t('admin.eventPopupTrigger')}</span>
              <select value={popup.trigger || 'all'} onChange={(e) => patchPopup({ trigger: e.target.value })}>
                <option value="all">{t('admin.eventPopupTriggerAll')}</option>
                <option value="login">{t('admin.eventPopupTriggerLogin')}</option>
              </select>
            </label>
            <label className="menu-field"><span>{t('admin.eventPopupFrequency')}</span>
              <select value={popup.frequency || 'daily'} onChange={(e) => patchPopup({ frequency: e.target.value })}>
                <option value="daily">{t('admin.eventPopupFreqDaily')}</option>
                <option value="once">{t('admin.eventPopupFreqOnce')}</option>
                <option value="always">{t('admin.eventPopupFreqAlways')}</option>
              </select>
            </label>
          </div>
          <div className="form-row">
            <label className="menu-field"><span>{t('admin.eventPopupDelay')}</span>
              <input type="number" min="0" max="10000" step="100" value={popup.delay ?? 1200} onChange={(e) => patchPopup({ delay: Number(e.target.value) || 0 })} />
            </label>
            <label className="menu-field"><span>{t('admin.eventPopupInterval')}</span>
              <input type="number" min="2000" max="20000" step="500" value={popup.interval ?? 5000} onChange={(e) => patchPopup({ interval: Number(e.target.value) || 5000 })} />
            </label>
          </div>
          <div className="event-lang-note">{t('admin.eventEditingLang')} · {locales.find((l) => l.id === lang)?.label}</div>
          <div className="event-fields-grid">
            {[['title', 'eventPopupTextTitle'], ['subtitle', 'eventPopupTextSubtitle'], ['viewText', 'eventPopupTextView']].map(([field, key]) => (
              <label className="menu-lang" key={field}>
                <span>{t(`admin.${key}`)}</span>
                <input value={popup[field]?.[lang] || ''} onChange={(e) => patchPopupLang(field, e.target.value)} />
              </label>
            ))}
          </div>
          <div className="event-popup-events">
            <h4>{t('admin.eventPopupEvents')}</h4>
            <p>{t('admin.eventPopupEventsHint')}</p>
            {events.filter((e) => e.status === 'ongoing').length ? events.filter((e) => e.status === 'ongoing').map((e) => (
              <label className="event-popup-event-item" key={e.id}>
                <input type="checkbox" checked={(popup.eventIds || []).includes(e.id)} onChange={() => togglePopupEvent(e.id)} />
                {e.title?.[lang] || e.title?.zh || e.id}
              </label>
            )) : <div className="event-list-empty">{t('admin.eventPopupNoOngoing')}</div>}
          </div>
          <div className="menu-save-bar"><button className="btn btn-primary" onClick={savePopup}><Check size={15} /> {t('common.save')}</button></div>
        </div>
      )}
    </div>
  );
}
