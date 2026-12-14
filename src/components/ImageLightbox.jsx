import { useEffect, useRef } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../i18n.jsx';
import ImageWatermark from './ImageWatermark.jsx';

// 陪玩师相册大图灯箱：点击轮播图后全屏查看，支持左右切换、键盘与触摸滑动
export default function ImageLightbox({ images = [], index = 0, name = '', onIndexChange, onClose }) {
  const { t } = useI18n();
  const total = images.length;
  const cur = Math.min(index, total - 1);
  // 触摸起始位置放在灯箱内，避免与轮播自身状态混淆
  const startX = useRef(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && total > 1) onIndexChange((cur - 1 + total) % total);
      if (e.key === 'ArrowRight' && total > 1) onIndexChange((cur + 1) % total);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [cur, total, onClose, onIndexChange]);

  if (!total) return null;

  const prev = (e) => {
    e?.stopPropagation();
    if (total > 1) onIndexChange((cur - 1 + total) % total);
  };
  const next = (e) => {
    e?.stopPropagation();
    if (total > 1) onIndexChange((cur + 1) % total);
  };
  const onTouchStart = (e) => { startX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (startX.current == null) return;
    const dx = e.changedTouches[0].clientX - startX.current;
    if (Math.abs(dx) > 45) (dx < 0 ? next() : prev());
    startX.current = null;
  };

  return (
    <div
      className="lb-mask"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('common.zoom')}
    >
      <button type="button" className="lb-close" onClick={onClose} aria-label={t('common.close')}>
        <X />
      </button>

      <div className="lb-content" onClick={(e) => e.stopPropagation()}>
        <div className="lb-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <div className="lb-bg" style={{ backgroundImage: `url("${images[cur]}")` }} aria-hidden="true" />
          <img className="lb-img" src={images[cur]} alt={`${name} ${cur + 1}`} draggable={false} />
          <ImageWatermark />
          {total > 1 && (
            <>
              <button type="button" className="lb-arrow lb-prev" onClick={prev} aria-label={t('common.prev')}><ChevronLeft /></button>
              <button type="button" className="lb-arrow lb-next" onClick={next} aria-label={t('common.next')}><ChevronRight /></button>
            </>
          )}
        </div>
        {total > 1 && <span className="lb-count">{cur + 1} / {total}</span>}
      </div>
    </div>
  );
}
