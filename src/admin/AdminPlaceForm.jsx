import { useEffect, useRef, useState } from 'react';
import { X, Plus, Trash2, Image as ImageIcon, UploadCloud, ArrowLeft, ArrowRight, Star, Crop, RotateCcw } from 'lucide-react';
import { useI18n } from '../i18n.jsx';
import { adminApi } from '../adminApi.js';
import { imageSettingAt } from '../imageDisplay.js';
import { KOREA_REGIONS } from '../regions.js';

const CATEGORIES = ['lol', 'king', 'pubg', 'genshin', 'valorant', 'overwatch'];
const DISTRICTS = ['kr', 'cn', 'asia', 'global'];

const defaultPackage = () => ({ id: '', name: '', price: '', prices: {}, duration: '', capacity: '', includesText: '', note: '' });
// 把多币种价格对象转成 draft 里的字符串映射，便于输入
const pricesToDraft = (prices) => (prices && typeof prices === 'object' ? prices : {});

export function emptyPlaceDraft() {
  return {
    name: '', nameKo: '', category: 'lol', district: 'kr', region: '韩国--首尔', address: '', summary: '',
    hours: '', rating: '5', reviewCount: '0', priceFrom: '', priceFromPrices: {},
    tags: [], features: [], description: [], notices: [], images: [], imageSettings: [], badges: [],
    packages: [defaultPackage()],
    lateNight: false, featured: false, status: 'active',
  };
}

function toDraft(place) {
  if (!place) return emptyPlaceDraft();
  const list = (v) => (Array.isArray(v) ? [...v] : []);
  return {
    id: place.id || '',
    name: place.name || '',
    nameKo: place.nameKo || '',
    category: place.category || 'lol',
    district: place.district || 'kr',
    region: place.region || '韩国--首尔',
    address: place.address || '',
    summary: place.summary || '',
    hours: place.hours || '',
    rating: String(place.rating ?? 5),
    reviewCount: String(place.reviewCount ?? 0),
    priceFrom: String(place.priceFrom ?? ''),
    priceFromPrices: pricesToDraft(place.priceFromPrices),
    tags: list(place.tags),
    features: list(place.features),
    description: list(place.description),
    notices: list(place.notices),
    images: list(place.images),
    imageSettings: list(place.imageSettings),
    badges: list(place.badges),
    packages: (place.packages || []).map((p) => ({
      id: p.id || '', name: p.name || '', price: String(p.price ?? ''),
      prices: pricesToDraft(p.prices),
      duration: p.duration || '', capacity: p.capacity || '',
      includesText: (p.includes || []).join(', '), note: p.note || '',
    })),
    lateNight: Boolean(place.lateNight),
    featured: Boolean(place.featured),
    status: place.status || 'active',
  };
}

