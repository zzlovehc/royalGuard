import { Link } from 'react-router-dom';
import { Star, MapPin, Clock3 } from 'lucide-react';
import { useI18n } from '../i18n.jsx';
import { localizedPlace } from '../placeI18n.js';
import { useSite } from '../context/SiteContext.jsx';
import { useCurrency } from '../context/CurrencyContext.jsx';
import ImageWatermark from './ImageWatermark.jsx';
import { imageSettingAt } from '../imageDisplay.js';
import { regionLabel } from '../regions.js';

export default function PlaceCard({ place, badge }) {
  const { t, lx, locale } = useI18n();
  const { data } = useSite();
  const { format } = useCurrency();
  const p = localizedPlace(place, locale);
  const catCfg = data?.categories?.find((c) => c.id === p.category);

  // 角标优先取后台标签库 + 陪玩师勾选的 badges；无配置时降级到旧的 featured/lateNight 逻辑
  const badgeCfg = data?.placeBadges || [];
  const linked = (place.badges || [])
    .map((id) => badgeCfg.find((b) => b.id === id))
    .filter(Boolean);
  const fallbackBadges = [];
  if (badge && !linked.length) fallbackBadges.push({ id: 'hot', tone: 'hot', label: { zh: badge } });
  else if (!badge && p.lateNight && !linked.length) fallbackBadges.push({ id: 'late', tone: 'late', label: { zh: t('home.openLate') } });
  const shownBadges = linked.length ? linked : fallbackBadges;
  const coverSetting = imageSettingAt(place.imageSettings, 0);
  const coverStyle = { objectPosition: `${coverSetting.x}% ${coverSetting.y}%` };

  return (
    <Link to={`/places/${p.id}`} className="place-card">
      <div className={`place-thumb${coverSetting.fit === 'contain' ? ' is-contain' : ''}`}>
        {coverSetting.fit === 'contain' && <div className="place-thumb-bg" style={{ backgroundImage: `url("${p.images?.[0]}")` }} aria-hidden="true" />}
        <img src={p.images?.[0]} alt={`${p.name}`} loading="lazy" style={coverStyle} />
        <ImageWatermark />
        {shownBadges.length > 0 && <div className="place-badges">
          {shownBadges.map((b) => <span key={b.id} className={`place-badge ${b.tone || 'hot'}`}>{lx(b.label, b.id)}</span>)}
        </div>}
      </div>
      <div className="place-body">
        <div className="place-cat">{lx(catCfg?.label, t(`category.${p.category}`))} · {regionLabel(p.region, lx, locale) || p.district}</div>
        <h3>{p.name}</h3>
        <p className="place-summary">{p.summary}</p>
        <div className="tag-row">
          {p.tags?.slice(0, 2).map((tag) => <span className="tag" key={tag}>{tag}</span>)}
        </div>
        <div className="place-foot">
          <span className="rating"><Star /> {p.rating.toFixed(1)} <small>({p.reviewCount})</small></span>
          <span className="price"><small>{t('common.from')} </small>{format(p.priceFrom, place.priceFromPrices)}</span>
        </div>
      </div>
    </Link>
  );
}

export function CompactPlace({ place }) {
  const { t, lx, locale } = useI18n();
  const { format } = useCurrency();
  const p = localizedPlace(place, locale);
  const setting = imageSettingAt(place.imageSettings, 0);
  return (
    <Link to={`/places/${p.id}`} className="booking-row" style={{ gridTemplateColumns: '82px 1fr' }}>
      <img src={p.images?.[0]} alt={p.name} style={{ objectPosition: `${setting.x}% ${setting.y}%` }} />
      <div>
        <h4>{p.name}</h4>
        <p><MapPin size={12} style={{ display: 'inline', verticalAlign: -2 }} /> {regionLabel(p.region, lx, locale) || p.district} · {format(p.priceFrom, place.priceFromPrices)} {t('common.from')}</p>
        <p><Clock3 size={12} style={{ display: 'inline', verticalAlign: -2 }} /> {p.hours}</p>
      </div>
    </Link>
  );
}
