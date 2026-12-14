import { useEffect, useState } from 'react';
import { Check, Plus, Trash2, ArrowUp, ArrowDown, Image as ImageIcon, Smartphone } from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n, locales } from '../i18n.jsx';

const readAsDataURL = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

const PLATFORMS = [
  { value: 'ios', label: 'iOS (App Store)' },
  { value: 'android', label: 'Android' },
  { value: 'harmony', label: 'HarmonyOS' },
  { value: 'pc', label: 'PC / Web' },
  { value: 'other', label: 'Other' },
];

const blankLink = () => ({
  id: `app-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  platform: 'ios',
  label: { zh: '', ko: '', ja: '' },
  url: '',
  qr: '',
  visible: true,
});

export default function AdminAppDownload({ notify }) {
  const { t } = useI18n();
  const [config, setConfig] = useState(null);
  const [lang, setLang] = useState('zh');
  const [uploading, setUploading] = useState(-1);

  useEffect(() => {
    adminApi.appDownload().then(setConfig).catch((e) => notify(e.message));
  }, []);

  if (!config) return <div className="empty-state">{t('common.loading')}</div>;

  const patchConfig = (patch) => setConfig((prev) => ({ ...prev, ...patch }));
  const patchText = (field, value) => setConfig((prev) => ({
    ...prev,
    [field]: { ...(prev[field] || {}), [lang]: value },
  }));
  const patchLink = (idx, patch) => setConfig((prev) => ({
    ...prev,
    links: prev.links.map((l, i) => (i === idx ? { ...l, ...patch } : l)),
  }));
  const patchLinkLabel = (idx, value) => {
    const link = config.links[idx];
    patchLink(idx, { label: { ...(link.label || {}), [lang]: value } });
  };
  const move = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= config.links.length) return;
    setConfig((prev) => {
      const list = [...(prev.links || [])];
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, links: list };
    });
  };
  const remove = (idx) => {
    if (!window.confirm(t('admin.appDownloadDeleteAsk'))) return;
    setConfig((prev) => ({ ...prev, links: prev.links.filter((_, i) => i !== idx) }));
  };
  const add = () => setConfig((prev) => ({ ...prev, links: [...(prev.links || []), blankLink()] }));

  const uploadQr = async (idx, file) => {
    if (!file) return;
    setUploading(idx);
    try {
      const dataUrl = await readAsDataURL(file);
      const result = await adminApi.uploadImage(dataUrl);
      patchLink(idx, { qr: result.url });
      notify(t('common.save'));
    } catch (e) {
      notify(e.message);
    } finally {
      setUploading(-1);
    }
  };

  const save = async () => {
    try {
      await adminApi.saveAppDownload(config);
      notify(t('admin.appDownloadSaved'));
    } catch (e) {
      notify(e.message);
    }
  };

  return (
    <div className="admin-content banner-manage app-download-manage">
      <div className="menu-toolbar">
        <div>
          <h2>{t('admin.tabAppDownload')}</h2>
          <p>{t('admin.appDownloadSub')}</p>
        </div>
        <div className="menu-toolbar-actions">
          <div className="lang-switch" role="group" aria-label="Language">
            {locales.map((l) => (
              <button key={l.id} type="button" className={`lang-chip${lang === l.id ? ' active' : ''}`} onClick={() => setLang(l.id)}>{l.short}</button>
            ))}
          </div>
          <button className="btn btn-primary btn-sm" onClick={save}><Check size={14} /> {t('common.save')}</button>
        </div>
      </div>

      <div className="panel banner-settings">
        <label className="banner-toggle">
          <input type="checkbox" checked={config.enabled !== false} onChange={(e) => patchConfig({ enabled: e.target.checked })} />
          {t('admin.appDownloadEnabled')}
        </label>
      </div>

      <div className="panel app-download-text-panel">
        <h3>{t('admin.appDownloadTexts')} · {locales.find((l) => l.id === lang)?.short}</h3>
        <div className="form-row">
          <div className="form-group"><label>{t('admin.appDownloadEyebrow')}</label><input className="input" value={config.eyebrow?.[lang] || ''} onChange={(e) => patchText('eyebrow', e.target.value)} /></div>
          <div className="form-group"><label>{t('admin.appDownloadTitle')}</label><input className="input" value={config.title?.[lang] || ''} onChange={(e) => patchText('title', e.target.value)} /></div>
        </div>
        <div className="form-group"><label>{t('admin.appDownloadSubtitle')}</label><input className="input" value={config.subtitle?.[lang] || ''} onChange={(e) => patchText('subtitle', e.target.value)} /></div>
        <div className="form-group"><label>{t('admin.appDownloadNote')}</label><input className="input" value={config.note?.[lang] || ''} onChange={(e) => patchText('note', e.target.value)} /></div>
      </div>

      <div className="banner-slides">
        {(config.links || []).map((link, idx) => (
          <div className="panel banner-slide" key={link.id}>
            <div className="banner-slide-head">
              <span className="menu-item-idx"><Smartphone size={14} /></span>
              <code className="menu-item-id">{link.id}</code>
              <label className="menu-visible">
                <input type="checkbox" checked={link.visible !== false} onChange={(e) => patchLink(idx, { visible: e.target.checked })} />
                {t('admin.appDownloadVisible')}
              </label>
              <span className="menu-item-spacer" />
              <button className="icon-btn" type="button" title={t('menuUp')} onClick={() => move(idx, -1)}><ArrowUp size={14} /></button>
              <button className="icon-btn" type="button" title={t('menuDown')} onClick={() => move(idx, 1)}><ArrowDown size={14} /></button>
              <button className="icon-btn danger" type="button" title={t('common.delete')} onClick={() => remove(idx)}><Trash2 size={14} /></button>
            </div>

            <div className="banner-slide-body">
              <div className="banner-slide-media">
                <div className="app-download-qr-preview">
                  {link.qr ? <img src={link.qr} alt="QR" /> : <div className="banner-preview-empty">{t('admin.appDownloadNoQr')}</div>}
                </div>
                <label className="menu-field">
                  <span>{t('admin.appDownloadQr')}</span>
                  <input value={link.qr || ''} onChange={(e) => patchLink(idx, { qr: e.target.value })} placeholder="/uploads/qr.png" />
                </label>
                <label className="btn btn-ghost btn-sm banner-upload">
                  <ImageIcon size={14} /> {uploading === idx ? t('admin.bannerUploading') : t('admin.appDownloadUploadQr')}
                  <input type="file" accept="image/*" onChange={(e) => { uploadQr(idx, e.target.files?.[0]); e.target.value = ''; }} />
                </label>
              </div>

              <div className="banner-slide-fields">
                <label className="menu-field">
                  <span>{t('admin.appDownloadPlatform')}</span>
                  <select value={link.platform || 'other'} onChange={(e) => patchLink(idx, { platform: e.target.value })}>
                    {PLATFORMS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </label>
                <label className="menu-lang">
                  <span>{t('admin.appDownloadLabel')} · {locales.find((l) => l.id === lang)?.short}</span>
                  <input value={link.label?.[lang] || ''} onChange={(e) => patchLinkLabel(idx, e.target.value)} />
                </label>
                <label className="menu-lang">
                  <span>{t('admin.appDownloadUrl')}</span>
                  <input value={link.url || ''} onChange={(e) => patchLink(idx, { url: e.target.value })} placeholder="https://apps.apple.com/... 或 https://..." />
                </label>
              </div>
            </div>
          </div>
        ))}
      </div>

      <button className="btn btn-ghost btn-sm" onClick={add}><Plus size={14} /> {t('admin.appDownloadAdd')}</button>
      <div className="menu-save-bar"><button className="btn btn-primary" onClick={save}><Check size={15} /> {t('common.save')}</button></div>
    </div>
  );
}