function ListEditor({ label, hint, value, onChange, placeholder, multiline = false }) {
  const { t } = useI18n();
  const update = (index, next) => onChange(value.map((item, i) => (i === index ? next : item)));
  return (
    <div className="pf-list-editor">
      <label className="pf-label">{label}{hint && <small>{hint}</small>}</label>
      {value.length === 0 && <p className="pf-list-empty">{t('admin.pfEmptyItem')}</p>}
      {value.map((item, index) => (
        <div className="pf-list-row" key={index}>
          {multiline
            ? <textarea className="textarea" rows={2} value={item} onChange={(e) => update(index, e.target.value)} placeholder={placeholder} />
            : <input className="input" value={item} onChange={(e) => update(index, e.target.value)} placeholder={placeholder} />}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(value.filter((_, i) => i !== index))} title={t('common.delete')}><Trash2 size={13} /></button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([...value, ''])}><Plus size={13} /> {t('admin.pfAddItem')}</button>
    </div>
  );
}

// 单张图片的显示区域调整：拖动焦点 / 切换为完整显示，实时预览详情大图与卡片两种比例
function ImageAdjustModal({ url, setting, onSave, onClose }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(() => imageSettingAt([setting]));
  const dragRef = useRef(null);
  const isContain = draft.fit === 'contain';
  const clamp = (v) => Math.min(100, Math.max(0, Math.round(v)));
  const update = (patch) => setDraft((prev) => ({ ...prev, ...patch }));

  const startDrag = (event) => {
    if (isContain) return;
    const stage = event.currentTarget;
    const img = stage.querySelector('.pf-adjust-img');
    if (!img?.naturalWidth || !img?.naturalHeight) return;
    const rect = stage.getBoundingClientRect();
    const scale = Math.max(rect.width / img.naturalWidth, rect.height / img.naturalHeight);
    dragRef.current = {
      stage,
      startX: event.clientX,
      startY: event.clientY,
      x: draft.x,
      y: draft.y,
      overflowX: Math.max(0, img.naturalWidth * scale - rect.width),
      overflowY: Math.max(0, img.naturalHeight * scale - rect.height),
    };
    stage.setPointerCapture?.(event.pointerId);
  };
  const moveDrag = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const nextX = drag.overflowX > 0 ? drag.x - (dx / drag.overflowX) * 100 : drag.x;
    const nextY = drag.overflowY > 0 ? drag.y - (dy / drag.overflowY) * 100 : drag.y;
    setDraft((prev) => ({ ...prev, fit: 'cover', x: clamp(nextX), y: clamp(nextY) }));
  };
  const endDrag = (event) => {
    dragRef.current?.stage?.releasePointerCapture?.(event.pointerId);
    dragRef.current = null;
  };

  const renderPreview = (ratio, label, key) => (
    <div className="pf-adjust-preview" key={key}>
      <span className="pf-adjust-label">{label}</span>
      <div
        className={`pf-adjust-stage${isContain ? ' is-contain' : ''}`}
        style={{ aspectRatio: ratio }}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {isContain && <div className="pf-adjust-bg" style={{ backgroundImage: `url("${url}")` }} aria-hidden="true" />}
        <img
          className="pf-adjust-img"
          src={url}
          alt=""
          draggable={false}
          style={{ objectPosition: `${draft.x}% ${draft.y}%` }}
        />
      </div>
    </div>
  );

  return (
    <div className="modal-mask pf-adjust-mask" onClick={onClose}>
      <div className="modal pf-adjust-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pf-head">
          <div>
            <h3>{t('admin.pfImageAdjust')}</h3>
            <p>{t('admin.pfAdjustHint')}</p>
          </div>
          <button type="button" className="sp-icon-btn" onClick={onClose} aria-label={t('common.close')}><X /></button>
        </div>
        <div className="pf-adjust-body">
          <div className="pf-adjust-mode">
            <span className="pf-label">{t('admin.pfAdjustMode')}</span>
            <div className="pf-adjust-mode-btns">
              <button type="button" className={!isContain ? 'active' : ''} onClick={() => update({ fit: 'cover' })}>{t('admin.pfAdjustCover')}</button>
              <button type="button" className={isContain ? 'active' : ''} onClick={() => update({ fit: 'contain' })}>{t('admin.pfAdjustContain')}</button>
            </div>
          </div>
          <div className="pf-adjust-previews">
            {renderPreview('3 / 4', t('admin.pfAdjustDetail'), 'detail')}
            {renderPreview('3 / 4', t('admin.pfAdjustCard'), 'card')}
          </div>
          <div className="pf-adjust-sliders">
            <label>
              <span>{t('admin.pfAdjustHorizontal')}</span>
              <input type="range" min="0" max="100" value={draft.x} disabled={isContain} onChange={(e) => update({ fit: 'cover', x: Number(e.target.value) })} />
              <small>{draft.x}%</small>
            </label>
            <label>
              <span>{t('admin.pfAdjustVertical')}</span>
              <input type="range" min="0" max="100" value={draft.y} disabled={isContain} onChange={(e) => update({ fit: 'cover', y: Number(e.target.value) })} />
              <small>{draft.y}%</small>
            </label>
          </div>
          {!isContain && <p className="pf-adjust-tip">{t('admin.pfAdjustDragTip')}</p>}
        </div>
        <div className="pf-foot">
          <button type="button" className="btn btn-ghost" onClick={() => setDraft({ fit: 'cover', x: 50, y: 50 })}><RotateCcw size={13} /> {t('admin.pfAdjustReset')}</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button type="button" className="btn btn-primary" onClick={() => onSave(draft)}>{t('common.save')}</button>
        </div>
      </div>
    </div>
  );
}

