import { Gift, Sparkles } from 'lucide-react';

// 活动海报：有自定义图片时显示图片，否则渲染带节日装饰的文字海报
export default function EventPoster({ event, locale, lx, compact = false }) {
  const poster = typeof event.poster === 'string' ? event.poster.trim() : '';
  if (poster) {
    return <div className={`event-poster-image${compact ? ' compact' : ''}`}>
      <img src={poster} alt={lx(event.title, '')} />
    </div>;
  }

  const eyebrow = lx(event.eyebrow, 'ROYAL GARDEN');
  const title = lx(event.title, '');
  const dateText = lx(event.dateText, '');
  const ended = event.status === 'ended';

  return (
    <div className={`event-poster-art${compact ? ' compact' : ''}${ended ? ' ended' : ''}`}>
      <div className="epa-frame">
        <div className="epa-top-deco"><span /><span /><span /><span /><span /><span /><span /></div>
        <div className="epa-body">
          <div className="epa-side left"><Gift size={compact ? 14 : 18} /></div>
          <div className="epa-side right"><Sparkles size={compact ? 14 : 18} /></div>
          <div className="epa-eyebrow">{eyebrow}</div>
          <div className="epa-brand">ROYAL<br />GARDEN</div>
          <div className="epa-title">{title}</div>
          <div className="epa-date">{dateText}</div>
          <div className="epa-note">{ended ? '— COMPLETED —' : '· JOIN US ·'}</div>
        </div>
        <div className="epa-bottom-deco"><span /><span /><span /><span /><span /><span /></div>
      </div>
    </div>
  );
}
