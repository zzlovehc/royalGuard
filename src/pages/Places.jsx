import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, Gamepad2, Shield, Crown, Target, Sparkles, Crosshair, MapPin, Clock } from 'lucide-react';
import { api } from '../api.js';
import { useI18n } from '../i18n.jsx';
import PlaceCard from '../components/PlaceCard.jsx';
import { KOREA_REGIONS } from '../regions.js';

const categoryIcons = { shield: Shield, crown: Crown, target: Target, sparkles: Sparkles, crosshair: Crosshair, gamepad: Gamepad2 };

const districts = [
  { value: '韩服', key: 'kr' },
  { value: '国服', key: 'cn' },
  { value: '亚服', key: 'asia' },
  { value: '国际服', key: 'global' },
];

export default function Places() {
  const { t, lx } = useI18n();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState({ items: [], counts: {}, total: 0 });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(params.get('q') || '');

  useEffect(() => { api.bootstrap().then((r) => setCategories(r.categories)).catch(console.error); }, []);

  useEffect(() => {
    setLoading(true);
    const query = Object.fromEntries(params.entries());
    api.places(query).then(setData).catch(console.error).finally(() => setLoading(false));
  }, [params]);

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next);
  };

  return (
    <>
      <div className="page-head">
        <div className="container">
          <div className="breadcrumb">{t('common.home')} / {t('places.breadcrumb')}</div>
          <h1>{t('places.title')}</h1>
          <p>{t('places.sub')}</p>
        </div>
      </div>
      <div className="container section-tight">
        <div className="filter-panel">
          <div className="filter-bar">
            <div className="filter-left">
              <button className={`chip ${!params.get('category') ? 'active' : ''}`} onClick={() => setFilter('category', '')}>
                <Gamepad2 /><span className="chip-label">{t('home.all')}</span><span className="chip-count">{data.total}</span>
              </button>
              {categories.map((c) => {
                const Icon = categoryIcons[c.icon] || Gamepad2;
                return (
                  <button key={c.id} className={`chip ${params.get('category') === c.id ? 'active' : ''}`} onClick={() => setFilter('category', c.id)}>
                    <Icon /><span className="chip-label">{lx(c.short, t(`category.short.${c.id}`))}</span><span className="chip-count">{data.counts?.[c.id] || 0}</span>
                  </button>
                );
              })}
            </div>
            <form className="filter-search" onSubmit={(e) => { e.preventDefault(); setFilter('q', q); }}>
              <label className="search-field">
                <Search /> <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('places.searchPlaceholder')} />
              </label>
              <button className="btn btn-primary btn-sm" type="submit">{t('places.search')}</button>
            </form>
          </div>
          <div className="filter-bar filter-bar-sub">
            <div className="filter-left">
              <span className="filter-total"><SlidersHorizontal size={13} /> {t('places.total', { n: data.total })}</span>
              {districts.map((d) => (
                <button key={d.value} className={`chip ${params.get('district') === d.value ? 'active' : ''}`} onClick={() => setFilter('district', params.get('district') === d.value ? '' : d.value)}>
                  <MapPin /> {t(`district.${d.key}`)}
                </button>
              ))}
              <button className={`chip ${params.get('late') === '1' ? 'active' : ''}`} onClick={() => setFilter('late', params.get('late') === '1' ? '' : '1')}>
                <Clock /> {t('places.late')}
              </button>
              <select className="select-input" value={params.get('region') || ''} onChange={(e) => setFilter('region', e.target.value)} aria-label={t('places.region')}>
                <option value="">{t('places.allRegions')}</option>
                {KOREA_REGIONS.map((r) => <option key={r.value} value={r.value}>{lx(r.label, r.label.zh)}</option>)}
              </select>
            </div>
            <select className="select-input" value={params.get('sort') || 'recommend'} onChange={(e) => setFilter('sort', e.target.value)}>
              <option value="recommend">{t('places.recommend')}</option>
              <option value="rating">{t('places.rating')}</option>
              <option value="price">{t('places.priceLow')}</option>
              <option value="popular">{t('places.popularSort')}</option>
            </select>
          </div>
        </div>
        {loading ? <div className="empty-state">{t('common.loading')}</div> : data.items.length ? (
          <div className="card-grid">{data.items.map((p, i) => <PlaceCard key={p.id} place={p} badge={i === 0 ? t('home.hot') : undefined} />)}</div>
        ) : (
          <div className="empty-state"><Search /><h3>{t('places.emptyTitle')}</h3><p style={{ marginTop: 8 }}>{t('places.emptySub')}</p></div>
        )}
      </div>
    </>
  );
}