function ImageUploader({ value, settings, onChange, onSettingsChange }) {
  const { t } = useI18n();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [editingIndex, setEditingIndex] = useState(null);
  const inputRef = useRef(null);
  const allSettings = value.map((_, i) => imageSettingAt(settings, i));

  const uploadFiles = async (files) => {
    const picked = Array.from(files || []).filter((f) => f.type.startsWith('image/'));
    if (!picked.length) return;
    setUploading(true);
    setError('');
    const added = [];
    try {
      for (const file of picked) {
        if (file.size > 8 * 1024 * 1024) throw new Error(t('admin.pfImageTooLarge'));
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error(t('admin.pfUploadFail')));
          reader.readAsDataURL(file);
        });
        const result = await adminApi.uploadImage(dataUrl);
        added.push(result.url);
      }
      onChange([...value, ...added]);
      onSettingsChange([...allSettings, ...added.map(() => ({ fit: 'cover', x: 50, y: 50 }))]);
    } catch (err) {
      setError(err.message || t('admin.pfUploadFail'));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const remove = (index) => {
    const url = value[index];
    onChange(value.filter((_, i) => i !== index));
    onSettingsChange(allSettings.filter((_, i) => i !== index));
    if (editingIndex === index) setEditingIndex(null);
    else if (editingIndex > index) setEditingIndex((i) => i - 1);
    if (url && url.startsWith('/uploads/')) adminApi.deleteImage(url).catch(() => {});
  };
  const move = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    const nextSettings = [...allSettings];
    [nextSettings[index], nextSettings[target]] = [nextSettings[target], nextSettings[index]];
    onChange(next);
    onSettingsChange(nextSettings);
    if (editingIndex === index) setEditingIndex(target);
    else if (editingIndex === target) setEditingIndex(index);
  };
  const saveSetting = (nextSetting) => {
    const next = [...allSettings];
    next[editingIndex] = nextSetting;
    onSettingsChange(next);
    setEditingIndex(null);
  };

  return (
    <div className="pf-uploader">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        hidden
        onChange={(e) => uploadFiles(e.target.files)}
      />
      <div className="pf-upload-grid">
        {value.map((url, index) => {
          const st = allSettings[index];
          const adjusted = st.fit !== 'cover' || st.x !== 50 || st.y !== 50;
          return (
            <div className={`pf-upload-item${st.fit === 'contain' ? ' is-contain' : ''}`} key={`${url}-${index}`}>
              {st.fit === 'contain' && <div className="pf-upload-bg" style={{ backgroundImage: `url("${url}")` }} aria-hidden="true" />}
              <img src={url} alt={`${t('admin.pfImages')} ${index + 1}`} style={{ objectPosition: `${st.x}% ${st.y}%` }} />
              {index === 0 && <span className="pf-cover-tag"><Star size={11} /> {t('admin.pfCover')}</span>}
              {adjusted && <span className="pf-adjusted-tag">{st.fit === 'contain' ? t('admin.pfAdjustFull') : t('admin.pfAdjusted')}</span>}
              <div className="pf-upload-ops">
                <button type="button" onClick={() => setEditingIndex(index)} title={t('admin.pfImageAdjust')}><Crop size={13} /></button>
                <button type="button" onClick={() => move(index, -1)} disabled={index === 0} title={t('admin.pfMoveLeft')}><ArrowLeft size={13} /></button>
                <button type="button" onClick={() => move(index, 1)} disabled={index === value.length - 1} title={t('admin.pfMoveRight')}><ArrowRight size={13} /></button>
                <button type="button" onClick={() => remove(index)} title={t('common.delete')}><Trash2 size={13} /></button>
              </div>
            </div>
          );
        })}
        <button type="button" className="pf-upload-add" onClick={() => inputRef.current?.click()} disabled={uploading}>
          <UploadCloud size={22} />
          <span>{uploading ? t('admin.pfUploading') : t('admin.pfUpload')}</span>
        </button>
      </div>
      {error && <p className="pf-error">{error}</p>}
      <p className="pf-section-desc">{t('admin.pfGalleryHint')}</p>
      {editingIndex !== null && value[editingIndex] && (
        <ImageAdjustModal
          url={value[editingIndex]}
          setting={allSettings[editingIndex]}
          onSave={saveSetting}
          onClose={() => setEditingIndex(null)}
        />
      )}
    </div>
  );
}

