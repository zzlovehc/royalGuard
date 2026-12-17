import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, MapPin, Grid2X2, ChevronRight, Shield, ArrowRight, Globe2, Mic2,
} from 'lucide-react';
import { api } from '../api.js';
import { useI18n } from '../i18n.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { KOREA_REGIONS, regionLabel } from '../regions.js';
import PlaceCard from '../components/PlaceCard.jsx';
import PromoVideo from '../components/PromoVideo.jsx';
import HeroBanner from '../components/HeroBanner.jsx';

const guideIcons = { globe: Globe2, map: MapPin, building: Grid2X2, shield: Shield, mic: Mic2 };

export default function Home() {
  const navigate = useNavigate();
  const { t, lx } = useI18n();
  const { data: siteData } = useSite();
  const [places, setPlaces] = useState([]);
  const [active, setActive] = useState('all');
  const [form, setForm] = useState({ q: '' });
  const [showAllLate, setShowAllLate] = useState(false);

  const data = siteData || { categories: [], guides: [], siteMenus: { sections: [] }, stats: {} };
  const sections = data.siteMenus?.sections || [];
  const sectionVisible = (id) => {
    const s = sections.find((x) => x.id === id);
    return s ? s.visible !== false : true;
  };
  const sectionOrder = (id) => {
    const s = sections.find((x) => x.id === id);
    return s ? (s.order ?? 99) : 99;
  };

  useEffect(() => {
    api.places().then((r) => setPlaces(r.items)).catch(console.error);
  }, []);

  const counts = useMemo(() => {
    const result = { all: places.length };
    KOREA_REGIONS.forEach((r) => { result[r.value] = places.filter((p) => p.region === r.value).length; });
    return result;
  }, [places]);

  // 只展示已有陪玩师数据的城市 tab，保持 KOREA_REGIONS 的定义顺序
  const regionTabs = useMemo(() => KOREA_REGIONS.filter((r) => counts[r.value] > 0), [counts]);

  const filtered = useMemo(() => active === 'all' ? places : places.filter((p) => p.region === active), [places, active]);

  const late = places.filter((p) => p.lateNight);

  const submitSearch = (e) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (form.q) qs.set('q', form.q);
    if (active !== 'all') qs.set('region', active);
    navigate(`/places${qs.toString() ? `?${qs}` : ''}`);
  };

  return (
    <>
      <PromoVideo />
      <section className="hero">
        <div className="container hero-inner">
          <HeroBanner places={places} />
          <form className="hero-search" onSubmit={submitSearch}>
            <label className="search-field"><Search /><input value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} placeholder={t('hero.searchPlaceholder')} /></label>
            <button className="btn btn-primary" type="submit">{t('hero.searchBtn')}</button>
          </form>
        </div>
      </section>

      {sectionVisible('chips') && <div className="container pull-up">
        <div className="game-cats">
          <button className={`game-cat ${active === 'all' ? 'active' : ''}`} onClick={() => setActive('all')}>
            <span className="gc-icon"><Grid2X2 /></span>
            <span className="gc-name">{t('home.all')}</span>
            <span className="gc-count">{counts.all}</span>
          </button>
          {regionTabs.map((r) => {
            return (
              <button key={r.value} className={`game-cat ${active === r.value ? 'active' : ''}`} onClick={() => setActive(r.value)}>
                <span className="gc-icon"><MapPin /></span>
                <span className="gc-name">{regionLabel(r.value, lx)}</span>
                <span className="gc-count">{counts[r.value] || 0}</span>
              </button>
            );
          })}
        </div>
      </div>}

      {sectionVisible('popular') && <section className="section container" style={{ paddingTop: 10 }}>
        <div className="section-head">
          <div><h2>{active === 'all' ? t('home.popularTitle') : `${regionLabel(active, lx)} · ${t('home.popularTitle')}`}</h2><p>{t('home.popularSub')}</p></div>
          <Link to={`/places${active !== 'all' ? `?region=${encodeURIComponent(active)}` : ''}`} className="link">{t('common.seeAll')} <ChevronRight /></Link>
        </div>
        <div className="card-grid">
          {filtered.slice(0, 4).map((p) => <PlaceCard key={p.id} place={p} badge={p.featured ? t('home.hot') : undefined} />)}
        </div>
      </section>}

      {sectionVisible('categoryBlocks') && data.categories.filter((c) => c.id !== 'lol').map((cat) => {
        const items = places.filter((p) => p.category === cat.id);
        if (!items.length) return null;
        return (
          <section className="section container" key={cat.id} style={{ paddingTop: 6 }}>
            <div className="section-head">
              <div><h2>{lx(cat.label, t(`category.${cat.id}`))}</h2><p>{items.length} {t('home.placesCount')}</p></div>
              <Link to={`/places?category=${cat.id}`} className="link">{t('common.seeAll')} <ChevronRight /></Link>
            </div>
            <div className="card-grid">{items.slice(0, 4).map((p) => <PlaceCard key={p.id} place={p} />)}</div>
          </section>
        );
      })}

      {sectionVisible('late') && <section className="section container" style={{ paddingTop: 6 }}>
        <div className="section-head">
          <div><h2>{t('home.lateTitle')}</h2><p>{t('home.lateSub')}</p></div>
          <button className="link" style={{ border: 0, background: 'none' }} onClick={() => setShowAllLate(!showAllLate)}>
            {showAllLate ? t('home.collapse') : t('home.more', { n: Math.max(0, late.length - 4) })}
          </button>
        </div>
        <div className="card-grid">
          {(showAllLate ? late : late.slice(0, 4)).map((p) => <PlaceCard key={p.id} place={p} />)}
        </div>
      </section>}

      {sectionVisible('guides') && <section className="section container" style={{ paddingTop: 6 }}>
        <div className="section-head">
          <div><h2>{t('home.guidesTitle')}</h2><p>{t('home.guidesSub')}</p></div>
          <Link to="/guides" className="link">{t('home.allGuides')} <ChevronRight /></Link>
        </div>
        <div className="guide-grid">
          {data.guides.map((g) => {
            const Icon = guideIcons[g.icon] || Globe2;
            return (
              <Link className="guide-card" to={`/guides#${g.id}`} key={g.id}>
                <span className="guide-icon"><Icon /></span>
                <h4>{lx(g.label, t(`guide.${g.id}.title`))}</h4>
                <p>{lx(g.desc, t(`guide.${g.id}.desc`))}</p>
                <div className="guide-meta"><span>{lx(g.tag, t(`guide.${g.id}.tag`))}</span><span>{g.read?.toString().replace(/[^0-9]/g, '') || 5} {t('common.minRead')}</span></div>
              </Link>
            );
          })}
        </div>
      </section>}

      {sectionVisible('cta') && <div className="container">
        <div className="cta-band">
          <div>
            <h3>{t('home.ctaTitle')}</h3>
            <p>{t('home.ctaSub')}</p>
          </div>
          <Link to="/places" className="btn btn-light">{t('home.start')} <ArrowRight /></Link>
        </div>
      </div>}
    </>
  );
}
