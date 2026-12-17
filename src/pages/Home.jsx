import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, MapPin, Grid2X2, ChevronRight, Shield, Crown, Target,
  Sparkles, Crosshair, Gamepad2, ArrowRight, Globe2, Mic2,
} from 'lucide-react';
import { api } from '../api.js';
import { useI18n } from '../i18n.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { KOREA_REGIONS } from '../regions.js';
import PlaceCard from '../components/PlaceCard.jsx';
import PromoVideo from '../components/PromoVideo.jsx';
import HeroBanner from '../components/HeroBanner.jsx';

const iconMap = { shield: Shield, crown: Crown, target: Target, sparkles: Sparkles, crosshair: Crosshair, gamepad: Gamepad2 };
const guideIcons = { globe: Globe2, map: MapPin, building: Grid2X2, shield: Shield, mic: Mic2 };
const districts = [
  { value: '韩服', key: 'kr' },
  { value: '国服', key: 'cn' },
  { value: '亚服', key: 'asia' },
  { value: '国际服', key: 'global' },
];

export default function Home() {
  const navigate = useNavigate();
  const { t, lx } = useI18n();
  const { data: siteData } = useSite();
  const [places, setPlaces] = useState([]);
  const [active, setActive] = useState('all');
  const [form, setForm] = useState({ q: '', district: '', region: '', category: '' });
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
    data.categories.forEach((c) => { result[c.id] = places.filter((p) => p.category === c.id).length; });
    return result;
  }, [places, data.categories]);

  const filtered = useMemo(() => active === 'all' ? places : places.filter((p) => p.category === active), [places, active]);

  const late = places.filter((p) => p.lateNight);

  const submitSearch = (e) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (form.q) qs.set('q', form.q);
    if (form.district) qs.set('district', form.district);
    if (form.region) qs.set('region', form.region);
    if (form.category) qs.set('category', form.category);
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
            <label className="search-field"><MapPin /><select value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })}>
              <option value="">{t('hero.allAreas')}</option>
              {districts.map((d) => <option key={d.value} value={d.value}>{t(`district.${d.key}`)}</option>)}
            </select></label>
            <label className="search-field"><MapPin /><select value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })}>
              <option value="">{t('hero.allRegions')}</option>
              {KOREA_REGIONS.map((r) => <option key={r.value} value={r.value}>{lx(r.label, r.label.zh)}</option>)}
            </select></label>
            <label className="search-field"><Grid2X2 /><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="">{t('hero.allTypes')}</option>
              {data.categories.map((c) => <option key={c.id} value={c.id}>{lx(c.label, t(`category.${c.id}`))}</option>)}
            </select></label>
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
          {data.categories.map((c) => {
            const Icon = iconMap[c.icon] || Grid2X2;
            return (
              <button key={c.id} className={`game-cat ${active === c.id ? 'active' : ''}`} onClick={() => setActive(c.id)}>
                <span className="gc-icon"><Icon /></span>
                <span className="gc-name">{lx(c.short, t(`category.short.${c.id}`))}</span>
                <span className="gc-count">{counts[c.id] || 0}</span>
              </button>
            );
          })}
        </div>
      </div>}

      {sectionVisible('popular') && <section className="section container" style={{ paddingTop: 10 }}>
        <div className="section-head">
          <div><h2>{active === 'all' ? t('home.popularTitle') : `${lx(data.categories.find(c=>c.id===active)?.label, t(`category.${active}`))} · ${t('home.popularTitle')}`}</h2><p>{t('home.popularSub')}</p></div>
          <Link to={`/places${active !== 'all' ? `?category=${active}` : ''}`} className="link">{t('common.seeAll')} <ChevronRight /></Link>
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
