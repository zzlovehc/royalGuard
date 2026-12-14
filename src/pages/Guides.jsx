import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Globe2, MapPin, Grid2X2, Mic2, Music2, ArrowRight } from 'lucide-react';
import { useI18n } from '../i18n.jsx';
import { useSite } from '../context/SiteContext.jsx';

const icons = { globe: Globe2, map: MapPin, building: Grid2X2, mic: Mic2, music: Music2 };

export default function Guides() {
  const { hash } = useLocation();
  const { t, lx } = useI18n();
  const { data } = useSite();
  const guides = data?.guides || [];
  useEffect(() => {
    if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  }, [hash]);

  return (
    <>
      <div className="page-head"><div className="container">
        <div className="breadcrumb">{t('common.home')} / {t('guides.breadcrumb')}</div>
        <h1>{t('guides.title')}</h1>
        <p>{t('guides.sub')}</p>
      </div></div>
      <div className="container section">
        <div className="guide-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          {guides.map((g) => {
            const Icon = icons[g.icon] || Globe2;
            return <a href={`#${g.id}`} className="guide-card" key={g.id}>
              <span className="guide-icon"><Icon /></span>
              <h4>{lx(g.label, t(`guide.${g.id}.title`))}</h4>
              <p>{lx(g.desc, t(`guide.${g.id}.desc`))}</p>
              <div className="guide-meta"><span>{lx(g.tag, t(`guide.${g.id}.tag`))}</span><span>{g.read?.toString().replace(/[^0-9]/g, '') || 5} {t('common.minRead')}</span></div>
            </a>;
          })}
        </div>
        <div style={{ marginTop: 46, display: 'grid', gap: 20 }}>
          {guides.map((g) => (
            <article className="panel" id={g.id} key={g.id} style={{ scrollMarginTop: 90 }}>
              <span className="place-cat">{lx(g.tag, t(`guide.${g.id}.tag`))}</span>
              <h2 style={{ fontSize: 23, margin: '8px 0 16px', letterSpacing: '-.6px' }}>{lx(g.label, t(`guide.${g.id}.title`))}</h2>
              <div style={{ display: 'grid', gap: 16 }}>
                {[0, 1, 2].map((i) => (
                  <div key={i}>
                    <h4 style={{ fontSize: 15, marginBottom: 6 }}>{t(`guides.${g.id}.${i}.t`)}</h4>
                    <p style={{ fontSize: 13, color: '#625b70', lineHeight: 1.85 }}>{t(`guides.${g.id}.${i}.d`)}</p>
                  </div>
                ))}
              </div>
              <Link to="/places" className="link" style={{ display: 'inline-flex', marginTop: 18 }}>{t('guides.findPlace')} <ChevronRight /></Link>
            </article>
          ))}
        </div>
        <div className="cta-band" style={{ marginBottom: 0 }}>
          <div><h3>{t('guides.ctaTitle')}</h3><p>{t('guides.ctaSub')}</p></div>
          <Link to="/places" className="btn btn-light">{t('my.goDiscover')} <ArrowRight /></Link>
        </div>
      </div>
    </>
  );
}