export default function AdminPlaceForm({ place, onSave, onClose }) {
  const { t, lx } = useI18n();
  const [draft, setDraft] = useState(() => toDraft(place));
  const [error, setError] = useState('');
  const [badgeOptions, setBadgeOptions] = useState([]);
  const [currencies, setCurrencies] = useState([]);

  useEffect(() => {
    adminApi.badges().then((list) => setBadgeOptions(list.filter((b) => b.visible !== false))).catch(() => {});
    adminApi.currency().then((cfg) => setCurrencies((cfg?.currencies || []).filter((c) => c.visible !== false))).catch(() => {});
  }, []);

  const toggleBadge = (id) => setDraft((prev) => ({
    ...prev,
    badges: prev.badges.includes(id) ? prev.badges.filter((x) => x !== id) : [...prev.badges, id],
  }));
  const set = (key, value) => setDraft((prev) => ({ ...prev, [key]: value }));
  const setPackage = (index, key, value) => setDraft((prev) => ({
    ...prev,
    packages: prev.packages.map((p, i) => (i === index ? { ...p, [key]: value } : p)),
  }));
  const setPrice = (key, code, value) => setDraft((prev) => ({
    ...prev,
    [key]: { ...(prev[key] || {}), [code]: value },
  }));
  const setPackagePrice = (index, code, value) => setDraft((prev) => ({
    ...prev,
    packages: prev.packages.map((p, i) => (i === index
      ? { ...p, prices: { ...(p.prices || {}), [code]: value } }
      : p)),
  }));
  const addPackage = () => setDraft((prev) => ({ ...prev, packages: [...prev.packages, defaultPackage()] }));
  const removePackage = (index) => setDraft((prev) => ({
    ...prev, packages: prev.packages.filter((_, i) => i !== index),
  }));

  const submit = (event) => {
    event.preventDefault();
    if (!draft.name.trim()) { setError(t('admin.pfNameRequired')); return; }
    setError('');
    onSave({
      ...draft,
      rating: Number(draft.rating) || 0,
      reviewCount: Number(draft.reviewCount) || 0,
      priceFrom: Number(draft.priceFrom) || 0,
      priceFromPrices: draft.priceFromPrices,
      packages: draft.packages
        .filter((p) => p.name.trim())
        .map((p, i) => ({
          id: p.id.trim() || `p${i + 1}`,
          name: p.name.trim(),
          price: Number(p.price) || 0,
          prices: p.prices || {},
          duration: p.duration.trim(),
          capacity: p.capacity.trim(),
          includes: p.includesText,
          note: p.note.trim(),
        })),
    });
  };

  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="modal modal-wide pf-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pf-head">
          <div>
            <h3>{place ? t('admin.pfEditTitle') : t('admin.addPlace')}</h3>
            <p>{t('admin.pfSub')}</p>
          </div>
          <button className="sp-icon-btn" onClick={onClose} aria-label={t('common.close')}><X /></button>
        </div>
        <form onSubmit={submit}>
          <div className="pf-body">
            <section className="pf-section">
              <h4>{t('admin.pfSectionBasic')}</h4>
              <div className="form-row">
                <div className="form-group"><label>{t('admin.fName')}</label><input className="input" value={draft.name} onChange={(e) => set('name', e.target.value)} required /></div>
                <div className="form-group"><label>{t('admin.fNameKo')}</label><input className="input" value={draft.nameKo} onChange={(e) => set('nameKo', e.target.value)} /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>{t('admin.fCategory')}</label>
                  <select className="select-input wide" value={draft.category} onChange={(e) => set('category', e.target.value)}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{t(`category.${c}`)}</option>)}
                  </select>
                </div>
                <div className="form-group"><label>{t('admin.fDistrict')}</label>
                  <select className="select-input wide" value={draft.district} onChange={(e) => set('district', e.target.value)}>
                    {DISTRICTS.map((d) => <option key={d} value={d}>{t(`district.${d}`)}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>{t('admin.fRegion')}</label>
                  <select className="select-input wide" value={draft.region} onChange={(e) => set('region', e.target.value)}>
                    {KOREA_REGIONS.map((r) => <option key={r.value} value={r.value}>{lx(r.label, r.label.zh)}</option>)}
                  </select>
                  <small>{t('admin.fRegionHint')}</small>
                </div>
                <div className="form-group"><label>{t('admin.fAddress')}</label><input className="input" value={draft.address} onChange={(e) => set('address', e.target.value)} placeholder={t('admin.pfAddressPlaceholder')} /></div>
              </div>
              <div className="form-group"><label>{t('admin.fSummary')}</label><textarea className="textarea" rows={2} value={draft.summary} onChange={(e) => set('summary', e.target.value)} /></div>
              <div className="form-row">
                <div className="form-group"><label>{t('admin.fHours')}</label><input className="input" value={draft.hours} onChange={(e) => set('hours', e.target.value)} placeholder="12:00 - 24:00" /></div>
                <div className="form-group"><label>{t('admin.fPrice')}</label><input className="input" type="number" min="0" value={draft.priceFrom} onChange={(e) => set('priceFrom', e.target.value)} /><small>{t('admin.pfPriceHint')}</small></div>
              </div>
              {currencies.length > 1 && <div className="pf-multi-price">
                <label className="pf-label">{t('admin.pfMultiPriceHint')}</label>
                <div className="pf-multi-grid">
                  {currencies.map((c) => (
                    <label key={c.code} className="pf-multi-item">
                      <span className="pf-multi-code">{c.symbol} {c.code}</span>
                      <input className="input" type="number" min="0" step={c.decimals ? '0.01' : '1'} placeholder={t('admin.pfAutoRate')} value={draft.priceFromPrices?.[c.code] ?? ''} onChange={(e) => setPrice('priceFromPrices', c.code, e.target.value)} />
                    </label>
                  ))}
                </div>
              </div>}
              <div className="form-row">
                <div className="form-group"><label>{t('admin.thRating')}</label><input className="input" type="number" min="0" max="5" step="0.1" value={draft.rating} onChange={(e) => set('rating', e.target.value)} /></div>
                <div className="form-group"><label>{t('admin.pfReviewCount')}</label><input className="input" type="number" min="0" value={draft.reviewCount} onChange={(e) => set('reviewCount', e.target.value)} /></div>
              </div>
              <div className="pf-checks">
                <label><input type="checkbox" checked={draft.lateNight} onChange={(e) => set('lateNight', e.target.checked)} /> {t('admin.pfLateNight')}</label>
                <label><input type="checkbox" checked={draft.featured} onChange={(e) => set('featured', e.target.checked)} /> {t('admin.pfFeatured')}</label>
                <label><input type="checkbox" checked={draft.status === 'active'} onChange={(e) => set('status', e.target.checked ? 'active' : 'inactive')} /> {t('admin.onShelf')}</label>
              </div>
            </section>

            <section className="pf-section">
              <h4><ImageIcon size={15} style={{ display: 'inline', verticalAlign: -3, marginRight: 6 }} />{t('admin.pfSectionGallery')}</h4>
              <label className="pf-label">{t('admin.pfImages')}</label>
              <ImageUploader
                value={draft.images}
                settings={draft.imageSettings}
                onChange={(v) => set('images', v)}
                onSettingsChange={(v) => set('imageSettings', v)}
              />
            </section>

            <section className="pf-section">
              <h4>{t('admin.pfSectionTags')}</h4>
              <div className="pf-badge-picker">
                <label className="pf-label">{t('admin.pfCardBadges')}<small>{t('admin.pfCardBadgesHint')}</small></label>
                <div className="pf-badge-options">
                  {badgeOptions.length === 0 && <span className="pf-list-empty">{t('admin.pfNoBadges')}</span>}
                  {badgeOptions.map((b) => (
                    <label key={b.id} className={`pf-badge-option${draft.badges.includes(b.id) ? ' selected' : ''}`}>
                      <input type="checkbox" checked={draft.badges.includes(b.id)} onChange={() => toggleBadge(b.id)} />
                      <span className={`place-badge ${b.tone || 'hot'}`}>{lx(b.label, b.id)}</span>
                    </label>
                  ))}
                </div>
              </div>
              <ListEditor label={t('admin.pfTags')} value={draft.tags} onChange={(v) => set('tags', v)} placeholder={t('admin.pfTagPlaceholder')} />
              <ListEditor label={t('admin.pfFeatures')} value={draft.features} onChange={(v) => set('features', v)} placeholder={t('admin.pfFeaturePlaceholder')} />
            </section>

            <section className="pf-section">
              <h4>{t('admin.pfSectionIntro')}</h4>
              <ListEditor label={t('admin.pfDescription')} hint={t('admin.pfDescHint')} value={draft.description} onChange={(v) => set('description', v)} placeholder={t('admin.pfDescPlaceholder')} multiline />
            </section>

            <section className="pf-section">
              <h4>{t('admin.pfSectionPackages')}</h4>
              {draft.packages.length === 0 && <p className="pf-list-empty">{t('admin.pfNoPackage')}</p>}
              {draft.packages.map((p, index) => (
                <div className="pf-package" key={index}>
                  <div className="pf-package-top">
                    <strong>{t('admin.pfPackage')} {index + 1}</strong>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => removePackage(index)} title={t('common.delete')}><Trash2 size={13} /></button>
                  </div>
                  <div className="form-row">
                    <div className="form-group"><label>{t('admin.pfPkgName')}</label><input className="input" value={p.name} onChange={(e) => setPackage(index, 'name', e.target.value)} placeholder={t('admin.pfPkgNamePlaceholder')} /></div>
                    <div className="form-group"><label>{t('admin.fPrice')}</label><input className="input" type="number" min="0" value={p.price} onChange={(e) => setPackage(index, 'price', e.target.value)} /></div>
                  </div>
                  {currencies.length > 1 && <div className="pf-multi-price">
                    <label className="pf-label">{t('admin.pfMultiPriceHint')}</label>
                    <div className="pf-multi-grid">
                      {currencies.map((c) => (
                        <label key={c.code} className="pf-multi-item">
                          <span className="pf-multi-code">{c.symbol} {c.code}</span>
                          <input className="input" type="number" min="0" step={c.decimals ? '0.01' : '1'} placeholder={t('admin.pfAutoRate')} value={p.prices?.[c.code] ?? ''} onChange={(e) => setPackagePrice(index, c.code, e.target.value)} />
                        </label>
                      ))}
                    </div>
                  </div>}
                  <div className="form-row">
                    <div className="form-group"><label>{t('admin.pfPkgDuration')}</label><input className="input" value={p.duration} onChange={(e) => setPackage(index, 'duration', e.target.value)} placeholder="3 小时" /></div>
                    <div className="form-group"><label>{t('admin.pfPkgCapacity')}</label><input className="input" value={p.capacity} onChange={(e) => setPackage(index, 'capacity', e.target.value)} placeholder="1-2 人" /></div>
                  </div>
                  <div className="form-group"><label>{t('admin.pfPkgIncludes')}</label><input className="input" value={p.includesText} onChange={(e) => setPackage(index, 'includesText', e.target.value)} placeholder={t('admin.pfPkgIncludesPlaceholder')} /></div>
                  <div className="form-group"><label>{t('admin.pfPkgNote')}</label><input className="input" value={p.note} onChange={(e) => setPackage(index, 'note', e.target.value)} /></div>
                </div>
              ))}
              <button type="button" className="btn btn-ghost btn-sm" onClick={addPackage}><Plus size={13} /> {t('admin.pfAddPackage')}</button>
            </section>

            <section className="pf-section">
              <h4>{t('admin.pfSectionNotices')}</h4>
              <ListEditor label={t('admin.pfNotices')} value={draft.notices} onChange={(v) => set('notices', v)} placeholder={t('admin.pfNoticePlaceholder')} />
            </section>
          </div>

          <div className="pf-foot">
            {error && <span className="pf-error">{error}</span>}
            <button type="button" className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
            <button type="submit" className="btn btn-primary">{t('common.save')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
