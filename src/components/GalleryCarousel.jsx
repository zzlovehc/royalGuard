import { useState, useRef } from 'react';
import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import { useI18n } from '../i18n.jsx';
import { imageSettingAt } from '../imageDisplay.js';
import ImageWatermark from './ImageWatermark.jsx';
import ImageLightbox from './ImageLightbox.jsx';

// 陪玩师相册轮播：按实际上传张数展示，支持左右按钮、圆点、触摸滑动
// 每张图片可按后台配置选择「裁剪焦点」或「完整显示」
export default function GalleryCarousel({ images = [], settings = [], name = '' }) {
  const { t } = useI18n();
  const slides = images.filter(Boolean);
  const [index, setIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchX = useRef(null);
  const swiped = useRef(false);

  if (!slides.length) {
    return <div className="gcar-empty">{t('admin.pfNoImages')}</div>;
  }

  const cur = Math.min(index, slides.length - 1);
  const setting = imageSettingAt(settings, cur);
  const isContain = setting.fit === 'contain';
  const imgStyle = { objectPosition: `${setting.x}% ${setting.y}%` };
  const prev = () => setIndex((i) => (i - 1 + slides.length) % slides.length);
  const next = () => setIndex((i) => (i + 1) % slides.length);
  const go = (i) => setIndex(i);

  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 40) {
      swiped.current = true;
      (dx < 0 ? next : prev)();
      setTimeout(() => { swiped.current = false; }, 400);
    }
    touchX.current = null;
  };
  const openLightbox = () => {
    if (swiped.current) return;
    setLightboxOpen(true);
  };

  return (
    <div className="gcar">
      <div
        className={`gcar-stage${isContain ? ' is-contain' : ''}`}
        onClick={openLightbox}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="button"
        tabIndex={0}
        aria-label={t('common.zoom')}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(); } }}
      >
        {isContain && <div className="gcar-fit-bg" style={{ backgroundImage: `url("${slides[cur]}")` }} aria-hidden="true" />}
        <img className={`gcar-img${isContain ? ' is-contain' : ''}`} src={slides[cur]} alt={`${name} ${cur + 1}`} style={imgStyle} />
        <ImageWatermark />
        <span className="gcar-zoom-hint"><Maximize2 size={12} /> {t('common.zoom')}</span>
        {slides.length > 1 && (
          <>
            <button className="gcar-arrow gcar-prev" onClick={(e) => { e.stopPropagation(); prev(); }} aria-label={t('common.prev')}><ChevronLeft /></button>
            <button className="gcar-arrow gcar-next" onClick={(e) => { e.stopPropagation(); next(); }} aria-label={t('common.next')}><ChevronRight /></button>
            <span className="gcar-count">{cur + 1} / {slides.length}</span>
          </>
        )}
      </div>
      {slides.length > 1 && (
        <div className="gcar-dots">
          {slides.map((_, i) => (
            <button key={i} className={i === cur ? 'active' : ''} onClick={() => go(i)} aria-label={`${i + 1}`} />
          ))}
        </div>
      )}
      {lightboxOpen && (
        <ImageLightbox
          images={slides}
          index={cur}
          name={name}
          onIndexChange={go}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
}
