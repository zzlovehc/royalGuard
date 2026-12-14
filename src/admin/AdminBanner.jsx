import { useEffect, useState } from 'react';
import { Check, Plus, Trash2, ArrowUp, ArrowDown, Image as ImageIcon } from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n, locales } from '../i18n.jsx';

const readAsDataURL = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

const blankSlide = () => ({
  id: `banner-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  visible: true,
  placeId: '',
  imageUrl: '',
  imageSettings: { fit: 'cover', x: 50, y: 50 },
  eyebrow: { zh: 'ROYAL GARDEN', ko: 'ROYAL GARDEN', ja: 'ROYAL GARDEN' },
  title: { zh: '', ko: '', ja: '' },
  subtitle: { zh: '', ko: '', ja: '' },
  ctaText: { zh: '', ko: '', ja: '' },
  ctaLink: '/places',
});

export default function AdminBanner({ notify }) {
  const { t } = useI18n();
  const [banner, setBanner] = useState(null);
  const [places, setPlaces] = useState([]);
  const [lang, setLang] = useState('zh');
  const [uploading, setUploading] = useState(-1);

  useEffect(() => {
    Promise.all([adminApi.banner(), adminApi.overview()])
      .then(([config, overview]) => {
        setBanner(config);
        setPlaces(overview.places || []);
      })
      .catch((e) => notify(e.message));
  }, []);

  if (!banner) return <div className="empty-state">{t('common.loading')}</div>;

  const patchBanner = (patch) => setBanner((prev) => ({ ...prev, ...patch }));
  const patchSlide = (idx, patch) => setBanner((prev) => ({
    ...prev,
    slides: prev.slides.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
  }));
  const patchSlideLang = (idx, field, value) => {
    const slide = banner.slides[idx];
    patchSlide(idx, { [field]: { ...(slide[field] || {}), [lang]: value } });
  };
  const patchSetting = (idx, patch) => {
    const slide = banner.slides[idx];
    patchSlide(idx, {
      imageSettings: { fit: 'cover', x: 50, y: 50, ...(slide.imageSettings || {}), ...patch },
    });
  };
  const move = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= banner.slides.length) return;
    setBanner((prev) => {
      const list = [...prev.slides];
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, slides: list };
    });
  };
  const remove = (idx) => {
    if (!window.confirm(t('admin.bannerDeleteAsk'))) return;
    setBanner((prev) => ({ ...prev, slides: prev.slides.filter((_, i) => i !== idx) }));
  };
  const add = () => setBanner((prev) => ({ ...prev, slides: [...prev.slides, blankSlide()] }));

  const upload = async (idx, file) => {
    if (!file) return;
    setUploading(idx);
    try {
      const dataUrl = await readAsDataURL(file);
      const result = await adminApi.uploadImage(dataUrl);
      patchSlide(idx, { imageUrl: result.url, placeId: '' });
      notify(t('common.save'));
    } catch (e) {
      notify(e.message);
    } finally {
      setUploading(-1);
    }
  };

  const save = async () => {
    try {
      await adminApi.saveBanner(banner);
      notify(t('admin.bannerSaved'));
    } catch (e) {
      notify(e.message);
    }
  };

  return (
    <div className="admin-content banner-manage">
      <div className="menu-toolbar">
        <div>
          <h2>{t('admin.tabBanner')}</h2>
          <p>{t('admin.bannerSub')}</p>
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
          <input type="checkbox" checked={banner.enabled !== false} onChange={(e) => patchBanner({ enabled: e.target.checked })} />
          {t('admin.bannerEnabled')}
        </label>
        <label className="banner-interval">
          <span>{t('admin.bannerInterval')}</span>
          <input className="input" type="number" min="1500" max="20000" step="500" value={banner.interval || 4500} onChange={(e) => patchBanner({ interval: Number(e.target.value) || 4500 })} />
        </label>
      </div>

      <div className="banner-slides">
        {banner.slides.map((slide, idx) => {
          const linkedPlace = places.find((p) => p.id === slide.placeId);
          const previewSrc = slide.imageUrl || linkedPlace?.images?.[0] || '';
          const setting = { fit: 'cover', x: 50, y: 50, ...(slide.imageSettings || {}) };
          return (
            <div className="panel banner-slide" key={slide.id}>
              <div className="banner-slide-head">
                <span className="menu-item-idx">{idx + 1}</span>
                <code className="menu-item-id">{slide.id}</code>
                <label className="menu-visible">
                  <input type="checkbox" checked={slide.visible !== false} onChange={(e) => patchSlide(idx, { visible: e.target.checked })} />
                  {t('admin.bannerVisible')}
                </label>
                <span className="menu-item-spacer" />
                <button className="icon-btn" type="button" title={t('menuUp')} onClick={() => move(idx, -1)}><ArrowUp size={14} /></button>
                <button className="icon-btn" type="button" title={t('menuDown')} onClick={() => move(idx, 1)}><ArrowDown size={14} /></button>
                <button className="icon-btn danger" type="button" title={t('common.delete')} onClick={() => remove(idx)}><Trash2 size={14} /></button>
              </div>

              <div className="banner-slide-body">
                <div className="banner-slide-media">
                  <div className="banner-preview">
                    {previewSrc ? (
                      <img
                        src={previewSrc}
                        alt=""
                        style={{
                          objectFit: setting.fit,
                          objectPosition: `${setting.x}% ${setting.y}%`,
                        }}
                      />
                    ) : (
                      <div className="banner-preview-empty">{t('admin.bannerNoImage')}</div>
                    )}
                  </div>
                  <label className="menu-field">
                    <span>{t('admin.bannerPlace')}</span>
                    <select
                      value={slide.placeId || ''}
                      onChange={(e) => patchSlide(idx, { placeId: e.target.value, imageUrl: e.target.value ? '' : slide.imageUrl })}
                    >
                      <option value="">—</option>
                      {places.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.id})</option>)}
                    </select>
                  </label>
                  <label className="menu-field">
                    <span>{t('admin.bannerImageUrl')}</span>
                    <input
                      value={slide.imageUrl || ''}
                      onChange={(e) => patchSlide(idx, { imageUrl: e.target.value, placeId: e.target.value ? '' : slide.placeId })}
                      placeholder="/uploads/banner.jpg"
                    />
                  </label>
                  <label className="btn btn-ghost btn-sm banner-upload">
                    <ImageIcon size={14} /> {uploading === idx ? t('admin.bannerUploading') : t('admin.bannerUpload')}
                    <input type="file" accept="image/*" onChange={(e) => { upload(idx, e.target.files?.[0]); e.target.value = ''; }} />
                  </label>
                  <div className="banner-fit-row">
                    <label className="menu-field">
                      <span>{t('admin.bannerFit')}</span>
                      <select value={setting.fit} onChange={(e) => patchSetting(idx, { fit: e.target.value })}>
                        <option value="cover">{t('admin.bannerFitCover')}</option>
                        <option value="contain">{t('admin.bannerFitContain')}</option>
                      </select>
                    </label>
                    <label className="menu-field">
                      <span>{t('admin.bannerFocusX')} · {setting.x}%</span>
                      <input type="range" min="0" max="100" value={setting.x} onChange={(e) => patchSetting(idx, { x: Number(e.target.value) })} />
                    </label>
                    <label className="menu-field">
                      <span>{t('admin.bannerFocusY')} · {setting.y}%</span>
                      <input type="range" min="0" max="100" value={setting.y} onChange={(e) => patchSetting(idx, { y: Number(e.target.value) })} />
                    </label>
                  </div>
                </div>

                <div className="banner-slide-fields">
                  <div className="menu-field">
                    <span>{t('admin.bannerLang')} · {locales.find((l) => l.id === lang)?.short}</span>
                  </div>
                  {[
                    ['eyebrow', 'bannerEyebrow'],
                    ['title', 'bannerTitle'],
                    ['subtitle', 'bannerSubtitle'],
                    ['ctaText', 'bannerCtaText'],
                  ].map(([field, key]) => (
                    <label className="menu-lang" key={field}>
                      <span>{t(`admin.${key}`)}</span>
                      <input value={slide[field]?.[lang] || ''} onChange={(e) => patchSlideLang(idx, field, e.target.value)} />
                    </label>
                  ))}
                  <label className="menu-lang">
                    <span>{t('admin.bannerCtaLink')}</span>
                    <input value={slide.ctaLink || ''} onChange={(e) => patchSlide(idx, { ctaLink: e.target.value })} placeholder="/places 或 https://..." />
                  </label>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <button className="btn btn-ghost btn-sm" onClick={add}><Plus size={14} /> {t('admin.bannerAdd')}</button>
      <div className="menu-save-bar"><button className="btn btn-primary" onClick={save}><Check size={15} /> {t('common.save')}</button></div>
    </div>
  );
}
